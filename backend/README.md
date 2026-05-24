# Euraika Studio Backend Contract

This directory defines the first local HTTP API contract for Euraika Avatar Studio.

The backend should wrap Duix Avatar's local Docker services instead of driving the upstream Electron UI. This makes projects, consent records, render jobs, and output metadata stable product concepts that can later be reused by a browser UI, CLI, or hosted worker.

## Local Duix Services

| Service | Default URL | Purpose |
| --- | --- | --- |
| Voice/TTS | `http://127.0.0.1:18180` | Voice preprocess and speech synthesis |
| ASR | `http://127.0.0.1:10095` | Speech recognition dependency used by voice preprocess |
| Video | `http://127.0.0.1:8383` | Lip-sync render submit and status polling |

## Responsibilities

- Check local service health for Duix voice, ASR, and video endpoints.
- Import user-approved assets into the launcher-controlled data directory.
- Store project, avatar, voice, consent, and render metadata.
- Translate host paths to container paths accepted by Duix services.
- Call Duix voice preprocess, speech synthesis, render submit, and render query endpoints when the local services are reachable.
- Serialize long-running GPU render jobs.
- Expose readable job states and raw diagnostics.

## API Contract

See [openapi.yaml](openapi.yaml).

The contract is intentionally local-first:

- No authentication is specified for local development.
- Future cloud mode must add authentication, workspace isolation, rate limits, retention controls, and upload/download policies.
- Consent and disclosure fields are part of the core request model rather than optional SaaS add-ons.

## Implementation Notes

- Start with the included JSON store for local metadata, then migrate to SQLite when multi-user concurrency or richer queries become necessary.
- Keep metadata under the launcher-owned `data/studio` tree.
- Copy Duix-usable voice and render assets into the launcher-owned `data/voice/data` and `data/face2face` mounts so the Docker services can read them.
- Do not store raw media in diagnostic bundles by default.
- Treat Duix endpoint responses as adapter internals; normalize them before exposing them to the UI.
- Use asynchronous jobs for voice preprocess, speech generation, and video rendering.
