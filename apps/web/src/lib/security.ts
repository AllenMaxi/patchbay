import path from 'node:path';
import { NextResponse } from 'next/server';

const FORBIDDEN_SYSTEM_PREFIXES = [
  '/etc',
  '/usr',
  '/bin',
  '/sbin',
  '/System',
  '/Library',
  '/var',
  '/private/etc',
  '/private/var',
  'C:\\Windows',
  'C:\\Program Files',
];

/**
 * Ensures local disk & CLI endpoints (/api/local/*) can ONLY execute when running locally
 * on 127.0.0.1 / localhost — never if deployed to a public cloud host (e.g. Vercel).
 */
export function assertLocalRequest(req: Request): NextResponse | null {
  if (process.env.VERCEL === '1' || process.env.PATCHBAY_DISABLE_LOCAL === '1') {
    return NextResponse.json(
      {
        ok: false,
        error:
          'Local filesystem actions are disabled in public cloud demo mode. Run Patchbay Desktop or `npm run dev` locally.',
      },
      { status: 403 },
    );
  }

  const host = (req.headers.get('host') ?? '').toLowerCase();
  const isLocalHost =
    host.startsWith('localhost:') ||
    host === 'localhost' ||
    host.startsWith('127.0.0.1:') ||
    host === '127.0.0.1' ||
    host.startsWith('[::1]:');

  if (!isLocalHost) {
    return NextResponse.json(
      { ok: false, error: 'Local API routes only accept localhost / 127.0.0.1 requests.' },
      { status: 403 },
    );
  }

  return null;
}

/**
 * Prevents path traversal or writing into sensitive OS system directories.
 */
export function assertSafeTargetDir(targetDir: string): void {
  if (targetDir.includes('\0') || targetDir.includes('..')) {
    throw new Error('Invalid target directory path.');
  }
  const normalized = path.resolve(targetDir);
  for (const prefix of FORBIDDEN_SYSTEM_PREFIXES) {
    if (normalized === prefix || normalized.startsWith(`${prefix}${path.sep}`)) {
      throw new Error(`Refusing to write to protected system path: ${prefix}`);
    }
  }
}

/**
 * Prevents SSRF by ensuring Ollama host URLs strictly target localhost / 127.0.0.1.
 */
export function assertLocalOllamaUrl(rawUrl: string): string {
  const parsed = new URL(rawUrl);
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('Invalid Ollama URL protocol.');
  }
  const allowedHosts = new Set(['127.0.0.1', 'localhost', '::1']);
  if (!allowedHosts.has(parsed.hostname.toLowerCase())) {
    throw new Error('Ollama URL must point to localhost or 127.0.0.1 (SSRF protection).');
  }
  return parsed.origin;
}

/**
 * Blocks shell metacharacters in custom MCP command executables.
 */
export function assertSafeExecutableName(cmd: string): void {
  if (!/^[a-zA-Z0-9._/@-]+$/.test(cmd)) {
    throw new Error(`Unsafe executable name rejected: ${cmd}`);
  }
}
