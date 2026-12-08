# Security Policy

## Reporting a vulnerability

**Please do not report security issues in public GitHub issues, pull requests, or
discussions.**

Use GitHub's private vulnerability reporting on the
[Security tab](https://github.com/Coldwings/dsh-quire/security) and choose
**Report a vulnerability**. That opens a private channel visible only to the
maintainer.

Please include, as far as you can determine it:

- the affected version or commit;
- the DSH version and profile;
- whether the issue is in the Host half, the browser half, or a result page;
- what an attacker can achieve, and what position they need to be in;
- reproduction steps or a proof of concept.

Please redact tokens, cookies, prompts containing credentials, and workspace
data from logs. Quire uses GitHub private reporting rather than a public contact
address.

## Supported versions

Quire is a pre-1.0 prototype. Security fixes apply to `main` and the latest
release line. Older release lines and forks are not maintained.

## Trust model

The full model is in [docs/security-model.md](./docs/security-model.md). The
short version:

- **Result pages are untrusted model output.** They run in an opaque-origin
  iframe with a restrictive CSP and may only report selection, questions, and
  action requests. They do not have network, parent, storage, or tool access.
- **The bridge is not authority.** A page cannot execute a tool or send a
  follow-up by itself; the user confirms the prompt.
- **The `/quire` RPC requires a live owner peer** admitted by the host. If the
  verifier is unavailable, the request fails. `.quire` is not a static directory.
- **Ordinary work uses the selected Harness session's permissions.** Questions and approvals belong to its native conversation. Opening a result grants no permission to the page or to its session. Legacy presentation-only `create` must enforce its restricted executor or decline the request.
- **`.quire` is workspace data.** Results can contain sensitive content and are
  protected by the workspace's filesystem permissions, not by Quire encryption
  or redaction.

## What is not a vulnerability

- A model-generated page that is wrong, ugly, inaccessible, or unhelpful. That is
  a bug or a prompt/quality issue unless it crosses the sandbox boundary.
- The page rejecting external network requests. That is intentional.
- A result page containing data the workspace already exposes to anyone who can
  read the workspace. Quire does not add a second access-control layer.
- A task session waiting on the profile's approval policy. Open the session or
  adjust the profile policy; this is a deployment/configuration issue, not a
  sandbox escape.
- The absence of a task scheduler, Markdown result kind, or real-time push in
  v1. Those are scope decisions, not security guarantees.

## Disclosure

We will acknowledge a report, investigate, and coordinate a fix and disclosure.
No bug bounty is offered. Credit is given unless you prefer otherwise.
