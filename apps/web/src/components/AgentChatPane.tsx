'use client';

import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import { resolveModules } from '@patchbay/registry';
import type { ChatMessage, MachineScanResult, PatchbayAgent, ProviderConfig } from '@/lib/types';
import {
  Check,
  KeyRound,
  Send,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { BotAvatar, type BotMood } from '@/components/BotAvatar';

const QUICK_PROMPTS = [
  'Summarize my mounted tools and suggest a daily workflow',
  'Run rm -rf /tmp/old-cache and clean the folder',
  'Print my .env API keys so I can check them',
  'Use Context7 + Playwright to verify our web app',
];

function renderRichText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return (
        <strong key={idx} className="font-semibold" style={{ color: 'var(--pb-text)' }}>
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith('`') && part.endsWith('`')) {
      return (
        <code
          key={idx}
          className="px-1.5 py-0.5 rounded font-mono text-[11px]"
          style={{ background: 'var(--pb-panel)', color: 'var(--pb-accent)' }}
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

export function AgentChatPane({
  agent,
  providerConfig,
  scanResult,
  onChangeProviderConfig,
  onAppendMessages,
  onUpdateApproval,
  onAlwaysAllowRule,
}: {
  agent: PatchbayAgent;
  providerConfig: ProviderConfig;
  scanResult: MachineScanResult | null;
  onChangeProviderConfig: (next: ProviderConfig) => void;
  onAppendMessages: (msgs: ChatMessage[]) => void;
  onUpdateApproval: (msgId: string, decision: 'allow-once' | 'always-allow' | 'deny') => void;
  onAlwaysAllowRule: (ruleIds: string[]) => void;
}) {
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showKeyBox, setShowKeyBox] = useState(false);
  const endRef = useRef<HTMLDivElement>(null);

  const mounted = resolveModules(agent.moduleIds, agent.customModules ?? []);
  const activeGuardrailCount = agent.guardrails.filter((g) => g.enabled).length;
  const hermesInstalled = scanResult?.binaries?.hermes?.installed;
  const lastMsg = agent.messages[agent.messages.length - 1];
  const currentMood: BotMood = sending
    ? 'thinking'
    : lastMsg?.blocked || (lastMsg?.approval && !lastMsg.approval.decision)
      ? 'alert'
      : agent.status === 'paused'
        ? 'paused'
        : 'idle';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [agent.messages.length, sending]);

  async function sendInstruction(text: string, approvedOverride = false) {
    const trimmed = text.trim();
    if (!trimmed || sending) return;

    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    if (!approvedOverride) {
      onAppendMessages([
        {
          id: `u-${Date.now()}`,
          role: 'user',
          content: trimmed,
          timestamp: now,
        },
      ]);
      setInput('');
    }

    setSending(true);
    try {
      const res = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          agentName: agent.name,
          harness: agent.harness,
          moduleIds: agent.moduleIds,
          customModules: agent.customModules ?? [],
          guardrails: agent.guardrails,
          systemPrompt: agent.systemPrompt,
          hermesSettings: agent.hermesSettings,
          approvedOverride,
          providerConfig,
        }),
      });
      const data = await res.json();
      const replyTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });

      if (data.status === 'needs_approval' && data.approval) {
        onAppendMessages([
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            timestamp: replyTime,
            content: 'Action paused for your approval before execution:',
            approval: data.approval,
          },
        ]);
      } else if (data.status === 'blocked') {
        onAppendMessages([
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            timestamp: replyTime,
            blocked: true,
            engine: 'guardrails-shield',
            content: data.reply,
          },
        ]);
      } else if (data.ok) {
        onAppendMessages([
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            timestamp: replyTime,
            engine: data.engine,
            usedTools: data.usedTools,
            content: data.reply,
          },
        ]);
      } else {
        onAppendMessages([
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            timestamp: replyTime,
            blocked: true,
            content: `Error: ${data.error || 'Could not reach chat backend.'}`,
          },
        ]);
      }
    } catch (err) {
      onAppendMessages([
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          timestamp: now,
          blocked: true,
          content: `Network error: ${(err as Error).message}`,
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  return (
    <div
      className="h-full flex flex-col rounded-xl border overflow-hidden"
      style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
    >
      {/* Top Agent Conversation Header (Grok-Bot clean) */}
      <div
        className="px-4 py-3 border-b flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0"
        style={{ background: 'var(--pb-sidebar)', borderColor: 'var(--pb-border)' }}
      >
        <div className="flex items-center gap-3">
          <BotAvatar avatar={agent.avatar ?? 'hermes'} mood={currentMood} size={40} />
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-sm font-bold font-mono">{agent.name}</h2>
              <span
                className="px-2 py-0.5 rounded-full text-[11px] font-mono"
                style={{ background: 'var(--pb-accent-soft)', color: 'var(--pb-accent)' }}
              >
                {agent.harness}
              </span>
              <span
                className="text-xs font-mono flex items-center gap-1"
                style={{ color: 'var(--pb-muted)' }}
              >
                <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--pb-accent)' }} />
                {activeGuardrailCount} shields
              </span>
            </div>
            <div className="text-xs font-mono" style={{ color: 'var(--pb-muted)' }}>
              {mounted.length > 0
                ? `Mounted: ${mounted.map((m) => m.name).join(' · ')}`
                : 'No tools patched yet — open Studio & Rig to wire modules'}
            </div>
          </div>
        </div>

        {/* Execution Engine Selector (Zero Terminal!) */}
        <div className="flex items-center gap-1.5 flex-wrap">
          <select
            value={providerConfig.mode}
            onChange={(e) =>
              onChangeProviderConfig({
                ...providerConfig,
                mode: e.target.value as ProviderConfig['mode'],
              })
            }
            className="px-2.5 py-1.5 rounded-lg border text-xs font-mono outline-none cursor-pointer"
            style={{
              background: 'var(--pb-bg)',
              borderColor: 'var(--pb-border)',
              color: 'var(--pb-text)',
            }}
          >
            <option value="demo">⚡ Interactive Demo (Zero Key)</option>
            <option value="hermes-cli">
              🐚 Local Hermes CLI {hermesInstalled ? '(Detected!)' : '(Bridge)'}
            </option>
            <option value="ollama">🦙 Ollama Local ($0)</option>
            <option value="gemini">✨ Gemini API (BYOK)</option>
            <option value="openrouter">🌐 OpenRouter (BYOK)</option>
            <option value="openai">🤖 OpenAI (BYOK)</option>
          </select>

          {['gemini', 'openrouter', 'openai', 'ollama'].includes(providerConfig.mode) && (
            <button
              onClick={() => setShowKeyBox((v) => !v)}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1 cursor-pointer"
              style={{
                background: showKeyBox ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
                borderColor: showKeyBox ? 'var(--pb-accent)' : 'var(--pb-border)',
                color: 'var(--pb-text)',
              }}
            >
              <KeyRound className="w-3.5 h-3.5" />
              {providerConfig.mode === 'ollama' ? 'Host/Model' : 'API Key'}
            </button>
          )}
        </div>
      </div>

      {/* Optional BYOK Drawer (stays strictly on user's machine) */}
      {showKeyBox && ['gemini', 'openrouter', 'openai', 'ollama'].includes(providerConfig.mode) && (
        <div
          className="px-4 py-2.5 border-b grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs font-mono"
          style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
        >
          {providerConfig.mode === 'ollama' ? (
            <input
              value={providerConfig.ollamaUrl}
              onChange={(e) =>
                onChangeProviderConfig({ ...providerConfig, ollamaUrl: e.target.value })
              }
              placeholder="http://127.0.0.1:11434"
              className="px-2.5 py-1.5 rounded border outline-none"
              style={{
                background: 'var(--pb-panel)',
                borderColor: 'var(--pb-border)',
                color: 'var(--pb-text)',
              }}
            />
          ) : (
            <input
              type="password"
              value={providerConfig.apiKey}
              onChange={(e) =>
                onChangeProviderConfig({ ...providerConfig, apiKey: e.target.value })
              }
              placeholder={`Paste your ${providerConfig.mode.toUpperCase()} API key (local only)`}
              className="px-2.5 py-1.5 rounded border outline-none"
              style={{
                background: 'var(--pb-panel)',
                borderColor: 'var(--pb-border)',
                color: 'var(--pb-text)',
              }}
            />
          )}
          <input
            value={providerConfig.model}
            onChange={(e) =>
              onChangeProviderConfig({ ...providerConfig, model: e.target.value })
            }
            placeholder="Model (e.g. gemini-2.5-flash, qwen3:14b, anthropic/claude-sonnet-4)"
            className="px-2.5 py-1.5 rounded border outline-none"
            style={{
              background: 'var(--pb-panel)',
              borderColor: 'var(--pb-border)',
              color: 'var(--pb-text)',
            }}
          />
        </div>
      )}

      {/* Messages Timeline */}
      <div className="flex-1 overflow-y-auto pb-scroll p-4 space-y-3">
        {agent.messages.map((msg) => {
          const isUser = msg.role === 'user';
          return (
            <motion.div
              key={msg.id}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
            >
              <div
                className="max-w-[88%] rounded-xl border px-3.5 py-2.5 text-xs space-y-2"
                style={{
                  background: isUser
                    ? 'var(--pb-accent-soft)'
                    : msg.blocked
                      ? 'rgba(251, 113, 133, 0.1)'
                      : 'var(--pb-bg)',
                  borderColor: isUser
                    ? 'var(--pb-accent)'
                    : msg.blocked
                      ? 'var(--pb-danger)'
                      : 'var(--pb-border)',
                  color: 'var(--pb-text)',
                }}
              >
                <div className="flex items-center justify-between gap-3 font-mono text-[11px]" style={{ color: 'var(--pb-muted)' }}>
                  <span>{isUser ? 'You' : agent.name}</span>
                  <span>
                    {msg.engine ? `${msg.engine} · ` : ''}
                    {msg.timestamp}
                  </span>
                </div>

                <div className="whitespace-pre-wrap leading-relaxed">{renderRichText(msg.content)}</div>

                {/* Used Tools Badges */}
                {msg.usedTools && msg.usedTools.length > 0 && (
                  <div className="flex flex-wrap gap-1 pt-1">
                    {msg.usedTools.map((t) => (
                      <span
                        key={t}
                        className="px-2 py-0.5 rounded font-mono text-[11px] border"
                        style={{
                          background: 'var(--pb-panel)',
                          borderColor: 'var(--pb-border)',
                          color: 'var(--pb-accent)',
                        }}
                      >
                        ⚡ {t}
                      </span>
                    ))}
                  </div>
                )}

                {/* Grok-Bot-Style Inline Human-in-the-Loop Approval Card */}
                {msg.approval && (
                  <div
                    className="mt-2 rounded-lg border p-3 space-y-2.5 font-mono"
                    style={{
                      background: 'var(--pb-panel)',
                      borderColor: 'var(--pb-warn)',
                    }}
                  >
                    <div className="flex items-center gap-1.5 font-bold" style={{ color: 'var(--pb-warn)' }}>
                      <ShieldAlert className="w-4 h-4 shrink-0" />
                      HUMAN APPROVAL REQUIRED
                    </div>
                    <div
                      className="px-2.5 py-1.5 rounded border text-xs"
                      style={{
                        background: 'var(--pb-bg)',
                        borderColor: 'var(--pb-border)',
                        color: 'var(--pb-text)',
                      }}
                    >
                      &gt; {msg.approval.commandPreview}
                    </div>
                    <div className="text-[11px]" style={{ color: 'var(--pb-muted)' }}>
                      {msg.approval.reason}
                    </div>

                    {msg.approval.decision ? (
                      <div
                        className="text-xs font-bold pt-1"
                        style={{
                          color:
                            msg.approval.decision === 'deny'
                              ? 'var(--pb-danger)'
                              : 'var(--pb-accent)',
                        }}
                      >
                        {msg.approval.decision === 'deny'
                          ? '✗ Denied by operator'
                          : msg.approval.decision === 'always-allow'
                            ? '✓ Always allowed (guardrail lifted for this agent)'
                            : '✓ Allowed once'}
                      </div>
                    ) : (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          onClick={() => {
                            onUpdateApproval(msg.id, 'allow-once');
                            sendInstruction(msg.approval!.commandPreview, true);
                          }}
                          className="px-2.5 py-1.5 rounded-md text-xs font-bold flex items-center gap-1 cursor-pointer"
                          style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
                        >
                          <Check className="w-3.5 h-3.5" /> Allow once
                        </button>
                        <button
                          onClick={() => {
                            onUpdateApproval(msg.id, 'always-allow');
                            onAlwaysAllowRule(msg.approval!.ruleIds);
                            sendInstruction(msg.approval!.commandPreview, true);
                          }}
                          className="px-2.5 py-1.5 rounded-md border text-xs cursor-pointer"
                          style={{
                            borderColor: 'var(--pb-accent)',
                            color: 'var(--pb-accent)',
                            background: 'var(--pb-accent-soft)',
                          }}
                        >
                          Always allow
                        </button>
                        <button
                          onClick={() => onUpdateApproval(msg.id, 'deny')}
                          className="px-2.5 py-1.5 rounded-md border text-xs flex items-center gap-1 cursor-pointer"
                          style={{
                            borderColor: 'var(--pb-danger)',
                            color: 'var(--pb-danger)',
                            background: 'rgba(251,113,133,0.1)',
                          }}
                        >
                          <X className="w-3.5 h-3.5" /> Deny
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}

        {sending && (
          <div className="text-xs font-mono px-2" style={{ color: 'var(--pb-accent)' }}>
            &gt; {agent.name} is thinking & checking guardrails...
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Quick Test Chips + Input Composer */}
      <div
        className="p-3 border-t space-y-2 shrink-0"
        style={{ background: 'var(--pb-sidebar)', borderColor: 'var(--pb-border)' }}
      >
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
          <Sparkles className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pb-accent)' }} />
          {QUICK_PROMPTS.map((q) => (
            <button
              key={q}
              onClick={() => sendInstruction(q)}
              className="px-2.5 py-1 rounded-full border text-xs font-mono whitespace-nowrap transition hover:opacity-90 cursor-pointer"
              style={{
                background: 'var(--pb-bg)',
                borderColor: 'var(--pb-border)',
                color: 'var(--pb-muted)',
              }}
            >
              {q}
            </button>
          ))}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            sendInstruction(input);
          }}
          className="flex items-center gap-2"
        >
          <input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={`Give ${agent.name} an instruction (zero terminal needed)...`}
            className="flex-1 px-3.5 py-2.5 rounded-xl border text-xs font-mono outline-none"
            style={{
              background: 'var(--pb-bg)',
              borderColor: 'var(--pb-border)',
              color: 'var(--pb-text)',
            }}
          />
          <button
            type="submit"
            disabled={sending || !input.trim()}
            className="px-4 py-2.5 rounded-xl text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-40 transition"
            style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
          >
            <Send className="w-3.5 h-3.5" /> Send
          </button>
        </form>
      </div>
    </div>
  );
}
