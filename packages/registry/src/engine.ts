import YAML from 'yaml';
import { getHarnessSpec, HERMES_PROFILES } from './harnesses.js';
import { getModuleById } from './modules.js';
import type {
  CompatibilityIssue,
  GeneratedFile,
  GuardrailRule,
  HarnessId,
  HermesSettings,
  ModuleManifest,
  RoutineJob,
} from './types.js';

export interface CompileRigOptions {
  agentName?: string;
  harness: HarnessId;
  moduleIds: string[];
  customModules?: ModuleManifest[];
  hermesSettings?: HermesSettings;
  guardrails?: GuardrailRule[];
  routines?: RoutineJob[];
  globalPanicActive?: boolean;
  systemPrompt?: string;
  scope?: 'project' | 'global';
  existingConfigContent?: string;
}

export function resolveModules(
  moduleIds: string[],
  customModules: ModuleManifest[] = [],
): ModuleManifest[] {
  const seen = new Set<string>();
  const resolved: ModuleManifest[] = [];
  for (const id of moduleIds) {
    if (seen.has(id)) continue;
    const mod = getModuleById(id) ?? customModules.find((m) => m.id === id);
    if (mod) {
      seen.add(id);
      resolved.push(mod);
    }
  }
  return resolved;
}

export function analyzeCompatibility(
  moduleIds: string[],
  harness: HarnessId,
  hermesSettings?: HermesSettings,
  customModules: ModuleManifest[] = [],
): CompatibilityIssue[] {
  const mods = resolveModules(moduleIds, customModules);
  const issues: CompatibilityIssue[] = [];

  const memoryMods = mods.filter((m) => m.slot === 'memory');
  if (memoryMods.length > 1) {
    issues.push({
      severity: 'warning',
      code: 'DUAL_MEMORY_SLOT',
      message: `Multiple memory engines mounted (${memoryMods.map((m) => m.name).join(' + ')}). Pick one primary memory store to avoid conflicting recall.`,
      moduleIds: memoryMods.map((m) => m.id),
    });
  }

  const browserMods = mods.filter((m) => m.slot === 'browser');
  if (browserMods.length > 1) {
    issues.push({
      severity: 'warning',
      code: 'DUAL_BROWSER_SLOT',
      message: `Both ${browserMods.map((m) => m.name).join(' and ')} are mounted. Playwright MCP is faster & zero-key; Browser-Use handles complex vision flows.`,
      moduleIds: browserMods.map((m) => m.id),
    });
  }

  const dockerMods = mods.filter((m) => m.requiresBinary.includes('docker'));
  if (dockerMods.length > 0 || (harness === 'hermes' && hermesSettings?.backend === 'docker')) {
    issues.push({
      severity: 'info',
      code: 'DOCKER_REQUIRED',
      message: `Docker daemon required for ${
        dockerMods.length > 0
          ? dockerMods.map((m) => m.name).join(', ')
          : 'Hermes isolated docker backend'
      }.`,
      moduleIds: dockerMods.map((m) => m.id),
    });
  }

  if (harness === 'hermes' && hermesSettings?.backend === 'daytona' && !moduleIds.includes('daytona')) {
    issues.push({
      severity: 'info',
      code: 'HERMES_DAYTONA_TIP',
      message:
        'Hermes is set to Daytona cloud backend — ensure DAYTONA_API_KEY is configured in ~/.hermes/.env.',
      moduleIds: [],
    });
  }

  return issues;
}

function buildMcpEntry(mod: ModuleManifest): Record<string, unknown> {
  if (mod.mcp.transport === 'http' && mod.mcp.url) {
    return {
      type: 'http',
      url: mod.mcp.url,
    };
  }
  return {
    command: mod.mcp.command ?? 'npx',
    args: mod.mcp.args ?? [],
  };
}

