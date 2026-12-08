# Contributing to Patchbay

Thank you for helping build the open-source Desktop Control Room for AI agent harnesses!

## Ways to Contribute

1. **Add a Verified Open-Source Module**
   - Edit `packages/registry/src/modules.ts` with the repo URL, license, verified MCP command (`npx` / `uvx` / `docker`), environment variable descriptions (never real keys!), and honest trade-offs.
   - Run `npm test` to validate the Zod schema and harness compilers.
2. **Share a Community Template**
   - Build a rig in Patchbay, click **Save Template → Export `.patchbay.json`**, and open an issue using the **Share a Community Template** form or submit a PR adding it to `packages/registry/src/templates.ts`.
3. **Add a New Harness Adapter**
   - Add the harness spec in `packages/registry/src/harnesses.ts` and merge logic in `packages/registry/src/engine.ts` with a unit test in `packages/registry/src/engine.test.ts`.

## Required Checks Before Opening a PR

```bash
npm run security:check
npm test
npm run build
```

All three checks run automatically in GitHub Actions on every PR.
