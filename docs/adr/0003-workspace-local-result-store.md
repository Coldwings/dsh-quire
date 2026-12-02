# ADR-0003: Store results in each workspace under `.quire`

- Status: accepted
- Date: 2026-12-02
- Supersedes: none
- Binds: `index.js` (`RESULTS_DIR`, `readIndex`, `writeIndex`, `withIndex`), `.gitignore`, `docs/result-contract.md`, `README.md`

## Context

Results must survive a panel reload, a DSH restart, and a switch between
sessions. The workspace is already the ownership boundary for a request: the
session runs there, the agent's files live there, and the user expects the
result to belong to that project.

A central database would add a second source of truth and a migration problem.
Committing generated result pages to the repository would mix user data with
source. Keeping results only in memory or only in the session transcript would
lose the page when the transcript is compacted or the panel reconnects.

## Decision

**Store one index per workspace at `.quire/index.json` and result documents at
`.quire/results/<sessionId>/<resultId>.html`; the index is the source of truth,
writes are atomic, concurrent writes to one workspace are serialized, and
workspaces ignore `.quire` from git.**

The index is version 1 and contains `results` and `requests`. The panel reads
registered workspaces through the Host, aggregates the results, and polls. The
index is not a task database: a request record exists only to make pending work
visible after a reload.

## Consequences

- Results move with the workspace and can be backed up or inspected with normal
  file tools.
- There is no cross-workspace index; the panel must read every registered
  workspace. That is acceptable at the current scale.
- Deleting a workspace deletes its results. There is no retention policy yet.
- `.quire` is user data, not source. It must stay gitignored; a result can contain
  sensitive data from the workspace.
- Polling is simple but not real-time. A projection or stream can replace it
  without changing the storage contract.

## Alternatives considered

- **DSH session projection/storage.** Deferred: it is the natural long-term
  integration, but it does not yet provide a result-document surface.
- **A global Quire database.** Rejected: central state, migrations, and a second
  ownership boundary.
- **Commit result pages to the repository.** Rejected: mixes generated user data
  with source and can leak sensitive content.
- **In-memory only.** Rejected: loses results on restart and breaks the
  result-first promise.
