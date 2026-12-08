import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import YAML from 'yaml';
import { assertLocalRequest } from '@/lib/security';

const execFileAsync = promisify(execFile);

async function probeBinary(bin: string): Promise<{ installed: boolean; path?: string }> {
  try {
    const { stdout } = await execFileAsync('which', [bin], {
      env: {
        ...process.env,
        PATH: `/opt/homebrew/bin:/usr/local/bin:${os.homedir()}/.local/bin:${os.homedir()}/.cargo/bin:${process.env.PATH ?? ''}`,
      },
      timeout: 3000,
    });
    const resolved = stdout.trim();
    return { installed: resolved.length > 0, path: resolved };
  } catch {
    return { installed: false };
  }
}

export async function GET(req: Request) {
  const blocked = assertLocalRequest(req);
  if (blocked) return blocked;

  const home = os.homedir();
  const [hermes, npx, uvx, docker, ollama, claude] = await Promise.all([
    probeBinary('hermes'),
    probeBinary('npx'),
    probeBinary('uvx'),
    probeBinary('docker'),
    probeBinary('ollama'),
    probeBinary('claude'),
  ]);

  const hermesConfigPath = path.join(home, '.hermes', 'config.yaml');
  const hermesSkillsDir = path.join(home, '.hermes', 'skills');
  const hermesMemDir = path.join(home, '.hermes', 'memories');

  let hermesConfigFound = false;
  let detectedMcpServers: string[] = [];
  let detectedBackend: string | null = null;
  let detectedModel: string | null = null;
  let detectedProvider: string | null = null;
  let detectedCompression: boolean | null = null;
  let detectedWriteApproval: boolean | null = null;

  try {
    const raw = await fs.readFile(hermesConfigPath, 'utf8');
    hermesConfigFound = true;
    const parsed = YAML.parse(raw) as Record<string, unknown> | null;
    if (parsed && typeof parsed === 'object') {
      if (parsed.mcp_servers && typeof parsed.mcp_servers === 'object') {
        detectedMcpServers = Object.keys(parsed.mcp_servers as Record<string, unknown>);
      }
      const terminal = parsed.terminal as Record<string, unknown> | undefined;
      if (terminal?.backend) detectedBackend = String(terminal.backend);
      const model = parsed.model as Record<string, unknown> | undefined;
      if (model?.default) detectedModel = String(model.default);
      if (model?.provider) detectedProvider = String(model.provider);
      const memory = parsed.memory as Record<string, unknown> | undefined;
      if (typeof memory?.compression_enabled === 'boolean') {
        detectedCompression = memory.compression_enabled;
      }
      const skills = parsed.skills as Record<string, unknown> | undefined;
      if (typeof skills?.write_approval === 'boolean') {
        detectedWriteApproval = skills.write_approval;
      }
    }
  } catch {
    // ~/.hermes/config.yaml not present yet
  }

  let detectedSkills: string[] = [];
  try {
    const entries = await fs.readdir(hermesSkillsDir, { withFileTypes: true });
    detectedSkills = entries.filter((e) => e.isDirectory()).map((e) => e.name);
  } catch {
    // No ~/.hermes/skills yet
  }

  let detectedMemories: string[] = [];
  try {
    const entries = await fs.readdir(hermesMemDir);
    detectedMemories = entries.filter((n) => n.endsWith('.md'));
  } catch {
    // No ~/.hermes/memories yet
  }

  return NextResponse.json({
    ok: true,
    platform: os.platform(),
    binaries: { hermes, npx, uvx, docker, ollama, claude },
    hermesLocal: {
      configFound: hermesConfigFound,
      configPath: '~/.hermes/config.yaml',
      mcpServers: detectedMcpServers,
      skills: detectedSkills,
      memories: detectedMemories,
      backend: detectedBackend,
      provider: detectedProvider,
      model: detectedModel,
      compressionEnabled: detectedCompression,
      skillsWriteApproval: detectedWriteApproval,
    },
  });
}
