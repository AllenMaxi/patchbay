'use client';

import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import {
  MODULES,
  analyzeCompatibility,
  getHarnessSpec,
  resolveModules,
  type HarnessId,
  type HermesSettings,
  type ModuleManifest,
} from '@patchbay/registry';
import { AlertTriangle, CheckCircle2, Info, Plug } from 'lucide-react';

export function PatchbayGraph({
  harness,
  moduleIds,
  customModules = [],
  hermesSettings,
  onToggleModule,
}: {
  harness: HarnessId;
  moduleIds: string[];
  customModules?: ModuleManifest[];
  hermesSettings: HermesSettings;
  onToggleModule: (id: string) => void;
}) {
  const svgRef = useRef<SVGSVGElement>(null);
  const spec = getHarnessSpec(harness);
  const mounted = resolveModules(moduleIds, customModules);
  const issues = analyzeCompatibility(moduleIds, harness, hermesSettings, customModules);
  const allChipModules = [...customModules, ...MODULES];
  const warnings = issues.filter((i) => i.severity === 'warning' || i.severity === 'error');

  // GSAP choreographed cable draw-in, node pop & central core pulse
  useEffect(() => {
    if (!svgRef.current) return;
    const ctx = gsap.context(() => {
      const baseCables = svgRef.current!.querySelectorAll<SVGPathElement>('.gsap-cable-base');
      baseCables.forEach((pathEl) => {
        const len = pathEl.getTotalLength ? pathEl.getTotalLength() : 260;
        gsap.fromTo(
          pathEl,
          { strokeDasharray: len, strokeDashoffset: len },
          { strokeDashoffset: 0, duration: 0.55, ease: 'power3.out' },
        );
      });

      gsap.fromTo(
        '.gsap-mod-node',
        { opacity: 0, scale: 0.88, transformOrigin: 'center center' },
        {
          opacity: 1,
          scale: 1,
          duration: 0.42,
          stagger: 0.05,
          ease: 'back.out(1.6)',
        },
      );

      gsap.fromTo(
        '.gsap-core-ring',
        { scale: 0.94, opacity: 0.9, transformOrigin: '380px 120px' },
        { scale: 1.08, opacity: 0, duration: 0.7, ease: 'power2.out' },
      );
    }, svgRef);

    return () => ctx.revert();
  }, [moduleIds.join(','), harness]);

  const cx = 380;
  const cy = 120;
  const leftMods = mounted.filter((_, i) => i % 2 === 0);
  const rightMods = mounted.filter((_, i) => i % 2 === 1);

  const positioned = [
    ...leftMods.map((mod, idx) => ({
      mod,
      isLeft: true,
      x: 108,
      y: leftMods.length === 1 ? 120 : 42 + idx * (156 / Math.max(leftMods.length - 1, 1)),
    })),
    ...rightMods.map((mod, idx) => ({
      mod,
      isLeft: false,
      x: 652,
      y: rightMods.length === 1 ? 120 : 42 + idx * (156 / Math.max(rightMods.length - 1, 1)),
    })),
  ];

  return (
    <div
      className="rounded-xl border p-4 space-y-3"
      style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
    >
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <div
            className="text-xs font-mono uppercase tracking-wider flex items-center gap-1.5"
            style={{ color: 'var(--pb-accent)' }}
          >
            <Plug className="w-3.5 h-3.5" /> Live Patchbay Rig // Kinetic Cable Graph
          </div>
          <p className="text-xs mt-0.5" style={{ color: 'var(--pb-muted)' }}>
            Click any module below to physically patch or unplug cables into {spec.name}
          </p>
        </div>

        <div
          className="px-2.5 py-1 rounded-md border text-xs font-mono flex items-center gap-1.5 shrink-0"
          style={{
            borderColor: warnings.length > 0 ? 'var(--pb-warn)' : 'var(--pb-accent)',
            color: warnings.length > 0 ? 'var(--pb-warn)' : 'var(--pb-accent)',
            background: warnings.length > 0 ? 'rgba(245,158,11,0.12)' : 'var(--pb-accent-soft)',
          }}
        >
          {warnings.length > 0 ? (
            <>
              <AlertTriangle className="w-3.5 h-3.5" /> {warnings.length} Slot Warning
            </>
          ) : (
            <>
              <CheckCircle2 className="w-3.5 h-3.5" /> {mounted.length} Patched · Clean
            </>
          )}
        </div>
      </div>

      {/* Animated SVG Patchbay Canvas */}
      <div
        className="rounded-lg border overflow-hidden relative"
        style={{ background: 'var(--pb-bg)', borderColor: 'var(--pb-border)' }}
      >
        <svg ref={svgRef} viewBox="0 0 760 240" className="w-full h-56 sm:h-60 block select-none">
          <defs>
            <filter id="pbGlow">
              <feGaussianBlur stdDeviation="2.5" result="blur" />
              <feMerge>
                <feMergeNode in="blur" />
                <feMergeNode in="SourceGraphic" />
              </feMerge>
            </filter>
          </defs>

          {/* Animated Bézier Patch Cables */}
          {positioned.map(({ mod, isLeft, x, y }) => {
            const sx = isLeft ? x + 82 : x - 82;
            const tx = isLeft ? cx - 86 : cx + 86;
            const cp1 = isLeft ? sx + 66 : sx - 66;
            const cp2 = isLeft ? tx - 66 : tx + 66;
            const d = `M ${sx} ${y} C ${cp1} ${y}, ${cp2} ${cy}, ${tx} ${cy}`;
            const hasWarn = warnings.some((w) => w.moduleIds.includes(mod.id));
            const strokeColor = hasWarn ? 'var(--pb-warn)' : 'var(--pb-accent)';

            return (
              <g key={`cable-${mod.id}`}>
                <path d={d} fill="none" stroke="var(--pb-border)" strokeWidth="2.5" className="gsap-cable-base" />
                <path
                  d={d}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2"
                  className="cable-pulse"
                  filter="url(#pbGlow)"
                />
                <circle cx={sx} cy={y} r="3.5" fill={strokeColor} />
                <circle cx={tx} cy={cy} r="3.5" fill={strokeColor} />
              </g>
            );
          })}

          {/* Mounted Module Nodes */}
          {positioned.map(({ mod, x, y }) => {
            const hasWarn = warnings.some((w) => w.moduleIds.includes(mod.id));
            return (
              <g
                key={`node-${mod.id}`}
                onClick={() => onToggleModule(mod.id)}
                className="cursor-pointer gsap-mod-node"
              >
                <rect
                  x={x - 82}
                  y={y - 22}
                  width="164"
                  height="44"
                  rx="8"
                  fill="var(--pb-panel)"
                  stroke={hasWarn ? 'var(--pb-warn)' : 'var(--pb-accent)'}
                  strokeWidth="1.4"
                />
                <text
                  x={x - 70}
                  y={y - 3}
                  fill="var(--pb-text)"
                  fontSize="12"
                  fontFamily="ui-monospace, monospace"
                  fontWeight="700"
                >
                  {mod.name.slice(0, 17)}
                </text>
                <text
                  x={x - 70}
                  y={y + 13}
                  fill="var(--pb-muted)"
                  fontSize="10.5"
                  fontFamily="ui-monospace, monospace"
                >
                  {mod.slotLabel} · {mod.runtime}
                </text>
                <circle
                  cx={x + 68}
                  cy={y - 8}
                  r="3.5"
                  fill={hasWarn ? 'var(--pb-warn)' : 'var(--pb-accent)'}
                />
              </g>
            );
          })}

          {/* Central Harness Core + GSAP Pulse Halo */}
          <g>
            <rect
              className="gsap-core-ring"
              x={cx - 90}
              y={cy - 42}
              width="180"
              height="84"
              rx="14"
              fill="none"
              stroke="var(--pb-accent)"
              strokeWidth="2"
            />
            <rect
              x={cx - 86}
              y={cy - 38}
              width="172"
              height="76"
              rx="12"
              fill="var(--pb-panel)"
              stroke="var(--pb-accent)"
              strokeWidth="2"
              filter="url(#pbGlow)"
            />
            <text
              x={cx}
              y={cy - 12}
              textAnchor="middle"
              fill="var(--pb-accent)"
              fontSize="10.5"
              fontFamily="ui-monospace, monospace"
              fontWeight="700"
            >
              ACTIVE HARNESS
            </text>
            <text
              x={cx}
              y={cy + 9}
              textAnchor="middle"
              fill="var(--pb-text)"
              fontSize="14"
              fontFamily="ui-monospace, monospace"
              fontWeight="800"
            >
              {spec.name}
            </text>
            <text
              x={cx}
              y={cy + 26}
              textAnchor="middle"
              fill="var(--pb-muted)"
              fontSize="10"
              fontFamily="ui-monospace, monospace"
            >
              {harness === 'hermes'
                ? `${hermesSettings.backend} · ${hermesSettings.profile}`
                : spec.configFormat.toUpperCase()}
            </text>
          </g>
        </svg>
      </div>

      {/* Compatibility alerts */}
      {issues.length > 0 && (
        <div className="space-y-1.5">
          {issues.map((issue) => (
            <div
              key={issue.code}
              className="px-3 py-2 rounded-lg border text-xs font-mono flex items-start gap-2"
              style={{
                background:
                  issue.severity === 'warning'
                    ? 'rgba(245,158,11,0.1)'
                    : 'var(--pb-bg)',
                borderColor:
                  issue.severity === 'warning' ? 'var(--pb-warn)' : 'var(--pb-border)',
                color:
                  issue.severity === 'warning' ? 'var(--pb-warn)' : 'var(--pb-muted)',
              }}
            >
              {issue.severity === 'warning' ? (
                <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              ) : (
                <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
              )}
              <span>{issue.message}</span>
            </div>
          ))}
        </div>
      )}

      {/* Quick Patch Chips */}
      <div className="flex flex-wrap gap-1.5 pt-1">
        {allChipModules.map((m) => {
          const active = moduleIds.includes(m.id);
          return (
            <motion.button
              key={m.id}
              whileTap={{ scale: 0.96 }}
              onClick={() => onToggleModule(m.id)}
              className="px-2.5 py-1.5 rounded-lg border text-xs font-mono flex items-center gap-1.5 transition cursor-pointer"
              style={{
                background: active ? 'var(--pb-accent-soft)' : 'var(--pb-bg)',
                borderColor: active ? 'var(--pb-accent)' : 'var(--pb-border)',
                color: active ? 'var(--pb-text)' : 'var(--pb-muted)',
              }}
            >
              <span
                className="w-1.5 h-1.5 rounded-full"
                style={{ background: active ? 'var(--pb-accent)' : 'var(--pb-border)' }}
              />
              <span>{m.name}</span>
              {m.zeroApiKey && (
                <span
                  className="text-[10px] px-1 rounded"
                  style={{ background: 'var(--pb-panel)', color: 'var(--pb-accent)' }}
                >
                  $0
                </span>
              )}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