export function mergeHarnessConfig(
  harness: HarnessId,
  mods: ModuleManifest[],
  hermesSettings?: HermesSettings,
  existingContent?: string,
  guardrails?: GuardrailRule[],
): string {
  const hs = hermesSettings ?? HERMES_PROFILES['safe-local'].settings;
  const skillLockActive = guardrails?.some(
    (g) => g.enabled && g.id === 'skills-write-approval',
  );
  const effectiveWriteApproval =
    skillLockActive !== undefined ? skillLockActive || hs.skillsWriteApproval : hs.skillsWriteApproval;

  if (harness === 'hermes') {
    let docObj: Record<string, unknown> = {};
    if (existingContent && existingContent.trim().length > 0) {
      try {
        const parsed = YAML.parse(existingContent);
        if (parsed && typeof parsed === 'object') {
          docObj = parsed as Record<string, unknown>;
        }
      } catch {
        docObj = {};
      }
    }

    const existingMcp =
      docObj.mcp_servers && typeof docObj.mcp_servers === 'object'
        ? { ...(docObj.mcp_servers as Record<string, unknown>) }
        : {};

    for (const mod of mods) {
      existingMcp[mod.id] = buildMcpEntry(mod);
    }

    const merged: Record<string, unknown> = {
      ...docObj,
      model: {
        provider: hs.provider,
        default: hs.model,
      },
      terminal: {
        backend: hs.backend,
        cwd: hs.cwd,
        timeout: hs.timeout,
      },
      memory: {
        compression_enabled: hs.memoryCompression,
      },
      skills: {
        write_approval: effectiveWriteApproval,
      },
      mcp_servers: existingMcp,
    };

    const header = [
      '# Hermes Agent config.yaml — managed by Patchbay Easy Mode',
      '# Secrets are cleanly separated into .env (never hardcoded in YAML)',
      '',
    ].join('\n');

    return header + YAML.stringify(merged, { indent: 2 });
  }

  if (harness === 'codex') {
    const blocks: string[] = [];
    const base = existingContent?.trim() ?? '';
    if (base) {
      blocks.push(base);
    } else {
      blocks.push('# OpenAI Codex CLI config.toml — managed by Patchbay');
    }

    for (const mod of mods) {
      const marker = `[mcp_servers.${mod.id}]`;
      if (base.includes(marker)) continue;
      if (mod.mcp.transport === 'http' && mod.mcp.url) {
        blocks.push(`${marker}\nurl = ${JSON.stringify(mod.mcp.url)}`);
      } else {
        blocks.push(
          `${marker}\ncommand = ${JSON.stringify(mod.mcp.command ?? 'npx')}\nargs = ${JSON.stringify(mod.mcp.args ?? [])}`,
        );
      }
    }
    return blocks.join('\n\n') + '\n';
  }

  // JSON-based harnesses: claude-code, cursor, opencode, gemini-cli, generic
  const rootKey = harness === 'opencode' ? 'mcp' : 'mcpServers';
  let jsonObj: Record<string, unknown> = {};
  if (existingContent && existingContent.trim().length > 0) {
    try {
      const parsed = JSON.parse(existingContent);
      if (parsed && typeof parsed === 'object') {
        jsonObj = parsed as Record<string, unknown>;
      }
    } catch {
      jsonObj = {};
    }
  }

  const currentMap =
    jsonObj[rootKey] && typeof jsonObj[rootKey] === 'object'
      ? { ...(jsonObj[rootKey] as Record<string, unknown>) }
      : {};

  for (const mod of mods) {
    if (harness === 'opencode') {
      currentMap[mod.id] =
        mod.mcp.transport === 'http' && mod.mcp.url
          ? { type: 'remote', url: mod.mcp.url, enabled: true }
          : {
              type: 'local',
              command: [mod.mcp.command ?? 'npx', ...(mod.mcp.args ?? [])],
              enabled: true,
            };
    } else {
      currentMap[mod.id] = buildMcpEntry(mod);
    }
  }

  jsonObj[rootKey] = currentMap;
  return JSON.stringify(jsonObj, null, 2) + '\n';
}

