# ADR-0005: Restrict panel-created executors to `present_result`

- Status: superseded by ADR-0008
- Date: 2026-12-07
- Supersedes: none
- Binds: `index.js` (`createRequest`, `ctx.sessionController.resolveAgent`, `tools.restrict`), `AGENTS.md`, `docs/security-model.md`

## Context

The first prototype used the profile's default coding agent for panel-created
sessions. It inspected the Quire source, wrote a temporary HTML file into the
workspace, started browser processes, and spent many steps on self-verification
before calling `present_result`.

That behavior is appropriate for a coding task but wrong for a presentation task.
A headless task session has no user watching its approval prompts; an unexpected
file write or command is both a safety and a reliability problem.

## Decision

**After creating a session from the Quire panel, restrict that agent's inherited
tools to `present_result` with `agent.ctx.tools.restrict({ allow: ['present_result'] })`,
and instruct the agent that the request is a presentation task, not a coding task.**

The prompt forbids workspace inspection, commands, file edits, and subagents. If
the restriction cannot be applied, the prompt remains the fallback guard. The
restriction applies only to sessions Quire creates; a manually created DSH
session keeps its normal tools.

## Consequences

- A panel task cannot mutate the workspace through file or shell tools, and it
  cannot wander into the source tree.
- The agent must express the entire result through the `present_result`
  envelope; it cannot preprocess data by running a script.
- The profile's model and approval policy still apply. A restricted session can
  still be blocked by an approval policy outside Quire's control.
- The restriction is a security boundary only if `resolveAgent` succeeds and the
  agent context is live; the prompt-only fallback is explicitly weaker.
- A future dedicated executor preset can replace this mechanism, but it must
  preserve the same authority limit and supersede this ADR.

## Alternatives considered

- **No restriction.** Rejected after the first prototype: unpredictable workspace
  writes and long tool loops.
- **Rely on approval prompts.** Rejected: the task is headless; a prompt with no
  watcher stalls the request.
- **A dedicated preset alone.** Deferred: a preset changes the prompt but does not
  remove inherited tools unless it also restricts them.
- **A separate task runtime.** Rejected for v1: duplicates DSH sessions and the
  model loop.
