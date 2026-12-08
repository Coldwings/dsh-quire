# Changelog

## 0.2.0 — 2026-12-08

- Send a complete page-suggested question from its host preview, or edit it separately without overwriting an unsent draft. On phones the free-text editor opens on demand.
- Keep page follow-ups on the result, including eligible older sessions after explicit confirmation of the destination's current permissions. Opening the next page is the reader's choice.
- Fix a transport 503 observed on an authenticated reverse-proxy deployment by consuming the owner peer supplied by DSH WebServer.
- Start or resume a workspace conversation in Quire, answer questions before a page exists, and refer to an older page without rewinding its owning session. New pages and pending input do not take the reader away from the current view.
- Separate ordinary session work from the verified, presentation-only legacy `create` API. The Host requires a live owner peer; a result page can suggest context, not run tools or grant approvals.
- Keep result drafts and delivery feedback bound to their page. Persist workspace request receipts separately from bounded history, report damaged indexes without overwriting them, and paginate results within their workspace.
- Give phone result pages a single-row header with direct conversation access. Full titles, workspace/session details and the native-permissions action are available under **⋯** rather than squeezing the reading area.

## 0.1.1 — 2026-12-05

- Documentation-only refresh: align the README, npm publication state, and marketplace checklist with the published `0.1.0` package; no runtime behavior changes.
- Published `dsh-quire@0.1.1` to npm; `latest` points to `0.1.1` and the registry tarball was verified.

## 0.1.0 — 2026-12-02

- Initial prototype: a global Quire panel, workspace-scoped requests, an interactive HTML result surface, a `present_result` Host tool, and a loopback Host channel for results, requests, and follow-ups.
- The browser half renders results in a sandboxed iframe and forwards `host.select`, `host.ask`, and `host.action` messages into the follow-up context.
- Panel-created task sessions are restricted to `present_result`, and their requests are recorded so progress survives a panel reload.
- Narrow-screen layout now switches between a result list and a full-height result detail instead of stacking both; inputs use 16px type, follow-up Enter sends when not composing, the composer scrolls into view on focus, and the panel follows `visualViewport` so the follow-up stays above the keyboard.
- Added the project governance scaffold: issue forms, a pull-request template, CODEOWNERS, CI, `AGENTS.md`/`CLAUDE.md`, contributing/security/conduct/governance policies, current-law result and security documents, and an ADR system with seven initial accepted records.
- Added the community-market publication material: a 180×180 raster icon, sanitized desktop/mobile screenshots, `screenshots.json`, a prepared `awesome-dsh-plugin` catalog entry, and a publication checklist in `docs/marketplace.md`.
- Replaced the README's current-limitation list with the LLM-GUI vision, made the package publishable for npm (`private: false`, public `publishConfig`), and documented npm account creation, login, publication, and verification.
- Published the public repository at `Coldwings/dsh-quire`, added the `dsh-plugin` and related topics, and passed the first CI run.
- Corrected the npm publication guidance: new TOTP enrollment is not supported; use an interactive passkey/WebAuthn publish or a short-lived granular token with bypass 2FA.
- Published `dsh-quire@0.1.0` to npm; `latest` points to `0.1.0` and the registry tarball was verified.
