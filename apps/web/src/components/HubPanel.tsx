'use client';

import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import {
  BUILTIN_TEMPLATES,
  MODULES,
  MODULE_SLOTS,
  type AgentTemplate,
  type HarnessId,
  type ModuleManifest,
  type RuntimeKind,
} from '@patchbay/registry';
import type { PatchbayAgent } from '@/lib/types';
import {
  ArrowRightLeft,
  Check,
  Download,
  ExternalLink,
  Flame,
  Layers,
  PlugZap,
  Plus,
  Search,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';

export function HubPanel({
  activeAgent,
  customTemplates,
  onLaunchTemplate,
  onApplyTemplateToCurrent,
  onSaveAsTemplate,
  onImportTemplate,
  onToggleModule,
  onAddCustomModule,
}: {
  activeAgent: PatchbayAgent;
  customTemplates: AgentTemplate[];
  onLaunchTemplate: (tpl: AgentTemplate) => void;
  onApplyTemplateToCurrent: (tpl: AgentTemplate) => void;
  onSaveAsTemplate: (name: string, description: string) => void;
  onImportTemplate: (tpl: AgentTemplate) => void;
  onToggleModule: (moduleId: string) => void;
  onAddCustomModule: (mod: ModuleManifest) => void;
}) {
  const [hubTab, setHubTab] = useState<'templates' | 'arsenal' | 'connect'>('templates');
  const hubContainerRef = useRef<HTMLDivElement>(null);

  // GSAP smooth staggered entrance when switching Hub tabs or filters
  useEffect(() => {
    if (!hubContainerRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.gsap-hub-card',
        { opacity: 0, y: 14, scale: 0.985 },
        {
          opacity: 1,
          y: 0,
          scale: 1,
          duration: 0.36,
          stagger: 0.04,
          ease: 'power3.out',
          clearProps: 'transform',
        },
      );
    }, hubContainerRef);
    return () => ctx.revert();
  }, [hubTab]);

  // Templates state
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [importError, setImportError] = useState('');

  // Arsenal state — Battle Matrix is HIDDEN by default until user clicks "Compare"
  const [search, setSearch] = useState('');
  const [slotFilter, setSlotFilter] = useState<string>('all');
  const [zeroKeyOnly, setZeroKeyOnly] = useState(false);
  const [compareIds, setCompareIds] = useState<string[]>([]);

  // Connect Your Own Tool / Repo -> Skill Forge state
  const [forgeUrl, setForgeUrl] = useState('https://github.com/upstash/context7');
  const [forging, setForging] = useState(false);
  const [forgeResult, setForgeResult] = useState<{
    repo: string;
    slug: string;
    fetchedLive: boolean;
    stars: number;
    runtime: RuntimeKind;
    command: string;
    args: string[];
    envVars: string[];
    description: string;
    skillMd: string;
    mcpSnippet: string;
  } | null>(null);
  const [forgeError, setForgeError] = useState('');

  // Quick Manual Custom MCP Tool Form
  const [customName, setCustomName] = useState('');
  const [customCmd, setCustomCmd] = useState('npx -y your-mcp-package');
  const [customEnvKey, setCustomEnvKey] = useState('');
  const [customDesc, setCustomDesc] = useState('');

  const allTemplates = [...customTemplates, ...BUILTIN_TEMPLATES];
  const allModules = [...(activeAgent.customModules ?? []), ...MODULES];

  const filteredModules = allModules.filter((m) => {
    if (slotFilter !== 'all' && m.slot !== slotFilter) return false;
    if (zeroKeyOnly && !m.zeroApiKey) return false;
    if (search.trim()) {
      const q = search.toLowerCase();
      return (
        m.name.toLowerCase().includes(q) ||
        m.tagline.toLowerCase().includes(q) ||
        m.slotLabel.toLowerCase().includes(q) ||
        m.tags.some((t) => t.toLowerCase().includes(q))
      );
    }
    return true;
  });

  const comparedModules: ModuleManifest[] = compareIds
    .map((id) => allModules.find((m) => m.id === id))
    .filter((m): m is ModuleManifest => Boolean(m));

  function toggleCompare(id: string) {
    setCompareIds((prev) => {
      if (prev.includes(id)) return prev.filter((x) => x !== id);
      if (prev.length >= 2) return [prev[1], id];
      return [...prev, id];
    });
  }

  function exportTemplateJson(tpl: AgentTemplate) {
    const blob = new Blob([JSON.stringify(tpl, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${tpl.id}.patchbay.json`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleImportFile(e: React.ChangeEvent<HTMLInputElement>) {
    setImportError('');
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(String(reader.result)) as AgentTemplate;
        if (!parsed.name || !parsed.harness || !Array.isArray(parsed.moduleIds)) {
          throw new Error('Invalid .patchbay.json template structure.');
        }
        onImportTemplate({
          ...parsed,
          id: parsed.id || `imported-${Date.now()}`,
          builtIn: false,
        });
      } catch (err) {
        setImportError((err as Error).message);
      }
    };
    reader.readAsText(file);
  }

  async function runForge(e: React.FormEvent) {
    e.preventDefault();
    setForging(true);
    setForgeError('');
    try {
      const res = await fetch('/api/forge', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          repoUrl: forgeUrl,
          harness: activeAgent.harness as HarnessId,
        }),
      });
      const data = await res.json();
      if (!data.ok) {
        setForgeError(data.error || 'Forge failed');
      } else {
        setForgeResult(data);
      }
    } catch (err) {
      setForgeError((err as Error).message);
    } finally {
      setForging(false);
    }
  }

  function patchForgedRepo() {
    if (!forgeResult) return;
    const mod: ModuleManifest = {
      id: forgeResult.slug,
      name: forgeResult.repo.split('/')[1] || forgeResult.slug,
      repo: forgeResult.repo,
      repoUrl: `https://github.com/${forgeResult.repo}`,
      license: 'Custom',
      starsLabel: forgeResult.stars > 0 ? `${Math.round(forgeResult.stars / 100) / 10}k` : 'Custom',
      starsApprox: forgeResult.stars || 0,
      slot: 'docs',
      slotLabel: 'Custom Repo',
      runtime: forgeResult.runtime,
      requiresBinary: [forgeResult.command],
      zeroApiKey: forgeResult.envVars.length === 0,
      tagline: forgeResult.description,
      whatItDoes: forgeResult.description,
      bestFor: `Custom repository integrated by you (${forgeResult.repo}).`,
      tradeoff: 'User-added repository — verify runtime flags via Doctor.',
      mcp: {
        transport: 'stdio',
        command: forgeResult.command,
        args: forgeResult.args,
      },
      envVars: forgeResult.envVars.map((k) => ({
        key: k,
        required: true,
        description: `Detected environment key for ${forgeResult.repo}`,
      })),
      skillInstructions: [
        `Use the ${forgeResult.repo} MCP server for tasks related to ${forgeResult.description}.`,
      ],
      tags: ['custom', 'forged'],
    };
    onAddCustomModule(mod);
  }

  function handleAddManualMcp(e: React.FormEvent) {
    e.preventDefault();
    if (!customName.trim() || !customCmd.trim()) return;
    const parts = customCmd.trim().split(/\s+/);
    const command = parts[0];
    const args = parts.slice(1);
    const id = customName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const runtime: RuntimeKind =
      command === 'uvx' || command === 'docker' || command === 'node' ? command : 'npx';
    const envKey = customEnvKey.trim().toUpperCase();

    const mod: ModuleManifest = {
      id: id || `custom-${Date.now()}`,
      name: customName.trim(),
      repo: `local/${id || 'custom'}`,
      repoUrl: 'https://github.com',
      license: 'Custom',
      starsLabel: 'Local',
      starsApprox: 0,
      slot: 'docs',
      slotLabel: 'Your Tool',
      runtime,
      requiresBinary: [command],
      zeroApiKey: !envKey,
      tagline: customDesc.trim() || `Custom local MCP command (${command}).`,
      whatItDoes: customDesc.trim() || `Custom tool wired directly into ${activeAgent.name}.`,
      bestFor: 'Your own private scripts, internal MCP servers, or custom workflows.',
      tradeoff: 'Self-managed custom command.',
      mcp: { transport: 'stdio', command, args },
      envVars: envKey
        ? [{ key: envKey, required: true, description: `Secret key for ${customName.trim()}` }]
        : [],
      skillInstructions: [`Invoke ${customName.trim()} whenever relevant to user tasks.`],
      tags: ['custom', 'yours'],
    };

    onAddCustomModule(mod);
    setCustomName('');
    setCustomEnvKey('');
    setCustomDesc('');
  }

  return (
    <div ref={hubContainerRef} className="space-y-4">
      {/* Single-Row Clean Hub Sub-Navigation */}
      <div
        className="rounded-xl border px-3 py-2.5 flex items-center justify-between gap-2 overflow-x-auto"
        style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
      >
        <div className="flex items-center gap-1.5 font-mono text-xs shrink-0">
          <button
            onClick={() => setHubTab('templates')}
            className="px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{
              background: hubTab === 'templates' ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
              borderColor: hubTab === 'templates' ? 'var(--pb-accent)' : 'var(--pb-border)',
              color: hubTab === 'templates' ? 'var(--pb-accent)' : 'var(--pb-muted)',
            }}
          >
            <Layers className="w-3.5 h-3.5" /> Templates ({allTemplates.length})
          </button>
          <button
            onClick={() => setHubTab('arsenal')}
            className="px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{
              background: hubTab === 'arsenal' ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
              borderColor: hubTab === 'arsenal' ? 'var(--pb-accent)' : 'var(--pb-border)',
              color: hubTab === 'arsenal' ? 'var(--pb-accent)' : 'var(--pb-muted)',
            }}
          >
            <Flame className="w-3.5 h-3.5" /> Open-Source Arsenal ({allModules.length})
          </button>
          <button
            onClick={() => setHubTab('connect')}
            className="px-3 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            style={{
              background: hubTab === 'connect' ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
              borderColor: hubTab === 'connect' ? 'var(--pb-accent)' : 'var(--pb-border)',
              color: hubTab === 'connect' ? 'var(--pb-accent)' : 'var(--pb-muted)',
            }}
          >
            <PlugZap className="w-3.5 h-3.5" /> + Connect Your Own Tool
          </button>
        </div>

        <span className="hidden md:inline text-xs font-mono shrink-0" style={{ color: 'var(--pb-muted)' }}>
          Target: <strong style={{ color: 'var(--pb-accent)' }}>{activeAgent.name}</strong>
        </span>
      </div>

      {/* ==================== TAB 1: TEMPLATES ==================== */}
      {hubTab === 'templates' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {allTemplates.map((tpl) => (
              <div
                key={tpl.id}
                className="gsap-hub-card rounded-xl border p-4 flex flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5"
                style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
              >
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-mono font-bold text-sm">{tpl.name}</h3>
                        <span
                          className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold"
                          style={{ background: 'var(--pb-accent-soft)', color: 'var(--pb-accent)' }}
                        >
                          {tpl.badge}
                        </span>
                      </div>
                      <div className="text-[11px] font-mono mt-0.5" style={{ color: 'var(--pb-muted)' }}>
                        {tpl.harness} · {tpl.moduleIds.length} tools · {tpl.guardrailIds.length} shields · {tpl.routines.length} routines
                      </div>
                    </div>
                    <button
                      onClick={() => exportTemplateJson(tpl)}
                      title="Export .patchbay.json"
                      className="p-1.5 rounded-lg border cursor-pointer hover:opacity-80"
                      style={{ borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <p className="text-xs leading-relaxed" style={{ color: 'var(--pb-muted)' }}>
                    {tpl.description}
                  </p>

                  <div className="flex flex-wrap gap-1">
                    {tpl.moduleIds.map((m) => (
                      <span
                        key={m}
                        className="px-2 py-0.5 rounded border text-[11px] font-mono"
                        style={{
                          background: 'var(--pb-bg)',
                          borderColor: 'var(--pb-border)',
                          color: 'var(--pb-text)',
                        }}
                      >
                        {m}
                      </span>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t font-mono text-xs" style={{ borderColor: 'var(--pb-border)' }}>
                  <button
                    onClick={() => onLaunchTemplate(tpl)}
                    className="flex-1 py-1.5 px-2.5 rounded-lg font-bold cursor-pointer"
                    style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
                  >
                    + Launch Agent
                  </button>
                  <button
                    onClick={() => onApplyTemplateToCurrent(tpl)}
                    className="py-1.5 px-2.5 rounded-lg border cursor-pointer"
                    style={{
                      background: 'var(--pb-bg)',
                      borderColor: 'var(--pb-border)',
                      color: 'var(--pb-text)',
                    }}
                  >
                    Apply to {activeAgent.name.split(' ')[0]}
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Save or Import Custom Template */}
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div className="text-xs font-mono font-bold" style={{ color: 'var(--pb-accent)' }}>
                SAVE CURRENT AGENT AS TEMPLATE OR IMPORT .patchbay.json
              </div>
              <label
                className="px-3 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1.5 cursor-pointer shrink-0"
                style={{
                  background: 'var(--pb-bg)',
                  borderColor: 'var(--pb-border)',
                  color: 'var(--pb-text)',
                }}
              >
                <Upload className="w-3.5 h-3.5" /> Import JSON
                <input type="file" accept=".json" onChange={handleImportFile} className="hidden" />
              </label>
            </div>
            {importError && (
              <div className="text-xs font-mono" style={{ color: 'var(--pb-danger)' }}>
                {importError}
              </div>
            )}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!tplName.trim()) return;
                onSaveAsTemplate(
                  tplName.trim(),
                  tplDesc.trim() || `Custom template built from ${activeAgent.name}.`,
                );
                setTplName('');
                setTplDesc('');
              }}
              className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-xs font-mono"
            >
              <input
                value={tplName}
                onChange={(e) => setTplName(e.target.value)}
                placeholder="Template name"
                className="px-2.5 py-2 rounded-lg border outline-none"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <input
                value={tplDesc}
                onChange={(e) => setTplDesc(e.target.value)}
                placeholder="What does this rig do?"
                className="px-2.5 py-2 rounded-lg border outline-none"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <button
                type="submit"
                className="px-3 py-2 rounded-lg font-bold flex items-center justify-center gap-1.5 cursor-pointer"
                style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
              >
                <Plus className="w-3.5 h-3.5" /> Save Template
              </button>
            </form>
          </div>
        </div>
      )}

      {/* ==================== TAB 2: OPEN-SOURCE ARSENAL ==================== */}
      {hubTab === 'arsenal' && (
        <div className="space-y-4">
          <div
            className="rounded-xl border p-3.5 space-y-2.5"
            style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
          >
            <div className="flex flex-col sm:flex-row gap-2">
              <div
                className="flex-1 flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-mono"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
              >
                <Search className="w-3.5 h-3.5" style={{ color: 'var(--pb-muted)' }} />
                <input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search verified open-source modules..."
                  className="flex-1 bg-transparent outline-none"
                  style={{ color: 'var(--pb-text)' }}
                />
              </div>
              <label
                className="px-3 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-2 cursor-pointer"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
              >
                <input
                  type="checkbox"
                  checked={zeroKeyOnly}
                  onChange={(e) => setZeroKeyOnly(e.target.checked)}
                  style={{ accentColor: 'var(--pb-accent)' }}
                />
                <span>$0 Zero-Key</span>
              </label>
            </div>

            <div className="flex flex-wrap gap-1.5 font-mono text-xs">
              <button
                onClick={() => setSlotFilter('all')}
                className="px-2.5 py-1 rounded border cursor-pointer"
                style={{
                  background: slotFilter === 'all' ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
                  borderColor: slotFilter === 'all' ? 'var(--pb-accent)' : 'var(--pb-border)',
                  color: slotFilter === 'all' ? 'var(--pb-accent)' : 'var(--pb-muted)',
                }}
              >
                All ({allModules.length})
              </button>
              {MODULE_SLOTS.map((s) => (
                <button
                  key={s.id}
                  onClick={() => setSlotFilter(s.id)}
                  className="px-2.5 py-1 rounded border cursor-pointer"
                  style={{
                    background: slotFilter === s.id ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
                    borderColor: slotFilter === s.id ? 'var(--pb-accent)' : 'var(--pb-border)',
                    color: slotFilter === s.id ? 'var(--pb-accent)' : 'var(--pb-muted)',
                  }}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          {/* On-Demand Battle Matrix (only visible when user selects modules to compare!) */}
          {comparedModules.length > 0 && (
            <div
              className="rounded-xl border p-4 space-y-2.5"
              style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-accent)' }}
            >
              <div className="flex items-center justify-between text-xs font-mono">
                <span className="font-bold flex items-center gap-1.5" style={{ color: 'var(--pb-accent)' }}>
                  <ArrowRightLeft className="w-3.5 h-3.5" />
                  COMPARE ({comparedModules.length}/2 selected)
                </span>
                <button
                  onClick={() => setCompareIds([])}
                  className="px-2 py-0.5 rounded border flex items-center gap-1 cursor-pointer"
                  style={{ borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
                >
                  <X className="w-3 h-3" /> Close
                </button>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {comparedModules.map((m) => (
                  <div
                    key={m.id}
                    className="p-3 rounded-lg border space-y-1.5"
                    style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
                  >
                    <div className="flex items-center justify-between font-mono font-bold">
                      <span>{m.name}</span>
                      <span style={{ color: 'var(--pb-accent)' }}>★ {m.starsLabel} · {m.runtime}</span>
                    </div>
                    <div style={{ color: 'var(--pb-muted)' }}>
                      <strong style={{ color: 'var(--pb-text)' }}>Best for:</strong> {m.bestFor}
                    </div>
                    <div style={{ color: 'var(--pb-muted)' }}>
                      <strong style={{ color: 'var(--pb-warn)' }}>Trade-off:</strong> {m.tradeoff}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Clean Module Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {filteredModules.map((mod) => {
              const mounted = activeAgent.moduleIds.includes(mod.id);
              const comparing = compareIds.includes(mod.id);
              return (
                <div
                  key={mod.id}
                  className="gsap-hub-card rounded-xl border p-4 flex flex-col justify-between gap-3 transition-transform hover:-translate-y-0.5"
                  style={{
                    background: 'var(--pb-panel)',
                    borderColor: mounted ? 'var(--pb-accent)' : 'var(--pb-border)',
                  }}
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-bold text-sm">{mod.name}</span>
                          <span
                            className="px-1.5 py-0.5 rounded text-[11px] font-mono border"
                            style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
                          >
                            {mod.slotLabel}
                          </span>
                        </div>
                        <div className="text-xs font-mono mt-0.5" style={{ color: 'var(--pb-accent)' }}>
                          ★ {mod.starsLabel} · {mod.runtime} {mod.zeroApiKey ? '· $0 key' : ''}
                        </div>
                      </div>

                      <button
                        onClick={() => onToggleModule(mod.id)}
                        className="px-2.5 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1 cursor-pointer shrink-0"
                        style={{
                          background: mounted ? 'var(--pb-accent)' : 'var(--pb-bg)',
                          color: mounted ? 'var(--pb-accent-ink)' : 'var(--pb-text)',
                          border: `1px solid ${mounted ? 'var(--pb-accent)' : 'var(--pb-border)'}`,
                        }}
                      >
                        {mounted ? (
                          <>
                            <Check className="w-3.5 h-3.5" /> Patched
                          </>
                        ) : (
                          '+ Patch In'
                        )}
                      </button>
                    </div>

                    <p className="text-xs leading-relaxed" style={{ color: 'var(--pb-muted)' }}>
                      {mod.whatItDoes}
                    </p>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t text-xs font-mono" style={{ borderColor: 'var(--pb-border)' }}>
                    <a
                      href={mod.repoUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center gap-1 hover:underline"
                      style={{ color: 'var(--pb-muted)' }}
                    >
                      {mod.repo} <ExternalLink className="w-3 h-3" />
                    </a>
                    <button
                      onClick={() => toggleCompare(mod.id)}
                      className="px-2 py-0.5 rounded border cursor-pointer"
                      style={{
                        background: comparing ? 'var(--pb-accent-soft)' : 'transparent',
                        borderColor: comparing ? 'var(--pb-accent)' : 'var(--pb-border)',
                        color: comparing ? 'var(--pb-accent)' : 'var(--pb-muted)',
                      }}
                    >
                      {comparing ? 'Comparing' : 'Compare'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ==================== TAB 3: + CONNECT YOUR OWN TOOL / REPO ==================== */}
      {hubTab === 'connect' && (
        <div className="space-y-4">
          {/* Option A: Paste any GitHub Repo URL */}
          <div
            className="rounded-xl border p-4 space-y-3"
            style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
          >
            <div>
              <span
                className="px-2 py-0.5 rounded text-xs font-mono font-bold"
                style={{ background: 'var(--pb-accent-soft)', color: 'var(--pb-accent)' }}
              >
                GITHUB REPO → 1-CLICK MODULE
              </span>
              <h2 className="text-sm font-bold font-mono mt-2">
                Connect Any Open-Source GitHub Repo Directly into {activeAgent.name}
              </h2>
              <p className="text-xs mt-1" style={{ color: 'var(--pb-muted)' }}>
                Paste any GitHub URL. Patchbay inspects its README, detects its command & env keys,
                and lets you wire it straight into your agent&apos;s cable graph and config in 1 click.
              </p>
            </div>

            <form onSubmit={runForge} className="flex flex-col sm:flex-row gap-2">
              <input
                value={forgeUrl}
                onChange={(e) => setForgeUrl(e.target.value)}
                placeholder="https://github.com/owner/repo"
                className="flex-1 px-3 py-2 rounded-lg border text-xs font-mono outline-none"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <button
                type="submit"
                disabled={forging}
                className="px-4 py-2 rounded-lg text-xs font-mono font-bold flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
                style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
              >
                <Sparkles className="w-3.5 h-3.5" />
                {forging ? 'Analyzing...' : 'Analyze Repo'}
              </button>
            </form>

            {forgeError && (
              <div className="text-xs font-mono" style={{ color: 'var(--pb-danger)' }}>
                {forgeError}
              </div>
            )}

            {forgeResult && (
              <div
                className="p-3.5 rounded-lg border space-y-3 text-xs font-mono"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-accent)' }}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-sm">{forgeResult.repo}</div>
                    <div style={{ color: 'var(--pb-muted)' }}>
                      Command: <code style={{ color: 'var(--pb-accent)' }}>{forgeResult.command} {forgeResult.args.join(' ')}</code>
                    </div>
                  </div>
                  <button
                    onClick={patchForgedRepo}
                    className="px-3.5 py-2 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                    style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
                  >
                    <PlugZap className="w-3.5 h-3.5" /> Patch Directly into {activeAgent.name}
                  </button>
                </div>
                <pre className="p-2.5 rounded border whitespace-pre-wrap leading-relaxed overflow-x-auto" style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}>
                  {forgeResult.mcpSnippet}
                </pre>
              </div>
            )}
          </div>

          {/* Option B: Plug your own private/local MCP command */}
          <form
            onSubmit={handleAddManualMcp}
            className="rounded-xl border p-4 space-y-3 text-xs font-mono"
            style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
          >
            <div>
              <div className="font-bold text-sm" style={{ color: 'var(--pb-accent)' }}>
                Or Connect Your Own Private / Local MCP Server
              </div>
              <p className="mt-0.5 font-sans" style={{ color: 'var(--pb-muted)' }}>
                Have your own internal script or MCP server? Plug it right into {activeAgent.name}&apos;s
                cable graph and config.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                value={customName}
                onChange={(e) => setCustomName(e.target.value)}
                placeholder="Tool name (e.g. My Notion MCP)"
                className="px-3 py-2 rounded-lg border outline-none"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <input
                value={customCmd}
                onChange={(e) => setCustomCmd(e.target.value)}
                placeholder="Command (e.g. npx -y my-mcp-server)"
                className="px-3 py-2 rounded-lg border outline-none"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <input
                value={customEnvKey}
                onChange={(e) => setCustomEnvKey(e.target.value)}
                placeholder="Optional ENV key name (e.g. NOTION_TOKEN — never paste the secret here)"
                className="px-3 py-2 rounded-lg border outline-none"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
              <input
                value={customDesc}
                onChange={(e) => setCustomDesc(e.target.value)}
                placeholder="Short description for SKILL.md"
                className="px-3 py-2 rounded-lg border outline-none"
                style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
              />
            </div>
            <button
              type="submit"
              className="px-4 py-2 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer"
              style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
            >
              <Plus className="w-3.5 h-3.5" /> Wire Custom Tool to {activeAgent.name}
            </button>
          </form>
        </div>
      )}
    </div>
  );
}
