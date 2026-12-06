# ADR-0008: Verify host permissions before dispatch

- Status: superseded by ADR-0010
- Date: 2026-12-07
- Supersedes: ADR-0005
- Binds: Host RPC admission and panel task dispatch, README.md, AGENTS.md, docs/security-model.md, docs/result-contract.md

## Context

The panel promises presentation-only execution. A prompt can describe that intent but cannot enforce it. The Host controls both which peer may access workspace data and which tools a session may use; neither decision belongs to generated content.

## Decision

Admit only an explicitly verified live owner peer to the Quire RPC; dispatch a new panel task only after the host confirms the exact presentation tool is the agent's only visible entry and enforces that limit at execution.

## Consequences

Missing, failed or unrecognized checks stop the request. A new session may have been allocated before the checks; no prompt is queued on the failed path. Incompatible registries produce an actionable panel error rather than silently widening authority. Manually created sessions retain their DSH policy.

Presentation-only prompts are bound to a live agent, not just a session ID. Quire persists provenance separately from the bounded request history and rechecks it for subsequent panel dispatch. Historical sessions without trustworthy origin information can still be opened in native DSH; a prompt's wording is not proof of origin. This does not establish a persistent tool policy for activity outside Quire.

## Alternatives considered

Treating a missing verifier as permission or relying on prompt wording fails open. Checking only the inherited tool mask misses locally registered tools and later registry changes. This decision does not widen iframe permissions or specify a future authorized work-session workflow.
