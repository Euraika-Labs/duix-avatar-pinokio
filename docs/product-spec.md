# Euraika Avatar Studio Product Spec

## Summary

Euraika Avatar Studio is a practical, local-first avatar video production tool built on Duix Avatar. The product direction is a HeyGen-like studio experience for creating presenter videos from scripts, voice samples, and avatar source media, while preserving the offline, open-source, Pinokio-friendly foundation of the current Duix launcher.

The first commercial-quality target is not a full cloud SaaS clone and should not be publicly described as a clone of any competitor. It is an Euraika-branded desktop studio that makes Duix easier to install, configure, operate, and trust for repeatable avatar video workflows.

## Product Goals

- Turn the current Duix launcher into the foundation for an end-to-end avatar video studio.
- Let a non-technical user create a short avatar video without touching APIs, Docker logs, file paths, or upstream configuration.
- Keep generated media, training samples, and voice assets local by default.
- Provide clear consent and provenance controls for voice and face cloning.
- Make rendering status, errors, output locations, and retry actions visible in the UI.
- Establish an architecture that can later support team workspaces, cloud rendering, templates, and API automation.
- Ship with clear disclosure and audit metadata for AI-generated avatar videos.

## Non-Goals for the First Version

- Rebuilding the Duix model stack.
- Shipping a hosted multi-tenant cloud service.
- Supporting every Duix upstream setting in the first UI.
- Replacing professional video editors.
- Automating likeness or voice cloning without explicit user confirmation.
- Copying another vendor's UI, assets, API names, templates, or brand positioning.

## Target Users

### Creator

Creates sales videos, short explainers, training clips, or localized content. Needs simple script entry, quick preview, reusable avatars, and downloadable MP4 output.

### Operator

Runs Euraika Avatar Studio for a team or client. Needs installation reliability, render monitoring, asset organization, reproducible outputs, and clear troubleshooting steps.

### Developer

Uses the local APIs and project files to integrate avatar video generation into another workflow. Needs stable job metadata, predictable storage, and documented API boundaries.

## Core User Jobs

- Create a talking avatar video from a script.
- Clone or reuse a voice with explicit consent.
- Use a face/video reference as the visual avatar source.
- Preview script, voice, and avatar selections before rendering.
- Monitor render progress and recover from failures.
- Export a final MP4 and associated metadata.
- Reopen a past project and regenerate it with changes.

## Product Principles

- Local-first: user media stays on the machine unless a later cloud feature is explicitly enabled.
- Consent-led: cloning flows require clear ownership, permission, and source tracking.
- Production-oriented: prioritize repeatable projects, clean outputs, status visibility, and retries.
- Beginner-friendly: hide raw API details until the user asks for advanced controls.
- Euraika-branded: the experience should feel like a coherent Euraika product, not only a wrapper around upstream Duix.

## MVP Scope

### Studio Shell

- Euraika-branded application name, navigation, and visual identity.
- Project list with create, open, duplicate, delete, and export actions.
- Single project workspace with script, avatar, voice, render settings, and output panels.
- Persistent local project storage under the launcher-controlled data directory.

### Script Authoring

- Plain text script editor.
- Basic validation for empty scripts and overly long render requests.
- Estimated spoken duration based on word count.
- Optional per-line scene breaks for later template support.

### Voice Workflow

- Register a voice profile from a reference audio file.
- Capture reference text and language metadata.
- Trigger Duix voice preprocess through the local voice API.
- Store voice profile metadata separately from generated audio.
- Generate speech audio from script text through the local voice API.
- Show generated audio status and let the user play or regenerate it.

### Avatar Workflow

- Register an avatar profile from source video or face media supported by Duix.
- Store source file path, display name, consent status, and notes.
- Validate that required media exists before rendering.
- Pair an avatar with generated or uploaded audio.

### Render Workflow

- Submit a render job to the local Duix video API.
- Poll render progress and expose pending, running, succeeded, failed, and canceled states.
- Show render logs or user-readable error summaries.
- Save output MP4 into a predictable project output folder.
- Allow retry from the last valid audio/avatar/script combination.

### Output Library

- List rendered videos per project.
- Open local output folder.
- Rename outputs.
- Export MP4 plus a small JSON metadata file containing project, avatar, voice, script hash, render settings, creation date, and Duix version when available.

### Captions and Disclosure

- Generate or import SRT captions for rendered outputs.
- Store whether the exported video should include a visible AI-generated/avatar-video disclosure.
- Include disclosure status in export metadata.
- Prepare for EU AI Act transparency obligations that begin applying on August 2, 2026.

## Future Scope

- Scene templates with backgrounds, lower thirds, captions, and brand kits.
- Script import from Markdown, DOCX, CSV, or web forms.
- Multi-language script variants and batch rendering.
- Subtitle generation and burned-in captions.
- Team workspaces and role-based access.
- Remote render workers and cloud queueing.
- Public API for project creation and render automation.
- Usage analytics with local opt-in controls.

