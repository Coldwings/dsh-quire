# Result Contract v1

This is the current-law contract between the Host, the browser panel, and a
model-generated result page. The rationale is recorded in
[ADR-0001](./adr/0001-html-as-the-result-medium.md),
[ADR-0002](./adr/0002-host-mediated-result-interactions.md),
[ADR-0003](./adr/0003-workspace-local-result-store.md), and
[ADR-0004](./adr/0004-authenticated-loopback-rpc.md).

## `present_result`

An agent publishes a result by calling the Host tool `present_result`.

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
host.ask(question, data)       // prefill a follow-up; never send it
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

`host.select`, `host.ask`, and `host.action` update the panel's context bar or
draft. They do not send anything. The user confirms a follow-up; the resulting
prompt carries `{ resultId, ...context }` to the same session.

In the panel, the workspace/result pair owns the displayed document, draft,
selection, and follow-up feedback. Changing pages cannot retarget a pending
send. Late page reads are ignored, and late send acknowledgements cannot erase
newer edits. A send is reported as successful only after Host acknowledgement;
a failed send leaves the draft and error available through background refreshes.

## Storage

Each workspace owns:

```text
.quire/
  index.json
  receipts/<requestId>.json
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
silently replaced. Quire requires a known origin before panel follow-up and
reconfirms the live agent for presentation-only messages (ADR-0008).

## Host RPC

The browser half uses an authenticated same-origin RPC at `/quire`. The
client-request envelope carries an `rpcId`; the server-response envelope carries
`{ ok, value }` or `{ ok: false, error }`.

| Method | Payload | Result |
|---|---|---|
| `state` | `{ workspaceId?, offset?, limit? }` | `{ workspaces, results, requests, sessions }` |
| `create` | `{ workspaceId, text, requestId }` | `{ sessionId, delivery: "accepted", warning? }` |
| `followup` | `{ sessionId, text, context, mode? }` | `{ accepted: true }` |
| `result` | `{ workspaceId, resultId }` | `{ document }` |

`create` and `followup` accept at most 18,000 characters of request text.
`requestId` is a caller-generated lowercase UUID: keep it when retrying the same action, never reuse it for different text or intent. Old clients must refresh before sending creates. An acknowledged retry returns the original session; if delivery cannot be confirmed, inspect that session rather than sending again. Pending rows report `delivery` (`prepared`, `unknown`, `accepted`, or `legacy`); an unavailable session snapshot is not proof of running work. A pre-dispatch failure sends no prompt. If allocation itself is interrupted, inspect the workspace before deliberately starting a new action (an empty session may already exist). This is not an exactly-once transaction with DSH. The panel retains the key with its in-memory request, not across a tab reload. Retrying unchanged text after failure reuses its key; explicitly discarding the retry clears the composer and does not dispatch anything.

`state` paginates each workspace's newest results and its pending requests independently (zero-based `offset`, positive `limit` up to 300; defaults 0 and 300). Supplying a workspace ID restricts returned rows to that workspace. Workspace summaries carry `resultCount`, `pendingCount` and `latestResultAt` over the full retained index regardless of page. An unreadable workspace instead carries `indexError` rather than a misleading zero count.
`followup` supports `mode: "steer"` for a running session; the panel uses the
default queue mode. The RPC requires successful owner admission by DSH; missing
verification stops dispatch. `.quire` is never served as a static directory.

## Compatibility

The result contract is v1 while Quire is in the `0.1.x` prototype line. Additive
bridge messages and new result kinds are allowed; removing or changing the
meaning of an existing field, widening the sandbox/CSP, or changing the RPC
envelope is a contract change and requires an ADR.
