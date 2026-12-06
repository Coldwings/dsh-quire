# Quire Documentation

This directory holds Quire's tracked, English technical documentation. It is
written for contributors and for users who need to know what the contract is,
not only what the current prototype happens to do.

## Two layers

- **Current law** describes the rule as it stands today:
  `README.md`, `DESIGN.md`, `docs/result-contract.md`,
  `docs/security-model.md`, and `AGENTS.md`.
- **Case law** explains why a contract-level rule exists and what was rejected:
  [`docs/adr/`](./adr/README.md). Accepted ADR bodies are frozen; supersede them
  with a new ADR rather than editing history.

When current-law wording is ambiguous, the newest accepted ADR wins.

## Index

| Document | Scope | Status |
|---|---|---|
| [README.md](../README.md) | User-facing overview, install, use, status | Living |
| [DESIGN.md](../DESIGN.md) | Product principles, interaction model, architecture | Living |
| [result-contract.md](./result-contract.md) | `present_result`, page shell, bridge, result storage and RPC reads | v1 current law |
| [security-model.md](./security-model.md) | Trust boundaries, iframe sandbox, RPC auth, executor restriction | v1 current law |
| [marketplace.md](./marketplace.md) | Community Plugin Market listing material and submission checklist | Publication |
| [adr/](./adr/README.md) | Architecture Decision Records — why the contract is what it is | Living record |
| [CONTRIBUTING.md](../CONTRIBUTING.md) | Setup, verification, PR expectations | Living |
| [AGENTS.md](../AGENTS.md) | Operational rules for AI agents | Living |
| [SECURITY.md](../SECURITY.md) | Vulnerability reporting and deployment scope | Living |
| [GOVERNANCE.md](../GOVERNANCE.md) | Decision making, reviews, releases | Living |

## Documentation policy

Documentation is part of the change, not a follow-up.

- A behavior change updates the relevant current-law document in the same pull
  request.
- A contract-level change also adds or supersedes an ADR. The trigger list is in
  [`docs/adr/README.md`](./adr/README.md).
- A new or changed result/security boundary updates both
  `docs/result-contract.md` and `docs/security-model.md` when applicable.
- Technical documents are written in English. The README may carry a short
  Chinese introduction for users.
- Do not put "we used to / we considered / rejected" narratives in current law;
  those belong in an ADR. A short pointer such as `see ADR-0002` is fine.
- Run `node scripts/check-docs.mjs` before opening a pull request. It enforces
  required documents, ADR file/index integrity, ADR format, and tracked-data
  hygiene; missing ADR back-references are advisory.

## Decision records

The accepted decisions that define the current prototype are:

- [ADR-0001](./adr/0001-html-as-the-result-medium.md) — HTML is the result medium.
- [ADR-0002](./adr/0002-host-mediated-result-interactions.md) — pages are untrusted and host-mediated.
- [ADR-0003](./adr/0003-workspace-local-result-store.md) — results live under `.quire`.
- [ADR-0004](./adr/0004-authenticated-loopback-rpc.md) — the panel uses an authenticated loopback RPC.
- [ADR-0008](./adr/0008-verify-host-permissions-before-dispatch.md) — confirm owner admission and presentation-only tools before dispatch.
- [ADR-0006](./adr/0006-no-task-scheduler-in-v1.md) — no scheduler in v1.
- [ADR-0007](./adr/0007-mobile-single-pane-navigation.md) — mobile uses single-pane navigation.

## Verification

There is no build step. The repository-level checks are:

```sh
node --check index.js
node --check client.js
npm test
node scripts/check-docs.mjs
npm pack --dry-run
```

Regression tests use mocks without contacting a deployment. A change to the interactive loop must
still be exercised in the DSH Web UI and, for mobile work, at a narrow viewport.
