import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {
  HarnessIdSchema,
  compileRigFiles,
  getHarnessSpec,
  type GuardrailRule,
  type HarnessId,
  type HermesSettings,
  type ModuleManifest,
  type RoutineJob,
} from '@patchbay/registry';
import {
  assertLocalRequest,
  assertSafeExecutableName,
  assertSafeTargetDir,
} from '@/lib/security';

function resolvePath(filePath: string, baseDir: string): string {
  if (filePath.startsWith('~/')) {
    return path.join(os.homedir(), filePath.slice(2));
  }
  if (path.isAbsolute(filePath)) return filePath;
  return path.join(baseDir, filePath);
}

export async function POST(req: Request) {
  const blocked = assertLocalRequest(req);
  if (blocked) return blocked;

  try {
    const body = (await req.json()) as {
      agentName?: string;
      harness: HarnessId;
      moduleIds: string[];
      customModules?: ModuleManifest[];
      hermesSettings?: HermesSettings;
      guardrails?: GuardrailRule[];
      routines?: RoutineJob[];
      globalPanicActive?: boolean;
      systemPrompt?: string;
      scope?: 'project' | 'global';
      targetDir?: string;
      dryRun?: boolean;
    };

    const harness = HarnessIdSchema.parse(body.harness);
    const scope = body.scope === 'global' ? 'global' : 'project';
    const baseDir =
      body.targetDir && body.targetDir.trim().length > 0
        ? body.targetDir.trim()
        : path.join(process.cwd(), '.patchbay-output');
    assertSafeTargetDir(baseDir);

    for (const cm of body.customModules ?? []) {
      if (cm.mcp?.command) assertSafeExecutableName(cm.mcp.command);
    }

    const spec = getHarnessSpec(harness);
    const configRel = scope === 'global' ? spec.globalConfigPath : spec.projectConfigPath;
    const configAbs = resolvePath(configRel, baseDir);

    let existingConfigContent: string | undefined;
    try {
      existingConfigContent = await fs.readFile(configAbs, 'utf8');
    } catch {
      existingConfigContent = undefined;
    }

    const files = compileRigFiles({
      agentName: body.agentName,
      harness: body.harness,
      moduleIds: body.moduleIds ?? [],
      customModules: body.customModules ?? [],
      hermesSettings: body.hermesSettings,
      guardrails: body.guardrails,
      routines: body.routines,
      globalPanicActive: body.globalPanicActive,
      systemPrompt: body.systemPrompt,
      scope,
      existingConfigContent,
    });

    if (body.dryRun) {
      return NextResponse.json({ ok: true, dryRun: true, baseDir, files, written: [] });
    }

    const written: { path: string; absolutePath: string; backedUpTo?: string }[] = [];

    for (const file of files) {
      const abs = resolvePath(file.path, baseDir);
      await fs.mkdir(path.dirname(abs), { recursive: true });

      let backedUpTo: string | undefined;
      try {
        await fs.access(abs);
        if (file.kind === 'config') {
          const bak = `${abs}.patchbay.bak`;
          await fs.copyFile(abs, bak);
          backedUpTo = bak;
        }
        if (file.kind === 'env') {
          const exampleAbs = `${abs}.patchbay.example`;
          await fs.writeFile(exampleAbs, file.content, 'utf8');
          written.push({ path: `${file.path}.patchbay.example`, absolutePath: exampleAbs });
          continue;
        }
      } catch {
        // File does not exist yet
      }

      await fs.writeFile(abs, file.content, 'utf8');
      written.push({ path: file.path, absolutePath: abs, backedUpTo });
    }

    return NextResponse.json({
      ok: true,
      dryRun: false,
      baseDir,
      written,
      files,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 400 },
    );
  }
}
