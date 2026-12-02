# ADR-0007: Use single-pane list/detail on narrow screens

- Status: accepted
- Date: 2026-12-02
- Supersedes: none
- Binds: `client.js` (mobile state, CSS, `visualViewport` effect), `README.md` (mobile behavior), `AGENTS.md` (UI rules)

## Context

The first narrow-screen layout stacked the result list and the result detail in
one grid. On a phone, the composer, list header, and two panes competed for the
same viewport; both the list and the page ended up with very little usable area.

Form controls below 16px also trigger automatic zoom in iOS Safari, which
disturbs the input-method candidate bar. The follow-up composer at the bottom can
be covered when the keyboard opens, especially if the host layout uses a static
viewport height.

## Decision

**Below 760px, show exactly one pane at a time — a full-height result list, or a
full-height result detail with a back control — hide the outer Quire header in
detail, use 16px form controls, let the follow-up send on the keyboard's Enter
key when not composing, and fit the panel to `visualViewport` with safe-area
padding.**

The desktop layout remains the two-column list + detail grid. The result page
continues to scroll inside its iframe; the panel does not add a second scroll
container around it.

## Consequences

- The result page gets the full available height on a phone; navigation costs one
  tap on the back control.
- Users cannot see the list while reading a result. That is the intended trade-off.
- `visualViewport` becomes a rendering dependency on mobile; browsers without it
  fall back to the normal CSS height.
- The iframe page owns its internal scrolling and responsive behavior; the prompt
  must keep asking for a mobile-first page.
- Real-device IME behavior still needs verification per browser; the viewport fit
  is a guard, not a substitute for testing.

## Alternatives considered

- **Keep the stacked two-pane layout.** Rejected: both panes were too small to be
  useful on a phone.
- **A bottom-sheet composer over the list.** Deferred: more complex focus and
  keyboard management; the single-pane detail is simpler for v1.
- **Hide the composer on mobile.** Rejected: follow-up is a core interaction.
- **Fixed `100vh` panel height.** Rejected: the keyboard can cover the composer.
