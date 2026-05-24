# Euraika Avatar Studio Technical Roadmap

## Roadmap Overview

This roadmap turns the current Duix Avatar Pinokio launcher into the foundation for an Euraika-branded avatar video studio. The plan is intentionally staged: first stabilize the local product contract, then add project workflow, then wrap Duix voice and video generation, then move toward templates, batch production, and optional cloud capabilities.

Each milestone includes acceptance criteria so the team can decide whether the milestone is genuinely complete.

## Milestone 0: Product Contract and Baseline

### Outcome

The repo has a shared product and engineering direction for an Euraika-branded avatar video studio built on Duix, plus a first local API and browser shell prototype.

### Scope

- Document product goals, non-goals, users, and first workflows.
- Document the intended technical layers around the existing Pinokio launcher.
- Confirm current local service boundaries:
  - Voice API on `127.0.0.1:18180`
  - Video API on `127.0.0.1:8383`
  - Launcher-owned local data directory
- Keep existing Duix launcher behavior available while adding the new studio launch path separately.

### Acceptance Criteria

- `docs/product-spec.md` exists and describes the MVP product direction in English.
- `docs/technical-roadmap.md` exists and defines milestones with acceptance criteria.
- `docs/research-summary.md` and `docs/adr-0001-euraika-studio-layer.md` capture current research and architecture.
- `backend/openapi.yaml` defines the local wrapper contract.
- `backend/src` and `backend/public` provide a working local prototype shell.
- Existing upstream Duix install/start/update/reset behavior remains available.

## Milestone 1: Studio Architecture Decision

### Outcome

The team chooses how the Euraika studio UI will be built and how it will coexist with the current Duix launcher.

### Scope

- Decide between extending the upstream Electron client, adding a separate local web UI, or wrapping both behind a Pinokio menu.
- Define the internal adapter interface for Duix voice and video APIs.
- Define local project storage format.
- Define local file layout for projects, assets, generated audio, and rendered videos.
- Define naming conventions and stable IDs.

### Recommended Direction

Build a separate Euraika studio layer that talks to Duix through local API adapters. This keeps upstream Duix changes isolated and allows the launcher to keep doing installation and service orchestration.

### Acceptance Criteria

- Architecture decision record is written.
- Chosen UI approach has a clear launch path from Pinokio.
- Project storage schema is documented.
- File layout is documented with examples.
- Duix API adapter contract includes methods for service health, voice preprocess, audio synthesis, render submit, and render query.
- Backend API contract exists for avatars, voices, assets, renders, jobs, and runtime health.
- Risks and rollback plan are documented.

## Milestone 2: Project and Asset Foundation

### Outcome

The product can create, save, reopen, and organize local avatar video projects.

### Scope

- Implement project CRUD.
- Implement local project metadata storage.
- Implement voice profile records.
- Implement avatar profile records.
- Implement consent status and notes for voice/avatar profiles.
- Implement local file import or reference rules.
- Add validation for missing files, unset consent, empty project names, and empty scripts.

### Acceptance Criteria

- User can create, rename, duplicate, delete, and reopen a project.
- Project metadata persists across app restart.
- User can create voice and avatar profiles with display names and source files.
- Voice and avatar profiles require explicit consent status before they can be used in a render.
- Missing source files are detected and shown in the UI.
- Project data stays under the expected local workspace unless the user explicitly imports external files.
- Automated tests cover project metadata read/write and validation rules.

## Milestone 3: Voice Generation Workflow

### Outcome

The product can generate speech audio from a script using Duix through a user-facing studio workflow.

### Scope

- Implement Duix voice service health checks.
- Implement voice preprocess request from a reference audio file.
- Implement script-to-audio synthesis.
- Persist generated audio files under the project.
- Show generation status and errors.
- Add audio playback in the project workspace.
- Add retry support for failed audio generation.

### Acceptance Criteria

- App disables voice generation when the local voice API is unavailable.
- User can preprocess a voice profile from reference audio and reference text.
- User can generate audio from a project script.
- Generated audio path is stored in project/job metadata.
- User can play generated audio before rendering video.
- Failed voice jobs show a readable error and preserve raw diagnostics for troubleshooting.
- Automated tests cover voice adapter request payloads and error handling with mocked Duix responses.

## Milestone 4: Video Render Workflow

### Outcome

The product can submit a Duix avatar video render, track progress, and expose the finished MP4.

### Scope

- Implement Duix video service health checks.
- Implement render job creation from selected script, generated audio, and avatar source media.
- Submit render jobs to the local video API.
- Poll render progress.
- Persist render job state.
- Store output videos under the project output folder.
- Add retry and cancel behavior where supported by Duix.

