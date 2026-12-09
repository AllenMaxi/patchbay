'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion, AnimatePresence } from 'framer-motion';
import {
  BUILTIN_GUARDRAILS,
  HERMES_PROFILES,
  MODULES,
  type AgentTemplate,
  type HarnessId,
  type HermesBackend,
  type ModuleManifest,
  type PanicState,
  type RoutineJob,
} from '@patchbay/registry';
import {
  buildAgentFromTemplate,
  createInitialFleet,
  type ChatMessage,
  type MachineScanResult,
  type PatchbayAgent,
  type ProviderConfig,
} from '@/lib/types';
import { CommandPalette, type PaletteAction } from '@/components/CommandPalette';
import { AgentChatPane } from '@/components/AgentChatPane';
import { HermesEasyDeck } from '@/components/HermesEasyDeck';
import { PatchbayGraph } from '@/components/PatchbayGraph';
import { GuardrailsAndRoutines } from '@/components/GuardrailsAndRoutines';
import { HubPanel } from '@/components/HubPanel';
import { RightInspector } from '@/components/RightInspector';
import { PanicStopBanner } from '@/components/PanicStopBanner';
import { BOT_AVATARS, BotAvatar, type BotAvatarId } from '@/components/BotAvatar';
import {
  Code2,
  Compass,
  HardDriveDownload,
  Import,
  MessageSquare,
  Plus,
  PowerOff,
  Sliders,
  Terminal,
  Trash2,
} from 'lucide-react';

const PALETTES = [
  { id: 'midnight-studio', label: 'Midnight Studio' },
  { id: 'cyber-garden', label: 'Cyber-Garden' },
  { id: 'lisbon-azulejo', label: 'Lisbon Azulejo' },
  { id: 'phosphor-amber', label: 'Phosphor Amber' },
  { id: 'blueprint-paper', label: 'Blueprint Paper' },
] as const;

const TEXTURES = [
  { cls: '', label: 'Clean' },
  { cls: 'tex-dots', label: 'Dots' },
  { cls: 'tex-grid', label: 'Grid' },
  { cls: 'tex-scanlines', label: 'CRT' },
] as const;

const STORAGE_KEY = 'patchbay_fleet_v1';
const TEMPLATES_KEY = 'patchbay_custom_templates_v1';
const PANIC_STORAGE_KEY = 'patchbay_panic_state_v1';

const EMPTY_PANIC: PanicState = {
  active: false,
  triggeredAt: null,
  disabledSchedules: [],
  inFlightRuns: [],
};

