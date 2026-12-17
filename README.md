# Green Audit Pro

Building energy audit software: collect audit data, analyse energy use, pick
energy conservation measures, track savings (M&V) and produce reports.

This repository builds a **standalone desktop app** (Windows, also macOS and
Linux). It does not need a Base44 account: data, files and the analysis
functions all run on your computer.

## Install (Windows)

Download from the latest run of the **Desktop app** workflow (Actions tab →
Desktop app → Artifacts) or from a GitHub release:

- `Green-Audit-Pro-Setup-<version>.exe`: installer with Start menu and desktop shortcuts.
- `Green-Audit-Pro-<version>-portable.exe`: runs without installing.

The app isn't code-signed yet, so Windows SmartScreen shows "Windows protected
your PC" the first time. Click **More info → Run anyway**.

## First run

1. Open **Settings → AI** and paste a Gemini API key. It's free: sign in at
   aistudio.google.com and click Get API key (the free tier has daily limits).
   You can switch the provider to Claude and use a paid Anthropic key instead.
   The AI features use it: bill reading, benchmarking, envelope
   analysis, recommendations, report text and the Energy Assistant. Everything
   else works without a key.
2. Optional: **Settings → Data services** for an NREL API key (solar, utility
   rates, weather), AWS and Pollination.
3. To bring over audits from the old web version, open **Settings → Backup &
   import**, keep the web address (`https://green-audit-pro.base44.app`), and
   click **Import data**. Sign in in the window that opens; the import starts
   by itself. Running it again updates records instead of duplicating them.

Data lives in `%APPDATA%\Green Audit Pro` (`data\` for records, `files\` for
uploads, `settings.json`). API keys are encrypted with Windows DPAPI. Use
**File → Export backup** for a single-file backup.

## How it's built

| Part | Where | Notes |
|---|---|---|
| UI | `src/` | React + Vite, unchanged pages and components |
| Local API client | `src/api/base44Client.js` | Same shape as the Base44 SDK, talks to the desktop backend |
| Desktop shell | `electron/main.cjs`, `electron/preload.cjs` | Serves the UI from `app://local`, exposes a narrow IPC bridge |
| Data store | `electron/backend/store.cjs` | JSON documents per entity with Base44-style queries |
| Files | `electron/backend/files.cjs` | Uploads stored under the data folder |
| Analysis functions | `base44/functions/*/entry.ts` | Bundled by `scripts/build-functions.mjs` and run locally |
| AI | `electron/backend/llm.cjs`, `agents.cjs` | Gemini (free tier) or Anthropic, with your key |
| Reference data | `electron/seed/` | ECMs, lighting, appliance and HVAC models loaded on first run |

## Development

```bash
npm install
npm run desktop        # build UI + functions, then start the app
npm test               # backend + calculation tests (after npm run build:functions)
npm run lint
npm run dist:win       # Windows installer into release/ (needs Windows, or Wine on Linux)
```
