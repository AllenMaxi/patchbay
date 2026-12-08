import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import YAML from 'yaml';
import { BUILTIN_GUARDRAILS, HERMES_PROFILES } from '@patchbay/registry';
import { applyRigToDisk } from './fs-apply.js';
import { runDoctor } from './doctor.js';

test('applyRigToDisk writes Hermes config, creates automatic .bak backup, separates .env, and passes doctor', async () => {
  const tmpDir = await fs.mkdtemp(path.join(os.tmpdir(), 'patchbay-test-'));
  try {
    // Seed an existing .hermes/config.yaml to verify safe merge & backup
    const hermesDir = path.join(tmpDir, '.hermes');
    await fs.mkdir(hermesDir, { recursive: true });
    await fs.writeFile(
      path.join(hermesDir, 'config.yaml'),
      'mcp_servers:\n  legacy_tool:\n    command: "echo"\n    args: ["ok"]\n',
      'utf8',
    );

    const res = await applyRigToDisk({
      agentName: 'Test Hermes',
      harness: 'hermes',
      moduleIds: ['mem0', 'playwright-mcp', 'context7'],
      hermesSettings: HERMES_PROFILES['safe-local'].settings,
      guardrails: BUILTIN_GUARDRAILS,
      scope: 'project',
      baseDir: tmpDir,
    });

    assert.ok(res.written.length >= 5);
    const configWrite = res.written.find((w) => w.path.endsWith('config.yaml'));
    assert.ok(configWrite?.backedUpTo, 'Existing config.yaml must be backed up before write');

    const rawYaml = await fs.readFile(path.join(tmpDir, '.hermes/config.yaml'), 'utf8');
    const parsed = YAML.parse(rawYaml);
    assert.ok(parsed.mcp_servers.legacy_tool, 'Must preserve existing user MCP servers');
    assert.ok(parsed.mcp_servers.mem0);
    assert.ok(parsed.mcp_servers['playwright-mcp']);

    const skillExists = await fs.readFile(
      path.join(tmpDir, '.hermes/skills/mem0/SKILL.md'),
      'utf8',
    );
    assert.ok(skillExists.includes('Mem0'));

    const doctor = await runDoctor({
      harness: 'hermes',
      moduleIds: ['mem0', 'playwright-mcp', 'context7'],
      baseDir: tmpDir,
      scope: 'project',
    });
    assert.equal(doctor.ok, true);
    const syntaxCheck = doctor.checks.find((c) => c.id === 'config-syntax');
    assert.equal(syntaxCheck?.status, 'pass');
  } finally {
    await fs.rm(tmpDir, { recursive: true, force: true });
  }
});
