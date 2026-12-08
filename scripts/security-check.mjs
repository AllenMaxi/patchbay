#!/usr/bin/env node
import fs from 'node:fs/promises';
import path from 'node:path';

const ROOT = process.cwd();
const IGNORE_DIRS = new Set([
  'node_modules',
  '.next',
  'dist',
  'release',
  '.git',
  '.patchbay-output',
]);

const SECRET_PATTERNS = [
  { name: 'OpenAI / OpenRouter Key', re: /\bsk-(?:proj-|or-v1-)?[A-Za-z0-9_-]{24,}\b/g },
  { name: 'Anthropic Key', re: /\bsk-ant-[A-Za-z0-9_-]{20,}\b/g },
  { name: 'Google / Gemini API Key', re: /\bAIza[0-9A-Za-z_-]{30,}\b/g },
  { name: 'GitHub Token', re: /\b(?:ghp|gho|github_pat)_[A-Za-z0-9_]{20,}\b/g },
  { name: 'Private Key Block', re: /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/g },
  { name: 'Hardcoded Mac Home Path', re: /\/Users\/[a-zA-Z0-9._-]+\//g },
];

const FORBIDDEN_FILENAMES = new Set(['.env', '.env.local', '.env.production', 'id_rsa', 'id_ed25519']);

const findings = [];

async function walk(dir) {
  const entries = await fs.readdir(dir, { withFileTypes: true });
  for (const entry of entries) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(ROOT, full);

    if (entry.isDirectory()) {
      if (IGNORE_DIRS.has(entry.name)) continue;
      await walk(full);
      continue;
    }

    if (FORBIDDEN_FILENAMES.has(entry.name) || entry.name.endsWith('.patchbay.bak')) {
      findings.push({ file: rel, issue: `Sensitive/local file present: ${entry.name}` });
      continue;
    }

    if (/\.(png|jpg|jpeg|mp4|mov|webm|mp3|wav|ico|icns|woff2?|ttf|lock)$/i.test(entry.name) || entry.name === 'package-lock.json') {
      continue;
    }
    if (rel === 'scripts/security-check.mjs') continue;

    const content = await fs.readFile(full, 'utf8');
    for (const pat of SECRET_PATTERNS) {
      const matches = content.match(pat.re);
      if (matches) {
        // Ignore obvious dummy placeholders in docs/templates
        const real = matches.filter((m) => !/your_key|xxxxx/i.test(m));
        if (real.length > 0) {
          findings.push({ file: rel, issue: `${pat.name} detected (${real[0].slice(0, 12)}...)` });
        }
      }
    }
  }
}

await walk(ROOT);

if (findings.length > 0) {
  console.error('\n[SECURITY AUDIT FAILED] Found sensitive items before open-source publish:\n');
  for (const f of findings) {
    console.error(`  ✗ ${f.file}: ${f.issue}`);
  }
  console.error('');
  process.exit(1);
}

console.log('\n[SECURITY AUDIT PASSED] Zero hardcoded secrets, zero .env files, and zero personal paths found.\n');
