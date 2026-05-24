# Avatar Studio Research Summary

Current as of May 24, 2026.

## Positioning

Euraika Avatar Studio should use the broader AI-avatar market as a benchmark, but it should not be marketed or implemented as a copy of HeyGen. Public language should emphasize a privacy-first, authorized, local-first avatar video studio powered by Duix Avatar workflows.

Do not copy competitor UI, templates, screenshots, feature names, assets, or API structure. Also do not use a competitor's hosted APIs or generated assets to build a competing product.

## Market Feature Matrix

| Capability | Market signal | Euraika MVP call | Duix status |
| --- | --- | --- | --- |
| Text-to-avatar video | HeyGen video APIs support avatar plus script or audio inputs | Essential | Duix has local TTS and lip-sync services |
| Avatar onboarding | Digital twin and instant avatar products expect custom likeness onboarding | Essential with consent | Duix can create local avatar/model records from source video |
| Voice cloning | Voice clone flows are standard, but high-risk | Essential with consent | Duix voice preprocess and TTS are available locally |
| Uploaded audio lip-sync | Script and uploaded audio are common creation modes | Essential | Duix `/easy/submit` accepts audio plus video |
| Render queue and gallery | Production users need repeatability | Essential | Duix stores video jobs in SQLite, but a product wrapper should own job state |
| Captions and disclosure | Captions are expected; AI transparency laws are increasing | Essential | Needs product-layer implementation |
| Brand kits and templates | Common team features | Defer | Needs studio/editor layer |
| Video translation and dubbing | Strong market demand | Defer | Requires ASR, translation, captions, voice consent, and claims review |
| Prompt-to-video agent | Emerging feature | Defer | High complexity and stronger copycat risk |
| Realtime avatar agent | Separate product class | Defer | Open-source Duix Avatar is non-realtime |
| Public API and webhooks | Expected for SaaS | MVP-lite local API only | Needs wrapper API and job model |

## MVP Definition

The strongest MVP is:

1. Authorized avatar onboarding.
2. Authorized voice onboarding.
3. Script or approved audio input.
4. Local render queue.
5. MP4 export with captions and AI disclosure metadata.
6. Consent and rights audit trail.

This aligns with Duix's current local strengths while differentiating Euraika from cloud-first avatar studios.

## Safety and Compliance Requirements

- Require explicit consent before creating voice or avatar profiles.
- Store consent text, timestamp, source media hash, actor identity, permitted uses, expiry, and revocation state.
- Block public figures, celebrities, minors, and third-party impersonation in the MVP.
- Require rights confirmation for scripts, music, logos, images, source videos, source voices, and background media.
- Include AI-generated/avatar-video disclosure in export metadata and, when enabled, visible captions or overlays.
- Keep storage local by default and make any future cloud upload opt-in.
- Preserve audit logs for model creation and video generation.
- Avoid phone or robocall use cases unless TCPA and local consent rules are handled separately.

## Useful Sources

- [HeyGen Developer Overview](https://developers.heygen.com/)
- [HeyGen Create Video API](https://developers.heygen.com/reference/create-video)
- [HeyGen Video Agent API](https://developers.heygen.com/reference/create-video-agent-session)
- [HeyGen Video Translation API](https://developers.heygen.com/reference/create-video-translation)
- [HeyGen Consent Video Guidance](https://help.heygen.com/en/articles/12092609-recording-your-consent-video)
- [HeyGen Moderation Policy](https://www.heygen.com/moderation-policy)
- [Duix Avatar GitHub](https://github.com/duixcom/Duix-Avatar)
- [Duix API Docs](https://docs.duix.com/documentation/introduction)
- [EU AI Act Article 50](https://ai-act-service-desk.ec.europa.eu/en/ai-act/article-50)
- [FCC AI Voice Robocalls Declaratory Ruling](https://docs.fcc.gov/public/attachments/DOC-400393A1.pdf)
- [FTC AI Impersonation Proposal](https://www.ftc.gov/news-events/news/press-releases/2024/02/ftc-proposes-new-protections-combat-ai-impersonation-individuals)
- [ElevenLabs Voice Cloning Concepts](https://elevenlabs.io/docs/eleven-api/concepts/voice-cloning)
- [Tennessee ELVIS Act Announcement](https://www.tn.gov/governor/news/2024/3/21/photos--gov--lee-signs-elvis-act-into-law.html)
- [California AB 2602](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240AB2602)
- [California AB 1836](https://leginfo.legislature.ca.gov/faces/billNavClient.xhtml?bill_id=202320240AB1836)
