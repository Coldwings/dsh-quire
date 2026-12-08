# Security Model

This is the current-law security model for Quire. The rationale is recorded in
[ADR-0002](./adr/0002-host-mediated-result-interactions.md),
[ADR-0004](./adr/0004-authenticated-loopback-rpc.md), and
[ADR-0010](./adr/0010-continue-work-in-its-harness-session.md).

## Trust boundaries

```text
DSH shell (trusted)
  └─ Quire panel (Host-authenticated browser code)
       └─ result iframe (UNTRUSTED model output)
            └─ host.select / host.ask / host.action only

Host plugin (trusted, same DSH process)
  ├─ present_result tool
  ├─ .quire workspace data
  └─ authenticated /quire RPC
```

The result page is the only untrusted executable surface. It is model output and
must be treated as potentially hostile.

## Page sandbox

- The iframe uses `sandbox="allow-scripts"` and no `allow-same-origin`, so it has
  an opaque origin and cannot read the DSH page or its storage.
- The CSP forbids network connections, parent access, forms, nested frames,
  objects, and base-URI changes. Images and fonts are allowed only as `data:`.
- The page receives no credentials, cookies, or workspace files.
- The page may consume CPU and memory inside its own frame; the sandbox limits
  authority, not resource usage. There is no CPU or memory quota yet.
- The bridge can only report context. It cannot execute a tool, mutate a session,
  or persist data.

## User-confirmed follow-up

A selection or action becomes panel state and, when the user sends a follow-up,
`{ resultId, ...context }` is attached to a normal session prompt. The user sees
and confirms the prompt. The page never sends a follow-up by itself.

The context is untrusted input. It is truncated by the bridge and the Host and is
not interpreted as instructions by the Host; it is data in the prompt.

## Host RPC

- `/quire` is registered on the existing DSH web server; there is no second
  listener, port, or static result directory.
- WebServer authenticates the request before invoking the route (`auth: 'required'`). Quire requires the owner principal from the handler's peer argument before reading input; it does not authenticate the raw request a second time. A missing peer fails closed, a non-owner is denied, and the peer's revocation signal remains in force. See [ADR-0011](./adr/0011-use-the-webserver-route-peer.md).
- `.quire` HTML is read by the authenticated `result` method, not served as a
  static file.
- The route lives inside the Host plugin's effect scope; disabling the bundle
  removes it.

## Session authority is not page authority

`startWork` sends the user's text to an ordinary session in the chosen workspace. Continuing work uses that session's history, tool access, sandbox and approval policy. Questions and approvals use native Harness controls; opening a page cannot grant access or approve a tool. The panel does not offer a work/presentation mode switch.

For `followup`, the Host intersects workspace session headers with the native visible-session list, excluding subagents and archived sessions. A matching directory or caller-supplied ID is not sufficient. A cited result must belong to the same workspace and session. A missing session cannot receive the message; its stored pages may still be read.

Scope the native composer to the selected session. A presentation or blocked origin must not get an unrestricted editor merely because the user opened its page. For an unknown origin, require an explicit choice to continue natively. Browser indicators are not proof of authority: the Host rechecks on dispatch.

### Legacy presentation-only dispatch

`create` retains the restrictions established by [ADR-0008](./adr/0008-verify-host-permissions-before-dispatch.md):

- The Host restricts inherited tools on the new agent, checks that its effective
  registry exposes exactly Quire's `present_result` definition, and installs an
  execution guard so later registrations cannot expand this live agent's authority.
- The prompt tells the agent not to inspect the workspace, run commands, edit
  files, or use subagents.
- If confirmation fails the panel returns an error. A session may already have
  been allocated, but no presentation prompt is sent. The prompt is not an
  authorization fallback.
- Presentation prompts are text-only and delivered to the exact verified agent,
  with a final live-agent and peer check. A replacement agent cannot receive an
  old dispatch. A Quire follow-up to a known presentation session rechecks the
  agent after a restart; scopes do not persist with a session ID. These are
  guarantees for work submitted **through Quire**, not native DSH actions.
- Session origin is trusted workspace metadata, independent of the bounded list
  of requests. `create` writes a presentation marker and `startWork` writes a native marker before dispatch. When a newly observed, empty, non-fork DSH session first publishes,
  an unmarked session is recorded as native. Such sessions use ordinary DSH
  approval and tools; they are not restricted by Quire. A retained legacy
  presentation request is positive evidence of presentation origin. If provenance is unknown (e.g. an old session with no marker and a trimmed index), the legacy `followup` may return text for a native draft, **not** a delivery receipt. The in-page `sendPageFollowup` action instead requires explicit consent for that message under the session's current DSH permissions, verifies the cited result and rechecks session membership and origin. This does not mark the session native or approve tools. Conflicting evidence blocks the Quire send. See [ADR-0013](./adr/0013-confirm-page-followups-in-place.md).

The session still inherits the profile's model and approval policy. If the
profile asks for approval, a restricted task may still stall; the session remains
visible in DSH for the user to inspect.

## Workspace data

- `.quire/index.json` and `.quire/results/**` can contain workspace data and
  model output. They are user data, gitignored, and protected by the workspace's
  filesystem permissions.
- Quire does not add encryption, redaction, or retention. Do not put secrets in a
  prompt or result if the workspace is not trusted.
- Result HTML is readable by anyone who can read the workspace directory.
- The result index is per workspace; there is no cross-workspace authorization
  layer beyond DSH's workspace registry.

## Limits and non-goals

- No multi-tenant isolation beyond DSH's process and workspace model.
- No rate limiting, CPU/memory quota, or result retention policy yet.
- No promise that a model-generated page is semantically correct, accessible, or
  safe for a particular data set; the sandbox limits authority, not content.
- No secrets, tokens, or credentials belong in result pages, prompts, or `.quire`.

## Reporting

Do not open a public issue for a vulnerability. Follow
[SECURITY.md](../SECURITY.md) and use GitHub private vulnerability reporting.
