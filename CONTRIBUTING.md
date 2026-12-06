# Contributing to Quire

Thanks for your interest in Quire. This document covers what you need before
opening an issue or a pull request.

By contributing you agree that your contribution is licensed under the MIT
License in this repository.

## What Quire is

Quire is a DeepSeek Harness bundle: the Host half publishes a model-generated
HTML result through `present_result`; the browser half lists results and opens
them in a sandboxed iframe. The current scope is a **result surface**, not a task
board or scheduler.

Read [DESIGN.md](./DESIGN.md) for the product hypothesis,
[docs/result-contract.md](./docs/result-contract.md) for the result contract, and
[docs/security-model.md](./docs/security-model.md) for the trust boundaries.

## Getting started

Quire targets DeepSeek Harness `0.2.3-alpha.3` and Node 22. There is no build
step and no `npm install`.

```sh
git clone https://github.com/Coldwings/dsh-quire.git
cd dsh-quire
node --check index.js
node --check client.js
```

To try the bundle locally, install this directory through DSH's Plugin Manager
(or `plugin_manager` `install_bundle`) and open **Quire** in the left sidebar.
The package is a `link:` bundle during development, so Host edits require a
recomposition and client edits are picked up by the client HMR when it is
running.

## Before you open a pull request

Run the repository checks:

```sh
node --check index.js
node --check client.js
npm test
node scripts/check-docs.mjs
npm pack --dry-run
```

The Node regression tests do not exercise a live DSH profile. For a change to the session loop, use the [workbench acceptance walk-through](./docs/workbench-smoke.md): continue before the first page exists, keep an older page and its draft stable as another result arrives, and send a reference to the owning session. Check desktop and narrow layouts (390px and 320px). Report the steps actually run; mock tests are not evidence of live browser behavior, keyboard fit or approval handling.

Alongside the code, include:

- **Current-law documentation.** Update `docs/result-contract.md`,
  `docs/security-model.md`, `README.md`, or `DESIGN.md` when the behavior they
  describe changes.
- **An ADR when a trigger applies.** The trigger list (T1–T5) is in
  [docs/adr/README.md](./docs/adr/README.md). Add the ADR and its index row in the
  same PR. Reversing an accepted decision needs a new ADR, not an edit to the old
  one.
- **A focused change.** Keep unrelated refactors in separate commits or PRs.

## Scope

The current scope is deliberately narrow: a result surface for sessions, not a
task scheduler. Please open an issue before adding:

- task boards, queues, priorities, retries, or cross-workspace automation;
- a presentation DSL or a component schema;
- a second HTTP server, a static result directory, or an unauthenticated channel;
- a new result kind that changes the storage or bridge contract.

Small fixes, docs, tests, accessibility, and mobile improvements are welcome
without a prior issue.

## Styling and conventions

- `index.js` is Host ESM; `client.js` is a DSH client module. Keep both plain
  JavaScript; do not introduce a bundler.
- Match the surrounding naming, comment density, and idioms.
- Prefer the standard library. A runtime dependency needs a clear justification
  and, if it changes the contract, an ADR.
- Keep the result page sandbox, CSP, and bridge limits intact. Do not add
  external resources or page authority.
- Do not commit `.quire/`, result pages, tokens, credentials, or generated
  artifacts.

## Issues and pull requests

Use the issue templates. Include:

- the Quire version or commit and the DSH version/profile;
- browser, OS, and mobile device when the problem is visual or input-related;
- exact reproduction steps, expected behavior, and actual behavior;
- redacted logs. Never paste a token, cookie, or prompt containing a credential.

The pull request body should start with `Fixes #N` or `Refs #N`. Fill in the PR
checklist, including the verification commands, docs/ADR status, and a desktop
or mobile screenshot when the UI changed.

Security issues do **not** go in the public tracker. Follow
[SECURITY.md](./SECURITY.md).

## Commits

Use a concise English imperative subject and a body that explains why. Keep
commits focused. The repository identity is `Coldwings <coldwings@me.com>`.

## Code of conduct

Participation is governed by [CODE_OF_CONDUCT.md](./CODE_OF_CONDUCT.md).