### Acceptance Criteria

- App disables rendering when required services, script, voice, avatar, consent, or source files are missing.
- User can start a video render from a valid project.
- Render jobs show pending, running, succeeded, failed, and unknown states.
- App can recover visible job state after restart.
- Finished MP4 output is listed in the project.
- User can open the output location from the UI.
- Failed render jobs show a readable error and preserve raw diagnostics.
- Automated tests cover video adapter submit/query behavior with mocked Duix responses.

## Milestone 5: Studio UX and Output Library

### Outcome

The product feels like an Euraika avatar video studio rather than a raw technical launcher.

### Scope

- Add Euraika-branded studio navigation.
- Add project dashboard.
- Add project workspace with script, voice, avatar, settings, render, and output areas.
- Add output library per project.
- Add export metadata JSON next to MP4 outputs.
- Add beginner-friendly empty states.
- Add advanced settings for Duix parameters without overwhelming the default workflow.

### Acceptance Criteria

- First screen is a usable studio dashboard.
- Primary project workflow can be completed without reading terminal logs.
- Empty states clearly identify the missing next object or action.
- User can rename, inspect, and export previous outputs.
- Each exported MP4 has optional metadata JSON with project ID, render job ID, script hash, voice ID, avatar ID, render settings, and creation timestamp.
- UI is manually verified at common laptop and desktop viewport sizes.
- Accessibility pass confirms keyboard access for core actions and readable contrast for primary UI states.

## Milestone 6: Templates, Captions, and Batch Production

### Outcome

The product supports repeatable branded content workflows.

### Scope

- Add simple scene templates.
- Add brand kit fields for colors, logo, and default output naming.
- Add optional captions or subtitle file generation.
- Add batch rendering from multiple script variants.
- Add duplicate-from-template project creation.
- Add render queue view across projects.

### Acceptance Criteria

- User can create a project from a template.
- User can apply a brand kit to project outputs where supported.
- User can generate caption assets or burned-in captions if the selected rendering approach supports it.
- User can queue multiple renders and see status across projects.
- Batch render failures do not block successful jobs from completing.
- Tests cover batch job creation and queue state transitions.

## Milestone 7: Reliability, Packaging, and Supportability

### Outcome

The product is supportable for real users running local GPU workloads.

### Scope

- Add preflight checks for Docker, GPU availability, disk space, service ports, and required data paths.
- Add structured logs for studio actions.
- Add diagnostic bundle export.
- Add safer update and migration flow for project metadata.
- Add health panel for Duix services.
- Add version display for launcher, studio, upstream Duix checkout, and Docker images when available.

### Acceptance Criteria

- Preflight check runs before first render.
- Common setup failures produce actionable messages.
- User can export a diagnostic bundle without exposing media files by default.
- Project metadata migrations are versioned and tested.
- Health panel reports voice API, video API, Docker service, data directory, and disk space status.
- Release checklist exists for testing install, update, start, render, and reset flows.

## Milestone 8: Optional Cloud and Team Features

### Outcome

The product has a path toward a commercial team product without compromising the local-first MVP.

### Scope

- Define hosted control plane requirements.
- Define remote render worker model.
- Define authentication and workspace roles.
- Define encrypted upload and retention policy for media.
- Add user-controlled cloud opt-in.
- Add API automation for project creation and rendering.

### Acceptance Criteria

- Cloud mode is explicitly opt-in.
- Local-only mode remains available.
- Roles and permissions are documented.
- Media retention and deletion behavior is documented.
- Remote rendering design includes encryption, queueing, failure recovery, and audit logging.
- Public API proposal includes authentication, project creation, asset upload, render submission, render status, and output download.

## Cross-Cutting Acceptance Criteria

- Consent metadata is mandatory for cloned voices and avatar profiles.
- Generated media can be traced to a project, script hash, voice profile, avatar profile, and render settings.
- User-facing errors are readable; raw errors are available for diagnostics.
- Long-running jobs survive app restarts where technically possible.
- Existing Pinokio install, start, update, and reset responsibilities remain clear.
- Upstream Duix-specific code is isolated behind adapters or integration modules.
- Documentation is updated whenever user-facing workflow, storage layout, or API assumptions change.

## Immediate Next Steps

1. Review and approve the product direction in `docs/product-spec.md`.
2. Choose the studio UI approach for Milestone 1.
3. Turn the backend API contract into a minimal local service prototype.
4. Implement health checks for Duix voice, video, ASR, Docker, and data paths.
5. Implement a narrow prototype that creates a local project record and imports an authorized source asset.
