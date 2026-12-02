<!--
The body must START with "Fixes #N" (or "Refs #N" for a partial step) so the
sidebar links the issue and a merge can close it.
-->

Fixes #

## Summary

What user-visible problem does this change solve, and why this approach?

## Changes

- 
- 

## Verification

- [ ] `node --check index.js`
- [ ] `node --check client.js`
- [ ] `node scripts/check-docs.mjs`
- [ ] `npm pack --dry-run`
- [ ] Interactive loop exercised in the DSH Web UI (request → result → select → follow-up)
- [ ] Narrow viewport checked at 390px and 320px when the panel or result layout changed
- [ ] Desktop two-column layout checked when the mobile layout changed

## Docs and decisions

- [ ] Current-law docs updated (`README.md`, `DESIGN.md`, `docs/result-contract.md`, `docs/security-model.md`)
- [ ] ADR: ____ (number) / none — reason: ____ (see `docs/adr/README.md`)
- [ ] ADR index updated in the same PR when an ADR was added

## Security and compatibility

- [ ] The iframe sandbox, CSP, bridge authority, and `/quire` authentication are unchanged or strengthened
- [ ] No token, credential, private workspace data, or `.quire/` artifact is included
- [ ] The result contract and RPC payload remain backward compatible, or an ADR explains the break

## Screenshots

Desktop / mobile before or after, when the UI changed. Redact workspace data and credentials.
