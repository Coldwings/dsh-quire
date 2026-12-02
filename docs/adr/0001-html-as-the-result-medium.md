# ADR-0001: Use self-contained HTML as the result medium

- Status: accepted
- Date: 2026-12-02
- Supersedes: none
- Binds: `index.js` (`present_result`, `buildDocument`, `BASE_STYLE`), `client.js` (result detail), `docs/result-contract.md`, `DESIGN.md` §5

## Context

Current agent interfaces deliver a result as a read-only Markdown message. Quire
exists to make the result itself interactive: a report, dashboard, comparison, or
small tool the user can operate without another prompt.

A strict presentation DSL was considered first. It would give the Host a
validated tree and a native renderer, but it is out-of-distribution for the
models that must produce it, needs alignment data and a large renderer, and
freezes presentation choices the model is better positioned to make. Models are
already strong at ordinary HTML, CSS, and JavaScript; a browser already renders
SVG, canvas, tables, and responsive layouts.

The result must also stay portable: it should survive a panel restart, move with
its workspace, and not require a Quire-specific renderer in the Host.

## Decision

**A result is one self-contained HTML document, with inline CSS, JavaScript,
SVG, or canvas, published through `present_result`; the Host injects the
sandbox, CSP, base style, and `host.*` bridge rather than accepting a UI schema.**

The page may not use external URLs, fonts, scripts, network requests, forms, or
nested frames. The only structured contracts are the `present_result` envelope
(`title`, `html`, `summary`) and the host bridge messages.

## Consequences

- The model can choose layout, charting approach, and interaction model without
  waiting for a Host widget.
- The Host cannot semantically validate the page. It can validate size, shape,
  and the document shell; the sandbox and CSP carry the security burden.
- Result pages need their own mobile, accessibility, and performance care. The
  prompt states the 320px minimum, but the model owns the result.
- The first result kind is HTML. Markdown, file, and native-widget kinds remain
  future work and would be additive result kinds, not a replacement for this
  contract.
- The result is portable: any browser can render the file; no Quire runtime is
  required to read it.

## Alternatives considered

- **Strict presentation AST/DSL.** Rejected: out-of-distribution for the model,
  expensive to align, rigid for presentation, and a second renderer to maintain.
- **Markdown plus a fixed widget set.** Rejected: interactions would be limited
  to the widgets the Host anticipates, which is the problem Quire is solving.
- **React/component schema authored by the model.** Rejected: adds a build step,
  couples the result to a component library, and narrows the model's expressiveness.
- **Image or PDF result.** Rejected: not interactive and not editable by the user.
