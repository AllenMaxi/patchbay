'use client';

import {
  HARNESSES,
  HERMES_PROFILES,
  type HarnessId,
  type HermesBackend,
  type HermesProfile,
  type HermesSettings,
} from '@patchbay/registry';
import { Cpu, ShieldCheck, Sliders } from 'lucide-react';

const MODEL_OPTIONS = [
  { value: 'openrouter|anthropic/claude-sonnet-4', label: 'OpenRouter · Claude Sonnet 4' },
  { value: 'openrouter|google/gemini-2.5-pro', label: 'OpenRouter · Gemini 2.5 Pro' },
  { value: 'openrouter|nousresearch/hermes-4-70b', label: 'OpenRouter · Nous Hermes 4 70B' },
  { value: 'anthropic|claude-sonnet-4-20250514', label: 'Anthropic Direct · Claude Sonnet' },
  { value: 'gemini|gemini-2.5-flash', label: 'Google Direct · Gemini 2.5 Flash' },
  { value: 'ollama|qwen3:14b', label: 'Ollama Local · Qwen 3 14B ($0)' },
];

const BACKENDS: HermesBackend[] = ['local', 'docker', 'daytona', 'modal'];

export function HermesEasyDeck({
  harness,
  settings,
  onSelectHarness,
  onChangeSettings,
}: {
  harness: HarnessId;
  settings: HermesSettings;
  onSelectHarness: (id: HarnessId) => void;
  onChangeSettings: (next: HermesSettings) => void;
}) {
  const activeSpec = HARNESSES.find((h) => h.id === harness)!;

  return (
    <div
      className="rounded-xl border p-4 space-y-4"
      style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
    >
      {/* Harness Target Switcher */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div
            className="text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: 'var(--pb-accent)' }}
          >
            <Cpu className="w-3.5 h-3.5" /> Target Harness
          </div>
          <span className="text-xs font-mono" style={{ color: 'var(--pb-muted)' }}>
            {activeSpec.projectConfigPath} · {activeSpec.configFormat.toUpperCase()}
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          {HARNESSES.map((h) => {
            const active = h.id === harness;
            return (
              <button
                key={h.id}
                onClick={() => onSelectHarness(h.id)}
                className="px-2.5 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1.5 transition cursor-pointer"
                style={{
                  background: active ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
                  borderColor: active ? 'var(--pb-accent)' : 'var(--pb-border)',
                  color: active ? 'var(--pb-text)' : 'var(--pb-muted)',
                }}
              >
                <span className="font-semibold">{h.name}</span>
                {h.id === 'hermes' && (
                  <span
                    className="px-1.5 py-0.5 rounded text-[10px] font-bold"
                    style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
                  >
                    EASY
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Hermes Easy Mode Visual Configurator */}
      {harness === 'hermes' ? (
        <div className="pt-3 border-t space-y-4" style={{ borderColor: 'var(--pb-border)' }}>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <div className="text-xs font-mono font-bold flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5" style={{ color: 'var(--pb-accent)' }} />
                Hermes Easy Mode — Zero YAML Wrestling
              </div>
              <p className="text-xs mt-0.5" style={{ color: 'var(--pb-muted)' }}>
                Pick a 1-click profile or tweak switches below. Secrets stay automatically isolated in{' '}
                <code className="font-mono">.env</code>.
              </p>
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(Object.keys(HERMES_PROFILES) as HermesProfile[]).map((key) => {
                const p = HERMES_PROFILES[key];
                const active = settings.profile === key;
                return (
                  <button
                    key={key}
                    onClick={() => onChangeSettings({ ...p.settings })}
                    className="px-2.5 py-1.5 rounded-md border text-xs font-mono transition cursor-pointer"
                    style={{
                      background: active ? 'var(--pb-accent)' : 'var(--pb-bg)',
                      borderColor: active ? 'var(--pb-accent)' : 'var(--pb-border)',
                      color: active ? 'var(--pb-accent-ink)' : 'var(--pb-text)',
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    {p.label}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            {/* Model selector */}
            <div
              className="p-3 rounded-lg border space-y-2"
              style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
            >
              <div className="flex items-center justify-between font-mono">
                <span style={{ color: 'var(--pb-muted)' }}>BRAIN MODEL</span>
                <span style={{ color: 'var(--pb-accent)' }}>model.default</span>
              </div>
              <select
                value={`${settings.provider}|${settings.model}`}
                onChange={(e) => {
                  const [provider, model] = e.target.value.split('|');
                  onChangeSettings({ ...settings, provider, model });
                }}
                className="w-full px-2.5 py-1.5 rounded-md border text-xs font-mono outline-none"
                style={{
                  background: 'var(--pb-panel)',
                  borderColor: 'var(--pb-border)',
                  color: 'var(--pb-text)',
                }}
              >
                {MODEL_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p style={{ color: 'var(--pb-muted)' }}>
                Switch between OpenRouter, Anthropic, Gemini, or free local Ollama in 1 click.
              </p>
            </div>

            {/* Sandbox Backend */}
            <div
              className="p-3 rounded-lg border space-y-2"
              style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
            >
              <div className="flex items-center justify-between font-mono">
                <span style={{ color: 'var(--pb-muted)' }}>EXECUTION SANDBOX</span>
                <span style={{ color: 'var(--pb-accent)' }}>terminal.backend</span>
              </div>
              <div className="grid grid-cols-4 gap-1">
                {BACKENDS.map((b) => {
                  const active = settings.backend === b;
                  return (
                    <button
                      key={b}
                      onClick={() => onChangeSettings({ ...settings, backend: b })}
                      className="py-1.5 rounded border text-xs font-mono cursor-pointer transition"
                      style={{
                        background: active ? 'var(--pb-accent)' : 'var(--pb-panel)',
                        borderColor: active ? 'var(--pb-accent)' : 'var(--pb-border)',
                        color: active ? 'var(--pb-accent-ink)' : 'var(--pb-text)',
                        fontWeight: active ? 700 : 400,
                      }}
                    >
                      {b}
                    </button>
                  );
                })}
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span style={{ color: 'var(--pb-muted)' }}>
                  Timeout: <strong style={{ color: 'var(--pb-text)' }}>{settings.timeout}s</strong>
                </span>
                <input
                  type="range"
                  min={60}
                  max={600}
                  step={30}
                  value={settings.timeout}
                  onChange={(e) =>
                    onChangeSettings({ ...settings, timeout: Number(e.target.value) })
                  }
                  className="w-36 cursor-pointer"
                  style={{ accentColor: 'var(--pb-accent)' }}
                />
              </div>
            </div>

            {/* Memory Compression */}
            <label
              className="p-3 rounded-lg border flex items-start justify-between gap-3 cursor-pointer"
              style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
            >
              <div>
                <div className="font-mono font-semibold">Auto-Memory Compression</div>
                <div className="mt-0.5" style={{ color: 'var(--pb-muted)' }}>
                  Summarizes long runs cleanly into <code className="font-mono">MEMORY.md</code> and
                  cuts token spend.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.memoryCompression}
                onChange={(e) =>
                  onChangeSettings({ ...settings, memoryCompression: e.target.checked })
                }
                className="mt-1 w-4 h-4 cursor-pointer"
                style={{ accentColor: 'var(--pb-accent)' }}
              />
            </label>

            {/* Skill Write Approval */}
            <label
              className="p-3 rounded-lg border flex items-start justify-between gap-3 cursor-pointer"
              style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
            >
              <div>
                <div className="font-mono font-semibold flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5" style={{ color: 'var(--pb-accent)' }} />
                  Approve Skill Edits
                </div>
                <div className="mt-0.5" style={{ color: 'var(--pb-muted)' }}>
                  Stops Hermes from rewriting <code className="font-mono">.hermes/skills/</code>{' '}
                  without your explicit OK.
                </div>
              </div>
              <input
                type="checkbox"
                checked={settings.skillsWriteApproval}
                onChange={(e) =>
                  onChangeSettings({ ...settings, skillsWriteApproval: e.target.checked })
                }
                className="mt-1 w-4 h-4 cursor-pointer"
                style={{ accentColor: 'var(--pb-accent)' }}
              />
            </label>
          </div>
        </div>
      ) : (
        <div
          className="pt-3 border-t text-xs font-mono flex flex-col sm:flex-row sm:items-center justify-between gap-2"
          style={{ borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
        >
          <span>{activeSpec.summary}</span>
          <span className="shrink-0" style={{ color: 'var(--pb-accent)' }}>
            Skills → {activeSpec.projectSkillsDir}/
          </span>
        </div>
      )}
    </div>
  );
}
