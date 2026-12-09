'use client';

import type { PanicState } from '@patchbay/registry';
import {
  CalendarOff,
  CheckCircle2,
  Loader2,
  Lock,
  LockOpen,
  ShieldAlert,
} from 'lucide-react';

export function PanicStopBanner({
  panicState,
  persistedOnDisk,
  onMarkRunStopped,
  onUnlockPanic,
}: {
  panicState: PanicState;
  persistedOnDisk: boolean;
  onMarkRunStopped: (agentId: string, routineId: string) => void;
  onUnlockPanic: () => void;
}) {
  if (!panicState.active) return null;

  const activeInFlight = panicState.inFlightRuns.filter(
    (r) => r.runState === 'cancelling' || r.runState === 'finishing' || r.runState === 'running',
  );
  const settledRuns = panicState.inFlightRuns.filter(
    (r) => r.runState === 'cancelled' || r.runState === 'finished',
  );

  return (
    <div
      className="mx-4 mt-3 rounded-xl border p-3.5 text-xs space-y-3 shrink-0"
      style={{
        background: 'rgba(251, 113, 133, 0.08)',
        borderColor: 'var(--pb-danger)',
      }}
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 font-mono">
          <ShieldAlert className="w-4 h-4 shrink-0" style={{ color: 'var(--pb-danger)' }} />
          <span className="font-bold" style={{ color: 'var(--pb-danger)' }}>
            GLOBAL PANIC STOP ACTIVE
          </span>
          <span
            className="px-2 py-0.5 rounded-full border text-[11px] flex items-center gap-1"
            style={{
              borderColor: 'var(--pb-border)',
              background: 'var(--pb-panel)',
              color: 'var(--pb-text)',
            }}
          >
            <Lock className="w-3 h-3" style={{ color: 'var(--pb-accent)' }} />
            {persistedOnDisk
              ? 'Persisted to .patchbay/panic-state.json (survives restarts)'
              : 'Persisted locally (survives restarts)'}
          </span>
        </div>

        <button
          onClick={onUnlockPanic}
          className="px-3 py-1.5 rounded-lg border font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer transition hover:opacity-90"
          style={{
            background: 'var(--pb-panel)',
            borderColor: 'var(--pb-accent)',
            color: 'var(--pb-accent)',
          }}
        >
          <LockOpen className="w-3.5 h-3.5" />
          Unlock Panic Lock
        </button>
      </div>

      {/* Separate Split Status: 1) Disabled Schedules vs 2) In-Flight Runs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 font-mono">
        {/* Column 1: Disabled Schedules */}
        <div
          className="p-2.5 rounded-lg border space-y-1.5"
          style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold flex items-center gap-1.5" style={{ color: 'var(--pb-text)' }}>
              <CalendarOff className="w-3.5 h-3.5" style={{ color: 'var(--pb-danger)' }} />
              SCHEDULES DISABLED ({panicState.disabledSchedules.length})
            </span>
            <span style={{ color: 'var(--pb-muted)' }}>Won&apos;t re-fire on restart</span>
          </div>

          {panicState.disabledSchedules.length === 0 ? (
            <div className="text-[11px]" style={{ color: 'var(--pb-muted)' }}>
              No recurring schedules were armed — new schedules are blocked until unlocked.
            </div>
          ) : (
            <div className="space-y-1 max-h-24 overflow-y-auto pb-scroll">
              {panicState.disabledSchedules.map((s) => (
                <div
                  key={`${s.agentId}-${s.routineId}`}
                  className="px-2 py-1 rounded border flex items-center justify-between gap-2 text-[11px]"
                  style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
                >
                  <span className="truncate">
                    <strong>{s.routineName}</strong>{' '}
                    <span style={{ color: 'var(--pb-muted)' }}>({s.agentName})</span>
                  </span>
                  <span className="shrink-0" style={{ color: 'var(--pb-danger)' }}>
                    DISABLED
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Column 2: In-Flight Runs (Cancelling / Finishing vs Settled) */}
        <div
          className="p-2.5 rounded-lg border space-y-1.5"
          style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
        >
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold flex items-center gap-1.5" style={{ color: 'var(--pb-text)' }}>
              {activeInFlight.length > 0 ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" style={{ color: 'var(--pb-warn)' }} />
              ) : (
                <CheckCircle2 className="w-3.5 h-3.5" style={{ color: 'var(--pb-accent)' }} />
              )}
              IN-FLIGHT RUNS ({activeInFlight.length} active · {settledRuns.length} settled)
            </span>
            <span style={{ color: 'var(--pb-muted)' }}>Live execution state</span>
          </div>

          {panicState.inFlightRuns.length === 0 ? (
            <div className="text-[11px]" style={{ color: 'var(--pb-accent)' }}>
              ✓ 0 runs in flight — all agents are idle.
            </div>
          ) : (
            <div className="space-y-1 max-h-24 overflow-y-auto pb-scroll">
              {panicState.inFlightRuns.map((r) => {
                const stillRunning =
                  r.runState === 'cancelling' ||
                  r.runState === 'finishing' ||
                  r.runState === 'running';
                return (
                  <div
                    key={`${r.agentId}-${r.routineId}`}
                    className="px-2 py-1 rounded border flex items-center justify-between gap-2 text-[11px]"
                    style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
                  >
                    <span className="truncate">
                      <strong>{r.routineName}</strong>{' '}
                      <span style={{ color: 'var(--pb-muted)' }}>({r.agentName})</span>
                    </span>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span
                        className="uppercase font-bold"
                        style={{
                          color: stillRunning ? 'var(--pb-warn)' : 'var(--pb-accent)',
                        }}
                      >
                        {r.runState}
                      </span>
                      {stillRunning && (
                        <button
                          onClick={() => onMarkRunStopped(r.agentId, r.routineId)}
                          className="px-1.5 py-0.5 rounded border cursor-pointer"
                          style={{
                            borderColor: 'var(--pb-border)',
                            color: 'var(--pb-text)',
                            background: 'var(--pb-panel)',
                          }}
                        >
                          Force Stop
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
