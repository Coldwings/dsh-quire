# Architecture Decision Records

This directory holds Quire's **Architecture Decision Records (ADRs)** — the
project's legislative history. Each ADR captures one contract-level decision:
the forces behind it, the rule it establishes, and the alternatives that were
considered and rejected.

## Two layers, one source of truth each

- **Current law** lives in `README.md`, `DESIGN.md`, `docs/result-contract.md`,
  `docs/security-model.md`, and `AGENTS.md`. Those files describe the rule as it
  stands today; reading them is sufficient to work on the code.
- **Case law** lives here. An ADR is a frozen snapshot of *why* a rule exists and
  what was rejected. Once accepted, an ADR's body never changes (status lines,
  links, and typo fixes excepted).

When current-law wording is ambiguous, the **newest accepted ADR wins**.

## When an ADR is required

An ADR file must ride in the same pull request as the change it governs when the
change:

- **T1 — result contract:** modifies `present_result` arguments or output, the
  Host-injected document shell, the `host.select/ask/action` message protocol,
  the iframe sandbox/CSP, or the result file/index schema.
- **T2 — Host/Client boundary:** adds or changes a `/quire` RPC method or payload,
  the session-creation contract, the workspace-scoping rule, or a DSH service
  dependency that the other half relies on.
- **T3 — security boundary:** changes the page sandbox, bridge authority,
  task-session tool restriction, authentication of the loopback channel, or the
  trust placed in model-generated output.
- **T4 — cross-component convention:** establishes a rule that two or more of
  Host, Client, result pages, or governance documents depend on and that is not
  already written in one current-law document.
- **T5 — rejected significant alternative:** rejects an approach future
  contributors are likely to re-propose (for example a UI DSL, direct tool calls
  from a page, or a task scheduler). The ADR exists so the alternative is not
  re-litigated from memory.

An ADR is **not** required for bug fixes that restore documented behavior, test
additions, comment or typo fixes, dependency bumps that preserve the contract, or
internal refactors that keep every current-law promise. Bureaucracy resistance is
a design goal: a one-paragraph ADR is a good ADR.

## Format

Files are `NNNN-kebab-title.md`; numbers are zero-padded, sequential, and **never
reused** — including rejected records. Add the row to the index below in the same
pull request that adds the file. Start from [`template.md`](./template.md).

```markdown
# ADR-NNNN: <imperative, decision-shaped title>

- Status: proposed | accepted | superseded by ADR-XXXX | rejected
- Date: YYYY-MM-DD (date of the status)
- Supersedes: <ADR-XXXX or "none">
- Binds: <files/sections this decision constrains>

## Context
<forces and constraints; link issues/PRs>

## Decision
<one enforceable, imperative statement — the load-bearing line>

## Consequences
<what becomes easier or harder; which paths are bound>

## Alternatives considered
<rejected options and why — the anti-relitigation record>
```

## Lifecycle

```text
proposed ──(PR merges)──> accepted ──(a new ADR overrides it)──> superseded
    └──(review declines)──> rejected (kept on file)
```

- **proposed → accepted** happens when the pull request carrying the ADR merges.
  The decision and its implementation land atomically and are reviewed together.
- **Weakening or reversing** an accepted ADR requires a **new ADR** whose
  `Supersedes` line names the old one. The new PR must update every current-law
  document in the old ADR's `Binds` list; that list is the audit surface. The old
  file stays, with its status changed to `superseded by ADR-XXXX`.
- **rejected** records are kept permanently: they are the strongest
  anti-re-proposal material the project has.
- If two PRs race for the same number, the index conflict forces a renumber.

## Back-references

An ADR that nothing references is effectively invisible. Every non-superseded
ADR must therefore be cited by number (`ADR-NNNN`) from at least one current-law
document: `README.md`, `DESIGN.md`, `docs/result-contract.md`,
`docs/security-model.md`, or `AGENTS.md`. `scripts/check-docs.mjs` reports missing
back-references as an advisory (non-blocking) note. Superseded records are exempt:
they stay reachable through the `Supersedes` chain.

Anchors belong where a reader of the current rule needs the rationale. For a
rejected record, place the anchor at the **temptation site** — the current-law
rule the rejected alternative would violate — not in a "see also" pile.

ADR bodies carry no live code anchors. Accepted bodies are frozen; line numbers
and symbols drift. Describe behavior semantically, or link a commit snapshot if a
historical reference is necessary.

## Index

| ADR | Title | Status |
|---|---|---|
| [0001](./0001-html-as-the-result-medium.md) | Use self-contained HTML as the result medium | accepted |
| [0002](./0002-host-mediated-result-interactions.md) | Keep result pages untrusted and host-mediated | accepted |
| [0003](./0003-workspace-local-result-store.md) | Store results in each workspace under `.quire` | accepted |
| [0004](./0004-authenticated-loopback-rpc.md) | Use an authenticated loopback RPC for the panel | accepted |
| [0005](./0005-restrict-panel-task-executors.md) | Restrict panel-created executors to `present_result` | superseded by ADR-0008 |
| [0006](./0006-no-task-scheduler-in-v1.md) | Do not add a task scheduler in v1 | accepted |
| [0007](./0007-mobile-single-pane-navigation.md) | Use single-pane list/detail on narrow screens | accepted |
| [0008](./0008-verify-host-permissions-before-dispatch.md) | Verify host permissions before dispatch | superseded by ADR-0010 |
| [0009](./0009-record-request-delivery-before-dispatch.md) | Record request identity before dispatch and page within the workspace | accepted |
| [0010](./0010-continue-work-in-its-harness-session.md) | Continue work in its Harness session | accepted |
| [0011](./0011-use-the-webserver-route-peer.md) | Consume the peer admitted by WebServer | accepted |
| [0012](./0012-offer-questions-without-overwriting-drafts.md) | Offer complete questions without overwriting drafts | superseded by ADR-0013 |
| [0013](./0013-confirm-page-followups-in-place.md) | Confirm page follow-ups in place | accepted |