export function generateEnvFile(
  harness: HarnessId,
  mods: ModuleManifest[],
  hermesSettings?: HermesSettings,
): string {
  const lines: string[] = [
    '# Patchbay separated secrets (.env) — never commit real keys to git',
  ];

  const added = new Set<string>();

  if (harness === 'hermes') {
    const provider = hermesSettings?.provider ?? 'openrouter';
    if (provider === 'openrouter') {
      added.add('OPENROUTER_API_KEY');
      lines.push('', '# Hermes model provider (OpenRouter)');
      lines.push('OPENROUTER_API_KEY=sk-or-v1-your_key_here');
    } else if (provider === 'anthropic') {
      added.add('ANTHROPIC_API_KEY');
      lines.push('', '# Hermes model provider (Anthropic)');
      lines.push('ANTHROPIC_API_KEY=sk-ant-your_key_here');
    } else if (provider === 'google' || provider === 'gemini') {
      added.add('GEMINI_API_KEY');
      lines.push('', '# Hermes model provider (Google Gemini)');
      lines.push('GEMINI_API_KEY=AIza_your_key_here');
    } else if (provider === 'ollama') {
      lines.push('', '# Hermes local Ollama provider — zero API keys required!');
      lines.push('OLLAMA_HOST=http://127.0.0.1:11434');
    }

    if (hermesSettings?.backend === 'daytona' && !added.has('DAYTONA_API_KEY')) {
      added.add('DAYTONA_API_KEY');
      lines.push('', '# Hermes Daytona remote execution backend');
      lines.push('DAYTONA_API_KEY=dtn_your_key_here');
    }
    if (hermesSettings?.backend === 'modal' && !added.has('MODAL_TOKEN_ID')) {
      added.add('MODAL_TOKEN_ID');
      lines.push('', '# Hermes Modal remote execution backend');
      lines.push('MODAL_TOKEN_ID=ak-your_modal_token_id');
      lines.push('MODAL_TOKEN_SECRET=as-your_modal_token_secret');
    }
  }

  for (const mod of mods) {
    for (const envVar of mod.envVars) {
      if (added.has(envVar.key)) continue;
      added.add(envVar.key);
      lines.push('', `# ${mod.name} — ${envVar.description}`);
      lines.push(`${envVar.key}=${envVar.placeholder ?? 'your_key_here'}`);
    }
  }

  if (lines.length === 1) {
    lines.push('', '# Zero API keys required for this Rig! Everything runs locally.');
  }

  return lines.join('\n') + '\n';
}

export function generateModuleSkillMd(mod: ModuleManifest, harness: HarnessId): string {
  const spec = getHarnessSpec(harness);
  const envSection =
    mod.envVars.length > 0
      ? mod.envVars.map((e) => `- \`${e.key}\`: ${e.description}`).join('\n')
      : '- None required (100% zero-API-key module).';

  return `---
name: ${mod.id}
description: ${mod.tagline}
managed_by: patchbay
source_repo: ${mod.repoUrl}
target_harness: ${spec.id}
---

# ${mod.name}

> ${mod.whatItDoes}

## When to use this skill
- **Slot:** ${mod.slotLabel}
- **Best for:** ${mod.bestFor}
- **Known trade-off:** ${mod.tradeoff}

## Operating instructions
${mod.skillInstructions.map((line, i) => `${i + 1}. ${line}`).join('\n')}

## Environment variables
${envSection}
`;
}

export function generateAgentsPolicyMd(options: {
  agentName: string;
  harness: HarnessId;
  mods: ModuleManifest[];
  guardrails: GuardrailRule[];
  routines: RoutineJob[];
  globalPanicActive?: boolean;
  systemPrompt?: string;
}): string {
  const spec = getHarnessSpec(options.harness);
  const activeGuardrails = options.guardrails.filter((g) => g.enabled);
  const activeRoutines = options.globalPanicActive
    ? []
    : options.routines.filter((r) => r.enabled);

  const guardrailLines =
    activeGuardrails.length > 0
      ? activeGuardrails
          .map(
            (g) =>
              `- **[${g.severity.toUpperCase()}] ${g.name}:** ${g.policyText}`,
          )
          .join('\n')
      : '- No strict guardrails configured yet.';

  const modLines =
    options.mods.length > 0
      ? options.mods
          .map((m) => `- **${m.name}** (\`${m.id}\`, ${m.slotLabel}): ${m.tagline}`)
          .join('\n')
      : '- No external MCP modules mounted.';

  const routineLines = options.globalPanicActive
    ? '- **[GLOBAL PANIC STOP ACTIVE]** All recurring schedules are disabled and persisted as stopped until explicitly unlocked by the operator.'
    : activeRoutines.length > 0
      ? activeRoutines
          .map(
            (r) =>
              `- **${r.name}** (\`${r.cronExpression}\` — ${r.humanSchedule}): ${r.prompt}`,
          )
          .join('\n')
      : '- No active scheduled routines.';

  return `# ${options.agentName} — Agent Operating Policy (AGENTS.md)

> Managed by **Patchbay** for **${spec.name}**.

## Role & Mission
${options.systemPrompt?.trim() || 'Operate accurately, transparently, and respectfully using the mounted open-source capabilities below.'}

## Active Guardrails (Mandatory)
${guardrailLines}

## Mounted Open-Source Capabilities
${modLines}

## Active Scheduled Routines
${routineLines}
`;
}

