# AGENTS.md

Guidance for AI agents contributing to **Quire** (`dsh-quire`, 页集). Read this
before changing code or documentation.

## What Quire is

Quire is a DeepSeek Harness plugin that turns a session's result into an
interactive, model-generated HTML page. Work continues in the selected Harness
session even before it has published a page. A page can report selections, questions, and
action requests through a small bridge, and the user can send those back as
context for a follow-up turn.

The current scope is deliberately a **result surface**, not a task board or
scheduler. The rationale is ADR-0006.

## Repository layout

```text
index.js                 Host half: present_result tool, .quire store, /quire RPC, session dispatch
client.js                Browser half: sidebar entry, main panel, iframe, mobile layout
cordis.patch.yml         DSH bundle composition patch
locale/{en,zh}.json      Plugin metadata and UI strings
icon.svg                 Sidebar/plugin icon
docs/                    Current-law contracts, security model, ADR case law
  result-contract.md     present_result, page shell, bridge, storage, RPC reads
  security-model.md      Sandbox, bridge, RPC admission, session permissions
  marketplace.md         Community-market submission checklist and catalog entry
  adr/                   Architecture Decision Records
assets/                  Marketplace icon and sanitized screenshots
marketplace/             The one-file catalog submission (not loaded at runtime)
scripts/check-docs.mjs   Documentation and repository hygiene checks
.github/                 Issue/PR templates, CODEOWNERS, CI
```

There is no build step. `index.js` is Host ESM; `client.js` is a DSH client
module loaded through `window.__ModuleLoader__.load(...)` and may require only
the host-provided `react`.

## Current law and case law

Read the relevant current-law document before changing a contract:

- `docs/result-contract.md` — `present_result`, page shell, bridge, storage, RPC.
- `docs/security-model.md` — trust boundaries and authority limits.
- `DESIGN.md` — product principles and architecture.
- `README.md` — user-facing behavior and scope.
- `AGENTS.md` — this workflow.

The ADRs under `docs/adr/` are the case law: why a rule exists and what was
rejected. When current-law wording is ambiguous, the newest accepted ADR wins.
Search the ADRs — including rejected ones — before re-proposing a direction.

## Mandatory workflow

1. **Read first.** Read the current-law document for the area and the relevant
   ADRs. Check open issues/PRs for overlapping work.
2. **Implement narrowly.** Match the surrounding style. Prefer the standard
   library; do not add runtime dependencies without a clear justification and an
   ADR if it changes a contract.
3. **Keep both halves in sync.** A change to the Host envelope, RPC payload, or
   bridge must update the browser half and `docs/result-contract.md`.
4. **Verify.** Run the repository checks:
   ```sh
   node --check index.js
   node --check client.js
   npm test
   node scripts/check-docs.mjs
   npm pack --dry-run
   ```
   The regression suite uses isolated mocks; exercise the interactive loop in
   the DSH Web UI for behavior changes, and test at a narrow viewport for mobile
   work.
5. **Document.** Update the current-law document. If the change hits an ADR
   trigger, add or supersede an ADR in the same change and update its index.
6. **Commit locally.** Do not push, create a remote, or open a PR unless the
   human explicitly asks.

## Hard rules

- **Never weaken the result sandbox.** The page stays an opaque-origin iframe
  with `sandbox="allow-scripts"` and the restrictive CSP. No same-origin, no
  network, no parent access, no forms/frames/objects.
- **The bridge carries context, not authority.** It may only report `select`,
  `ask`, and `action`; it must never execute a tool or mutate a session.
- **Validate parent-side messages.** Check `event.source` before accepting a
  bridge message; truncate labels, questions, and ids at the documented limits.
- **Do not expose `.quire` as static files.** Result HTML can contain workspace
  data. Read it through the authenticated `result` method.
