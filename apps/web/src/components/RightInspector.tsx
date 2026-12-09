'use client';

import { useMemo, useState } from 'react';
import {
  buildCliCommand,
  compileRigFiles,
  type GeneratedFile,
} from '@patchbay/registry';
import type { PatchbayAgent } from '@/lib/types';
import {
  CheckCircle2,
  Copy,
  HardDriveDownload,
  Play,
  Stethoscope,
  AlertTriangle,
  XCircle,
} from 'lucide-react';

interface DoctorCheck {
  id: string;
  label: string;
  status: 'pass' | 'warn' | 'fail';
  detail: string;
}

export function RightInspector({
  agent,
  scope,
  globalPanicActive = false,
  onChangeScope,
  onAppliedToast,
}: {
  agent: PatchbayAgent;
  scope: 'project' | 'global';
  globalPanicActive?: boolean;
  onChangeScope: (s: 'project' | 'global') => void;
  onAppliedToast: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'config' | 'env' | 'skill' | 'policy' | 'doctor'>('config');
  const [applying, setApplying] = useState(false);
  const [runningDoctor, setRunningDoctor] = useState(false);
  const [doctorChecks, setDoctorChecks] = useState<DoctorCheck[] | null>(null);
  const [lastWriteLog, setLastWriteLog] = useState<string[] | null>(null);
  const [copiedCli, setCopiedCli] = useState(false);

  const files: GeneratedFile[] = useMemo(
    () =>
      compileRigFiles({
        agentName: agent.name,
        harness: agent.harness,
        moduleIds: agent.moduleIds,
        customModules: agent.customModules ?? [],
        hermesSettings: agent.hermesSettings,
        guardrails: agent.guardrails,
        routines: agent.routines,
        globalPanicActive,
        systemPrompt: agent.systemPrompt,
        scope,
      }),
    [agent, globalPanicActive, scope],
  );

  const cliCommand = useMemo(
    () =>
      buildCliCommand({
        harness: agent.harness,
        moduleIds: agent.moduleIds,
        hermesProfile: agent.harness === 'hermes' ? agent.hermesSettings.profile : undefined,
        scope,
      }),
    [agent.harness, agent.moduleIds, agent.hermesSettings.profile, scope],
  );

  const configFile = files.find((f) => f.kind === 'config');
  const envFile = files.find((f) => f.kind === 'env');
  const skillFile = files.find((f) => f.kind === 'skill');
  const policyFile = files.find((f) => f.kind === 'policy');

  async function handleApplyToDisk() {
    setApplying(true);
    setLastWriteLog(null);
    try {
      const res = await fetch('/api/local/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentName: agent.name,
          harness: agent.harness,
          moduleIds: agent.moduleIds,
          customModules: agent.customModules ?? [],
          hermesSettings: agent.hermesSettings,
          guardrails: agent.guardrails,
          routines: agent.routines,
          globalPanicActive,
          systemPrompt: agent.systemPrompt,
          scope,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        const paths = (data.written as { path: string; backedUpTo?: string }[]).map(
          (w) => `+ ${w.path}${w.backedUpTo ? ' (auto-backup saved)' : ''}`,
        );
        setLastWriteLog(paths);
        onAppliedToast(`Applied ${paths.length} files for ${agent.name} (${scope} scope)`);
        await handleRunDoctor();
      } else {
        onAppliedToast(`Apply error: ${data.error}`);
      }
    } finally {
      setApplying(false);
    }
  }

  async function handleRunDoctor() {
    setTab('doctor');
    setRunningDoctor(true);
    try {
      const res = await fetch('/api/local/doctor', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          harness: agent.harness,
          moduleIds: agent.moduleIds,
          scope,
        }),
      });
      const data = await res.json();
      if (data.checks) {
        setDoctorChecks(data.checks);
      }
    } finally {
      setRunningDoctor(false);
    }
  }

  function copyCli() {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(cliCommand);
    }
    setCopiedCli(true);
    setTimeout(() => setCopiedCli(false), 1400);
  }

  const activeContent =
    tab === 'config'
      ? configFile?.content ?? ''
      : tab === 'env'
        ? envFile?.content ?? ''
        : tab === 'skill'
          ? skillFile?.content ?? '# Mount a module to preview its SKILL.md'
          : policyFile?.content ?? '';

  return (
    <aside
      className="w-full xl:w-[370px] shrink-0 border-t xl:border-t-0 xl:border-l flex flex-col min-h-0"
      style={{ background: 'var(--pb-sidebar)', borderColor: 'var(--pb-border)' }}
    >
      {/* Scope Switcher + One-Click Zero-Terminal Actions */}
      <div className="p-3 border-b space-y-2.5" style={{ borderColor: 'var(--pb-border)' }}>
        <div className="flex items-center justify-between gap-2 text-xs font-mono">
          <span style={{ color: 'var(--pb-muted)' }}>WRITE TARGET</span>
          <div
            className="flex rounded-lg border p-0.5"
            style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
          >
            <button
              onClick={() => onChangeScope('project')}
              className="px-2 py-0.5 rounded text-xs cursor-pointer"
              style={{
                background: scope === 'project' ? 'var(--pb-accent)' : 'transparent',
                color: scope === 'project' ? 'var(--pb-accent-ink)' : 'var(--pb-muted)',
                fontWeight: scope === 'project' ? 700 : 400,
              }}
            >
              Safe Folder
            </button>
            <button
              onClick={() => onChangeScope('global')}
              className="px-2 py-0.5 rounded text-xs cursor-pointer"
              style={{
                background: scope === 'global' ? 'var(--pb-accent)' : 'transparent',
                color: scope === 'global' ? 'var(--pb-accent-ink)' : 'var(--pb-muted)',
                fontWeight: scope === 'global' ? 700 : 400,
              }}
            >
              Global ~/
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={handleApplyToDisk}
            disabled={applying}
            className="py-2 px-2.5 rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
            {applying ? 'Applying...' : 'Apply to Disk'}
          </button>
          <button
            onClick={handleRunDoctor}
            disabled={runningDoctor}
            className="py-2 px-2.5 rounded-lg border text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition hover:opacity-90"
            style={{
              borderColor: 'var(--pb-accent)',
              color: 'var(--pb-accent)',
              background: 'var(--pb-accent-soft)',
            }}
          >
            <Stethoscope className="w-3.5 h-3.5" />
            {runningDoctor ? 'Checking...' : 'Run Doctor'}
          </button>
        </div>

        <div className="text-[11px] font-mono" style={{ color: 'var(--pb-muted)' }}>
          Auto-creates <code style={{ color: 'var(--pb-text)' }}>.patchbay.bak</code> backup before touching any existing config.
        </div>
      </div>

      {/* File Tabs */}
      <div
        className="px-2 pt-2 border-b flex items-center gap-1 text-xs font-mono overflow-x-auto"
        style={{ borderColor: 'var(--pb-border)' }}
      >
        {[
          { id: 'config', label: configFile?.path.split('/').pop() ?? 'config' },
          { id: 'env', label: '.env' },
          { id: 'skill', label: 'SKILL.md' },
          { id: 'policy', label: 'AGENTS.md' },
          { id: 'doctor', label: 'Doctor' },
        ].map((t) => {
          const active = tab === t.id;
          return (
            <button
              key={t.id}
              onClick={() => setTab(t.id as typeof tab)}
              className="px-2 py-2 border-b-2 whitespace-nowrap cursor-pointer transition"
              style={{
                borderBottomColor: active ? 'var(--pb-accent)' : 'transparent',
                color: active ? 'var(--pb-accent)' : 'var(--pb-muted)',
              }}
            >
              {t.label}
            </button>
          );
        })}
      </div>

      {/* Inspector Body */}
      <div className="flex-1 overflow-y-auto pb-scroll p-3">
        {tab === 'doctor' ? (
          <div className="space-y-2.5 font-mono text-xs">
            {!doctorChecks ? (
              <div
                className="p-3 rounded-lg border space-y-2"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
              >
                <div style={{ color: 'var(--pb-accent)' }}>Real Local Smoke Test</div>
                <p style={{ color: 'var(--pb-muted)' }}>
                  Checks PATH runtimes (npx, uvx, docker), validates YAML/JSON syntax on disk, and
                  runs <code>hermes config check</code> if Hermes is installed.
                </p>
                <button
                  onClick={handleRunDoctor}
                  className="w-full py-1.5 rounded font-bold flex items-center justify-center gap-1 cursor-pointer"
                  style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
                >
                  <Play className="w-3.5 h-3.5" /> Run Live Check Now
                </button>
              </div>
            ) : (
              doctorChecks.map((c) => (
                <div
                  key={c.id}
                  className="p-2.5 rounded-lg border space-y-1"
                  style={{
                    background: 'var(--pb-bg)',
                    borderColor:
                      c.status === 'fail'
                        ? 'var(--pb-danger)'
                        : c.status === 'warn'
                          ? 'var(--pb-warn)'
                          : 'var(--pb-border)',
                  }}
                >
                  <div className="flex items-center gap-1.5 font-bold">
                    {c.status === 'pass' && (
                      <CheckCircle2 className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pb-accent)' }} />
                    )}
                    {c.status === 'warn' && (
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pb-warn)' }} />
                    )}
                    {c.status === 'fail' && (
                      <XCircle className="w-3.5 h-3.5 shrink-0" style={{ color: 'var(--pb-danger)' }} />
                    )}
                    <span>{c.label}</span>
                  </div>
                  <div className="text-[11px] leading-relaxed" style={{ color: 'var(--pb-muted)' }}>
                    {c.detail}
                  </div>
                </div>
              ))
            )}

            {lastWriteLog && (
              <div
                className="p-2.5 rounded-lg border space-y-1"
                style={{ background: 'var(--pb-accent-soft)', borderColor: 'var(--pb-accent)' }}
              >
                <div className="font-bold" style={{ color: 'var(--pb-accent)' }}>
                  Last Disk Write:
                </div>
                {lastWriteLog.map((line) => (
                  <div key={line} className="text-[11px]">
                    {line}
                  </div>
                ))}
              </div>
            )}
          </div>
        ) : (
          <pre
            className="text-xs font-mono leading-relaxed whitespace-pre-wrap break-words"
            style={{ color: 'var(--pb-text)' }}
          >
            {activeContent}
          </pre>
        )}
      </div>

      {/* Optional Copyable CLI Footer */}
      <div className="p-2.5 border-t space-y-1.5" style={{ borderColor: 'var(--pb-border)' }}>
        <div className="flex items-center justify-between text-[11px] font-mono" style={{ color: 'var(--pb-muted)' }}>
          <span>EQUIVALENT CLI (OPTIONAL)</span>
          <button
            onClick={copyCli}
            className="flex items-center gap-1 hover:opacity-80 cursor-pointer"
            style={{ color: 'var(--pb-accent)' }}
          >
            <Copy className="w-3 h-3" /> {copiedCli ? 'Copied!' : 'Copy'}
          </button>
        </div>
        <div
          className="px-2.5 py-1.5 rounded border font-mono text-[11px] overflow-x-auto whitespace-nowrap"
          style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
        >
          $ {cliCommand}
        </div>
      </div>
    </aside>
  );
}
