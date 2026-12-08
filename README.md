<p align="center">
  <img src="./docs/banner.svg" alt="Patchbay — Open-Source Desktop Control Room for AI Agent Harnesses" width="100%" />
</p>

<p align="center">
  <a href="https://github.com/AllenMaxi/patchbay/actions/workflows/ci.yml"><img src="https://github.com/AllenMaxi/patchbay/actions/workflows/ci.yml/badge.svg" alt="CI & Security Audit" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-34d399.svg" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/harnesses-Hermes%20%7C%20Claude%20%7C%20Cursor%20%7C%20OpenCode%20%7C%20Codex%20%7C%20Gemini-38bdf8.svg" alt="Supported Harnesses" />
  <img src="https://img.shields.io/badge/desktop-Electron%20%2B%20Rust%20Tauri%20v2-f59e0b.svg" alt="Desktop Apps" />
</p>

<h3 align="center">
  Love Hermes Agent's open-source power, but hate fighting YAML configs and hidden cron jobs?<br/>
  Patchbay gives Hermes (and Claude Code, Cursor, OpenCode, Codex &amp; Gemini CLI) a calm, Grok-Bot-simple Desktop Control Room — zero terminal required.
</h3>

---

## Why Patchbay Exists

Developers love the freedom, privacy, and model choice of **Hermes Agent** and local coding harnesses — yet many end up paying \$30+/mo for closed cloud bots because setting up `config.yaml`, separating `.env` secrets, managing background cron processes, and wiring open-source MCP servers takes hours.

**Patchbay bridges that gap permanently:**

| Capability | Closed Cloud Bots (e.g. Grok Bot) | Raw Hermes / MCP Setup | **Patchbay (MIT Open Source)** |
| :--- | :--- | :--- | :--- |
| **Setup Time** | ~15 minutes | Hours of YAML & docs | **~2 minutes (1-click profiles & templates)** |
| **Desktop Control Room & Direct Chat** | Yes | CLI / fragmented UIs | **Yes — animated agents, inline chat & approvals** |
| **Model & Provider Freedom** | Locked to 1 vendor | Any model | **Any model (OpenRouter, Gemini, Claude, free Ollama)** |
| **Human-in-the-Loop Guardrails** | Built-in | Manual prompts | **Visual shields + `Allow once / Always allow / Deny` cards** |
| **Cron & Routine Control** | Visual Routines | Terminal crontab | **Human-readable Routines + top-bar `Stop All Crons`** |
| **Open-Source Ecosystem Wiring** | Closed connectors | Manual README setup | **14 verified modules + live cable graph + Connect Your Own Tool** |
| **Monthly Platform Fee** | \$30+/month | \$0 | **\$0 (100% MIT Open Source)** |

---

## How Everything Works

Patchbay organizes your entire agent life into **3 clean, approachable views** (no YAML in your face unless you click **`</> YAML / Doctor`**):

### 1. Talk to Agents (Control Room)
- **Animated Bot Roster:** Each agent has a living animated avatar (*Hermes Visor*, *Local Owl*, *Code Sentinel*, *Cyber Ghost*, *Shield Core*, *Orbital AI*) that blinks, pulses while thinking, and alerts on guardrails.
- **1-Click `Import My Hermes`:** Automatically scans your machine for `hermes`, `~/.hermes/config.yaml`, skills, and memories, and brings your live Hermes agent straight into the sidebar.
- **Direct Execution Modes:** Chat via your **local `hermes` CLI bridge (`hermes -z`)**, **free local Ollama**, **BYOK (Gemini / OpenRouter / OpenAI)**, or **Zero-Key Interactive Demo**.
- **Inline Approval Cards:** When an instruction hits an active Guardrail (e.g. `rm -rf`, `git push --force`, outbound send), execution pauses cleanly with **`Allow once` / `Always allow` / `Deny`**. Hard-block shields (like `.env` secret leaks or payment checkouts) stop immediately.

### 2. Setup & Safety (Hermes Easy Mode + Cable Graph + Guardrails + Routines)
- **Hermes Easy Mode:** Pick a 1-click profile (`Safe Local`, `Docker Auto`, `Cloud Sandbox`, `100% Local Ollama`), choose your model and execution backend (`local`, `docker`, `daytona`, `modal`), adjust timeout sliders, and toggle `memory.compression_enabled` / `skills.write_approval` visually.
- **Kinetic Patchbay Cable Graph (GSAP + SVG):** Click any open-source module to physically draw glowing cables into your active harness, with automatic collision warnings (e.g., dual memory engines).
- **Guardrails Engine:** Toggle 6 built-in shields or add your own custom natural-language/regex rules — compiled straight into `AGENTS.md` and enforced live in chat.
- **Visual Routines & Global Panic Stop:** Create schedules in plain English (*"Every weekday at 08:30"*), run them manually, pause/resume individually, or click **`Stop All Crons`** in the top bar.

