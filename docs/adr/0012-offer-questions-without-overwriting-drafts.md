# ADR-0012: Offer complete questions without overwriting drafts

- Status: superseded by ADR-0013
- Date: 2026-12-07
- Supersedes: none
- Binds: result bridge guidance, page follow-up controls, result contract

## Context

[Issue #15](https://github.com/Coldwings/dsh-quire/issues/15) describes readers being asked to adopt and then send an already complete question. On a narrow screen a permanent editor also competes with the result. Selections and unanswered draft text may refer to different things from the offered question.

## Decision

Treat `ask` as a preview of a question and its context, not a command. Give the reader an explicit host-owned action to send that preview, and an alternative to edit a separate copy. Never send an iframe message, replace a draft, or treat selecting an object as a question. For unknown session provenance the action prepares the ordinary native draft handoff, not a submission.

## Consequences

One host confirmation suffices for an eligible, known session. Narrow screens can keep free-text input collapsed until requested. Pending delivery, failures, edits and late responses remain scoped to the originating result. A dedicated prepare-only Host endpoint enforces the review action even if session provenance changes between the preview and the request. An older Host must reject it rather than dispatching. No iframe bridge or session privilege is added.

## Alternatives considered

Sending from the iframe would allow model-generated scripts to dispatch tools indirectly. Inserting into a single shared draft before every send imposes extra interaction and can send the user's unfinished text by mistake.
