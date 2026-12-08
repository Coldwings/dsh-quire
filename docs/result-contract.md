# Result Contract v1

This is the current-law contract between the Host, the browser panel, and a
model-generated result page. The rationale is recorded in
[ADR-0001](./adr/0001-html-as-the-result-medium.md),
[ADR-0002](./adr/0002-host-mediated-result-interactions.md),
[ADR-0003](./adr/0003-workspace-local-result-store.md), and
[ADR-0004](./adr/0004-authenticated-loopback-rpc.md).

## `present_result`

An agent can publish a page by calling `present_result`. A reply or clarifying question needs no page. Starting new work and continuing a selected workspace session are navigation choices, not presentation modes. Harness owns its conversation history, tools, approvals and ordinary composer.

### Arguments

| Field | Type | Required | Limit | Meaning |
|---|---|---|---|---|
| `title` | string | yes | 1–120 characters | Result card and detail title. |
| `html` | string | yes | ≤ 1 MiB UTF-8 | Complete page body or document. |
| `summary` | string | no | ≤ 2,000 characters | One- or two-sentence card summary. |

The rendered document (after the Host injects the shell, base style, bridge, and
CSP) must be ≤ 1.5 MiB UTF-8. A result can be published only from a session
running inside a registered DSH workspace.

### Output

```json
{
  "resultId": "uuid",
  "title": "string",
  "path": ".quire/results/<session>/<resultId>.html"
}
```

The tool also attaches `presentResult` metadata for DSH presentation surfaces.

## Page document

A page is one self-contained HTML document:

- inline CSS, JavaScript, SVG, or canvas only;
- no external URLs, fonts, scripts, styles, images, or network requests;
- no forms, nested frames, objects, or storage access;
- mobile-first, usable at 320px, and without a fixed full-screen height;
- do not repeat the page content in the agent's reply.

The Host injects the following into `<head>` (or creates a document shell if the
agent supplied only a fragment):

- a viewport meta tag;
- a Content-Security-Policy meta tag;
- a small base style;
- the `host.*` bridge.

The page may set its own visual language. The Host provides the CSS custom
properties `--quire-bg` and `--quire-fg` when it posts `quire-theme`; pages may
ignore them.

## Bridge

The bridge is deliberately smaller than an RPC:

```js
host.select(label, data)       // report a meaningful selection
host.ask(question, data)       // suggest a follow-up; never send it
host.action(id, payload)       // request a host action; never execute it
host.ready()                   // optional readiness signal
```

- `label` is truncated to 200 characters.
- `question` is truncated to 18,000 characters.
- `id` is truncated to 64 characters.
- `data`/`payload` are forwarded as structured context, subject to the panel's
  size guard.

Every message is posted to the parent as `{ source: "quire", kind, ... }`. The
parent accepts it only when `event.source` is the current result iframe. The
bridge cannot call tools, mutate a session, read the parent, or persist data.

`host.select` and `host.action` prepare context, not questions. `host.ask` offers a complete question in the **host panel**; it neither inserts text nor focuses the editor. The suggestion captures the supplied data (or selection at suggestion time). Sending or editing it does not replace the free-text draft. The host panel confirms the send in place; a click inside generated HTML never sends. See [ADR-0013](./adr/0013-confirm-page-followups-in-place.md).

When the user sends a page reference, the Host verifies the workspace, session and result against the index and uses the stored title. Reading an older result neither forks the session nor rewinds its history.

In the panel, the workspace/result pair owns the displayed document, draft,
selection, and follow-up feedback. Changing pages cannot retarget a pending
send. Late page reads are ignored, and late send acknowledgements cannot erase
newer edits. A send is reported as successful only after Host acknowledgement;
a failed send leaves the draft and error available through background refreshes.

New results, replies and pending input can update indicators, but do not open a page, move focus, clear a draft or change its destination. See [ADR-0010](./adr/0010-continue-work-in-its-harness-session.md).

## Storage

Each workspace owns:

```text
.quire/
  index.json
  receipts/<requestId>.json
  session-origins/<sessionId-hash>.json
  results/
    <sessionId>/
      <resultId>.html
```

`index.json` is version 1:

```json
{
  "version": 1,
  "results": [
    {
      "id": "uuid",
      "sessionId": "string",
      "workspaceId": "string",
      "title": "string",
      "summary": "string",
      "kind": "html",
      "file": ".quire/results/<session>/<id>.html",
      "createdAt": 0
    }
  ],
  "requests": [
    {
      "id": "uuid",
      "sessionId": "string",
      "workspaceId": "string",
      "text": "string",
      "createdAt": 0
    }
  ]
}
```

- Results are sorted newest first by `createdAt`; a workspace keeps at most 300.
- Requests make pending work visible after a reload; a workspace keeps at most 100.
- Writes use a temporary file plus rename and are serialized per workspace.
- Only ENOENT starts an empty index. A malformed, unreadable, or unsupported index is reported without replacing it. `state` marks the affected workspace with `indexError`; other workspace lists stay usable.
- A session's request is no longer pending once *any* retained result in that workspace refers to it, even when the result falls outside the current page.
- A copied index can display history under its current workspace. A receipt is *not* portable authorization: `create` verifies its original workspace ID before replay and checks the resolved session's live workspace before preparing or dispatching. A copy/re-registration with another workspace ID cannot resume that intent.
- [ADR-0009](./adr/0009-record-request-delivery-before-dispatch.md): create receipts are separate from the last 100 request cards. They retain a content/intent digest and delivery state, not a duplicate of the prompt. They are not automatically pruned. Keep receipts with the index when backing up or moving a workspace; deleting receipts loses the replay guarantee. One live Host writes a workspace at a time.
- `.quire/` is user data and is gitignored.

