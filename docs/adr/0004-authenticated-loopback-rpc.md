# ADR-0004: Use an authenticated loopback RPC for the panel

- Status: accepted
- Date: 2026-12-02
- Supersedes: none
- Binds: `index.js` (`/quire` route, `ctx.webServer`, `ctx.connection`), `client.js` (`rpc`), `docs/security-model.md`

## Context

The panel needs to list results, create a session, send a follow-up, and load a
result document. The standard main-panel surface does not expose a projection for
those operations, and starting a second HTTP server would duplicate DSH's
authentication, origin, and lifecycle handling.

Result HTML must not be served as unauthenticated static files: it can contain
workspace data. The client is already inside an authenticated DSH page, so the
simplest safe channel is the existing web server.

## Decision

**Register a prefix route at `/quire` on DSH's web server, reject unauthenticated
requests with the connection rejection policy, and exchange a small
client-request/server-response JSON envelope; do not start a second server or
expose `.quire` as static files.**

The methods are `state`, `create`, `followup`, and `result`. The route lives
inside the Host plugin's effect scope, so disabling the bundle removes it. The
client uses the existing connection RPC carrier.

## Consequences

- The panel inherits DSH's authentication, origin, and shutdown behavior.
- The Host is coupled to the web-server prefix and connection APIs of the
  supported DSH line; an upgrade can require an ADR or a compatibility change.
- The channel is request/response, not a stream. Real-time updates are polling
  until a projection or stream is added.
- Result documents are never exposed as a public static directory.
- The RPC payload is a contract; changing it is a T2 change.

## Alternatives considered

- **A second HTTP server.** Rejected: duplicate authentication, TLS, port, and
  lifecycle management.
- **Serve `.quire` statically.** Rejected: unauthenticated result data exposure.
- **Use a session projection.** Deferred: no result-document projection exists in
  the supported DSH surface.
- **WebSocket/SSE first.** Deferred: useful for streaming, but not needed for the
  first request/result loop; polling is simpler and adequate.
