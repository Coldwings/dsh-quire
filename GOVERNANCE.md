# Governance

## Maintainer

Quire is maintained by **Coldwings** (`@Coldwings`). The maintainer is
responsible for reviews, releases, repository settings, and the final decision
when consensus is unclear.

## Decisions

- Small changes are decided in the issue or pull request that carries them.
- Contract-level changes are recorded as ADRs under `docs/adr/` and land with the
  implementation in the same pull request.
- The project uses lazy consensus: a proposal is accepted when the maintainer
  approves it and no unresolved blocking concern remains. The maintainer makes
  the final call when there is no consensus.
- Reversing an accepted ADR requires a new ADR with a `Supersedes` line; editing
  the old record is not allowed.

## Issues and pull requests

- Use the issue templates; include the DSH version, profile, browser/device, and
  reproduction steps.
- Keep pull requests focused. A PR that changes a contract must include the
  current-law document update and the ADR.
- CI (`node --check`, `node scripts/check-docs.mjs`, `npm pack --dry-run`) must
  pass. The maintainer may ask for a manual UI/browser check when CI cannot cover
  the behavior.
- Security reports follow [SECURITY.md](./SECURITY.md), not the public tracker.

## Releases

- Quire uses `0.x` versions while the result contract is a prototype.
- A release is a tagged commit on `main` with a matching `CHANGELOG.md` entry.
- There is no long-term support or backport policy yet.
- The repository may be public before a package is published to npm. The package
  is publishable (`private: false` and `publishConfig.access: public`), but a
  publish is an explicit maintainer action, not an automatic consequence of a
  tag or merge.

## Changes to this document

Governance changes use a normal pull request. A change to the decision process,
review authority, or release policy should explain the reason in the PR and, if
it affects the contract, add an ADR.
