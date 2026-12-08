# ADR-0013: Confirm page follow-ups in place

- Status: accepted
- Date: 2026-12-08
- Supersedes: ADR-0012
- Binds: page suggestion controls, Host RPC, result contract and security model

## Context

During mobile acceptance of [#15](https://github.com/Coldwings/dsh-quire/issues/15), a reader choosing a complete question on a historical page had to leave that page and send from a different editor. The reader wanted to approve the destination, not change surfaces. Some old sessions lack an origin marker; absence is not evidence of ordinary execution authority.

## Decision

Keep the offered question separate from the handwritten draft. Only an explicit host-panel send action may dispatch. Pin the send to the verified workspace, session, result and expected origin. For an eligible but unclassified session, require a per-message choice to send under its current DSH tools and approvals. Keep known presentation sessions restricted. Reject changed, conflicting or unavailable bindings; do not retry against a more permissive endpoint.

## Consequences

Readers stay on the page and decide when to open a new result. Confirmation neither grants tool approvals nor records a session as native. The native conversation remains a deliberate fallback. The separate draft-preparation API remains incapable of sending. The iframe receives no new capability.

## Alternatives considered

Treating a page click as authorization would give generated content a send capability. Always requiring native navigation adds friction without distinguishing an explicit user choice from inferred permission. Persisting consent would apply a past choice to a different question or destination.
