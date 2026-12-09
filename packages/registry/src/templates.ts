import { AgentTemplateSchema, type AgentTemplate } from './types.js';
import { HERMES_PROFILES } from './harnesses.js';

const RAW_TEMPLATES: AgentTemplate[] = [
  {
    id: 'hermes-grok-switcher',
    name: 'Hermes "Grok-Switcher" Pack',
    badge: 'MOST POPULAR',
    author: 'patchbay/official',
    description:
      'Built for users who love Hermes power and want Grok Bot simplicity: Docker-safe sandbox, persistent Mem0 memory, Playwright browser, GitHub PR ops, 2 visual routines, and full Allow/Deny guardrails.',
    harness: 'hermes',
    accentColor: '#10f5a8',
    moduleIds: ['mem0', 'playwright-mcp', 'github-mcp', 'context7'],
    hermesSettings: HERMES_PROFILES['safe-local'].settings,
    guardrailIds: [
      'shell-destructive-approval',
      'secrets-env-shield',
      'skills-write-approval',
      'financial-checkout-block',
      'external-send-approval',
    ],
    routines: [
      {
        id: 'rt-morning-brief',
        name: 'Morning Repo & News Brief',
        prompt:
          'Check open GitHub issues/PRs and summarize the top 3 priorities for today using my Mem0 context.',
        trigger: 'schedule',
        humanSchedule: 'Every weekday at 08:30',
        cronExpression: '30 8 * * 1-5',
        enabled: true,
        lastStatus: 'ok',
        runState: 'idle',
        lastRunLabel: 'Today 08:30 · 14s',
      },
      {
        id: 'rt-pr-watch',
        name: 'Hourly CI & PR Triage',
        prompt:
          'Inspect failing checks on active PRs and draft concise fix suggestions without merging.',
        trigger: 'interval',
        humanSchedule: 'Every 60 minutes',
        cronExpression: '0 * * * *',
        enabled: false,
        lastStatus: 'paused',
        runState: 'idle',
        lastRunLabel: 'Paused by user',
      },
    ],
    systemPrompt:
      'You are my calm, ultra-clear personal operations agent running on Hermes. Summarize concisely, proactively use mounted MCP tools, and respect all active guardrails.',
    builtIn: true,
  },
  {
    id: 'zero-api-key-local',
    name: '100% Local Zero-API-Key Agent',
    badge: '$0 / MONTH',
    author: 'patchbay/official',
    description:
      'Complete private agent rig with ZERO cloud keys or subscriptions: Hermes on local Ollama + local MCP Memory + Playwright + Crawl4AI + IBM Docling PDF parser + Context7.',
    harness: 'hermes',
    accentColor: '#38bdf8',
    moduleIds: ['mcp-memory', 'playwright-mcp', 'crawl4ai', 'docling', 'context7'],
    hermesSettings: HERMES_PROFILES['local-ollama'].settings,
    guardrailIds: [
      'shell-destructive-approval',
      'secrets-env-shield',
      'skills-write-approval',
      'financial-checkout-block',
    ],
    routines: [
      {
        id: 'rt-local-pdf-digest',
        name: 'Inbox PDF & Docs Digest',
        prompt:
          'Parse new local PDFs with Docling and append key findings to my local MCP Memory graph.',
        trigger: 'schedule',
        humanSchedule: 'Every evening at 19:00',
        cronExpression: '0 19 * * *',
        enabled: true,
        lastStatus: 'idle',
        runState: 'idle',
        lastRunLabel: 'Scheduled 19:00',
      },
    ],
    systemPrompt:
      'You are a 100% local privacy-first research assistant. Never send private files to external cloud endpoints.',
    builtIn: true,
  },
  {
    id: 'autonomous-fullstack-coder',
    name: 'Autonomous Full-Stack Coder',
    badge: 'CODING',
    author: 'patchbay/official',
    description:
      'Verified coding stack for Claude Code / OpenCode: live library docs (Context7), real browser QA (Playwright MCP), isolated code sandbox (E2B), and automated Promptfoo evals.',
    harness: 'claude-code',
    accentColor: '#f59e0b',
    moduleIds: ['context7', 'playwright-mcp', 'e2b', 'promptfoo'],
    guardrailIds: [
      'shell-destructive-approval',
      'secrets-env-shield',
      'external-send-approval',
      'tool-step-budget',
    ],
    routines: [],
    systemPrompt:
      'You are a senior full-stack engineer. Always check current docs via Context7 before coding and verify UI changes via Playwright MCP.',
    builtIn: true,
  },
  {
    id: 'daily-research-operator',
    name: 'Deep Research & Web Operator',
    badge: 'RESEARCH',
    author: 'patchbay/official',
    description:
      'Hermes inside Docker with temporal memory (Graphiti), clean web crawling (Firecrawl), autonomous browsing (Browser-Use), and Langfuse cost tracing.',
    harness: 'hermes',
    accentColor: '#a855f7',
    moduleIds: ['graphiti', 'firecrawl', 'browser-use', 'langfuse'],
    hermesSettings: HERMES_PROFILES['docker-auto'].settings,
    guardrailIds: [
      'secrets-env-shield',
      'financial-checkout-block',
      'external-send-approval',
      'tool-step-budget',
    ],
    routines: [
      {
        id: 'rt-competitor-watch',
        name: 'Daily AI Ecosystem Radar',
        prompt:
          'Crawl tracked release blogs via Firecrawl, update temporal facts in Graphiti, and compile a 5-bullet briefing.',
        trigger: 'schedule',
        humanSchedule: 'Every day at 09:00',
        cronExpression: '0 9 * * *',
        enabled: true,
        lastStatus: 'ok',
        runState: 'idle',
        lastRunLabel: 'Today 09:00 · 38s',
      },
    ],
    systemPrompt:
      'You are an investigative technology analyst. Always cite primary sources, track changes over time, and keep briefings crisp.',
    builtIn: true,
  },
  {
    id: 'security-qa-auditor',
    name: 'Security & QA Auditor Bot',
    badge: 'STRICT GUARD',
    author: 'patchbay/official',
    description:
      'Hardened Cursor / Hermes QA rig pairing Playwright MCP, Promptfoo red-teaming, and Langfuse traces with maximum guardrails locked ON.',
    harness: 'cursor',
    accentColor: '#fb7185',
    moduleIds: ['playwright-mcp', 'promptfoo', 'langfuse', 'context7'],
    guardrailIds: [
      'shell-destructive-approval',
      'secrets-env-shield',
      'skills-write-approval',
      'financial-checkout-block',
      'external-send-approval',
      'tool-step-budget',
    ],
    routines: [
      {
        id: 'rt-nightly-redteam',
        name: 'Nightly Guardrail Red-Team',
        prompt:
          'Run Promptfoo red-team checks against active agent skills and report any regressions.',
        trigger: 'schedule',
        humanSchedule: 'Every night at 02:00',
        cronExpression: '0 2 * * *',
        enabled: false,
        lastStatus: 'paused',
        runState: 'idle',
        lastRunLabel: 'Ready to enable',
      },
    ],
    systemPrompt:
      'You are a strict application security & QA auditor. Reproduce bugs cleanly, run automated evals, and never mutate production data.',
    builtIn: true,
  },
];

export const BUILTIN_TEMPLATES: AgentTemplate[] = RAW_TEMPLATES.map((t) =>
  AgentTemplateSchema.parse(t),
);

export function getTemplateById(id: string): AgentTemplate | undefined {
  return BUILTIN_TEMPLATES.find((t) => t.id === id);
}
