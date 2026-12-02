# ADR-0006: Do not add a task scheduler in v1

- Status: accepted
- Date: 2026-12-02
- Supersedes: none
- Binds: `README.md` (scope, roadmap), `DESIGN.md` §7, `AGENTS.md`

## Context

The original idea included a task board and scheduling: create tasks, assign them
to workspaces, run them later. During the prototype the priority moved to the
result surface: getting a session's result into an interactive page and back into
a follow-up loop. DSH already owns session execution, persistence, and visibility.

A scheduler adds queues, priorities, retries, concurrency limits, and a task
state machine. Building that before the result loop is proven would put the
least-validated part first and create a second source of truth.

## Decision

**Quire v1 has no task queue, priority, retry policy, scheduler, or
cross-workspace automation: one request creates one DSH session, and the panel
lists results and pending requests rather than managing a task lifecycle.**

Task scheduling may be added later as a separate layer, but it must preserve the
result contract and be justified by real use; it would need its own ADR.

## Consequences

- The panel stays a result surface, not a project-management tool.
- Users start each request explicitly; there is no batch or deferred execution.
- The only durable request state is the small `.quire/index.json` request record,
  which exists for progress visibility, not for scheduling.
- The result store and session contract do not assume a scheduler, so a later
  scheduler can reuse them.

## Alternatives considered

- **Scheduler-first.** Rejected: unvalidated and larger than the core hypothesis.
- **External cron driving DSH.** Deferred: possible, but not integrated into the
  result/follow-up loop and not a Quire feature.
- **Use the DSH automation plugin.** Deferred: it solves a different scheduling
  problem and would need an integration ADR.
