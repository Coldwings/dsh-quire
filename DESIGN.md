# Quire — design notes

## 1. The shift

Current agent interfaces are conversational CLIs or TUIs: a composer, a transcript, and read-only Markdown. Quire changes the unit of interaction from the **message** to the **result**.

- A workspace-bound Harness session owns the conversation, tools and approvals.
- A result is a page: a report, a dashboard, a comparison, a form, an interface.
- A panel is the GUI surface where results are started, read, and operated.
- Chat is the native conversation, available before the first page and after the last one.

## 2. Principles

1. **Pages when useful.** Start new work or continue a selected session; a page is an optional artifact, not an execution mode.
2. **Session as substrate.** Reuse DSH's sessions, tools, workspaces, models, and persistence; do not build a parallel task runtime.
3. **Independent entry.** A global main panel, not a conversation side panel.
4. **Workspace is explicit.** A request is created in a workspace; results live under that workspace.
5. **The model chooses the presentation.** The Host provides the runtime, not a rigid UI schema.
6. **Interactive from day one.** Selection and follow-up are part of the first version, not a later enhancement.
7. **Host-mediated actions.** A page can only prepare input; the user confirms side effects.
8. **Untrusted pages.** Sandbox, CSP, and a minimal bridge are non-negotiable.

## 3. Interaction model

```
user → selected workspace/session → ordinary reply, clarification, or page
user opens page → selects context → confirms follow-up → same session
```

The first version implements:

- `host.select(label, data)` — the page reports a meaningful selection.
- `host.ask(question, data)` — the page suggests a follow-up for the user to apply.
- `host.action(id, payload)` — the page requests a host action; the user confirms.
- a context bar in the result detail, and a follow-up composer.

The bridge is intentionally smaller than a general RPC: it carries context, not authority.

Browsing an old page does not rewind the session. A new page or pending input is a notice, not a navigation event: the reader keeps the current view, focus and draft until they choose otherwise.

On narrow screens the panel uses a single-pane list/detail flow rather than
stacking both surfaces; the rationale and keyboard fit are in ADR-0007.

## 4. Architecture

### Host half

- `present_result` tool: validates an HTML page, injects the bridge and CSP, writes `.quire/results/<session>/<id>.html`, updates `.quire/index.json`.
- Result index: per workspace, read by the panel across registered workspaces.
- Loopback channel `/quire`: `state`, `startWork`, `followup`, `result`, and the separate legacy `create` endpoint.
- `startWork` starts ordinary work in the chosen workspace. Legacy `create` must enforce presentation-only tools before dispatch or decline; the panel does not expose a mode switch.

For storage, RPC, delivery receipts and session authority, see ADR-0003, ADR-0004, ADR-0009 and ADR-0010.

### Browser half

- Sidebar entry + `main` panel.
- Workspace picker, explicit start/resume navigation, and the native session conversation (including questions and approvals).
- Result list and detail.
- Sandboxed iframe with the host bridge.
- Context bar and follow-up composer.

## 5. Why not a DSL

LLMs are strongest at HTML/CSS/JS. A proprietary UI DSL is out-of-distribution and needs alignment data. Quire therefore uses HTML as the substrate:

- the model writes ordinary HTML/CSS/JS;
- the Host injects a small `host.*` script and a CSP;
- the page composes standard HTML, SVG, canvas, and optional host widgets later.

The only structured contract is at the boundary: the `present_result` envelope and the `host.select/ask/action` messages.

The result-medium decision is recorded in ADR-0001.

## 6. Security

- The result is untrusted model output.
- It runs in an opaque-origin iframe (`sandbox="allow-scripts"`).
- CSP blocks network, parent access, storage, forms, frames, and objects.
- The bridge reports only selection, questions, and action requests.
- A follow-up is a user-confirmed session prompt.
- The Host channel requires a live owner peer admitted by DSH.

ADR-0002 defines page authority; ADR-0010 defines session continuity without granting pages new authority.

## 7. Scope

The first version is deliberately not a task board or scheduler.

- No queues, priorities, or concurrency control.
- No cross-workspace automation.
- No hidden sessions; the execution session remains visible and auditable.
- One result kind: interactive HTML.

Task scheduling is a later orchestration layer; result presentation and interaction are the core hypothesis.

The v1 scope decision is recorded in ADR-0006.

## 8. Open questions

- Result persistence: workspace `.quire` vs a session projection vs DSH storage.
- Real-time updates: polling vs a projection/stream.
- Versioning: one result per turn vs a version list.
- Native components: host widgets for charts/tables vs free-form HTML.
- Multi-client concurrency and conflict handling.
- Whether the panel should become the default landing for a workspace.

## 9. Roadmap

1. Interactive vertical slice (this version).
2. Reliable follow-up loop and version history.
3. Streaming/projection updates.
4. Markdown/file result kinds.
5. Optional task scheduling and multi-workspace views.

## 10. Decision records

- [ADR-0001](./docs/adr/0001-html-as-the-result-medium.md) — HTML as the result medium.
- [ADR-0002](./docs/adr/0002-host-mediated-result-interactions.md) — untrusted, host-mediated pages.
- [ADR-0003](./docs/adr/0003-workspace-local-result-store.md) — workspace-local `.quire` storage.
- [ADR-0004](./docs/adr/0004-authenticated-loopback-rpc.md) — authenticated loopback RPC.
- [ADR-0006](./docs/adr/0006-no-task-scheduler-in-v1.md) — no scheduler in v1.
- [ADR-0007](./docs/adr/0007-mobile-single-pane-navigation.md) — single-pane mobile navigation.
- [ADR-0009](./docs/adr/0009-record-request-delivery-before-dispatch.md) — durable request identities and workspace pagination.
- [ADR-0010](./docs/adr/0010-continue-work-in-its-harness-session.md) — ordinary workspace sessions with optional pages; legacy dispatch stays gated.
