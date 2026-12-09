'use client';

import { useState } from 'react';
import type { GuardrailRule, GuardrailSeverity, RoutineJob } from '@patchbay/registry';
import {
  Clock,
  Pause,
  Play,
  Plus,
  PowerOff,
  Shield,
  Trash2,
} from 'lucide-react';

const HUMAN_SCHEDULES = [
  { label: 'Every weekday at 08:30', cron: '30 8 * * 1-5' },
  { label: 'Every morning at 09:00', cron: '0 9 * * *' },
  { label: 'Every 30 minutes', cron: '*/30 * * * *' },
  { label: 'Every hour', cron: '0 * * * *' },
  { label: 'Every night at 02:00', cron: '0 2 * * *' },
];

export function GuardrailsAndRoutines({
  guardrails,
  routines,
  globalPanicActive = false,
  onChangeGuardrails,
  onChangeRoutines,
  onRunRoutineNow,
  onGlobalPanicStop,
}: {
  guardrails: GuardrailRule[];
  routines: RoutineJob[];
  globalPanicActive?: boolean;
  onChangeGuardrails: (next: GuardrailRule[]) => void;
  onChangeRoutines: (next: RoutineJob[]) => void;
  onRunRoutineNow: (routine: RoutineJob) => void;
  onGlobalPanicStop?: () => void;
}) {
  const [subTab, setSubTab] = useState<'guardrails' | 'routines'>('guardrails');

  // Custom Guardrail Form
  const [newRuleName, setNewRuleName] = useState('');
  const [newRulePattern, setNewRulePattern] = useState('');
  const [newRulePolicy, setNewRulePolicy] = useState('');
  const [newRuleSeverity, setNewRuleSeverity] = useState<GuardrailSeverity>('approve');

  // Custom Routine Form
  const [newRtName, setNewRtName] = useState('');
  const [newRtPrompt, setNewRtPrompt] = useState('');
  const [newRtSchedIdx, setNewRtSchedIdx] = useState(0);

  const activeRoutinesCount = routines.filter((r) => r.enabled).length;

  function addCustomGuardrail(e: React.FormEvent) {
    e.preventDefault();
    if (!newRuleName.trim() || !newRulePolicy.trim()) return;
    const rule: GuardrailRule = {
      id: `custom-${Date.now()}`,
      name: newRuleName.trim(),
      description: newRulePolicy.trim(),
      policyText: newRulePolicy.trim(),
      pattern: newRulePattern.trim() || undefined,
      severity: newRuleSeverity,
      category: 'custom',
      enabled: true,
      builtIn: false,
    };
    onChangeGuardrails([...guardrails, rule]);
    setNewRuleName('');
    setNewRulePattern('');
    setNewRulePolicy('');
  }

  function addRoutine(e: React.FormEvent) {
    e.preventDefault();
    if (!newRtName.trim() || !newRtPrompt.trim()) return;
    const sched = HUMAN_SCHEDULES[newRtSchedIdx] ?? HUMAN_SCHEDULES[0];
    const rt: RoutineJob = {
      id: `rt-${Date.now()}`,
      name: newRtName.trim(),
      prompt: newRtPrompt.trim(),
      trigger: 'schedule',
      humanSchedule: sched.label,
      cronExpression: sched.cron,
      enabled: !globalPanicActive,
      lastStatus: globalPanicActive ? 'paused' : 'idle',
      runState: 'idle',
      lastRunLabel: globalPanicActive ? 'Locked by Global Panic Stop' : 'Ready',
    };
    onChangeRoutines([...routines, rt]);
    setNewRtName('');
    setNewRtPrompt('');
  }

  function stopAllAgentRoutines() {
    if (onGlobalPanicStop) {
      onGlobalPanicStop();
      return;
    }
    onChangeRoutines(
      routines.map((r) => ({
        ...r,
        enabled: false,
        lastStatus: 'paused',
        runState: r.runState === 'running' ? 'cancelling' : 'idle',
        lastRunLabel:
          r.runState === 'running'
            ? 'Schedule disabled · active run cancelling'
            : 'Schedule disabled',
      })),
    );
  }

  return (
    <div
      className="rounded-xl border p-4 space-y-4"
      style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b" style={{ borderColor: 'var(--pb-border)' }}>
        <div className="flex items-center gap-1.5 font-mono text-xs">
          <button
            onClick={() => setSubTab('guardrails')}
            className="px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer transition"
            style={{
              background: subTab === 'guardrails' ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
              borderColor: subTab === 'guardrails' ? 'var(--pb-accent)' : 'var(--pb-border)',
              color: subTab === 'guardrails' ? 'var(--pb-accent)' : 'var(--pb-muted)',
            }}
          >
            <Shield className="w-3.5 h-3.5" /> Guardrails ({guardrails.filter((g) => g.enabled).length})
          </button>
          <button
            onClick={() => setSubTab('routines')}
            className="px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer transition"
            style={{
              background: subTab === 'routines' ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
              borderColor: subTab === 'routines' ? 'var(--pb-accent)' : 'var(--pb-border)',
              color: subTab === 'routines' ? 'var(--pb-accent)' : 'var(--pb-muted)',
            }}
          >
            <Clock className="w-3.5 h-3.5" /> Routines & Crons ({activeRoutinesCount} active)
          </button>
        </div>

        {subTab === 'routines' && routines.length > 0 && (
          <button
            onClick={stopAllAgentRoutines}
            className="px-2.5 py-1.5 rounded-lg border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
            style={{
              borderColor: 'var(--pb-danger)',
              color: 'var(--pb-danger)',
              background: 'rgba(251, 113, 133, 0.1)',
            }}
          >
            <PowerOff className="w-3.5 h-3.5" /> Stop All Crons
          </button>
        )}
      </div>

      {subTab === 'guardrails' ? (
        <div className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
            {guardrails.map((rule) => (
              <div
                key={rule.id}
                className="p-3 rounded-lg border text-xs space-y-1.5 flex flex-col justify-between"
                style={{
                  background: 'var(--pb-bg)',
                  borderColor: rule.enabled ? 'var(--pb-border)' : 'var(--pb-border)',
                  opacity: rule.enabled ? 1 : 0.65,
                }}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-mono font-bold flex items-center gap-1.5 flex-wrap">
                      <span>{rule.name}</span>
                      <span
                        className="px-1.5 py-0.5 rounded text-[10px] uppercase"
                        style={{
                          background:
                            rule.severity === 'block'
                              ? 'rgba(251,113,133,0.16)'
                              : rule.severity === 'approve'
                                ? 'rgba(245,158,11,0.16)'
                                : 'var(--pb-accent-soft)',
                          color:
                            rule.severity === 'block'
                              ? 'var(--pb-danger)'
                              : rule.severity === 'approve'
                                ? 'var(--pb-warn)'
                                : 'var(--pb-accent)',
                        }}
                      >
                        {rule.severity}
                      </span>
                    </div>
                    <p className="mt-1 leading-relaxed" style={{ color: 'var(--pb-muted)' }}>
                      {rule.description}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    <input
                      type="checkbox"
                      checked={rule.enabled}
                      onChange={(e) =>
                        onChangeGuardrails(
                          guardrails.map((g) =>
                            g.id === rule.id ? { ...g, enabled: e.target.checked } : g,
                          ),
                        )
                      }
                      className="w-4 h-4 cursor-pointer"
                      style={{ accentColor: 'var(--pb-accent)' }}
                    />
                    {!rule.builtIn && (
                      <button
                        onClick={() =>
                          onChangeGuardrails(guardrails.filter((g) => g.id !== rule.id))
                        }
                        className="p-1 rounded hover:opacity-80 cursor-pointer"
                        style={{ color: 'var(--pb-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Add Custom Guardrail */}
          <form
            onSubmit={addCustomGuardrail}
            className="p-3 rounded-lg border space-y-2 text-xs font-mono"
            style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
          >
            <div style={{ color: 'var(--pb-accent)' }}>+ Add Custom Guardrail Rule</div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                value={newRuleName}
                onChange={(e) => setNewRuleName(e.target.value)}
                placeholder="Rule name (e.g. Protect /prod)"
                className="px-2.5 py-1.5 rounded border outline-none"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <input
                value={newRulePattern}
                onChange={(e) => setNewRulePattern(e.target.value)}
                placeholder="Keyword / regex trigger (e.g. production|deploy)"
                className="px-2.5 py-1.5 rounded border outline-none"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <select
                value={newRuleSeverity}
                onChange={(e) => setNewRuleSeverity(e.target.value as GuardrailSeverity)}
                className="px-2.5 py-1.5 rounded border outline-none"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              >
                <option value="approve">Require Allow/Deny Approval</option>
                <option value="block">Hard Block Immediately</option>
                <option value="warn">Soft Warning Only</option>
              </select>
            </div>
            <div className="flex gap-2">
              <input
                value={newRulePolicy}
                onChange={(e) => setNewRulePolicy(e.target.value)}
                placeholder="Plain-language rule compiled into AGENTS.md (e.g. Never touch production database without confirmation)"
                className="flex-1 px-2.5 py-1.5 rounded border outline-none"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded font-bold flex items-center gap-1 cursor-pointer shrink-0"
                style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Rule
              </button>
            </div>
          </form>
        </div>
      ) : (
        <div className="space-y-3">
          {routines.length === 0 ? (
            <div
              className="p-4 rounded-lg border text-xs font-mono text-center"
              style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
            >
              No routines scheduled for this agent yet. Create a human-readable cron routine below.
            </div>
          ) : (
            <div className="space-y-2">
              {routines.map((rt) => {
                const runState = rt.runState ?? 'idle';
                const inFlight =
                  runState === 'running' ||
                  runState === 'cancelling' ||
                  runState === 'finishing';
                return (
                  <div
                    key={rt.id}
                    className="p-3 rounded-lg border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2 font-mono flex-wrap">
                        <span className="font-bold">{rt.name}</span>
                        {/* Distinct Schedule State Pill */}
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold border"
                          style={{
                            background: rt.enabled ? 'var(--pb-accent-soft)' : 'rgba(251,113,133,0.1)',
                            borderColor: rt.enabled ? 'var(--pb-accent)' : 'var(--pb-danger)',
                            color: rt.enabled ? 'var(--pb-accent)' : 'var(--pb-danger)',
                          }}
                        >
                          Schedule: {rt.enabled ? 'ARMED' : 'DISABLED'}
                        </span>
                        {/* Distinct In-Flight Run State Pill */}
                        <span
                          className="px-1.5 py-0.5 rounded text-[10px] font-bold border uppercase"
                          style={{
                            background: inFlight ? 'rgba(245,158,11,0.14)' : 'var(--pb-panel)',
                            borderColor: inFlight ? 'var(--pb-warn)' : 'var(--pb-border)',
                            color: inFlight ? 'var(--pb-warn)' : 'var(--pb-muted)',
                          }}
                        >
                          Run: {runState}
                        </span>
                        <span className="text-[11px]" style={{ color: 'var(--pb-muted)' }}>
                          {rt.humanSchedule} ({rt.cronExpression})
                        </span>
                      </div>
                      <p style={{ color: 'var(--pb-muted)' }}>{rt.prompt}</p>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0 font-mono">
                      <button
                        onClick={() => onRunRoutineNow(rt)}
                        disabled={globalPanicActive}
                        title={globalPanicActive ? 'Unlock Global Panic Lock first' : 'Run routine now'}
                        className="px-2.5 py-1.5 rounded border text-xs flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{
                          borderColor: 'var(--pb-accent)',
                          color: 'var(--pb-accent)',
                          background: 'var(--pb-accent-soft)',
                        }}
                      >
                        <Play className="w-3 h-3" /> Run Now
                      </button>
                      <button
                        disabled={globalPanicActive && !rt.enabled}
                        title={
                          globalPanicActive && !rt.enabled
                            ? 'Unlock Global Panic Lock first'
                            : rt.enabled
                              ? 'Disable schedule'
                              : 'Re-enable schedule'
                        }
                        onClick={() =>
                          onChangeRoutines(
                            routines.map((r) =>
                              r.id === rt.id
                                ? {
                                    ...r,
                                    enabled: !r.enabled,
                                    lastStatus: !r.enabled ? 'idle' : 'paused',
                                  }
                                : r,
                            ),
                          )
                        }
                        className="px-2.5 py-1.5 rounded border text-xs flex items-center gap-1 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                        style={{
                          borderColor: 'var(--pb-border)',
                          background: 'var(--pb-panel)',
                          color: 'var(--pb-text)',
                        }}
                      >
                        {rt.enabled ? (
                          <>
                            <Pause className="w-3 h-3" /> Disable
                          </>
                        ) : (
                          <>
                            <Play className="w-3 h-3" /> Arm
                          </>
                        )}
                      </button>
                      <button
                        onClick={() => onChangeRoutines(routines.filter((r) => r.id !== rt.id))}
                        className="p-1.5 rounded border cursor-pointer"
                        style={{ borderColor: 'var(--pb-border)', color: 'var(--pb-danger)' }}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* Create Human-Readable Routine (Zero Crontab Syntax) */}
          <form
            onSubmit={addRoutine}
            className="p-3 rounded-lg border space-y-2 text-xs font-mono"
            style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
          >
            <div style={{ color: 'var(--pb-accent)' }}>+ Add Visual Routine (No Cron Syntax Needed)</div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={newRtName}
                onChange={(e) => setNewRtName(e.target.value)}
                placeholder="Routine name (e.g. Daily Hacker News Digest)"
                className="px-2.5 py-1.5 rounded border outline-none"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <select
                value={newRtSchedIdx}
                onChange={(e) => setNewRtSchedIdx(Number(e.target.value))}
                className="px-2.5 py-1.5 rounded border outline-none"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              >
                {HUMAN_SCHEDULES.map((s, idx) => (
                  <option key={s.cron} value={idx}>
                    {s.label} ({s.cron})
                  </option>
                ))}
              </select>
            </div>
            <div className="flex gap-2">
              <input
                value={newRtPrompt}
                onChange={(e) => setNewRtPrompt(e.target.value)}
                placeholder="Instruction to run automatically (e.g. Crawl top AI releases and summarize in 5 bullets)"
                className="flex-1 px-2.5 py-1.5 rounded border outline-none"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <button
                type="submit"
                className="px-3 py-1.5 rounded font-bold flex items-center gap-1 cursor-pointer shrink-0"
                style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Add Routine
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
