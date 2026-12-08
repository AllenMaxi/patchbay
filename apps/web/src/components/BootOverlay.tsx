'use client';

import { useEffect, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';

const BOOT_LINES = [
  '> boot patchbay_studio v0.1.0 --mode desktop-control-room',
  '> mounting @patchbay/registry [14 verified open-source modules]',
  '> loading harness adapters [hermes, claude-code, cursor, opencode, codex, gemini-cli]',
  '> arming guardrails engine + visual routines monitor ... OK',
];

export function BootOverlay({ onDone }: { onDone: () => void }) {
  const [step, setStep] = useState(1);

  useEffect(() => {
    const timers = [
      setTimeout(() => setStep(2), 180),
      setTimeout(() => setStep(3), 380),
      setTimeout(() => setStep(4), 600),
      setTimeout(() => onDone(), 950),
    ];
    return () => timers.forEach(clearTimeout);
  }, [onDone]);

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        transition={{ duration: 0.25 }}
        onClick={onDone}
        className="fixed inset-0 z-50 flex items-center justify-center p-6 cursor-pointer"
        style={{ background: 'var(--pb-bg)', color: 'var(--pb-text)' }}
      >
        <div
          className="w-full max-w-xl rounded-xl border p-6 font-mono text-xs space-y-2.5 shadow-2xl"
          style={{
            background: 'var(--pb-panel)',
            borderColor: 'var(--pb-border)',
            boxShadow: '0 0 40px var(--pb-glow)',
          }}
        >
          <div className="flex items-center justify-between pb-2 border-b" style={{ borderColor: 'var(--pb-border)' }}>
            <span className="font-bold tracking-widest" style={{ color: 'var(--pb-accent)' }}>
              PATCHBAY // KINETIC BOOT
            </span>
            <span style={{ color: 'var(--pb-muted)' }}>click anywhere to skip</span>
          </div>
          {BOOT_LINES.slice(0, step).map((line, idx) => (
            <motion.div
              key={line}
              initial={{ opacity: 0, x: -6 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.14 }}
              style={{ color: idx === BOOT_LINES.length - 1 ? 'var(--pb-accent)' : 'var(--pb-text)' }}
            >
              {line}
            </motion.div>
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