- **Do not remove authentication.** Register `/quire` with `auth: 'required'` and require the live owner peer supplied by WebServer. Never infer identity from the raw request or proxy headers.
- **Keep ordinary and legacy dispatch distinct.** `startWork` uses native session tools, permissions and approvals. Legacy `create` requires a verified presentation-only executor and an execution guard. Do not reinterpret a retry, a page reference, or unknown provenance as ordinary dispatch authority.
- **Keep the destination explicit.** Resume the selected workspace/session, including before a page exists. A new result must not change focus, the page being read or the draft. A page reference belongs to its original workspace and session. See ADR-0010.
- **No external resources in result pages.** No network, remote fonts, remote
  scripts, or remote images. Inline CSS/JS/SVG/canvas only.
- **No secrets or user data in git.** Do not commit `.quire/`, result pages,
  tokens, prompts containing credentials, or generated artifacts.
- **Sanitize publication material.** Marketplace screenshots and examples must
  use the demo label and demo data; never expose real workspace names, customer
  data, session identifiers, or another project's source. Keep the prepared
  catalog entry free of comments and private context.
- **Keep results workspace-local.** `.quire/index.json` is the per-workspace
  source of truth; do not add a global database in v1.
- **No scheduler in v1.** Do not add queues, priorities, retries, or
  cross-workspace automation without a new ADR. See ADR-0006.
- **Mobile is a first-class surface.** Below 760px the panel is single-pane;
  form controls are 16px; the follow-up stays above the keyboard; the desktop
  two-pane layout must keep working. See ADR-0007.

## Publication

The project targets the community Plugin Market (`dshmarket`) but is not listed
yet. The market reads the curated `awesome-dsh-plugin` catalog; the prepared
one-file submission is in `marketplace/Coldwings__dsh-quire.yml`, and
`docs/marketplace.md` records the requirements (public repository, `dsh.bundle`,
`dsh-plugin` topic, one-day repository age, optional npm/release artifact,
catalog PR). Do not push, create a remote, publish to npm, or open the catalog
PR unless the human explicitly asks. When publication material changes,
regenerate the icon/screenshots only from sanitized demo data and rerun
`docs/marketplace.md` against the catalog's current contributing rules.

## Verification and environment

Quire targets DSH `0.2.3-alpha.3` and Node 22. The package is a DSH bundle; the
Host half uses `@deepseek-ai/dsh-tools` and the DSH web/session/workspace
services. The client half uses the host connection, locale, layout, sidebar, and
workspace services.

For local checks, no `npm install` is required. If a command needs a temporary
file, use `/tmp` or a gitignored path, not the result store.

## ADR triggers

Add an ADR in the same pull request when a change:

- **T1** changes `present_result`, the page shell/CSP/bridge, or the result
  file/index schema;
- **T2** changes a `/quire` RPC method, its payload, session creation, or the
  workspace-scoping rule;
- **T3** changes the sandbox, bridge authority, RPC authentication, or executor
  restriction;
- **T4** establishes a convention that Host, Client, pages, and docs depend on;
- **T5** rejects a significant alternative future contributors may re-propose.

Do **not** add an ADR for a bug fix that restores documented behavior, tests,
typos, comment-only changes, or internal refactors that preserve the contract.
Numbers are sequential and never reused. Accepted ADR bodies are frozen; a
weakening requires a new ADR with a `Supersedes` line and updates to every
current-law file in the old `Binds` list.

## Commits

- Use a concise English imperative subject and a body that explains why.
- Keep commits focused; unrelated changes belong in separate commits.
- Use the repository identity `Coldwings <coldwings@me.com>` (already configured
  locally). Do not change the author to an agent identity.
- Do not commit secrets, `.quire/`, result pages, or local paths.

## Authority

If two repository documents disagree:

1. `docs/security-model.md` and `docs/result-contract.md` are the current
   contract for their areas.
2. The newest accepted ADR wins over older prose.
3. `AGENTS.md` is the workflow law; it does not override a security or result
   contract without an ADR.

Ask the human before a destructive rewrite, a force push, a repository
visibility change, or a change to the license or author identity.
