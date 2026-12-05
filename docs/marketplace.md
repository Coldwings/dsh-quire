# Marketplace Publication

This document tracks how Quire will be listed in the DeepSeek Harness community
plugin market (`dshmarket`) and what material must be ready before submission.
It is a publication checklist, not a runtime contract.

## How the market lists plugins

The in-app **Plugin Market** is the `dshmarket` bundle. Its catalog is the
curated [`awesome-dsh-plugin`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin)
registry; the market app repository is not the catalog. A listing is created by
a pull request to the catalog that adds exactly one YAML file:

```text
data/plugins/<owner>__<repo>.yml
```

The site and the market read the resulting catalog automatically after the pull
request merges. The authoritative, current rules are
[`contributing.md`](https://github.com/awesome-dsh-plugin/awesome-dsh-plugin/blob/main/contributing.md)
in that repository; read it again before submitting because the catalog evolves.

## Material in this repository

- [`marketplace/Coldwings__dsh-quire.yml`](../marketplace/Coldwings__dsh-quire.yml)
  — the exact catalog entry to copy into the catalog PR.
- [`assets/icon-180.png`](../assets/icon-180.png) — a 180×180 raster storefront
  icon. The catalog does not accept SVG.
- [`screenshots.json`](../screenshots.json) — two GitHub-hosted screenshots
  declared relative to the repository root.
- [`assets/screenshots/quire-desktop.png`](../assets/screenshots/quire-desktop.png)
  — desktop result panel with a sanitized demo workspace label.
- [`assets/screenshots/quire-mobile.png`](../assets/screenshots/quire-mobile.png)
  — narrow-screen result detail.

The screenshots use a demo label (`Quire Demo`) and demo data; they do not expose
the maintainer's real workspace names. Do not replace them with screenshots
containing private workspace names, session identifiers, or customer data.

Suggested GitHub repository metadata:

- **Description:** `Interactive result pages for DeepSeek Harness sessions.`
- **Topics:** `dsh-plugin`, `deepseek-harness`, `deepseek`, `interactive`,
  `generative-ui`, `workbench`.

## Requirements checklist

- [x] GitHub repository is public at `Coldwings/dsh-quire`.
- [x] `package.json` declares `dsh.bundle` (Quire does).
- [x] The repository has real, working code.
- [x] Repository has the `dsh-plugin` topic.
- [ ] Repository was created at least one day before the catalog PR.
- [x] Description matches the actual behavior; no superlatives.
- [x] `category` is a current catalog category (`ui` is the proposed fit).
- [x] `icon` is a GitHub-hosted raster PNG/JPG/JPEG/WebP.
- [x] npm package `dsh-quire@0.1.0` is published.
- [ ] Documentation refresh `dsh-quire@0.1.1` is published.
- [ ] Clean DSH profile install verified.
- [x] The catalog entry adds one file and does not edit the generated READMEs.
- [x] One catalog PR adds at most three entries; this is one.

## Current state

- Public repository: <https://github.com/Coldwings/dsh-quire>, created
  `2026-12-02T13:24:56Z`. The catalog's one-day age check was satisfied at
  `2026-12-03T13:24:56Z` (2026-12-03 21:24:56 Asia/Shanghai).
- Topics: `dsh-plugin`, `deepseek-harness`, `deepseek`, `interactive`,
  `generative-ui`, `workbench`.
- CI on `main`: passed (`node --check`, docs/ADR checks, `npm pack --dry-run`).
- npm: `dsh-quire@0.1.0` published `2026-12-02T13:55:44Z`; `latest` is `0.1.0`,
  maintainer `coldwings`, tarball verified (34 files). The npm-created
  `0.0.0-stage` placeholder remains in the version list, but it is not `latest`.
- `0.1.1` is prepared as a documentation-only refresh; it is not published yet.
- Catalog PR: pending publication of `0.1.1`; the one-day age threshold is
  already satisfied.

The npm page for `0.1.0` contains the pre-publication README. The GitHub README is
current; publishing `0.1.1` will refresh the npm page with the current README.

## npm account and publication

The catalog review and the market installation prefer a published npm package:
prebuilt installs skip build approvals, and updates have a registry version to
compare. Quire has no build step, so source installation works, but npm is still
the better user experience.

### 1. Create the npm account

1. Open <https://www.npmjs.com/signup>.
2. Choose a username, email address, and password. The username is public and
   hard to change later; it does not have to match the GitHub username.
3. Verify the email address from the message npm sends.
4. Enable two-factor authentication in **Account → Security**. Use the
   security-key/passkey flow and keep the recovery codes. npm no longer supports
   adding new TOTP (authenticator-app) enrollment.

No organization or npm scope is required for the unscoped package name
`dsh-quire`. If the package is later moved to a scope such as
`@coldwings/dsh-quire`, create the organization/scope first and publish with
`--access public`.

The npm account is separate from GitHub. Linking a GitHub account is optional
and is not needed for an unscoped public package.

### 2. Log in on the publishing machine

Run this in the account that owns the checkout (or in the Harness account if the
agent is expected to publish):

```sh
npm login
npm whoami
```

`npm login` opens the npm authentication flow in a browser; do not paste the
password or a one-time code into a chat. A normal login also creates the local
npm session.

### 2b. 2FA and publish authentication

npm currently supports security-key/passkey 2FA. Adding new TOTP enrollment is
no longer supported, and a passkey-only account has no 6-digit OTP to type.

- **Interactive publish:** run `npm publish --access public` in a terminal with
  a browser. Approve the WebAuthn/passkey prompt (for example with Face ID on an
  iPhone). This is the simplest path when a person is present.
- **Unattended publish:** create a short-lived granular access token with
  **Bypass two-factor authentication** enabled. This is the path for an agent or
  CI job that cannot answer a WebAuthn prompt. See §4b.

Do not disable 2FA just to publish. Do not use a recovery code as a routine
publish credential; recovery-code login can impose a security hold.

Current state: the Harness npm user is logged in as `coldwings`, with email
verified and 2FA mode `auth-and-writes`. `dsh-quire@0.1.0` is published and is
the `latest` dist-tag; `0.1.1` is prepared locally. Future releases must bump the
version; a published version cannot be overwritten.

### 3. Prepare the package

The package is already publishable: `private` is `false`, `publishConfig.access`
is `public`, and there is no build step. Before the first publish:

```sh
npm pack --dry-run
npm pack
```

Inspect the file list (the package currently includes docs, the icon, and the
two screenshots) and, if desired, install the local tarball into a clean DSH
profile:

```sh
dsh plugin --profile <test-profile> add /absolute/path/to/dsh-quire-<version>.tgz
```

### 4. Publish

Interactive passkey flow, from the repository root:

```sh
npm publish --access public
```

Approve the browser/WebAuthn prompt with the configured security key or passkey.
There is no OTP to enter for a passkey-only account.

### 4b. Unattended publish with a bypass-2FA token

Use this only when an interactive WebAuthn prompt is impossible. Keep the token
short-lived and revoke it immediately after the publish.

1. Open **Access Tokens** in the npm account menu.
2. Choose **Generate New Token → Granular Access Token**.
3. Set a name such as `dsh-quire-publish`, and an expiration of one day.
4. Set **Permissions** to **Read and write (publish and stage)**.
5. Set **Packages** to **All Packages**. A new package name is not available in
   the "select packages" list yet; after the first publish, a token scoped only
   to `dsh-quire` is preferable.
6. Check **Bypass two-factor authentication**. The npm docs note that this
   bypass applies to package publishing, not to account-identity or governance
   actions.
7. Generate and copy the token. Do not put it in the repository or a chat.

Use a private temporary npm config for one command:

```sh
umask 077
printf '//registry.npmjs.org/:_authToken=%s\n' "$NPM_TOKEN" > /tmp/quire-npmrc
npm --userconfig=/tmp/quire-npmrc publish --access public
rm -f /tmp/quire-npmrc
```

After it succeeds, revoke the token in **Access Tokens**. Verify the package
with the commands below.

The first publish claimed the package name and produced `0.1.0`; `0.1.1` is a
documentation-only follow-up. Verify every release by the artifact, not only the
command output:

```sh
npm view dsh-quire version dist.tarball
```

Confirm that `latest` is the intended version and that the tarball downloads.
A brand-new package can briefly serve a placeholder `0.0.0-stage` version or a
tarball that is not yet available; wait and recheck. If a registry mirror is in
use, verify the install from a clean profile as well:

```sh
dsh plugin --profile <test-profile> add dsh-quire
```

### 5. Subsequent releases

Do not overwrite a published version. Bump the version, add a `CHANGELOG.md`
entry, run the repository checks, publish, and verify the new `latest`:

```sh
npm version patch   # or minor/major
npm publish --access public
```

`npm version` creates a commit and tag by default; review that before pushing.
If the project later publishes from CI, use a short-lived granular token with
bypass 2FA stored as a repository secret, never in the repository or a chat.

## GitHub Release tarball (alternative)

If npm is not used, attach the `npm pack` artifact to a GitHub Release and add a
`tarball:` field to the catalog entry:

```yaml
tarball: https://github.com/Coldwings/dsh-quire/releases/download/v0.1.1/dsh-quire-0.1.1.tgz
```

The URL must be an `https` `.tgz` hosted by GitHub Release. A versioned filename
must be paired with a pinned tag; do not use `latest/download/` with a versioned
filename.

## Catalog entry

The prepared file is:

```yaml
url: https://github.com/Coldwings/dsh-quire
name: Coldwings/dsh-quire
category: ui
description:
  en: Interactive result pages for DeepSeek Harness sessions, with a workspace-aware panel and host-mediated follow-ups.
  zh: 把 DeepSeek Harness 会话结果变成可交互页面的工作台，支持工作区请求与 Host 中介的追问。
icon: https://raw.githubusercontent.com/Coldwings/dsh-quire/main/assets/icon-180.png
```

The catalog's CI checks the filename/URL slug, `dsh.bundle`, repository age,
category, description shape, and icon hosting. A maintainer then reads the code
and checks the description against it. If the chosen category is not the best
fit, the maintainer may change it; that is not a rejection.

## Submission sequence

1. Create the public GitHub repository and push `main`.
2. Add the `dsh-plugin` topic.
3. Publish npm (recommended) and verify installation from a clean DSH profile;
   alternatively use a GitHub Release tarball.
4. Wait until the repository is at least one day old.
5. Fork `awesome-dsh-plugin/awesome-dsh-plugin`.
6. Add exactly `data/plugins/Coldwings__dsh-quire.yml` using the prepared file.
7. Open a pull request; do not edit the generated README files.
8. Address CI and review feedback on the same branch.
9. After merge, the site and `dshmarket` pick up the entry automatically.

Do not open a plugin-entry pull request against `dsh-market/dsh-market`; that
repository is the market application, not the catalog.