## Primary User Flow

1. User opens Euraika Avatar Studio from Pinokio.
2. User creates a project and names it.
3. User enters or pastes a script.
4. User selects an existing voice or creates a voice profile from reference audio.
5. User selects an existing avatar or creates an avatar profile from source media.
6. User previews generated speech audio.
7. User starts a render.
8. Studio shows progress and status.
9. User reviews the generated MP4.
10. User exports the video and metadata.

## System Boundaries

The current launcher is responsible for installing, updating, starting, and resetting Duix Avatar. The studio product should build on that foundation without breaking these responsibilities.

### Existing Local Services

- Voice API: `http://127.0.0.1:18180`
- Video API: `http://127.0.0.1:8383`
- Electron client launched from the local Duix checkout
- Docker services managed by upstream compose files and launcher overrides
- Local data directory managed by the launcher

### Proposed Studio Layer

- Project metadata service or local app module.
- Studio UI for project workflow.
- Job adapter that wraps Duix voice and video API calls.
- File manager that normalizes project, source asset, generated audio, and output paths.
- Consent and provenance records stored with voice and avatar profiles.

## Data Model

### Project

- `id`
- `name`
- `created_at`
- `updated_at`
- `script`
- `selected_voice_id`
- `selected_avatar_id`
- `render_settings`
- `status`

### Voice Profile

- `id`
- `display_name`
- `language`
- `reference_audio_path`
- `reference_text`
- `consent_status`
- `consent_notes`
- `consent_record_id`
- `created_at`
- `duix_preprocess_result`

### Avatar Profile

- `id`
- `display_name`
- `source_media_path`
- `thumbnail_path`
- `consent_status`
- `consent_notes`
- `consent_record_id`
- `created_at`

### Render Job

- `id`
- `project_id`
- `voice_id`
- `avatar_id`
- `script_hash`
- `audio_path`
- `video_source_path`
- `output_path`
- `status`
- `progress`
- `error_message`
- `duix_task_code`
- `created_at`
- `completed_at`

### Consent Record

- `id`
- `subject_name`
- `subject_role`
- `consent_type`
- `permitted_uses`
- `expires_at`
- `revoked_at`
- `source_media_hash`
- `signed_release_path`
- `created_at`
- `notes`

## Consent and Safety Requirements

- Voice and avatar profile creation must require an explicit consent status.
- Default consent status is unset, and unset profiles cannot be used for rendering.
- Store consent notes and source file references with each profile.
- Store source media hashes so consent can be audited without exposing the source files in support bundles.
- Block public figures, celebrities, minors, and third-party likeness or voice cloning in the MVP unless a later manual rights-review flow is added.
- Require users to confirm rights to scripts, music, logos, images, source videos, source voices, and background media.
- Prohibit misleading claims that generated avatar output is an unmodified real-person recording.
- Add a visible generated-media disclosure option in export metadata.
- Preserve source metadata locally for auditability.
- Do not upload source or generated media without an explicit future cloud setting.
- Block paths outside the allowed local data/project workspace unless the user confirms import/copy behavior.

## Engineering Requirements

- Keep launcher scripts stable while adding studio capabilities in separate modules or future app layers.
- Treat Duix APIs as adapters behind an internal interface so upstream endpoint changes are isolated.
- Store project metadata in a structured format such as JSON or SQLite.
- Use stable IDs for projects, profiles, and jobs.
- Keep long-running render operations resumable after app restart.
- Persist enough job state to distinguish failed, canceled, and unknown jobs.
- Validate local service availability before enabling render actions.
- Provide readable errors for missing Docker, unavailable APIs, missing files, and Duix render failures.
- Log raw diagnostic details separately from user-facing messages.

## UX Requirements

- First screen should be the project studio, not marketing copy.
- Primary actions should be obvious: create project, generate voice, render video, export.
- Render status should be visible without opening a terminal.
- Empty states should tell the user what object is missing, such as script, voice, avatar, or output.
- Advanced Duix parameters should be grouped behind an advanced settings panel.
- The UI should stay usable on common laptop resolutions.

## Success Metrics

- A new user can create a first video without using the command line.
- Install-to-first-render flow succeeds on a supported GPU machine.
- Failed renders produce actionable messages.
- Project files can be reopened and rerendered.
- Generated outputs are easy to find and export.
- Consent records exist for every cloned voice and avatar used in a render.

## Open Questions

- Should the first studio UI extend the upstream Electron client, replace it, or run as a separate local web UI launched by Pinokio?
- Should project storage use JSON for simplicity or SQLite for reliability as the product grows?
- Which Duix render settings should be exposed in the MVP?
- What minimum GPU and VRAM targets should Euraika officially support?
- Should Euraika branding live only in the studio layer, or should the launcher title and icon also change in a later scoped update?