export default function PatchbayDesktopApp() {
  const [view, setView] = useState<'control' | 'studio' | 'hub'>('control');
  const [isElectronMac, setIsElectronMac] = useState(false);
  const shellRef = useRef<HTMLDivElement>(null);
  const sweepRef = useRef<HTMLDivElement>(null);
  const [agents, setAgents] = useState<PatchbayAgent[]>(() => createInitialFleet());
  const [activeAgentId, setActiveAgentId] = useState<string>('agent-hermes-ops');
  const [customTemplates, setCustomTemplates] = useState<AgentTemplate[]>([]);
  const [scope, setScope] = useState<'project' | 'global'>('project');
  const [showDevInspector, setShowDevInspector] = useState(false); // Hidden by default for Grok-Bot simplicity!
  const [quickApplying, setQuickApplying] = useState(false);
  const [paletteIdx, setPaletteIdx] = useState(0);
  const [textureIdx, setTextureIdx] = useState(0);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [scanResult, setScanResult] = useState<MachineScanResult | null>(null);
  const [showNewAgentModal, setShowNewAgentModal] = useState(false);
  const [newAgentName, setNewAgentName] = useState('');
  const [newAgentHarness, setNewAgentHarness] = useState<HarnessId>('hermes');
  const [newAgentAvatar, setNewAgentAvatar] = useState<BotAvatarId>('hermes');
  const [panicState, setPanicState] = useState<PanicState>(EMPTY_PANIC);
  const [panicPersistedOnDisk, setPanicPersistedOnDisk] = useState(false);

  const [providerConfig, setProviderConfig] = useState<ProviderConfig>({
    mode: 'demo',
    apiKey: '',
    model: 'gemini-2.5-flash',
    ollamaUrl: 'http://127.0.0.1:11434',
  });

  useEffect(() => {
    const desk = (window as unknown as { patchbayDesktop?: { isDesktop?: boolean; platform?: string } }).patchbayDesktop;
    if (desk?.isDesktop && desk.platform === 'darwin') {
      setIsElectronMac(true);
    }
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as PatchbayAgent[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          setAgents(parsed);
          setActiveAgentId(parsed[0].id);
        }
      }
      const savedTpls = localStorage.getItem(TEMPLATES_KEY);
      if (savedTpls) {
        const parsedTpls = JSON.parse(savedTpls) as AgentTemplate[];
        if (Array.isArray(parsedTpls)) setCustomTemplates(parsedTpls);
      }
      const savedPanic = localStorage.getItem(PANIC_STORAGE_KEY);
      if (savedPanic) {
        const parsedPanic = JSON.parse(savedPanic) as PanicState;
        if (parsedPanic && typeof parsedPanic.active === 'boolean') {
          setPanicState(parsedPanic);
          if (parsedPanic.active) {
            setAgents((prev) =>
              prev.map((a) => ({
                ...a,
                status: 'paused',
                routines: a.routines.map((r) => ({ ...r, enabled: false, lastStatus: 'paused' })),
              })),
            );
          }
        }
      }
    } catch {
      // Ignore storage errors
    }

    // Hydrate durable panic lock from disk so restarts never silently re-arm crons
    fetch('/api/local/crons/panic')
      .then((res) => res.json())
      .then((data: { ok?: boolean; persistedOnDisk?: boolean; state?: PanicState }) => {
        if (data?.ok && data.state) {
          setPanicPersistedOnDisk(Boolean(data.persistedOnDisk));
          if (data.state.active) {
            setPanicState(data.state);
            setAgents((prev) =>
              prev.map((a) => ({
                ...a,
                status: 'paused',
                routines: a.routines.map((r) => ({
                  ...r,
                  enabled: false,
                  lastStatus: 'paused',
                })),
              })),
            );
          }
        }
      })
      .catch(() => {
        // Cloud / static demo fallback uses localStorage
      });
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(agents));
    } catch {
      // Ignore quota errors
    }
  }, [agents]);

  useEffect(() => {
    try {
      localStorage.setItem(TEMPLATES_KEY, JSON.stringify(customTemplates));
    } catch {
      // Ignore quota errors
    }
  }, [customTemplates]);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => setToast((curr) => (curr === msg ? null : curr)), 3200);
  }, []);

  const runMachineScan = useCallback(async () => {
    try {
      const res = await fetch('/api/local/scan');
      const data = (await res.json()) as MachineScanResult;
      if (data.ok) {
        setScanResult(data);
      }
    } catch {
      // Static mode
    }
  }, []);

  useEffect(() => {
    runMachineScan();
  }, [runMachineScan]);

  const activeAgent = useMemo(
    () => agents.find((a) => a.id === activeAgentId) ?? agents[0],
    [agents, activeAgentId],
  );

  const totalActiveCrons = useMemo(
    () =>
      agents.reduce(
        (sum, ag) => sum + ag.routines.filter((r) => r.enabled).length,
        0,
      ),
    [agents],
  );

  const updateActiveAgent = useCallback(
    (updater: (curr: PatchbayAgent) => PatchbayAgent) => {
      setAgents((prev) => prev.map((a) => (a.id === activeAgent.id ? updater(a) : a)));
    },
    [activeAgent.id],
  );

  const persistPanicState = useCallback(async (next: PanicState) => {
    setPanicState(next);
    try {
      localStorage.setItem(PANIC_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore quota errors
    }
    try {
      const res = await fetch('/api/local/crons/panic', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(next),
      });
      const data = await res.json();
      if (data?.ok) {
        setPanicPersistedOnDisk(Boolean(data.persistedOnDisk));
      }
    } catch {
      setPanicPersistedOnDisk(false);
    }
  }, []);

  const stopAllFleetCrons = useCallback(() => {
    const nowIso = new Date().toISOString();
    const disabledSchedules: PanicState['disabledSchedules'] = [];
    const inFlightRuns: PanicState['inFlightRuns'] = [];

    for (const a of agents) {
      for (const r of a.routines) {
        if (r.enabled) {
          disabledSchedules.push({
            agentId: a.id,
            agentName: a.name,
            routineId: r.id,
            routineName: r.name,
            cronExpression: r.cronExpression,
            humanSchedule: r.humanSchedule,
          });
        }
        const rs = r.runState ?? 'idle';
        if (rs === 'running' || rs === 'cancelling' || rs === 'finishing') {
          inFlightRuns.push({
            agentId: a.id,
            agentName: a.name,
            routineId: r.id,
            routineName: r.name,
            runState: 'cancelling',
            updatedAt: nowIso,
          });
        }
      }
    }

    const nextPanic: PanicState = {
      active: true,
      triggeredAt: nowIso,
      disabledSchedules,
      inFlightRuns,
    };

    setAgents((prev) =>
      prev.map((a) => ({
        ...a,
        status: a.routines.length > 0 ? 'paused' : a.status,
        routines: a.routines.map((r) => {
          const rs = r.runState ?? 'idle';
          const isRunning = rs === 'running' || rs === 'cancelling' || rs === 'finishing';
          return {
            ...r,
            enabled: false,
            lastStatus: 'paused',
            runState: isRunning ? 'cancelling' : rs,
            lastRunLabel: isRunning
              ? 'Schedule disabled · cancelling in-flight run'
              : 'Schedule disabled (persisted)',
          };
        }),
      })),
    );

    void persistPanicState(nextPanic);
    showToast(
      `Panic Stop persisted: ${disabledSchedules.length} schedule(s) disabled · ${inFlightRuns.length} run(s) cancelling.`,
    );
  }, [agents, persistPanicState, showToast]);

  const handleMarkRunStopped = useCallback(
    (agentId: string, routineId: string) => {
      const nowIso = new Date().toISOString();
      const nextPanic: PanicState = {
        ...panicState,
        inFlightRuns: panicState.inFlightRuns.map((r) =>
          r.agentId === agentId && r.routineId === routineId
            ? { ...r, runState: 'cancelled', updatedAt: nowIso }
            : r,
        ),
      };
      setAgents((prev) =>
        prev.map((a) =>
          a.id === agentId
            ? {
                ...a,
                routines: a.routines.map((r) =>
                  r.id === routineId
                    ? { ...r, runState: 'cancelled', lastRunLabel: 'Cancelled by operator' }
                    : r,
                ),
              }
            : a,
        ),
      );
      void persistPanicState(nextPanic);
      showToast('Marked in-flight run as cancelled (persisted to disk).');
    },
    [panicState, persistPanicState, showToast],
  );

  const handleUnlockPanic = useCallback(() => {
    void persistPanicState(EMPTY_PANIC);
    setAgents((prev) =>
      prev.map((a) => ({
        ...a,
        status: a.status === 'paused' ? 'online' : a.status,
      })),
    );
    showToast('Global Panic Lock cleared. Schedules stay disabled until you arm them individually.');
  }, [persistPanicState, showToast]);

  const handleImportMyHermes = useCallback(() => {
    const local = scanResult?.hermesLocal;
    const knownIds = (local?.mcpServers ?? []).filter((id) =>
      MODULES.some((m) => m.id === id),
    );
    const unknownIds = (local?.mcpServers ?? []).filter(
      (id) => !MODULES.some((m) => m.id === id),
    );

    const importedCustom: ModuleManifest[] = unknownIds.map((id) => ({
      id,
      name: id,
      repo: `hermes-local/${id}`,
      repoUrl: 'https://github.com/NousResearch',
      license: 'Local',
      starsLabel: 'Yours',
      starsApprox: 0,
      slot: 'docs',
      slotLabel: 'Imported MCP',
      runtime: 'npx',
      requiresBinary: ['npx'],
      zeroApiKey: true,
      tagline: 'Imported from your real ~/.hermes/config.yaml',
      whatItDoes: 'Existing MCP server already configured in your local Hermes setup.',
      bestFor: 'Preserving your real Hermes workflow inside Patchbay.',
      tradeoff: 'Managed directly from your ~/.hermes/config.yaml.',
      mcp: { transport: 'stdio', command: 'npx', args: ['-y', id] },
      envVars: [],
      skillInstructions: [`Use existing Hermes MCP server "${id}".`],
      tags: ['imported', 'hermes'],
    }));

    const validBackends: HermesBackend[] = ['local', 'docker', 'modal', 'daytona', 'ssh'];
    const backend: HermesBackend =
      local?.backend && validBackends.includes(local.backend as HermesBackend)
        ? (local.backend as HermesBackend)
        : 'local';

    const existingReal = agents.find((a) => a.id === 'agent-my-real-hermes');
    const importedAgent: PatchbayAgent = {
      id: 'agent-my-real-hermes',
      name: 'My Hermes (Live)',
      handle: '@my-hermes',
      role: 'IMPORTED',
      color: '#10f5a8',
      avatar: 'hermes',
      harness: 'hermes',
      status: 'online',
      moduleIds:
        knownIds.length + unknownIds.length > 0
          ? [...knownIds, ...unknownIds]
          : ['playwright-mcp', 'context7'],
      customModules: importedCustom,
      hermesSettings: {
        ...HERMES_PROFILES['safe-local'].settings,
        backend,
        provider: local?.provider || 'openrouter',
        model: local?.model || 'anthropic/claude-sonnet-4',
        memoryCompression: local?.compressionEnabled ?? true,
        skillsWriteApproval: local?.skillsWriteApproval ?? true,
      },
      guardrails: BUILTIN_GUARDRAILS.map((g) => ({ ...g })),
      routines: [],
      systemPrompt: 'Connected directly to your real local Hermes Agent setup.',
      messages: [
        {
          id: `welcome-real-${Date.now()}`,
          role: 'assistant',
          timestamp: 'Just now',
          engine: 'hermes-imported',
          content: `**My Hermes (Live)** imported from your Mac!\n\n• **Config:** \`${local?.configFound ? '~/.hermes/config.yaml detected' : 'Ready to initialize ~/.hermes/config.yaml'}\`\n• **Backend:** \`${backend}\` · **Model:** \`${local?.model || 'default'}\`\n• **Existing Skills:** ${local?.skills?.length ?? 0} · **Memories:** ${local?.memories?.length ?? 0}\n\nYou can talk directly to Hermes below or wire new open-source tools in **Studio & Rig**.`,
        },
      ],
    };

    if (existingReal) {
      setAgents((prev) => prev.map((a) => (a.id === importedAgent.id ? importedAgent : a)));
    } else {
      setAgents((prev) => [importedAgent, ...prev]);
    }
    setActiveAgentId(importedAgent.id);
    if (scanResult?.binaries?.hermes?.installed) {
      setProviderConfig((p) => ({ ...p, mode: 'hermes-cli' }));
    }
    setView('control');
    showToast('Imported your real Hermes setup into "My Hermes (Live)"!');
  }, [agents, scanResult, showToast]);

  const handleQuickApply = useCallback(async () => {
    setQuickApplying(true);
    try {
      const res = await fetch('/api/local/apply', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          agentName: activeAgent.name,
          harness: activeAgent.harness,
          moduleIds: activeAgent.moduleIds,
          customModules: activeAgent.customModules ?? [],
          hermesSettings: activeAgent.hermesSettings,
          guardrails: activeAgent.guardrails,
          routines: activeAgent.routines,
          globalPanicActive: panicState.active,
          systemPrompt: activeAgent.systemPrompt,
          scope,
        }),
      });
      const data = await res.json();
      if (data.ok) {
        showToast(`Saved ${data.written.length} files for ${activeAgent.name} (auto-backup active)`);
      } else {
        showToast(data.error || 'Could not apply locally');
      }
    } catch {
      showToast('Local apply works when running Patchbay Desktop / localhost');
    } finally {
      setQuickApplying(false);
    }
  }, [activeAgent, scope, showToast]);

  const cyclePalette = useCallback(() => {
    setPaletteIdx((i) => (i + 1) % PALETTES.length);
    if (sweepRef.current) {
      gsap.fromTo(
        sweepRef.current,
        { opacity: 0.28, xPercent: -100 },
        { opacity: 0, xPercent: 100, duration: 0.65, ease: 'power3.out' },
      );
    }
  }, []);

  // GSAP initial desktop entrance stagger for sidebar agents
  useEffect(() => {
    if (!shellRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '.gsap-agent-item',
        { opacity: 0, x: -10 },
        { opacity: 1, x: 0, duration: 0.35, stagger: 0.06, ease: 'power3.out' },
      );
    }, shellRef);
    return () => ctx.revert();
  }, []);

  const cycleTexture = useCallback(() => {
    setTextureIdx((i) => (i + 1) % TEXTURES.length);
  }, []);

  // Devcon Lisbon Global Hotkeys (⌘K, C, T, 1/2/3)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
        return;
      }
      if (e.key === 'Escape') {
        setCmdOpen(false);
        setShowNewAgentModal(false);
        return;
      }
      const tag = (document.activeElement?.tagName ?? '').toLowerCase();
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;
      if (e.key.toLowerCase() === 'c') cyclePalette();
      if (e.key.toLowerCase() === 't') cycleTexture();
      if (e.key === '1') setView('control');
      if (e.key === '2') setView('studio');
      if (e.key === '3') setView('hub');
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [cyclePalette, cycleTexture]);

  function handleToggleModule(modId: string) {
    updateActiveAgent((a) => {
      const exists = a.moduleIds.includes(modId);
      return {
        ...a,
        moduleIds: exists
          ? a.moduleIds.filter((id) => id !== modId)
          : [...a.moduleIds, modId],
      };
    });
  }

  function handleAddCustomModule(mod: ModuleManifest) {
    updateActiveAgent((a) => {
      const existingCustom = (a.customModules ?? []).filter((m) => m.id !== mod.id);
      const nextIds = a.moduleIds.includes(mod.id) ? a.moduleIds : [...a.moduleIds, mod.id];
      return {
        ...a,
        customModules: [mod, ...existingCustom],
        moduleIds: nextIds,
      };
    });
    setView('studio');
    showToast(`Patched "${mod.name}" directly into ${activeAgent.name}!`);
  }

  function handleCreateAgent(e: React.FormEvent) {
    e.preventDefault();
    const name = newAgentName.trim() || `Agent ${agents.length + 1}`;
    const handle = `@${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 16)}`;
    const created: PatchbayAgent = {
      id: `agent-${Date.now()}`,
      name,
      handle,
      role: newAgentHarness.toUpperCase(),
      color: '#10f5a8',
      avatar: newAgentAvatar,
      harness: newAgentHarness,
      status: 'online',
      moduleIds: ['playwright-mcp', 'context7'],
      customModules: [],
      hermesSettings: { ...HERMES_PROFILES['safe-local'].settings },
      guardrails: BUILTIN_GUARDRAILS.map((g) => ({ ...g })),
      routines: [],
      systemPrompt: `You are ${name}, a focused agent running on ${newAgentHarness}.`,
      messages: [
        {
          id: `welcome-${Date.now()}`,
          role: 'assistant',
          timestamp: 'Just now',
          engine: 'patchbay-ready',
          content: `**${name}** created on **${newAgentHarness}**. Wire tools in **Studio & Rig** or give me your first task below.`,
        },
      ],
    };
    setAgents((prev) => [created, ...prev]);
    setActiveAgentId(created.id);
    setNewAgentName('');
    setShowNewAgentModal(false);
    setView('control');
    showToast(`Created agent ${name}`);
  }

  function handleRunRoutineNow(rt: RoutineJob) {
    if (panicState.active) {
      showToast('Global Panic Lock is active — unlock it before running routines.');
      return;
    }
    const targetAgentId = activeAgent.id;
    const now = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    updateActiveAgent((a) => ({
      ...a,
      routines: a.routines.map((r) =>
        r.id === rt.id
          ? { ...r, lastStatus: 'running', runState: 'running', lastRunLabel: `Running (${now})` }
          : r,
      ),
      messages: [
        ...a.messages,
        {
          id: `rt-run-${Date.now()}`,
          role: 'assistant',
          timestamp: now,
          engine: `routine (${rt.name})`,
          usedTools: a.moduleIds.slice(0, 2),
          content: `⏰ **Routine started: ${rt.name}**\n> "${rt.prompt}"\n\nSchedule: \`${rt.cronExpression}\` (${rt.humanSchedule}). Run is currently in flight — press **Stop All Crons** anytime to test cancelling vs. disabling schedules.`,
        },
      ],
    }));
    showToast(`Running "${rt.name}" (in-flight)...`);

    // Settle to finished after 6s unless cancelled via Panic Stop
    setTimeout(() => {
      setAgents((prev) =>
        prev.map((a) =>
          a.id === targetAgentId
            ? {
                ...a,
                routines: a.routines.map((r) =>
                  r.id === rt.id && r.runState === 'running'
                    ? { ...r, lastStatus: 'ok', runState: 'finished', lastRunLabel: `Finished ${now}` }
                    : r,
                ),
              }
            : a,
        ),
      );
    }, 6000);
  }

  const paletteActions: PaletteAction[] = useMemo(
    () => [
      { id: 'import-hermes', label: 'Import My Real Hermes (~/.hermes/config.yaml)', hint: 'LIVE', run: handleImportMyHermes },
      { id: 'apply', label: `Apply ${activeAgent.name} changes to disk`, hint: 'SAVE', run: handleQuickApply },
      { id: 'dev', label: 'Toggle Dev Inspector (YAML / .env / Doctor)', hint: 'DEV', run: () => setShowDevInspector((v) => !v) },
      { id: 'v1', label: 'Open Control Room (Chat & Approvals)', hint: '1', run: () => setView('control') },
      { id: 'v2', label: 'Open Studio & Rig (Hermes Easy Mode + Cables)', hint: '2', run: () => setView('studio') },
      { id: 'v3', label: 'Open Templates, Arsenal & Connect Your Tool', hint: '3', run: () => setView('hub') },
      { id: 'stop', label: 'STOP ALL CRONS & ROUTINES (Global Panic)', hint: 'SAFE', run: stopAllFleetCrons },
      { id: 'theme', label: 'Rotate Devcon Lisbon theme palette', hint: 'C', run: cyclePalette },
      { id: 'tex', label: 'Cycle background texture', hint: 'T', run: cycleTexture },
      ...agents.map((ag) => ({
        id: `ag-${ag.id}`,
        label: `Switch agent → ${ag.name} (${ag.harness})`,
        hint: ag.handle,
        run: () => setActiveAgentId(ag.id),
      })),
    ],
    [activeAgent.name, agents, cyclePalette, cycleTexture, handleImportMyHermes, handleQuickApply, stopAllFleetCrons],
  );

  const activePalette = PALETTES[paletteIdx];
  const activeTexture = TEXTURES[textureIdx];
  const hermesDetected = Boolean(
    scanResult?.binaries?.hermes?.installed || scanResult?.hermesLocal?.configFound,
  );

  return (
    <div
      ref={shellRef}
      data-palette={activePalette.id}
      className="h-screen w-screen overflow-hidden flex flex-col relative"
      style={{ background: 'var(--pb-bg)', color: 'var(--pb-text)' }}
    >
      {/* GSAP Kinetic Theme-Switch Sweep Overlay */}
      <div
        ref={sweepRef}
        className="pointer-events-none fixed inset-0 z-40 opacity-0"
        style={{
          background:
            'linear-gradient(110deg, transparent 20%, var(--pb-accent) 50%, transparent 80%)',
        }}
      />
      {/* ==================== CLEAN, AIRY DESKTOP TITLEBAR ==================== */}
      <header
        className={`h-12 ${isElectronMac ? 'pl-20 pr-4' : 'px-4'} flex items-center justify-between gap-3 border-b shrink-0 select-none`}
        style={{
          background: 'var(--pb-sidebar)',
          borderColor: 'var(--pb-border)',
          WebkitAppRegion: 'drag',
        } as React.CSSProperties}
      >
        <div className="flex items-center gap-2.5 min-w-0" style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}>
          <span
            className="w-2.5 h-2.5 rounded-full led-live shrink-0"
            style={{ background: 'var(--pb-accent)', boxShadow: '0 0 8px var(--pb-glow)' }}
          />
          <span className="font-mono text-xs font-bold tracking-wider">PATCHBAY</span>
          <span
            className="hidden sm:inline px-2 py-0.5 rounded-full text-[11px] font-mono"
            style={{ background: 'var(--pb-panel)', color: 'var(--pb-muted)', border: '1px solid var(--pb-border)' }}
          >
            {activeAgent.name} · {activeAgent.harness}
          </span>
        </div>

        {/* Clean Action Cluster — Zero Clipping on Laptop Widths */}
        <div
          className="flex items-center gap-1.5 font-mono text-xs shrink-0"
          style={{ WebkitAppRegion: 'no-drag' } as React.CSSProperties}
        >
          <button
            onClick={() => setCmdOpen(true)}
            title="Open Command Palette (⌘K)"
            className="px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer hover:opacity-90"
            style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
          >
            <Terminal className="w-3.5 h-3.5" style={{ color: 'var(--pb-accent)' }} />
            <span className="hidden md:inline">Commands</span>
            <span className="text-[11px]" style={{ color: 'var(--pb-text)' }}>⌘K</span>
          </button>

          {(totalActiveCrons > 0 ||
            agents.some((a) => a.routines.some((r) => r.runState === 'running')) ||
            panicState.active) && (
            <button
              onClick={panicState.active ? handleUnlockPanic : stopAllFleetCrons}
              title={
                panicState.active
                  ? 'Global Panic Lock is active (persisted) — click to unlock'
                  : 'Disable all schedules & cancel in-flight runs (persists across restarts)'
              }
              className="px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer"
              style={{
                borderColor: 'var(--pb-danger)',
                background: panicState.active ? 'var(--pb-danger)' : 'rgba(251,113,133,0.12)',
                color: panicState.active ? '#190409' : 'var(--pb-danger)',
                fontWeight: panicState.active ? 700 : 500,
              }}
            >
              <PowerOff className="w-3.5 h-3.5" />
              <span>
                {panicState.active
                  ? 'Panic Locked'
                  : `Stop ${totalActiveCrons} Crons`}
              </span>
            </button>
          )}

          <button
            onClick={cyclePalette}
            title={`Theme: ${activePalette.label} (Press C)`}
            className="px-2 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer"
            style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
          >
            <span className="w-2 h-2 rounded-full" style={{ background: 'var(--pb-accent)' }} />
            <span className="text-[11px]" style={{ color: 'var(--pb-muted)' }}>C</span>
          </button>

          <button
            onClick={() => setShowDevInspector((v) => !v)}
            title="Show/Hide YAML, .env, SKILL.md & Doctor"
            className="px-2.5 py-1.5 rounded-lg border flex items-center gap-1.5 cursor-pointer"
            style={{
              background: showDevInspector ? 'var(--pb-accent-soft)' : 'var(--pb-panel)',
              borderColor: showDevInspector ? 'var(--pb-accent)' : 'var(--pb-border)',
              color: showDevInspector ? 'var(--pb-accent)' : 'var(--pb-muted)',
            }}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">YAML / Doctor</span>
          </button>

          <button
            onClick={handleQuickApply}
            disabled={quickApplying}
            className="px-3 py-1.5 rounded-lg font-bold flex items-center gap-1.5 cursor-pointer transition hover:opacity-90 disabled:opacity-50"
            style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
          >
            <HardDriveDownload className="w-3.5 h-3.5" />
            <span>{quickApplying ? 'Saving...' : 'Apply'}</span>
          </button>
        </div>
      </header>

      {/* PERSISTED GLOBAL PANIC STATUS PANEL (Separate Schedules Disabled vs In-Flight Runs) */}
      <PanicStopBanner
        panicState={panicState}
        persistedOnDisk={panicPersistedOnDisk}
        onMarkRunStopped={handleMarkRunStopped}
        onUnlockPanic={handleUnlockPanic}
      />

      {/* ==================== DESKTOP SHELL ==================== */}
      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* LEFT SIDEBAR: GROK-BOT SIMPLE AGENT ROSTER */}
        <aside
          className="w-56 lg:w-60 shrink-0 border-r p-3 flex flex-col justify-between gap-3 overflow-y-auto pb-scroll"
          style={{ background: 'var(--pb-sidebar)', borderColor: 'var(--pb-border)' }}
        >
          <div className="space-y-4">
            <nav className="space-y-1 text-xs font-medium">
              {[
                { id: 'control', label: 'Talk to Agents', icon: MessageSquare, key: '1' },
                { id: 'studio', label: 'Setup & Safety', icon: Sliders, key: '2' },
                { id: 'hub', label: 'Tools & Templates', icon: Compass, key: '3' },
              ].map((item) => {
                const Icon = item.icon;
                const active = view === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setView(item.id as typeof view)}
                    className="w-full px-2.5 py-2 rounded-lg border flex items-center justify-between transition cursor-pointer"
                    style={{
                      background: active ? 'var(--pb-accent-soft)' : 'transparent',
                      borderColor: active ? 'var(--pb-accent)' : 'transparent',
                      color: active ? 'var(--pb-accent)' : 'var(--pb-muted)',
                      fontWeight: active ? 700 : 500,
                    }}
                  >
                    <span className="flex items-center gap-2">
                      <Icon className="w-4 h-4" />
                      {item.label}
                    </span>
                    <span className="text-[10px] opacity-70">{item.key}</span>
                  </button>
                );
              })}
            </nav>

            {/* 1-Click Import Real Hermes Banner */}
            {hermesDetected && !agents.some((a) => a.id === 'agent-my-real-hermes') && (
              <button
                onClick={handleImportMyHermes}
                className="w-full p-2.5 rounded-xl border text-left font-mono text-xs space-y-1 cursor-pointer transition hover:opacity-90"
                style={{
                  background: 'var(--pb-accent-soft)',
                  borderColor: 'var(--pb-accent)',
                  color: 'var(--pb-text)',
                }}
              >
                <div className="font-bold flex items-center gap-1.5" style={{ color: 'var(--pb-accent)' }}>
                  <Import className="w-3.5 h-3.5" /> Import My Hermes
                </div>
                <div className="text-[11px]" style={{ color: 'var(--pb-muted)' }}>
                  Detected on your Mac — bring your real config in 1 click.
                </div>
              </button>
            )}

            {/* Agent Roster */}
            <div className="pt-3 border-t space-y-2" style={{ borderColor: 'var(--pb-border)' }}>
              <div
                className="px-1 flex items-center justify-between font-mono text-[11px] uppercase tracking-wider"
                style={{ color: 'var(--pb-muted)' }}
              >
                <span>Agents ({agents.length})</span>
                <button
                  onClick={() => setShowNewAgentModal(true)}
                  className="px-1.5 py-0.5 rounded flex items-center gap-1 cursor-pointer"
                  style={{ background: 'var(--pb-accent-soft)', color: 'var(--pb-accent)' }}
                >
                  <Plus className="w-3 h-3" /> New
                </button>
              </div>

              <div className="space-y-1.5">
                {agents.map((ag) => {
                  const selected = ag.id === activeAgent.id;
                  const activeCrons = ag.routines.filter((r) => r.enabled).length;
                  return (
                    <div
                      key={ag.id}
                      onClick={() => setActiveAgentId(ag.id)}
                      className="gsap-agent-item group p-2.5 rounded-xl border transition cursor-pointer space-y-1"
                      style={{
                        background: selected ? 'var(--pb-panel)' : 'transparent',
                        borderColor: selected ? 'var(--pb-accent)' : 'var(--pb-border)',
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2.5 min-w-0">
                          <BotAvatar
                            avatar={ag.avatar ?? 'hermes'}
                            mood={ag.status === 'paused' ? 'paused' : 'idle'}
                            size={32}
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold truncate">{ag.name}</div>
                            <div className="text-[11px] truncate" style={{ color: 'var(--pb-muted)' }}>
                              {ag.harness} · {ag.moduleIds.length} tools
                              {activeCrons > 0 ? ` · ${activeCrons} cron` : ''}
                            </div>
                          </div>
                        </div>
                        {agents.length > 1 && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              const next = agents.filter((x) => x.id !== ag.id);
                              setAgents(next);
                              if (selected) setActiveAgentId(next[0].id);
                            }}
                            className="opacity-0 group-hover:opacity-100 p-0.5 rounded cursor-pointer"
                            style={{ color: 'var(--pb-danger)' }}
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Local Status Pill + Open-Source Disclaimer */}
          <div
            className="p-2.5 rounded-xl border text-[11px] font-mono space-y-1.5"
            style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
          >
            <div className="flex items-center justify-between">
              <span style={{ color: 'var(--pb-muted)' }}>LOCAL</span>
              <span style={{ color: 'var(--pb-accent)' }}>
                {scanResult?.binaries?.hermes?.installed ? '● HERMES LIVE' : '● READY'}
              </span>
            </div>
            <div className="flex flex-wrap gap-1">
              {['hermes', 'npx', 'uvx', 'docker', 'ollama'].map((bin) => {
                const ok = scanResult?.binaries?.[bin]?.installed;
                return (
                  <span
                    key={bin}
                    className="px-1.5 py-0.5 rounded border text-[10px]"
                    style={{
                      background: ok ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
                      borderColor: ok ? 'var(--pb-accent)' : 'var(--pb-border)',
                      color: ok ? 'var(--pb-accent)' : 'var(--pb-muted)',
                    }}
                  >
                    {ok ? '✓' : '○'} {bin}
                  </span>
                );
              })}
            </div>
            <div className="text-[10px] leading-snug pt-0.5" style={{ color: 'var(--pb-muted)' }}>
              MIT Open Source · Keys stay on your machine.
            </div>
          </div>
        </aside>

        {/* CENTER WORKSPACE */}
        <main className={`flex-1 min-w-0 p-4 overflow-y-auto pb-scroll ${activeTexture.cls}`}>
          <AnimatePresence mode="wait">
            {view === 'control' && (
              <motion.div
                key="view-control"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="h-full"
              >
                <AgentChatPane
                  agent={activeAgent}
                  providerConfig={providerConfig}
                  scanResult={scanResult}
                  onChangeProviderConfig={setProviderConfig}
                  onAppendMessages={(msgs: ChatMessage[]) =>
                    updateActiveAgent((a) => ({
                      ...a,
                      messages: [...a.messages, ...msgs],
                    }))
                  }
                  onUpdateApproval={(msgId, decision) =>
                    updateActiveAgent((a) => ({
                      ...a,
                      messages: a.messages.map((m) =>
                        m.id === msgId && m.approval
                          ? { ...m, approval: { ...m.approval, decision } }
                          : m,
                      ),
                    }))
                  }
                  onAlwaysAllowRule={(ruleIds) =>
                    updateActiveAgent((a) => ({
                      ...a,
                      guardrails: a.guardrails.map((g) =>
                        ruleIds.includes(g.id) ? { ...g, enabled: false } : g,
                      ),
                    }))
                  }
                />
              </motion.div>
            )}

            {view === 'studio' && (
              <motion.div
                key="view-studio"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="space-y-4 pb-6"
              >
                <HermesEasyDeck
                  harness={activeAgent.harness}
                  settings={activeAgent.hermesSettings}
                  onSelectHarness={(h) =>
                    updateActiveAgent((a) => ({ ...a, harness: h, role: h.toUpperCase() }))
                  }
                  onChangeSettings={(hermesSettings) =>
                    updateActiveAgent((a) => ({ ...a, hermesSettings }))
                  }
                />

                <PatchbayGraph
                  harness={activeAgent.harness}
                  moduleIds={activeAgent.moduleIds}
                  customModules={activeAgent.customModules ?? []}
                  hermesSettings={activeAgent.hermesSettings}
                  onToggleModule={handleToggleModule}
                />

                <GuardrailsAndRoutines
                  guardrails={activeAgent.guardrails}
                  routines={activeAgent.routines}
                  globalPanicActive={panicState.active}
                  onChangeGuardrails={(guardrails) =>
                    updateActiveAgent((a) => ({ ...a, guardrails }))
                  }
                  onChangeRoutines={(routines) =>
                    updateActiveAgent((a) => ({ ...a, routines }))
                  }
                  onRunRoutineNow={handleRunRoutineNow}
                  onGlobalPanicStop={stopAllFleetCrons}
                />
              </motion.div>
            )}

            {view === 'hub' && (
              <motion.div
                key="view-hub"
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.16 }}
                className="pb-6"
              >
                <HubPanel
                  activeAgent={activeAgent}
                  customTemplates={customTemplates}
                  onLaunchTemplate={(tpl) => {
                    const created = buildAgentFromTemplate(tpl);
                    setAgents((prev) => [created, ...prev]);
                    setActiveAgentId(created.id);
                    setView('control');
                    showToast(`Launched "${tpl.name}"`);
                  }}
                  onApplyTemplateToCurrent={(tpl) => {
                    updateActiveAgent((a) => ({
                      ...a,
                      harness: tpl.harness,
                      moduleIds: [...tpl.moduleIds],
                      hermesSettings: tpl.hermesSettings
                        ? { ...tpl.hermesSettings }
                        : a.hermesSettings,
                      guardrails: BUILTIN_GUARDRAILS.map((g) => ({
                        ...g,
                        enabled: tpl.guardrailIds.includes(g.id),
                      })),
                      routines: tpl.routines.map((r) => ({ ...r })),
                      systemPrompt: tpl.systemPrompt,
                    }));
                    setView('studio');
                    showToast(`Applied "${tpl.name}" onto ${activeAgent.name}`);
                  }}
                  onSaveAsTemplate={(name, description) => {
                    const tpl: AgentTemplate = {
                      id: `custom-${Date.now()}`,
                      name,
                      badge: 'CUSTOM',
                      author: 'local',
                      description,
                      harness: activeAgent.harness,
                      accentColor: activeAgent.color,
                      moduleIds: [...activeAgent.moduleIds],
                      hermesSettings: { ...activeAgent.hermesSettings },
                      guardrailIds: activeAgent.guardrails
                        .filter((g) => g.enabled)
                        .map((g) => g.id),
                      customGuardrails: activeAgent.guardrails.filter((g) => !g.builtIn),
                      routines: activeAgent.routines.map((r) => ({ ...r })),
                      systemPrompt: activeAgent.systemPrompt,
                      builtIn: false,
                    };
                    setCustomTemplates((prev) => [tpl, ...prev]);
                    showToast(`Saved "${name}" to Templates!`);
                  }}
                  onImportTemplate={(tpl) => {
                    setCustomTemplates((prev) => [tpl, ...prev]);
                    showToast(`Imported template "${tpl.name}"`);
                  }}
                  onToggleModule={handleToggleModule}
                  onAddCustomModule={handleAddCustomModule}
                />
              </motion.div>
            )}
          </AnimatePresence>
        </main>

        {/* OPTIONAL RIGHT DEV INSPECTOR (Hidden by default — toggle with </> YAML / Doctor) */}
        {showDevInspector && (
          <RightInspector
            agent={activeAgent}
            scope={scope}
            globalPanicActive={panicState.active}
            onChangeScope={setScope}
            onAppliedToast={showToast}
          />
        )}
      </div>

      {/* NEW AGENT MODAL */}
      <AnimatePresence>
        {showNewAgentModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowNewAgentModal(false)}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
            style={{ background: 'rgba(0,0,0,0.62)', backdropFilter: 'blur(4px)' }}
          >
            <form
              onSubmit={handleCreateAgent}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-xl border p-5 space-y-4 font-mono text-xs shadow-2xl"
              style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
            >
              <div className="font-bold text-sm" style={{ color: 'var(--pb-accent)' }}>
                + Create New Agent
              </div>
              <div className="space-y-1.5">
                <label style={{ color: 'var(--pb-muted)' }}>Agent Name</label>
                <input
                  autoFocus
                  value={newAgentName}
                  onChange={(e) => setNewAgentName(e.target.value)}
                  placeholder="e.g. Hermes Research Bot"
                  className="w-full px-3 py-2 rounded-lg border outline-none"
                  style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
                />
              </div>
              <div className="space-y-1.5">
                <label style={{ color: 'var(--pb-muted)' }}>Choose Animated Bot Avatar</label>
                <div className="grid grid-cols-3 gap-2">
                  {BOT_AVATARS.map((av) => {
                    const active = newAgentAvatar === av.id;
                    return (
                      <button
                        key={av.id}
                        type="button"
                        onClick={() => setNewAgentAvatar(av.id)}
                        className="p-2 rounded-lg border flex flex-col items-center gap-1 cursor-pointer transition"
                        style={{
                          background: active ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
                          borderColor: active ? 'var(--pb-accent)' : 'var(--pb-border)',
                        }}
                      >
                        <BotAvatar avatar={av.id} size={34} />
                        <span className="text-[10px] truncate">{av.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>
              <div className="space-y-1.5">
                <label style={{ color: 'var(--pb-muted)' }}>Target Harness</label>
                <select
                  value={newAgentHarness}
                  onChange={(e) => setNewAgentHarness(e.target.value as HarnessId)}
                  className="w-full px-3 py-2 rounded-lg border outline-none"
                  style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)', color: 'var(--pb-text)' }}
                >
                  <option value="hermes">Hermes Agent (Easy Mode)</option>
                  <option value="claude-code">Claude Code</option>
                  <option value="cursor">Cursor IDE</option>
                  <option value="opencode">OpenCode</option>
                  <option value="codex">Codex CLI</option>
                  <option value="gemini-cli">Gemini CLI</option>
                  <option value="generic">Agent-Agnostic</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowNewAgentModal(false)}
                  className="px-3 py-1.5 rounded-lg border cursor-pointer"
                  style={{ borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg font-bold cursor-pointer"
                  style={{ background: 'var(--pb-accent)', color: 'var(--pb-accent-ink)' }}
                >
                  Create Agent
                </button>
              </div>
            </form>
          </motion.div>
        )}
      </AnimatePresence>

      {/* COMMAND PALETTE (⌘K) */}
      <CommandPalette
        open={cmdOpen}
        onClose={() => setCmdOpen(false)}
        actions={paletteActions}
      />

      {/* TOAST NOTIFICATION */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 px-4 py-2 rounded-xl border font-mono text-xs shadow-2xl"
            style={{
              background: 'var(--pb-panel)',
              borderColor: 'var(--pb-accent)',
              color: 'var(--pb-accent)',
              boxShadow: '0 0 24px var(--pb-glow)',
            }}
          >
            ✓ {toast}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
