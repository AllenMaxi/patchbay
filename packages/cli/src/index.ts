#!/usr/bin/env node
import {
  BUILTIN_GUARDRAILS,
  BUILTIN_TEMPLATES,
  HARNESSES,
  HERMES_PROFILES,
  MODULES,
  analyzeCompatibility,
  type HarnessId,
  type HermesProfile,
} from '@patchbay/registry';
import { applyRigToDisk } from './fs-apply.js';
import { runDoctor } from './doctor.js';

function printHelp() {
  console.log(`
PATCHBAY CLI v0.1.0 — Open-source Agent Rig & Hermes Easy Mode

Usage:
  patchbay list                                        List all 14 verified open-source modules
  patchbay templates                                   List 1-click starter templates
  patchbay mount <mod1> [mod2...] --into <harness>     Mount modules + skills + guardrails safely
    Options:
      --into <harness>       hermes | claude-code | cursor | opencode | codex | gemini-cli | generic
      --profile <profile>    Hermes Easy Mode: safe-local | docker-auto | cloud-sandbox | local-ollama
      --global               Write to global harness path (e.g., ~/.hermes/config.yaml)
      --dry-run              Preview files without writing to disk
  patchbay doctor --into <harness> [mod1...]           Run real binary & config smoke tests
`);
}

function getFlag(args: string[], name: string): string | undefined {
  const idx = args.indexOf(name);
  if (idx === -1 || idx + 1 >= args.length) return undefined;
  return args[idx + 1];
}

async function main() {
  const args = process.argv.slice(2);
  const cmd = args[0];

  if (!cmd || cmd === '--help' || cmd === '-h') {
    printHelp();
    return;
  }

  if (cmd === 'list') {
    console.log('\nPATCHBAY // VERIFIED OPEN-SOURCE ARSENAL\n');
    for (const m of MODULES) {
      const keyTag = m.zeroApiKey ? 'ZERO-KEY' : 'API-KEY';
      console.log(`  ${m.id.padEnd(16)} [${m.slotLabel.padEnd(13)}] ★ ${m.starsLabel.padEnd(6)} (${m.runtime}, ${keyTag}) — ${m.tagline}`);
    }
    console.log(`\nHarnesses: ${HARNESSES.map((h) => h.id).join(', ')}\n`);
    return;
  }

  if (cmd === 'templates') {
    console.log('\nPATCHBAY // 1-CLICK STARTER TEMPLATES\n');
    for (const t of BUILTIN_TEMPLATES) {
      console.log(`  ${t.id.padEnd(28)} [${t.harness}] ${t.name}`);
      console.log(`     Modules: ${t.moduleIds.join(', ')}\n`);
    }
    return;
  }

  if (cmd === 'mount') {
    const harness = (getFlag(args, '--into') ?? 'hermes') as HarnessId;
    const profile = (getFlag(args, '--profile') ?? 'safe-local') as HermesProfile;
    const isGlobal = args.includes('--global');
    const dryRun = args.includes('--dry-run');

    const moduleIds: string[] = [];
    for (let i = 1; i < args.length; i++) {
      const a = args[i];
      if (a === '--into' || a === '--profile') {
        i++;
        continue;
      }
      if (a.startsWith('--')) continue;
      moduleIds.push(a);
    }

    if (moduleIds.length === 0) {
      console.error('Error: provide at least one module id. Run `patchbay list` to see available modules.');
      process.exit(1);
    }

    const hermesSettings =
      harness === 'hermes'
        ? (HERMES_PROFILES[profile] ?? HERMES_PROFILES['safe-local']).settings
        : undefined;

    const issues = analyzeCompatibility(moduleIds, harness, hermesSettings);
    for (const issue of issues) {
      console.log(`[${issue.severity.toUpperCase()}] ${issue.message}`);
    }

    const res = await applyRigToDisk({
      harness,
      moduleIds,
      hermesSettings,
      guardrails: BUILTIN_GUARDRAILS,
      scope: isGlobal ? 'global' : 'project',
      baseDir: process.cwd(),
      dryRun,
    });

    if (dryRun) {
      console.log(`\n[DRY RUN] Would generate ${res.files.length} files:`);
      for (const f of res.files) console.log(`  - ${f.path} (${f.description})`);
      return;
    }

    console.log(`\n✓ Mounted ${moduleIds.join(', ')} into ${harness}:`);
    for (const w of res.written) {
      console.log(`  + ${w.path}${w.backedUpTo ? ` (backup: ${w.backedUpTo})` : ''}`);
    }
    return;
  }

  if (cmd === 'doctor') {
    const harness = (getFlag(args, '--into') ?? 'hermes') as HarnessId;
    const isGlobal = args.includes('--global');
    const moduleIds = args.slice(1).filter((a, idx, arr) => {
      if (a.startsWith('--')) return false;
      if (idx > 0 && arr[idx - 1] === '--into') return false;
      return true;
    });

    const report = await runDoctor({
      harness,
      moduleIds,
      baseDir: process.cwd(),
      scope: isGlobal ? 'global' : 'project',
    });

    console.log(`\nPATCHBAY DOCTOR // ${harness.toUpperCase()}\n`);
    for (const c of report.checks) {
      const icon = c.status === 'pass' ? '✓' : c.status === 'warn' ? '!' : '✗';
      console.log(`  [${icon}] ${c.label}: ${c.detail}`);
    }
    console.log(`\nStatus: ${report.ok ? 'HEALTHY' : 'ISSUES FOUND'}\n`);
    if (!report.ok) process.exit(1);
    return;
  }

  console.error(`Unknown command: ${cmd}`);
  printHelp();
  process.exit(1);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
