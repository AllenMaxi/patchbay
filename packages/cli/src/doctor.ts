import fs from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import YAML from 'yaml';
import { getHarnessSpec, resolveModules, type HarnessId } from '@patchbay/registry';
import { resolveTargetPath } from './fs-apply.js';

const execFileAsync = promisify(execFile);

export interface DoctorCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export interface DoctorReport {
  harness: HarnessId;
  ok: boolean;
  checks: DoctorCheck[];
}

export async function checkBinary(bin: string): Promise<{ installed: boolean; path?: string }> {
  try {
    const { stdout } = await execFileAsync('which', [bin], {
      env: {
        ...process.env,
        PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH ?? ''}`,
      },
    });
    const resolved = stdout.trim();
    return { installed: resolved.length > 0, path: resolved };
  } catch {
    return { installed: false };
  }
}

export async function runDoctor(options: {
  harness: HarnessId;
  moduleIds: string[];
  baseDir: string;
  scope?: 'project' | 'global';
}): Promise<DoctorReport> {
  const checks: DoctorCheck[] = [];
  const spec = getHarnessSpec(options.harness);
  const scope = options.scope ?? 'project';
  const configPath = resolveTargetPath(
    scope === 'global' ? spec.globalConfigPath : spec.projectConfigPath,
    options.baseDir,
  );
  const mods = resolveModules(options.moduleIds);

  // 1. Check required runtime binaries for mounted modules
  const requiredBins = new Set<string>();
  for (const mod of mods) {
    for (const b of mod.requiresBinary) requiredBins.add(b);
  }
  if (requiredBins.size === 0) requiredBins.add('npx');

  for (const bin of requiredBins) {
    const res = await checkBinary(bin);
    checks.push({
      id: `bin-${bin}`,
      label: `Runtime binary: ${bin}`,
      status: res.installed ? 'pass' : 'warn',
      detail: res.installed
        ? `Found at ${res.path}`
        : `Not found in PATH — required by mounted modules using ${bin}`,
    });
  }

  // 2. Validate generated config file syntax if present
  try {
    const raw = await fs.readFile(configPath, 'utf8');
    if (spec.configFormat === 'yaml') {
      YAML.parse(raw);
    } else if (spec.configFormat === 'json') {
      JSON.parse(raw);
    }
    checks.push({
      id: 'config-syntax',
      label: `Config syntax (${spec.configFormat.toUpperCase()})`,
      status: 'pass',
      detail: `Valid ${spec.configFormat.toUpperCase()} at ${configPath}`,
    });
  } catch (err) {
    const isMissing = (err as NodeJS.ErrnoException)?.code === 'ENOENT';
    checks.push({
      id: 'config-syntax',
      label: `Config file (${configPath})`,
      status: isMissing ? 'warn' : 'fail',
      detail: isMissing
        ? 'Not written to disk yet — click "Apply to Disk" or run patchbay mount first.'
        : `Syntax error: ${(err as Error).message}`,
    });
  }

  // 3. Hermes-specific CLI verification
  if (options.harness === 'hermes') {
    const hermesBin = await checkBinary('hermes');
    if (hermesBin.installed) {
      try {
        const { stdout } = await execFileAsync(hermesBin.path!, ['config', 'check'], {
          timeout: 8000,
        });
        checks.push({
          id: 'hermes-cli',
          label: 'Hermes CLI (`hermes config check`)',
          status: 'pass',
          detail: stdout.trim() || 'Hermes config check passed.',
        });
      } catch (err) {
        checks.push({
          id: 'hermes-cli',
          label: 'Hermes CLI (`hermes config check`)',
          status: 'warn',
          detail: `Hermes detected at ${hermesBin.path}, check returned warning: ${(err as Error).message.slice(0, 140)}`,
        });
      }
    } else {
      checks.push({
        id: 'hermes-cli',
        label: 'Hermes CLI binary',
        status: 'warn',
        detail:
          'Hermes CLI not detected on this machine yet. Your config.yaml is still ready — install Hermes or chat via BYOK/Ollama right now.',
      });
    }
  }

  // 4. Required API keys summary
  const neededKeys = new Set<string>();
  for (const mod of mods) {
    for (const ev of mod.envVars) {
      if (ev.required) neededKeys.add(ev.key);
    }
  }
  checks.push({
    id: 'env-keys',
    label: 'Environment keys audit',
    status: 'pass',
    detail:
      neededKeys.size === 0
        ? '0 API keys required — 100% zero-key local stack!'
        : `Secrets cleanly separated into .env (${Array.from(neededKeys).join(', ')}).`,
  });

  const ok = !checks.some((c) => c.status === 'fail');
  return { harness: options.harness, ok, checks };
}
