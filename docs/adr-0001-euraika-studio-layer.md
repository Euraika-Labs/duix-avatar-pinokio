# ADR 0001: Build a Separate Euraika Studio Layer

## Status

Accepted

## Date

2026-05-24

## Context

The current repository is a Pinokio launcher for Duix Avatar. Duix Avatar itself is an Electron/Vue desktop app backed by local Docker services:

- Voice/TTS service on `127.0.0.1:18180`
- ASR service on `127.0.0.1:10095`
- Lip-sync/video service on `127.0.0.1:8383`

The upstream Electron app stores state through desktop IPC and a local SQLite database. That is useful for the existing Duix UI, but it is not a clean product backend for a new Euraika studio experience.

## Decision

Build Euraika Avatar Studio as a separate local studio layer that wraps Duix Docker services through explicit adapters.

The launcher remains responsible for:

- Cloning and updating upstream Duix Avatar.
- Applying launcher patches.
- Installing the Electron client.
- Starting Docker services.
- Starting the current Duix client.

The new studio layer will be responsible for:

- Projects, profiles, jobs, consent records, and export metadata.
- Health checks for Duix services and Docker runtime.
- Asset import/copy rules and host-to-container path translation.
- Voice preprocess, speech synthesis, render submission, and render polling through adapter interfaces.
- A future browser-based UI launched from Pinokio.

## Rationale

- Keeps upstream Duix changes isolated.
- Avoids coupling product logic to Electron IPC.
- Allows a future web studio, CLI, and local API to share the same backend contract.
- Makes consent and provenance first-class product data rather than UI-only fields.
- Lets the existing launcher continue to work while the new product is developed incrementally.

## Local Storage Layout

Recommended local-first layout under the launcher-controlled data directory:

```text
data/
  studio/
    studio.json
    projects/
      <project-id>/
        project.json
        sources/
        audio/
        renders/
        exports/
    consent/
      <consent-record-id>.json
  voice/
    data/
  face2face/
    temp/
```

The `voice/` and `face2face/` folders stay compatible with the Duix Docker volume mounts. The `studio/` folder belongs to Euraika and should not be modified by upstream Duix.

## Adapter Contract

The first backend adapter should expose:

- `checkHealth()`
- `importAsset(sourcePath, assetType)`
- `preprocessVoice(referenceAudioPath, language)`
- `generateSpeech(voiceProfile, scriptText)`
- `submitRender(audioPath, avatarVideoPath, options)`
- `queryRender(duixTaskCode)`
- `resolveContainerPath(hostPath, service)`

## Consequences

- The first product milestone is a backend/API prototype rather than a direct rewrite of the Duix Electron UI.
- Some duplication with upstream Duix SQLite state is expected at first.
- The product can later decide whether to hide, replace, or keep the upstream Electron client in the Pinokio menu.
- The launcher can remain stable while the studio product evolves.

## Rollback Plan

If the separate studio layer proves too heavy, keep the launcher and docs as-is and continue using the upstream Duix Electron app. The new backend contract can remain as documentation until implementation resumes.
