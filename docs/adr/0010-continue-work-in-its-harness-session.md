# ADR-0010: Continue work in its Harness session

- Status: accepted
- Date: 2026-12-07
- Supersedes: ADR-0008
- Binds: Host admission and dispatch; panel navigation, session and result identities; README; AGENTS.md; DESIGN.md; result contract and security model.

## Context

[Issue #6](https://github.com/Coldwings/dsh-quire/issues/6) asks how a user can compare a workspace's changes when a presentation task cannot read them. Asking the user to copy the changes, previous decisions and answers into another session breaks long-running work. Making every result page a tool caller would solve a different problem and cross a trust boundary. Existing clients also rely on the permissions they were promised when submitting a request.

## Decision

**Use an ordinary, explicitly selected workspace-bound DSH session as the unit of collaboration; a page is an optional artifact of that session, not an execution mode.**

Starting new work and resuming existing work are deliberate navigation choices. Show the workspace and destination before sending. Reuse DSH's conversation, tools, approvals and sandbox for that session; do not synthesize authorization, raise permissions or fork a session to simulate continuation. A request made under a legacy presentation-only contract must either retain that restriction or be declined, never be silently reinterpreted as ordinary agent work. Authentication and authorization remain prerequisites.

An ordinary reply, a question and a published page are all valid outcomes. A page may prepare a reference for a user-confirmed message; it cannot send one, navigate the application, grant approval or run a tool. The reference identifies the workspace, result and owning session. Reading an old page does not rewind the conversation. Polling or receiving new output may update indicators, not replace the page being read, move focus, clear a draft or change its destination.

## Consequences

- A user can clarify a request and resume it before there is any HTML; they do not have to choose a presentation/work mode.
- The Host remains the authority on workspace membership and access. A stale selection or unavailable prerequisite must not silently route to some other session.
- The panel must distinguish “a result is available” from “the user opened that result”, including on narrow screens.
- Existing pages stay readable without retroactively changing the tool set of their originating sessions.

## Alternatives considered

- **Always restrict the panel to publishing HTML.** Appropriate for presentation from supplied data, but prevents the workspace work the user requested.
- **Offer separate work and presentation modes.** Forces users to predict whether they will need more context later. Presentation from supplied data is already a valid ordinary session.
- **Only link out to chat or build a second transcript and approvals system.** The former interrupts ordinary collaboration; the latter creates competing accounts of what was sent and authorized. Keep the native session as the single source of truth.
