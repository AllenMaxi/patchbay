# Security Policy — Patchbay

## Security Architecture & Open-Source Guarantees

Patchbay is designed as a **local-first desktop control room** for open-source AI agent harnesses.

1. **Localhost-Only Disk Endpoints (`/api/local/*`)**
   - File writing (`apply`), machine scanning (`scan`), and local diagnostics (`doctor`) strictly require a local host (`127.0.0.1` / `localhost`) and automatically disable themselves if deployed to cloud hosting (e.g. `VERCEL=1` or `PATCHBAY_DISABLE_LOCAL=1`).
2. **Strict Secret Isolation (`.env` Never Read or Logged)**
   - Patchbay never reads secret values from `~/.hermes/.env` or project `.env` files, never stores API keys on any remote server, and never writes real keys into `config.yaml`, `.mcp.json`, or logs.
   - Existing `.env` files are never overwritten — Patchbay writes `.env.patchbay.example` instead when an `.env` already exists.
3. **Automatic Backups Before Config Edits**
   - Before modifying an existing harness config (`~/.hermes/config.yaml`, `.mcp.json`, etc.), Patchbay automatically copies the original file to `<file>.patchbay.bak`.
4. **Electron Desktop Sandbox**
   - The native desktop wrapper (`apps/desktop`) runs with `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`, binds the embedded server strictly to `127.0.0.1`, and opens external links safely via the OS browser.
5. **Pre-Publish Secret Audit**
   - Run `npm run security:check` before every commit or release to verify zero hardcoded secrets, zero `.env` files, and zero local personal paths in the repository.

## Reporting a Vulnerability

If you discover a security issue, please open a private security advisory on GitHub rather than a public issue, and include reproduction steps.
