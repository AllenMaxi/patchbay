import type { HarnessId, HarnessSpec, HermesProfile, HermesSettings } from './types.js';

export const HARNESSES: HarnessSpec[] = [
  {
    id: 'hermes',
    name: 'Hermes Agent',
    shortName: 'Hermes',
    badge: 'EASY MODE',
    configFormat: 'yaml',
    projectConfigPath: '.hermes/config.yaml',
    globalConfigPath: '~/.hermes/config.yaml',
    projectSkillsDir: '.hermes/skills',
    globalSkillsDir: '~/.hermes/skills',
    envFilePath: '.hermes/.env',
    summary:
      'Open-source autonomous runtime by Nous Research. Patchbay gives it 1-click profiles, visual crons, guardrails, and zero-YAML setup.',
    supportsEasyMode: true,
  },
  {
    id: 'claude-code',
    name: 'Claude Code',
    shortName: 'Claude',
    badge: 'MCP + SKILL',
    configFormat: 'json',
    projectConfigPath: '.mcp.json',
    globalConfigPath: '~/.claude.json',
    projectSkillsDir: '.claude/skills',
    globalSkillsDir: '~/.claude/skills',
    envFilePath: '.env.patchbay.example',
    summary:
      'Anthropic terminal coding harness. Safe non-destructive merge into .mcp.json and .claude/skills/.',
    supportsEasyMode: false,
  },
  {
    id: 'cursor',
    name: 'Cursor IDE',
    shortName: 'Cursor',
    badge: 'MCP + AGENT',
    configFormat: 'json',
    projectConfigPath: '.cursor/mcp.json',
    globalConfigPath: '~/.cursor/mcp.json',
    projectSkillsDir: '.agents/skills',
    globalSkillsDir: '~/.agents/skills',
    envFilePath: '.env.patchbay.example',
    summary:
      'AI-first code editor with native project & global MCP support via .cursor/mcp.json.',
    supportsEasyMode: false,
  },
  {
    id: 'opencode',
    name: 'OpenCode',
    shortName: 'OpenCode',
    badge: 'NATIVE',
    configFormat: 'json',
    projectConfigPath: 'opencode.json',
    globalConfigPath: '~/.config/opencode/opencode.json',
    projectSkillsDir: '.opencode/skills',
    globalSkillsDir: '~/.config/opencode/skills',
    envFilePath: '.env.patchbay.example',
    summary:
      'Open-source terminal coding agent with native "mcp" configuration block and skill directories.',
    supportsEasyMode: false,
  },
  {
    id: 'codex',
    name: 'Codex CLI',
    shortName: 'Codex',
    badge: 'TOML',
    configFormat: 'toml',
    projectConfigPath: '.codex/config.toml',
    globalConfigPath: '~/.codex/config.toml',
    projectSkillsDir: '.agents/skills',
    globalSkillsDir: '~/.agents/skills',
    envFilePath: '.env.patchbay.example',
    summary:
      'OpenAI CLI coding agent using structured [mcp_servers.<id>] TOML blocks and .agents/skills/.',
    supportsEasyMode: false,
  },
  {
    id: 'gemini-cli',
    name: 'Gemini CLI',
    shortName: 'Gemini',
    badge: 'SETTINGS',
    configFormat: 'json',
    projectConfigPath: '.gemini/settings.json',
    globalConfigPath: '~/.gemini/settings.json',
    projectSkillsDir: '.agents/skills',
    globalSkillsDir: '~/.agents/skills',
    envFilePath: '.gemini/.env',
    summary:
      'Google Gemini CLI / Antigravity harness configured cleanly via .gemini/settings.json.',
    supportsEasyMode: false,
  },
  {
    id: 'generic',
    name: 'Agent-Agnostic',
    shortName: 'Generic',
    badge: 'STANDARD',
    configFormat: 'json',
    projectConfigPath: '.patchbay/mcp.json',
    globalConfigPath: '~/.patchbay/mcp.json',
    projectSkillsDir: '.agents/skills',
    globalSkillsDir: '~/.agents/skills',
    envFilePath: '.env.patchbay.example',
    summary:
      'Portable open bundle (AGENTS.md + .agents/skills/ + standard mcp.json) for any custom agent.',
    supportsEasyMode: false,
  },
];

export const HERMES_PROFILES: Record<
  HermesProfile,
  { label: string; tagline: string; settings: HermesSettings }
> = {
  'safe-local': {
    label: 'Safe Local',
    tagline: 'Best for switching from Grok Bot: local execution with skill-edit approval on.',
    settings: {
      profile: 'safe-local',
      provider: 'openrouter',
      model: 'anthropic/claude-sonnet-4',
      backend: 'local',
      cwd: '.',
      timeout: 180,
      memoryCompression: true,
      skillsWriteApproval: true,
    },
  },
  'docker-auto': {
    label: 'Docker Auto',
    tagline: 'Isolated container execution so Hermes can run autonomous workflows safely.',
    settings: {
      profile: 'docker-auto',
      provider: 'openrouter',
      model: 'anthropic/claude-sonnet-4',
      backend: 'docker',
      cwd: '.',
      timeout: 300,
      memoryCompression: true,
      skillsWriteApproval: false,
    },
  },
  'cloud-sandbox': {
    label: 'Cloud Sandbox',
    tagline: 'Elastic remote Daytona sandbox for long-running background routines.',
    settings: {
      profile: 'cloud-sandbox',
      provider: 'openrouter',
      model: 'google/gemini-2.5-pro',
      backend: 'daytona',
      cwd: '.',
      timeout: 600,
      memoryCompression: true,
      skillsWriteApproval: false,
    },
  },
  'local-ollama': {
    label: '100% Local Ollama',
    tagline: 'Zero cloud API costs — runs locally with Qwen/Llama via Ollama.',
    settings: {
      profile: 'local-ollama',
      provider: 'ollama',
      model: 'qwen3:14b',
      backend: 'local',
      cwd: '.',
      timeout: 240,
      memoryCompression: true,
      skillsWriteApproval: true,
    },
  },
};

export function getHarnessSpec(id: HarnessId): HarnessSpec {
  const found = HARNESSES.find((h) => h.id === id);
  if (!found) {
    throw new Error(`Unknown harness id: ${id}`);
  }
  return found;
}
