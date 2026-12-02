# ADR-0002: Keep result pages untrusted and host-mediated

- Status: accepted
- Date: 2026-12-02
- Supersedes: none
- Binds: `index.js` (`CSP`, `BRIDGE`), `client.js` (message handler, context handling), `docs/security-model.md`

## Context

A result page is model-generated output. It may be wrong, buggy, or deliberately
hostile. At the same time, the page needs to report a selection, prefill a
follow-up, or request a host action; otherwise the result is only a prettier
Markdown message.

Giving the page same-origin access, network access, or direct tool calls would
turn a presentation surface into an authority boundary. A page could read the
parent application, exfiltrate workspace data, or execute a tool without the
user seeing the prompt.

## Decision

**Run every result in an opaque-origin iframe (`sandbox="allow-scripts"`) with a
CSP that blocks network, parent access, storage, forms, frames, and objects; the
bridge may only report `select`, `ask`, and `action`, and every resulting side
effect requires a user-confirmed follow-up.**

The parent validates `event.source` before accepting a message. The bridge can
only post context; it cannot execute a tool, mutate a session, read the parent,
or persist data. Theme changes flow from the parent to the page as CSS custom
properties, not as executable code.

## Consequences

- The page can be visually rich and interactive without being trusted.
- A page cannot perform an action by itself. The user sees the prefilled prompt
  or context and presses Send.
- Some interactions become two-step by design. That friction is the security
  boundary, not a missing feature.
- The bridge is a versioned contract. Adding a new message or widening the CSP
  is a T1/T3 change and needs an ADR.
- The Host cannot inspect whether the page's behavior is semantically correct;
  the sandbox limits authority, not correctness.

## Alternatives considered

- **`allow-same-origin`.** Rejected: the page would share the DSH origin and
  could reach application state or credentials.
- **Direct RPC/tool execution from the page.** Rejected: model output would gain
  authority without a user-visible confirmation step.
- **Allow network access.** Rejected: exfiltration and supply-chain surface, and
  the result would stop being self-contained.
- **Server-render the page into a static image.** Rejected: loses interactivity
  and accessible text.
