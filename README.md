# Quire

> One conversation, with interactive pages when they help.

Quire is a [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) plugin that turns a session's result into an **interactive, LLM-generated page** instead of a read-only Markdown message.

Ask the agent to compare two revisions. It can ask which files matter, inspect them under the session's usual permissions, and publish a comparison. Select one change in the page and ask about it: you are still talking to the agent that did the work. A plain answer needs no page.

## Project status

- **Working name:** Quire (`dsh-quire`); Chinese subtitle: 页集.
- **Release:** [`dsh-quire@0.1.1`](https://www.npmjs.com/package/dsh-quire) on npm. The continuous-session workflow described here is not in that release.
- **License:** MIT (see `LICENSE`).
- **Repository:** public at [Coldwings/dsh-quire](https://github.com/Coldwings/dsh-quire); not yet listed in the Plugin Market.
- **Compatibility:** built against DeepSeek Harness `0.2.3-alpha.3`; `engines.dsh` currently allows the `0.2.x` line.

## Vision

Quire aims to be the **LLM GUI for DeepSeek Harness**: a session does the work,
and the result is a purpose-built interface the user can operate, not a
transcript. Start a request in a workspace, receive the page, make a choice, and
continue in the same session. The panel is the workspace-level entry to that
loop.

## Why

Current agent UIs are mostly conversational CLIs or TUIs: the user types, the model answers with Markdown, and the result is read-only. Quire treats the **result** as the primary object and the session as its execution substrate.

- A turn can produce an answer, a question, or a page. There is no work/presentation mode to choose.
- The input is direct manipulation plus a contextual follow-up, not only a composer.
- The panel is an independent entry, not a conversation sidebar.
- The agent chooses the presentation; the host provides the runtime, theme, and safety boundary.

## What it does

- **Global panel.** A Quire entry in the left sidebar opens a full main-column panel.
- **Workspace-aware requests.** The request composer requires a workspace, so a result always lands in the right directory.
- **`present_result` tool.** An agent publishes a self-contained HTML page as the result of a session.
- **Interactive results.** Pages can call `host.select(label, data)`, `host.ask(question, data)`, and `host.action(id, payload)`.
- **Contextual follow-up.** A selection or action becomes structured context for the next prompt to the same session.
- **Result index.** Each workspace keeps its results under `.quire/`; the panel aggregates them across registered workspaces.
- **Native conversation.** Start or resume an ordinary session. Its tools, file access and approvals are the same as in Harness; the page has none of that authority.
- **Mobile list/detail.** On narrow screens a result uses one header row: back, title, **Chat** for its available conversation, and **⋯** for the full title, workspace, session, newer result and opening DSH with native permissions. Activity marks Chat without navigating. Inputs use a 16px font, and the panel follows `visualViewport` to keep the follow-up above the keyboard.

## Screenshots

| Desktop result panel | Mobile result detail |
|---|---|
| ![Quire desktop result panel](assets/screenshots/quire-desktop.png) | ![Quire mobile result detail](assets/screenshots/quire-mobile.png) |

The screenshots use a demo workspace label and demo data.

## Marketplace

Quire is being prepared for the community **Plugin Market** (`dshmarket`). The
market reads the curated `awesome-dsh-plugin` catalog, not the npm registry
directly. The submission entry, 180px raster icon, screenshots, and checklist
are ready in this repository:

- [marketplace/Coldwings__dsh-quire.yml](./marketplace/Coldwings__dsh-quire.yml)
- [docs/marketplace.md](./docs/marketplace.md)

The repository is public, carries the `dsh-plugin` topic, and `dsh-quire` is
published on npm, but it is not listed in the Plugin Market yet. The repository
is already older than the catalog's one-day threshold; the remaining step is the
catalog pull request. See
[docs/marketplace.md](./docs/marketplace.md).

## Documentation

- [DESIGN.md](./DESIGN.md) — product principles, interaction model, and architecture.
- [docs/result-contract.md](./docs/result-contract.md) — `present_result`, page shell, host bridge, `.quire` storage, and `/quire` RPC.
- [docs/security-model.md](./docs/security-model.md) — page sandbox, session permissions and Host admission.
- [docs/marketplace.md](./docs/marketplace.md) — community-market submission material and checklist.
- [docs/adr/README.md](./docs/adr/README.md) — Architecture Decision Records and the T1–T5 trigger list.
- [CONTRIBUTING.md](./CONTRIBUTING.md), [AGENTS.md](./AGENTS.md), and [GOVERNANCE.md](./GOVERNANCE.md) — contribution, agent, and decision rules.
- [SECURITY.md](./SECURITY.md) — private vulnerability reporting.

## Install

Quire is a local DSH bundle. From the DSH Web UI:

1. Open **Plugins** in the left sidebar.
2. Choose **Add plugin** and enter the absolute path to this directory (or a `link:` / `file:` spec for the checkout).
3. Enable the **Quire** bundle if it is not enabled automatically.
4. Open **Quire** in the left sidebar.

The package is published on npm, so it can also be installed without a checkout:

```sh
dsh plugin --profile web add dsh-quire
```

For development, the Host and Client halves are plain JavaScript:

```sh
node --check index.js
node --check client.js
npm test
node scripts/check-docs.mjs
npm pack --dry-run
```

There is no build step and no `npm install`.

## Use

1. Pick the workspace. Start new work there, or explicitly select an existing conversation to continue with its history intact.
2. Use the conversation even if there is no result yet. Read replies, answer questions and handle approvals with Harness's session controls. Opening a page does not grant any tool or change the approval policy.
3. When a page is available, open it when you are ready. New activity does not replace the page, move focus, or redirect an unfinished follow-up.
4. To refer to an older page, open it, select the relevant item and send a follow-up. The reference points to that page; the message continues the current history of its owning session.
5. If Quire cannot confirm an older session's origin, the reference is **not sent**. Use the offered handoff to append it to that conversation's draft, review it, then send with Harness. A page without an available conversation remains readable.

## Result contract

The Host injects a small bridge into every result page:

```js
host.select(label, data)      // user selected something on the page
host.ask(question, data)      // suggest a follow-up for the user to apply
host.action(id, payload)      // request a host action, do not execute it
```

The page runs in a sandboxed iframe:

- `sandbox="allow-scripts"`, no `allow-same-origin`
- CSP: no network, no parent access, no storage, no forms, no nested frames
- no direct tool calls; actions become context for a user-confirmed follow-up

## Architecture

```
Quire panel (browser)
  ├─ workspace picker + new work / existing conversations
  ├─ native Harness conversation
  ├─ result list (workspace-scoped)
  └─ result detail
       ├─ sandboxed HTML page + host bridge
       └─ selection/action context + follow-up

Host half
  ├─ present_result tool
  ├─ .quire/index.json + .quire/results/<session>/<id>.html
  └─ authenticated loopback channel /quire
```

Quire uses DSH's existing session controller, workspace registry, tool registry, and web server. It does not replace the app shell or add a second scheduler.

## Security

- Result pages are untrusted model output. They run in an opaque-origin iframe with a restrictive CSP.
- The bridge only reports selection, questions, and action requests. It cannot execute tools or mutate the session.
- A follow-up is a normal user prompt; the user confirms it before it is sent.
- The Host serves Quire RPC only after DSH admits a live owner peer. An unavailable verifier blocks the request.

The [security model](./docs/security-model.md) distinguishes a user's session from its untrusted pages. The legacy presentation-only `create` API is not a shortcut to ordinary session permissions. See [ADR-0010](./docs/adr/0010-continue-work-in-its-harness-session.md).

## Roadmap

1. Make the interactive result loop reliable: selection, follow-up, new version.
2. Add a result projection or stream instead of polling.
3. Add Markdown and file result kinds.
4. Add result history and version navigation.
5. Add task scheduling only if real use shows it is needed.

## 中文简介

页集（Quire）是一个 DeepSeek Harness 插件：它把会话的结果变成**可交互的、由 LLM 生成的页面**，而不是一条只读的 Markdown。

在页集里可以新建工作会话，也可以继续已有会话；即使还没有页面，也能在原对话中回答问题、处理审批。无需切换模式。页面上的选择只提供上下文，由你确认后发回它所属的会话。

页集（Quire）的愿景是成为 **DSH 上的 LLM GUI**：会话负责执行，结果不是一段聊天记录，而是模型为这次任务生成的、可以直接操作的界面。你从工作区发起请求，拿到页面，在页面上做选择，再带着上下文回到同一个会话继续；面板就是这条循环的入口。

技术契约在 [docs/result-contract.md](./docs/result-contract.md)，安全模型在
[docs/security-model.md](./docs/security-model.md)，架构决策记录在
[docs/adr/](./docs/adr/README.md)。

## License

MIT. See [LICENSE](./LICENSE).
