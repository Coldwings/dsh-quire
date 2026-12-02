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

- [ ] GitHub repository is public at `Coldwings/dsh-quire`.
- [ ] `package.json` declares `dsh.bundle` (Quire does).
- [ ] The repository has real, working code.
- [ ] Repository has the `dsh-plugin` topic.
- [ ] Repository was created at least one day before the catalog PR.
- [ ] Description matches the actual behavior; no superlatives.
- [ ] `category` is a current catalog category (`ui` is the proposed fit).
- [ ] `icon` is a GitHub-hosted raster PNG/JPG/JPEG/WebP.
- [ ] Optional npm package or GitHub Release tarball is verified from a clean
      profile.
- [ ] The catalog entry adds one file and does not edit the generated READMEs.
- [ ] One catalog PR adds at most three entries; this is one.

## npm (recommended)

The catalog review and the market installation prefer a published npm package:
prebuilt installs skip build approvals, and updates have a registry version to
compare. Quire has no build step, so source installation works, but npm is still
the better user experience.

Current state: `package.json` is `private: true` and the Harness npm user is not
logged in. To publish:

```sh
npm login
# set "private": false in package.json
npm publish --access public
npm view dsh-quire version dist.tarball
```

Then verify the artifact from a clean profile:

```sh
dsh plugin --profile <test-profile> add dsh-quire
```

Do not treat the `npm publish` success line as proof: confirm that the registry
shows the intended `latest` version and that its tarball downloads. If a new
package name serves a placeholder or its tarball is briefly missing, wait and
verify again before submitting.

The npm name `dsh-quire` currently returns 404 and appears available, but that
must be rechecked at publication time.

## GitHub Release tarball (alternative)

If npm is not used, attach the `npm pack` artifact to a GitHub Release and add a
`tarball:` field to the catalog entry:

```yaml
tarball: https://github.com/Coldwings/dsh-quire/releases/download/v0.1.0/dsh-quire-0.1.0.tgz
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
3. Optionally publish npm or the release tarball; verify installation from a
   clean DSH profile.
4. Wait until the repository is at least one day old.
5. Fork `awesome-dsh-plugin/awesome-dsh-plugin`.
6. Add exactly `data/plugins/Coldwings__dsh-quire.yml` using the prepared file.
7. Open a pull request; do not edit the generated README files.
8. Address CI and review feedback on the same branch.
9. After merge, the site and `dshmarket` pick up the entry automatically.

Do not open a plugin-entry pull request against `dsh-market/dsh-market`; that
repository is the market application, not the catalog.
