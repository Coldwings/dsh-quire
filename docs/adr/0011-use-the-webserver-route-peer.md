# ADR-0011: Consume the peer admitted by WebServer

- Status: accepted
- Date: 2026-12-07
- Supersedes: none
- Binds: Host RPC route registration, owner check and revocation; docs/security-model.md; AGENTS.md.

## Context

In [#12](https://github.com/Coldwings/dsh-quire/issues/12), a signed-in user received HTTP 503 through a path-prefixed proxy. Using the authenticated route callback's peer restored access in the same deployment without changing the URL or proxy configuration.

## Decision

Require WebServer authentication on the route, then authorize the live owner peer passed to the handler. Do not perform another credential lookup on the raw request.

## Consequences

WebServer owns credential verification and rejection. Quire retains the owner-only check and the admitted peer's revocation signal throughout the operation. Without a usable peer there is no dispatch. Neither the browser RPC channel nor its URL resolution changes.

## Alternatives considered

Changing the client path would not address duplicate authentication. Allowing requests based on a proxy header, loopback origin or missing credentials would weaken the owner-only contract.
