# ADR-0009: Record request identity before dispatch and page within the workspace

- Status: proposed
- Date: 2026-12-07
- Supersedes: none
- Binds: `docs/result-contract.md` (Storage and Host RPC), Host create/state, panel request retries and result list

## Context

Updating a local index and dispatching to a DSH session are separate side effects. A successful dispatch with a lost response must not be mistaken for permission to start a new task. A bounded history is also not a receipt ledger: eviction must not silently change the meaning of a repeated request. Workspaces own their history independently; one workspace's activity should not hide another's records.

## Decision

Bind each create intent to a caller-supplied UUID and one workspace. Reserve its identity, persist the associated session and index entry, then persist an unconfirmed marker before dispatch; replay an acknowledged outcome, never replay an ambiguous dispatch. Keep compact receipts independent of bounded history. Treat only a missing index as empty and apply pagination after workspace partitioning, with totals calculated before pagination.

## Consequences

A lost acknowledgement can require inspection of the original session; Quire prefers that to duplicate work. Receipts survive Host restarts and history truncation; they grow with the number of requests and do not store a second copy of prompt text. A single Host owns a workspace's writer queue. Corrupt, unreadable and unsupported indexes must be repaired before writing. Legacy v1 indexes lacking the optional requests array remain readable.

## Alternatives considered

Retrying blindly, relying on a browser-only token, or using an evictable index entry as the sole receipt all allow duplicate dispatch. A global database would create another ownership boundary; one cross-workspace page boundary already produced misleading counts. No scheduler or automatic resend is introduced.