Session-origin records under `.quire/session-origins/` survive index trimming.
Each file is keyed by the SHA-256 of the session ID and records its exact ID and
origin (`presentation` or `native`); conflicting or malformed markers are not
silently replaced. `startWork` records `native`; `create` records `presentation`. Quire reconfirms the exact live agent for presentation-only messages. An unknown origin never authorizes automatic dispatch.

## Host RPC

The browser half uses an authenticated same-origin RPC at `/quire`. The
client-request envelope carries an `rpcId`; the server-response envelope carries
`{ ok, value }` or `{ ok: false, error }`.

| Method | Payload | Result |
|---|---|---|
| `state` | `{ workspaceId?, sessionId?, offset?, limit? }` | `{ workspaces, results, requests, sessions, latestSessionResult, sessionListError? }` |
| `create` | `{ workspaceId, text, requestId }` | `{ sessionId, delivery: "accepted", warning? }` |
| `startWork` | `{ workspaceId, text, requestId }` | `{ sessionId, delivery: "accepted", warning? }` |
| `followup` | `{ workspaceId, sessionId, text, context?, mode? }` | `{ accepted: true }` or `{ delivery: "native-draft", sessionId, text }` |
| `prepareFollowup` | `{ workspaceId, sessionId, text, context? }` | `{ delivery: "native-draft", sessionId, text }` only; never dispatches |
| `sendPageFollowup` | `{ workspaceId, sessionId, text, context: { resultId, selection?, action? }, expectedOrigin, confirmCurrentPermissions? }` | `{ accepted: true }` only on dispatch |
| `result` | `{ workspaceId, resultId }` | `{ document }` |

`create`, `startWork` and `followup` accept 1–18,000 characters of trimmed request text. `startWork` queues the user's text in an ordinary session; `create` keeps the legacy presentation-only gate. The two intents have distinct receipt digests and must never be translated into one another.
`requestId` is a caller-generated lowercase UUID: keep it when retrying the same action, never reuse it for different text or intent. Old clients must refresh before sending creates. An acknowledged retry returns the original session; if delivery cannot be confirmed, inspect that session rather than sending again. Pending rows report `delivery` (`prepared`, `unknown`, `accepted`, or `legacy`); an unavailable session snapshot is not proof of running work. A pre-dispatch failure sends no prompt. If allocation itself is interrupted, inspect the workspace before deliberately starting a new action (an empty session may already exist). This is not an exactly-once transaction with DSH. The panel retains the key with its in-memory request, not across a tab reload. Retrying unchanged text after failure reuses its key; explicitly discarding the retry clears the composer and does not dispatch anything.

`state` paginates each workspace's newest results and its pending requests independently (zero-based `offset`, positive `limit` up to 300; defaults 0 and 300). Supplying a workspace ID restricts returned rows to that workspace. Workspace summaries carry `resultCount`, `pendingCount` and `latestResultAt` over the full retained index regardless of page. An unreadable workspace instead carries `indexError` rather than a misleading zero count.
`sessions` lists visible, non-archived ordinary sessions for registered workspaces, excluding side sessions and subagents. For the selected workspace/session, `latestSessionResult` is the latest retained result even outside the returned page, or `null`. A missing session snapshot produces `sessionListError`, not evidence that work has ended.

Each row carries Quire's `origin` hint. Unselected rows report `unloaded`: the Host does not read origin markers for the entire list. Selecting a row requests `state` with its workspace and session IDs. Until that lookup completes, do not mount an editor. The selected row can report `native`, `presentation`, `unknown` or `blocked`. A native session can use its normal composer. A presentation or blocked session cannot acquire an editable native composer just by being opened; for unknown provenance, continuing natively is a separate, explicit choice. These values are neither user-set modes nor the native session header's origin field.

`followup` needs an eligible destination, not a prior result. If supplied, `context` needs `resultId`; `selection` and `action` are optional. The Host constructs the reference from the stored workspace/session/result and title. For native origin, it dispatches under the session's normal permissions; for presentation origin it rechecks the live executor. For unknown origin it returns `native-draft` **without sending**: the user can explicitly append the reference to the owning native composer, review it and send there. Conflicting origin evidence or a missing destination fails rather than falling back to another session.

For a verified result reference, both direct sends and reviewed drafts ask the agent to publish the answer with `present_result` as a new artifact of the same session, unless the user wants text only or clarification is needed. This is a delivery request, not proof a page exists or permission to navigate. A message without a result reference is ordinary conversation.

`followup` supports `mode: "steer"` for a running session; the panel uses the default queue mode. The RPC requires successful owner admission by DSH; missing
verification stops dispatch. `.quire` is never served as a static directory.

When a control offers to **prepare a draft**, it must call `prepareFollowup`, not `followup`. It has the same ownership, visibility, text and result-reference checks but no dispatch path; it rejects a presentation or blocked destination. A newer client talking to a Host without this endpoint surfaces the error and does not retry against `followup`.

The in-page Send control uses `sendPageFollowup`. The Host compares the presented origin with current evidence. For `unknown`, the user must explicitly confirm the current conversation permissions for that message (`confirmCurrentPermissions: true`); this is not an approval for future sends or tools. Reject changed or unavailable authority instead of retargeting. A client must never fall back to another dispatch method if the check fails.

## Compatibility

The result contract is v1 while Quire is in the `0.1.x` prototype line. Additive
bridge messages and new result kinds are allowed; removing or changing the
meaning of an existing field, widening the sandbox/CSP, or changing the RPC
envelope is a contract change and requires an ADR.
