import fs from 'node:fs/promises';
import path from 'node:path';
import os from 'node:os';
import {
  compileRigFiles,
  getHarnessSpec,
  type CompileRigOptions,
  type GeneratedFile,
} from '@patchbay/registry';

export interface ApplyRigResult {
  written: { path: string; absolutePath: string; backedUpTo?: string }[];
  files: GeneratedFile[];
  dryRun: boolean;
}

export function resolveTargetPath(filePath: string, baseDir: string): string {
  if (filePath.startsWith('~/')) {
    return path.join(os.homedir(), filePath.slice(2));
  }
  if (path.isAbsolute(filePath)) {
    return filePath;
  }
  return path.join(baseDir, filePath);
}

export async function applyRigToDisk(
  options: CompileRigOptions & { baseDir: string; dryRun?: boolean },
): Promise<ApplyRigResult> {
  const spec = getHarnessSpec(options.harness);
  const scope = options.scope ?? 'project';
  const configRel = scope === 'global' ? spec.globalConfigPath : spec.projectConfigPath;
  const configAbs = resolveTargetPath(configRel, options.baseDir);

  let existingConfigContent = options.existingConfigContent;
  if (existingConfigContent === undefined) {
    try {
      existingConfigContent = await fs.readFile(configAbs, 'utf8');
    } catch {
      existingConfigContent = undefined;
    }
  }

  const files = compileRigFiles({
    ...options,
    existingConfigContent,
  });

  if (options.dryRun) {
    return { written: [], files, dryRun: true };
  }

  const written: ApplyRigResult['written'] = [];

  for (const file of files) {
    const abs = resolveTargetPath(file.path, options.baseDir);
    await fs.mkdir(path.dirname(abs), { recursive: true });

    let backedUpTo: string | undefined;
    try {
      await fs.access(abs);
      if (file.kind === 'config') {
        const backupPath = `${abs}.patchbay.bak`;
        await fs.copyFile(abs, backupPath);
        backedUpTo = backupPath;
      }
    } catch {
      // File doesn't exist yet — fresh write
    }

    // Never overwrite an existing .env file with placeholder secrets if user already populated it
    if (file.kind === 'env') {
      try {
        await fs.access(abs);
        const exampleAbs = `${abs}.patchbay.example`;
        await fs.writeFile(exampleAbs, file.content, 'utf8');
        written.push({ path: `${file.path}.patchbay.example`, absolutePath: exampleAbs });
        continue;
      } catch {
        // Fresh .env write is safe
      }
    }

    await fs.writeFile(abs, file.content, 'utf8');
    written.push({ path: file.path, absolutePath: abs, backedUpTo });
  }

  return { written, files, dryRun: false };
}
