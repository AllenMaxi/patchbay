'use client';

import { useEffect, useRef, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Search, Terminal } from 'lucide-react';

export interface PaletteAction {
  id: string;
  label: string;
  hint: string;
  run: () => void;
}

export function CommandPalette({
  open,
  onClose,
  actions,
}: {
  open: boolean;
  onClose: () => void;
  actions: PaletteAction[];
}) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setQuery('');
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  const filtered = actions.filter(
    (a) =>
      a.label.toLowerCase().includes(query.toLowerCase()) ||
      a.hint.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 z-50 flex items-start justify-center pt-20 px-4"
          style={{ background: 'rgba(0,0,0,0.62)', backdropFilter: 'blur(6px)' }}
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: -8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -8 }}
            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-xl border overflow-hidden shadow-2xl"
            style={{ background: 'var(--pb-panel)', borderColor: 'var(--pb-border)' }}
          >
            <div
              className="px-4 py-3 border-b flex items-center gap-2.5 font-mono text-xs"
              style={{ borderColor: 'var(--pb-border)' }}
            >
              <Terminal className="w-4 h-4 shrink-0" style={{ color: 'var(--pb-accent)' }} />
              <input
                ref={inputRef}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && filtered[0]) {
                    filtered[0].run();
                    onClose();
                  }
                }}
                placeholder="Type a command: hermes, docker, stop crons, theme, apply, doctor..."
                className="flex-1 bg-transparent outline-none"
                style={{ color: 'var(--pb-text)' }}
              />
              <span
                className="px-1.5 py-0.5 rounded border text-xs"
                style={{ borderColor: 'var(--pb-border)', color: 'var(--pb-muted)' }}
              >
                ESC
              </span>
            </div>

            <div className="p-2 max-h-80 overflow-y-auto pb-scroll space-y-1 font-mono text-xs">
              {filtered.length === 0 ? (
                <div className="p-4 text-center flex items-center justify-center gap-2" style={{ color: 'var(--pb-muted)' }}>
                  <Search className="w-3.5 h-3.5" /> No matching commands
                </div>
              ) : (
                filtered.map((action) => (
                  <button
                    key={action.id}
                    onClick={() => {
                      action.run();
                      onClose();
                    }}
                    className="w-full text-left px-3 py-2.5 rounded-lg border flex items-center justify-between gap-3 transition hover:opacity-90 cursor-pointer"
                    style={{
                      background: 'var(--pb-bg)',
                      borderColor: 'var(--pb-border)',
                      color: 'var(--pb-text)',
                    }}
                  >
                    <span className="truncate">&gt; {action.label}</span>
                    <span className="shrink-0 text-xs" style={{ color: 'var(--pb-accent)' }}>
                      {action.hint}
                    </span>
                  </button>
                ))
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
