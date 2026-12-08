import {
  BUILTIN_GUARDRAILS,
  BUILTIN_TEMPLATES,
  HERMES_PROFILES,
  type AgentTemplate,
  type GuardrailRule,
  type HarnessId,
  type HermesSettings,
  type ModuleManifest,
  type RoutineJob,
} from '@patchbay/registry';

export interface ApprovalPayload {
  id: string;
  commandPreview: string;
  reason: string;
  ruleIds: string[];
  decision?: 'allow-once' | 'always-allow' | 'deny';
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant' | 'system';
  content: string;
  timestamp: string;
  engine?: string;
  usedTools?: string[];
  blocked?: boolean;
  approval?: ApprovalPayload;
}

export type BotAvatarKey = 'hermes' | 'owl' | 'sentinel' | 'ghost' | 'shield' | 'orb';

export interface PatchbayAgent {
  id: string;
  name: string;
  handle: string;
  role: string;
  color: string;
  avatar?: BotAvatarKey;
  harness: HarnessId;
  status: 'online' | 'running' | 'paused';
  moduleIds: string[];
  customModules?: ModuleManifest[];
  hermesSettings: HermesSettings;
  guardrails: GuardrailRule[];
  routines: RoutineJob[];
  systemPrompt: string;
  messages: ChatMessage[];
}

export interface ProviderConfig {
  mode: 'demo' | 'hermes-cli' | 'gemini' | 'openrouter' | 'openai' | 'ollama';
  apiKey: string;
  model: string;
  ollamaUrl: string;
}

export interface MachineScanResult {
  ok: boolean;
  platform: string;
  binaries: Record<string, { installed: boolean; path?: string }>;
  hermesLocal: {
    configFound: boolean;
    configPath: string;
    mcpServers: string[];
    skills: string[];
    memories: string[];
    backend: string | null;
    provider?: string | null;
    model: string | null;
    compressionEnabled?: boolean | null;
    skillsWriteApproval?: boolean | null;
  };
}

export function buildAgentFromTemplate(
  tpl: AgentTemplate,
  overrides?: Partial<PatchbayAgent>,
): PatchbayAgent {
  const guardrails: GuardrailRule[] = BUILTIN_GUARDRAILS.map((g) => ({
    ...g,
    enabled: tpl.guardrailIds.includes(g.id),
  }));
  if (tpl.customGuardrails) {
    guardrails.push(...tpl.customGuardrails);
  }

  const slug = tpl.name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 18);

  return {
    id: `agent-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    name: tpl.name.replace(/\s*Pack$/i, ''),
    handle: `@${slug}`,
    role: tpl.badge,
    color: tpl.accentColor,
    harness: tpl.harness,
    status: 'online',
    moduleIds: [...tpl.moduleIds],
    hermesSettings: tpl.hermesSettings
      ? { ...tpl.hermesSettings }
      : { ...HERMES_PROFILES['safe-local'].settings },
    guardrails,
    routines: tpl.routines.map((r) => ({ ...r })),
    systemPrompt: tpl.systemPrompt,
    messages: [
      {
        id: `msg-welcome-${Date.now()}`,
        role: 'assistant',
        timestamp: 'Just now',
        engine: 'patchbay-ready',
        content: `**${tpl.name}** is online on **${tpl.harness.toUpperCase()}** with **${tpl.moduleIds.length} verified open-source modules** mounted.\n\nGive me an instruction below — or try \`run rm -rf /tmp/test\` to see your active Guardrail **Allow / Deny** card in action.`,
      },
    ],
    ...overrides,
  };
}

export function createInitialFleet(): PatchbayAgent[] {
  const hermesSwitcher = BUILTIN_TEMPLATES[0];
  const localZeroKey = BUILTIN_TEMPLATES[1];
  const fullStackCoder = BUILTIN_TEMPLATES[2];

  return [
    buildAgentFromTemplate(hermesSwitcher, {
      id: 'agent-hermes-ops',
      name: 'Hermes Ops',
      handle: '@hermes-ops',
      role: 'HERMES EASY',
      avatar: 'hermes',
    }),
    buildAgentFromTemplate(localZeroKey, {
      id: 'agent-local-private',
      name: 'Local Private',
      handle: '@local-zero-key',
      role: '$0 OLLAMA',
      avatar: 'owl',
    }),
    buildAgentFromTemplate(fullStackCoder, {
      id: 'agent-code-pilot',
      name: 'Code Pilot',
      handle: '@code-pilot',
      role: 'CLAUDE CODE',
      avatar: 'sentinel',
    }),
  ];
}
