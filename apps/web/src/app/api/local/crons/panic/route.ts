import { NextResponse } from 'next/server';
import fs from 'node:fs/promises';
import path from 'node:path';
import { PanicStateSchema, type PanicState } from '@patchbay/registry';
import { assertLocalRequest } from '@/lib/security';

const EMPTY_PANIC_STATE: PanicState = {
  active: false,
  triggeredAt: null,
  disabledSchedules: [],
  inFlightRuns: [],
};

function getPanicFilePath(): string {
  return path.join(process.cwd(), '.patchbay', 'panic-state.json');
}

export async function GET(req: Request) {
  const blocked = assertLocalRequest(req);
  if (blocked) return blocked;

  const filePath = getPanicFilePath();
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    const parsed = PanicStateSchema.parse(JSON.parse(raw));
    return NextResponse.json({ ok: true, persistedOnDisk: true, state: parsed });
  } catch {
    return NextResponse.json({ ok: true, persistedOnDisk: false, state: EMPTY_PANIC_STATE });
  }
}

export async function POST(req: Request) {
  const blocked = assertLocalRequest(req);
  if (blocked) return blocked;

  try {
    const body = await req.json();
    const state = PanicStateSchema.parse(body);
    const filePath = getPanicFilePath();
    await fs.mkdir(path.dirname(filePath), { recursive: true });

    // Atomic write via temp file + rename so app restarts never see corrupted state
    const tmpPath = `${filePath}.tmp`;
    await fs.writeFile(tmpPath, JSON.stringify(state, null, 2) + '\n', 'utf8');
    await fs.rename(tmpPath, filePath);

    return NextResponse.json({ ok: true, persistedOnDisk: true, state });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: (err as Error).message },
      { status: 400 },
    );
  }
}
