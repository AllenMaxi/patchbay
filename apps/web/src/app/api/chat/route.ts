import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import os from 'node:os';
import {
  HarnessIdSchema,
  evaluateGuardrails,
  resolveModules,
  type GuardrailRule,
  type HarnessId,
  type HermesSettings,
  type ModuleManifest,
} from '@patchbay/registry';
import { assertLocalOllamaUrl, assertLocalRequest } from '@/lib/security';

const execFileAsync = promisify(execFile);

interface ChatBody {
  message: string;
  agentName: string;
  harness: HarnessId;
  moduleIds: string[];
  customModules?: ModuleManifest[];
  guardrails: GuardrailRule[];
  systemPrompt?: string;
  hermesSettings?: HermesSettings;
  approvedOverride?: boolean;
  providerConfig?: {
    mode: 'demo' | 'hermes-cli' | 'gemini' | 'openrouter' | 'openai' | 'ollama';
    apiKey?: string;
    model?: string;
    ollamaUrl?: string;
  };
}

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as ChatBody;
    const message = (body.message ?? '').trim();
    if (!message || message.length > 12000) {
      return NextResponse.json(
        { ok: false, error: 'Message must be between 1 and 12,000 characters.' },
        { status: 400 },
      );
    }
    HarnessIdSchema.parse(body.harness);

    // 1. Live Guardrail Enforcement (Grok-Bot-style Allow/Deny or Hard Block)
    if (!body.approvedOverride) {
      const check = evaluateGuardrails(message, body.guardrails ?? []);
      if (check.triggered && check.action === 'block') {
        const ruleNames = check.matchedRules.map((r) => r.name).join(', ');
        return NextResponse.json({
          ok: true,
          status: 'blocked',
          matchedRules: check.matchedRules,
          reply: `🛡️ **Blocked by Guardrail (${ruleNames})**\n\nThis instruction violates an active hard-block policy:\n${check.matchedRules.map((r) => `• **${r.name}:** ${r.policyText}`).join('\n')}\n\nAdjust this shield in **Studio & Rig → Guardrails** if you intentionally need to lift it.`,
        });
      }

      if (check.triggered && check.action === 'approve') {
        return NextResponse.json({
          ok: true,
          status: 'needs_approval',
          matchedRules: check.matchedRules,
          approval: {
            id: `apr-${Date.now()}`,
            commandPreview: message,
            reason: check.matchedRules.map((r) => `${r.name}: ${r.description}`).join(' · '),
            ruleIds: check.matchedRules.map((r) => r.id),
          },
        });
      }
    }

    const mods = resolveModules(body.moduleIds ?? [], body.customModules ?? []);
    const mode = body.providerConfig?.mode ?? 'demo';
    const fullSystemPrompt = [
      body.systemPrompt || `You are ${body.agentName}, an autonomous AI agent managed by Patchbay.`,
      `Active harness: ${body.harness}.`,
      mods.length > 0
        ? `Mounted open-source MCP tools: ${mods.map((m) => `${m.name} (${m.slotLabel})`).join(', ')}.`
        : 'No external MCP modules mounted.',
      (body.guardrails ?? []).filter((g) => g.enabled).length > 0
        ? `Active Guardrails:\n${(body.guardrails ?? [])
            .filter((g) => g.enabled)
            .map((g) => `- [${g.severity.toUpperCase()}] ${g.policyText}`)
            .join('\n')}`
        : '',
    ]
      .filter(Boolean)
      .join('\n\n');

    // 2. Real Local Hermes CLI Bridge (`hermes -z "<prompt>"`) — strictly localhost-only!
    if (mode === 'hermes-cli') {
      const blocked = assertLocalRequest(req);
      if (blocked) return blocked;
      try {
        const { stdout } = await execFileAsync('hermes', ['-z', message], {
          timeout: 45000,
          env: {
            ...process.env,
            PATH: `/opt/homebrew/bin:/usr/local/bin:${os.homedir()}/.local/bin:${process.env.PATH ?? ''}`,
          },
        });
        return NextResponse.json({
          ok: true,
          status: 'replied',
          engine: 'hermes-cli (local)',
          usedTools: mods.slice(0, 2).map((m) => m.name),
          reply: stdout.trim() || '(Hermes returned an empty response.)',
        });
      } catch (err) {
        return NextResponse.json({
          ok: true,
          status: 'replied',
          engine: 'hermes-cli (fallback)',
          reply: `⚠️ Could not execute local \`hermes -z\` directly (${(err as Error).message.slice(0, 120)}).\n\nSwitch the chat engine dropdown to **Ollama Local**, **Gemini / OpenRouter BYOK**, or **Interactive Demo**, or install Hermes CLI first.`,
        });
      }
    }

    // 3. Real BYOK: Local Ollama (100% Free — strictly localhost SSRF-protected)
    if (mode === 'ollama') {
      const blocked = assertLocalRequest(req);
      if (blocked) return blocked;
      const base = assertLocalOllamaUrl(body.providerConfig?.ollamaUrl || 'http://127.0.0.1:11434');
      const model = body.providerConfig?.model || body.hermesSettings?.model || 'qwen3:14b';
      const res = await fetch(`${base}/api/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          model,
          stream: false,
          messages: [
            { role: 'system', content: fullSystemPrompt },
            { role: 'user', content: message },
          ],
        }),
      });
      if (!res.ok) {
        throw new Error(`Ollama returned HTTP ${res.status}. Ensure Ollama is running locally.`);
      }
      const data = (await res.json()) as { message?: { content?: string } };
      return NextResponse.json({
        ok: true,
        status: 'replied',
        engine: `ollama (${model})`,
        usedTools: mods.slice(0, 2).map((m) => m.name),
        reply: data.message?.content ?? 'No response from Ollama.',
      });
    }

    // 4. Real BYOK: Google Gemini API
    if (mode === 'gemini' && body.providerConfig?.apiKey) {
      const model = body.providerConfig.model || 'gemini-2.5-flash';
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(body.providerConfig.apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            system_instruction: { parts: [{ text: fullSystemPrompt }] },
            contents: [{ role: 'user', parts: [{ text: message }] }],
          }),
        },
      );
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`Gemini API HTTP ${res.status}: ${errText.slice(0, 140)}`);
      }
      const data = (await res.json()) as {
        candidates?: { content?: { parts?: { text?: string }[] } }[];
      };
      const text =
        data.candidates?.[0]?.content?.parts?.map((p) => p.text ?? '').join('') ||
        'No response text returned.';
      return NextResponse.json({
        ok: true,
        status: 'replied',
        engine: `gemini (${model})`,
        usedTools: mods.slice(0, 2).map((m) => m.name),
        reply: text,
      });
    }

    // 5. Real BYOK: OpenRouter / OpenAI-compatible
    if ((mode === 'openrouter' || mode === 'openai') && body.providerConfig?.apiKey) {
      const endpoint =
        mode === 'openrouter'
          ? 'https://openrouter.ai/api/v1/chat/completions'
          : 'https://api.openai.com/v1/chat/completions';
      const model =
        body.providerConfig.model ||
        (mode === 'openrouter' ? 'anthropic/claude-sonnet-4' : 'gpt-4.1-mini');
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${body.providerConfig.apiKey}`,
        },
        body: JSON.stringify({
          model,
          messages: [
            { role: 'system', content: fullSystemPrompt },
            { role: 'user', content: message },
          ],
        }),
      });
      if (!res.ok) {
        const errText = await res.text();
        throw new Error(`${mode} HTTP ${res.status}: ${errText.slice(0, 140)}`);
      }
      const data = (await res.json()) as {
        choices?: { message?: { content?: string } }[];
      };
      return NextResponse.json({
        ok: true,
        status: 'replied',
        engine: `${mode} (${model})`,
        usedTools: mods.slice(0, 2).map((m) => m.name),
        reply: data.choices?.[0]?.message?.content ?? 'No response.',
      });
    }

    // 6. Smart Interactive Control Room Mode (zero API key needed out of the box)
    const lower = message.toLowerCase();
    const matchedTools = mods.filter(
      (m) =>
        lower.includes(m.slot) ||
        lower.includes(m.name.toLowerCase()) ||
        (m.slot === 'browser' && /(web|site|page|browse|click|url)/i.test(lower)) ||
        (m.slot === 'memory' && /(remember|memory|prefer|save|recall)/i.test(lower)) ||
        (m.slot === 'docs' && /(docs|react|next|github|pr|issue)/i.test(lower)) ||
        (m.slot === 'rag' && /(pdf|crawl|scrape|doc)/i.test(lower)),
    );

    const activeTools = matchedTools.length > 0 ? matchedTools : mods.slice(0, 2);
    const approvalNote = body.approvedOverride
      ? '✓ **Human approval granted** — proceeding within your active sandbox boundaries.\n\n'
      : '';

    const hermesInfo =
      body.harness === 'hermes'
        ? `Running on **Hermes Easy Mode** (\`${body.hermesSettings?.backend ?? 'local'}\` sandbox · \`${body.hermesSettings?.model ?? 'claude-sonnet-4'}\`).`
        : `Targeted at **${body.harness}**.`;

    const reply = `${approvalNote}**${body.agentName}** received your instruction:\n> "${message}"\n\n${hermesInfo}\n\n**Execution Plan with Mounted Open-Source Stack:**\n${
      activeTools.length > 0
        ? activeTools
            .map(
              (t, idx) =>
                `${idx + 1}. Invoke **${t.name}** (\`${t.mcp.command ?? 'http'}\`) → ${t.tagline}`,
            )
            .join('\n')
        : '1. No MCP modules mounted yet — patch in Mem0, Playwright MCP, or Context7 from **Studio & Rig**.'
    }\n\n💡 *Tip: Switch the chat engine selector above to **Hermes CLI (Local)**, **Ollama Local**, or **Gemini / OpenRouter BYOK** for live model execution — or try asking me to \`run rm -rf /tmp/cache\` or \`print .env\` to test your active Guardrails live!*`;

    return NextResponse.json({
      ok: true,
      status: 'replied',
      engine: 'patchbay-sim',
      usedTools: activeTools.map((t) => t.name),
      reply,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 500 },
    );
  }
}
