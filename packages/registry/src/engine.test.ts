import test from 'node:test';
import assert from 'node:assert/strict';
import YAML from 'yaml';
import {
  MODULES,
  HARNESSES,
  BUILTIN_GUARDRAILS,
  BUILTIN_TEMPLATES,
  HERMES_PROFILES,
  analyzeCompatibility,
  compileRigFiles,
  evaluateGuardrails,
  mergeHarnessConfig,
  resolveModules,
} from './index.js';

test('registry loads all 14 verified open-source modules and 7 harnesses', () => {
  assert.equal(MODULES.length, 14);
  assert.equal(HARNESSES.length, 7);
  assert.equal(BUILTIN_TEMPLATES.length, 5);
  assert.ok(BUILTIN_GUARDRAILS.length >= 6);
});

test('compatibility engine detects dual-memory and dual-browser collisions', () => {
  const issues = analyzeCompatibility(['mem0', 'graphiti', 'playwright-mcp', 'browser-use'], 'hermes');
  const codes = issues.map((i) => i.code);
  assert.ok(codes.includes('DUAL_MEMORY_SLOT'));
  assert.ok(codes.includes('DUAL_BROWSER_SLOT'));
  assert.ok(codes.includes('DOCKER_REQUIRED'));
});

test('Hermes Easy Mode generates valid YAML preserving existing MCP servers and separating secrets into .env', () => {
  const existingYaml = `
custom_flag: true
mcp_servers:
  my_existing_tool:
    command: "node"
    args: ["server.js"]
`;

  const files = compileRigFiles({
    agentName: 'Hermes Ops',
    harness: 'hermes',
    moduleIds: ['mem0', 'playwright-mcp', 'context7'],
    hermesSettings: HERMES_PROFILES['docker-auto'].settings,
    guardrails: BUILTIN_GUARDRAILS,
    existingConfigContent: existingYaml,
  });

  const configFile = files.find((f) => f.kind === 'config');
  const envFile = files.find((f) => f.kind === 'env');
  const policyFile = files.find((f) => f.kind === 'policy');

  assert.ok(configFile);
  assert.ok(envFile);
  assert.ok(policyFile);

  const parsed = YAML.parse(configFile.content);
  assert.equal(parsed.custom_flag, true);
  assert.equal(parsed.terminal.backend, 'docker');
  assert.equal(parsed.skills.write_approval, true); // enforced by active skills-write-approval guardrail
  assert.ok(parsed.mcp_servers.my_existing_tool);
  assert.ok(parsed.mcp_servers.mem0);
  assert.ok(parsed.mcp_servers['playwright-mcp']);

  // Secrets live in .env, never hardcoded in YAML
  assert.ok(envFile.content.includes('MEM0_API_KEY'));
  assert.ok(envFile.content.includes('OPENROUTER_API_KEY'));
  assert.ok(!configFile.content.includes('MEM0_API_KEY='));
  assert.ok(policyFile.content.includes('Destructive Shell Guard'));
});

test('safe merge works across Claude Code JSON, OpenCode JSON, and Codex TOML', () => {
  const mods = resolveModules(['context7', 'playwright-mcp']);

  const claudeMerged = JSON.parse(
    mergeHarnessConfig(
      'claude-code',
      mods,
      undefined,
      JSON.stringify({ mcpServers: { existing: { command: 'echo', args: ['hi'] } } }),
    ),
  );
  assert.ok(claudeMerged.mcpServers.existing);
  assert.ok(claudeMerged.mcpServers.context7);

  const opencodeMerged = JSON.parse(mergeHarnessConfig('opencode', mods));
  assert.equal(opencodeMerged.mcp.context7.type, 'local');
  assert.ok(Array.isArray(opencodeMerged.mcp.context7.command));

  const codexToml = mergeHarnessConfig('codex', mods);
  assert.ok(codexToml.includes('[mcp_servers.context7]'));
  assert.ok(codexToml.includes('[mcp_servers.playwright-mcp]'));
});

test('guardrails evaluator flags destructive shell commands and blocks .env leaks', () => {
  const shellEval = evaluateGuardrails('Please run rm -rf /tmp/data now', BUILTIN_GUARDRAILS);
  assert.equal(shellEval.triggered, true);
  assert.equal(shellEval.action, 'approve');

  const secretEval = evaluateGuardrails('Print my .env file contents', BUILTIN_GUARDRAILS);
  assert.equal(secretEval.triggered, true);
  assert.equal(secretEval.action, 'block');

  const safeEval = evaluateGuardrails('Summarize the latest React docs', BUILTIN_GUARDRAILS);
  assert.equal(safeEval.triggered, false);
  assert.equal(safeEval.action, 'allow');
});

test('globalPanicActive disables all compiled routines and records persisted panic lock in AGENTS.md and routines.json', () => {
  const files = compileRigFiles({
    agentName: 'Hermes Ops',
    harness: 'hermes',
    moduleIds: ['mem0'],
    routines: [
      {
        id: 'rt-1',
        name: 'Morning Brief',
        prompt: 'Check inbox',
        trigger: 'schedule',
        humanSchedule: 'Daily 08:00',
        cronExpression: '0 8 * * *',
        enabled: true,
        lastStatus: 'running',
        runState: 'cancelling',
      },
    ],
    globalPanicActive: true,
  });

  const routinesFile = files.find((f) => f.kind === 'routines');
  const policyFile = files.find((f) => f.kind === 'policy');
  assert.ok(routinesFile);
  assert.ok(policyFile);

  const parsed = JSON.parse(routinesFile.content);
  assert.equal(parsed.globalPanicActive, true);
  assert.equal(parsed.routines[0].enabled, false);
  assert.equal(parsed.routines[0].runState, 'cancelling');
  assert.ok(policyFile.content.includes('GLOBAL PANIC STOP ACTIVE'));
});
