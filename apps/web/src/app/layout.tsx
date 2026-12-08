import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'PATCHBAY // Open-Source Agent Control Room & Hermes Easy Mode',
  description:
    'Desktop Control Room & 1-click rig assembler for Hermes Agent, Claude Code, Cursor, OpenCode, Codex CLI, and Gemini CLI — zero YAML wrestling, zero terminal required.',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="antialiased selection:bg-emerald-500/30">{children}</body>
    </html>
  );
}