### 3. Tools & Templates (Arsenal + Connect Your Own Tool)
- **5 Battle-Tested 1-Click Templates:** Including **Hermes "Grok-Switcher" Pack** and **100% Local Zero-API-Key Agent (\$0/mo)** — plus save your own agent as a reusable template and export/import **`.patchbay.json`** files.
- **14 Verified Open-Source Modules:** Curated across *Memory* (`Official MCP Memory`, `Mem0`, `Graphiti`), *Browser* (`Playwright MCP`, `Browser-Use`), *Sandbox* (`E2B`, `Daytona`), *RAG/Parsing* (`Firecrawl`, `Crawl4AI`, `Docling`), *Docs/DevOps* (`Context7`, `GitHub MCP`), and *Observability/Evals* (`Langfuse`, `Promptfoo`), with honest trade-offs and an on-demand **Side-by-Side Compare** drawer.
- **+ Connect Your Own Tool:** Paste **any GitHub repo URL** (analyzed live via `/api/forge`) or add your own private/local MCP command (`npx`/`uvx`/`docker`) and patch it directly into your agent's cable graph and configs.

### Keyboard Shortcuts (Devcon Lisbon Kinetic Touch)
- **`C`** — Rotate 5 visual palettes (*Midnight Studio*, *Cyber-Garden*, *Lisbon Azulejo*, *Phosphor Amber*, *Blueprint Paper*) with a GSAP light sweep.
- **`T`** — Toggle canvas textures (*Clean*, *Dots*, *Grid*, *CRT Scanlines*).
- **`⌘K`** — Open the live Command Palette.
- **`1` / `2` / `3`** — Switch views instantly.

---

## Quickstart

### Option 1 — Native Desktop App (Recommended — Zero Terminal After Launch)
```bash
git clone https://github.com/AllenMaxi/patchbay.git
cd patchbay
npm install
npm run build
npm run desktop
```
Package native installers (`.dmg` / `.exe` / `.AppImage`):
```bash
npm run desktop:dist
```

### Option 2 — Blazing-Fast Rust Desktop Shell (Tauri v2, ~8MB Binary)
Requires [Rust](https://rustup.rs):
```bash
cd apps/desktop-tauri
cargo tauri dev      # Development
cargo tauri build    # Native Rust production bundle
```

### Option 3 — Local Web Studio
```bash
npm run dev
# Open http://localhost:3000
```

### Option 4 — Deterministic CLI (For Power Users & CI)
```bash
node packages/cli/dist/index.js list
node packages/cli/dist/index.js mount mem0 playwright-mcp context7 --into hermes --profile safe-local
node packages/cli/dist/index.js doctor --into hermes
```

---

## Architecture

```mermaid
flowchart LR
    REG["@patchbay/registry (Zod schemas, 14 modules, 7 harness adapters, guardrails, templates)"]
    CLI["@patchbay/cli (mount / doctor / list / templates + auto .bak backups)"]
    WEB["apps/web (Next.js App Router + GSAP UI + localhost-guarded APIs)"]
    DESK["apps/desktop (Electron) & apps/desktop-tauri (Rust Tauri v2)"]

    REG --> CLI
    REG --> WEB
    WEB --> DESK
```

- **`packages/registry`** — Single source of truth for modules, harnesses (`hermes`, `claude-code`, `cursor`, `opencode`, `codex`, `gemini-cli`, `generic`), guardrails, templates, and safe YAML/JSON/TOML config merging.
- **`packages/cli`** — Non-destructive filesystem writer with automatic `*.patchbay.bak` backups and live `doctor` smoke tests (including `hermes config check`).
- **`apps/web`** — Desktop Control Room UI + localhost-only local bridge APIs.
- **`apps/desktop`** — Hardened Electron wrapper (`contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, bound strictly to `127.0.0.1`).
- **`apps/desktop-tauri`** — Lightweight Rust + Tauri v2 native desktop wrapper.

---

## Security & Privacy Model

Read [SECURITY.md](./SECURITY.md) for the complete architecture. Key guarantees:
- **Localhost-Only Enforcement:** `/api/local/*` and the local `hermes` CLI bridge strictly reject non-localhost `Host` headers (`HTTP 403`) and auto-disable on cloud deployments (`VERCEL=1` / `PATCHBAY_DISABLE_LOCAL=1`).
- **SSRF & Path-Traversal Defense:** `/api/forge` only allows validated `github.com` slugs; Ollama mode restricts hosts to `127.0.0.1` / `localhost`; disk writes block `..` traversal and OS system folders.
- **Zero Secret Leakage:** Existing `.env` files are never read for secret values and never overwritten; secrets are always separated from `config.yaml` / `mcp.json`.
- **Automated Security CI:** Every commit runs `npm run security:check`, `npm test`, and `npm run build` in GitHub Actions with minimal `contents: read` permissions.

---

## Contributing & Community

Want to add an open-source module or share your `.patchbay.json` template? See [CONTRIBUTING.md](./CONTRIBUTING.md) or open an issue using our 1-click templates!

## License & Legal Disclaimer

Released under the [MIT License](./LICENSE). Patchbay is an independent open-source project and does not bundle or redistribute third-party source code. It is not affiliated with, sponsored by, or endorsed by Nous Research, xAI, Anthropic, OpenAI, Cursor, or Google.
