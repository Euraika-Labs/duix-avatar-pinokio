# Agent Operating Guide

This repository is the Euraika Labs Pinokio launcher and product seed for a Duix-based avatar video studio.

## Working Rules

- Keep launcher files small and predictable: `install.js`, `start.js`, `update.js`, `reset.js`, `pinokio.js`, and `scripts/` must stay focused on installing, patching, starting, and resetting Duix Avatar.
- Treat upstream Duix Avatar as an installed dependency under `app/`. Do not commit `app/`, generated data, logs, model assets, or Docker volumes.
- Keep the product legally distinct from HeyGen. Use "Euraika Avatar Studio" or another Euraika-owned name in specs and UI plans.
- Avatar and voice cloning flows must include consent, provenance, and misuse controls before they are exposed as product features.
- Prefer additive docs, contracts, and wrapper services around Duix before modifying upstream internals.
- When multiple agents work in parallel, use disjoint write scopes and list changed files in the final report.

## Target Product Direction

The near-term goal is a local-first avatar video studio on top of Duix Avatar:

- Upload or register a consented avatar source video.
- Train or attach a consented voice profile.
- Write or upload a script.
- Generate speech and lip-synced video through local Duix services.
- Track render jobs and export downloadable video files.

Future SaaS features such as workspaces, teams, billing, brand kits, translation, prompt-to-video, and realtime agents should build on a stable local engine wrapper first.