export function compileRigFiles(options: CompileRigOptions): GeneratedFile[] {
  const spec = getHarnessSpec(options.harness);
  const mods = resolveModules(options.moduleIds, options.customModules);
  const scope = options.scope ?? 'project';
  const configPath = scope === 'global' ? spec.globalConfigPath : spec.projectConfigPath;
  const skillsRoot = scope === 'global' ? spec.globalSkillsDir : spec.projectSkillsDir;
  const envPath =
    scope === 'global' && options.harness === 'hermes' ? '~/.hermes/.env' : spec.envFilePath;

  const files: GeneratedFile[] = [
    {
      path: configPath,
      kind: 'config',
      content: mergeHarnessConfig(
        options.harness,
        mods,
        options.hermesSettings,
        options.existingConfigContent,
        options.guardrails,
      ),
      description: `${spec.name} primary configuration (${spec.configFormat.toUpperCase()})`,
    },
    {
      path: envPath,
      kind: 'env',
      content: generateEnvFile(options.harness, mods, options.hermesSettings),
      description: 'Separated environment variables & API key placeholders',
    },
  ];

  for (const mod of mods) {
    files.push({
      path: `${skillsRoot}/${mod.id}/SKILL.md`,
      kind: 'skill',
      content: generateModuleSkillMd(mod, options.harness),
      description: `Portable agentskills.io skill definition for ${mod.name}`,
    });
  }

  files.push({
    path: 'AGENTS.md',
    kind: 'policy',
    content: generateAgentsPolicyMd({
      agentName: options.agentName ?? `${spec.shortName} Agent`,
      harness: options.harness,
      mods,
      guardrails: options.guardrails ?? [],
      routines: options.routines ?? [],
      globalPanicActive: options.globalPanicActive,
      systemPrompt: options.systemPrompt,
    }),
    description: 'Unified agent instructions, guardrails policy, and routines summary',
  });

  if (options.routines && options.routines.length > 0) {
    const persistedRoutines = options.globalPanicActive
      ? options.routines.map((r) => ({ ...r, enabled: false }))
      : options.routines;
    files.push({
      path:
        scope === 'global' && options.harness === 'hermes'
          ? '~/.hermes/patchbay-routines.json'
          : '.patchbay/routines.json',
      kind: 'routines',
      content: JSON.stringify(
        {
          managedBy: 'patchbay',
          harness: options.harness,
          globalPanicActive: Boolean(options.globalPanicActive),
          routines: persistedRoutines,
        },
        null,
        2,
      ) + '\n',
      description: 'Visual routines & cron schedule manifest (with persisted panic lock)',
    });
  }

  return files;
}

export function buildCliCommand(options: {
  harness: HarnessId;
  moduleIds: string[];
  hermesProfile?: string;
  scope?: 'project' | 'global';
}): string {
  const mods = options.moduleIds.length > 0 ? options.moduleIds.join(' ') : '<module>';
  const parts = ['npx', 'patchbay', 'mount', mods, '--into', options.harness];
  if (options.harness === 'hermes' && options.hermesProfile) {
    parts.push('--profile', options.hermesProfile);
  }
  if (options.scope === 'global') {
    parts.push('--global');
  }
  return parts.join(' ');
}
