<div align="center">

# TSun-OSS-Telemetry

**Zero-dependency Python telemetry engine that tracks upstream open-source PRs, generates adaptive dark/light mecha SVG banners, and pushes them directly to your GitHub profile repository.**

[![Python](https://img.shields.io/badge/Python-3.11+-3776AB?style=flat-square&logo=python&logoColor=white)](https://python.org)
[![Zero Dependencies](https://img.shields.io/badge/Dependencies-Zero-00f5d4?style=flat-square)](#)
[![GitHub Actions](https://img.shields.io/badge/Automated-GitHub_Actions-2088FF?style=flat-square&logo=github-actions&logoColor=white)](#)

</div>

---

## Features

- **Zero External Packages:** Built strictly with Python standard libraries (`urllib`, `json`, `re`, `base64`, `os`)—no `pip install` or virtual environments required.
- **Cross-Repo Pushing:** Generates SVGs from a dedicated telemetry repo and pushes them directly to your profile repo's subfolder (e.g., `your_username/your_username/telemetry/`).
- **Upstream Filtering:** Excludes personal repositories and specified orgs (`EXCLUDE_OWNERS`) so only true external open-source contributions are counted.
- **Adaptive Mecha SVG Banners:** Generates both dark (`hero.svg`) and light (`hero-light.svg`) vector banners with dynamic `@username` and live PR/star counts.
- **Idempotent Commits:** Compares remote file SHA contents before pushing and appends `[skip ci]` to avoid unnecessary commit noise.

---

## Quick Setup

### 1. Configure Environment Secrets & Variables
Navigate to **Settings → Environments → New environment** (`production`) in your forked repository and add:

| Type | Name | Example Value | Description |
| :--- | :--- | :--- | :--- |
| **Secret** | `GH_PAT` | `YOUR_GITHUB_TOKEN` | Classic PAT with `repo` scope (required for cross-repo pushes) |
| **Variable** | `GH_USER` | `your_username` | Your GitHub username |
| **Variable** | `TARGET_REPO` | `your_username` | Target repository name (e.g., your profile repo) |
| **Variable** | `TARGET_DIR` | `telemetry` | Folder path inside the target repo where SVGs are pushed |
| **Variable** | `EXCLUDE_OWNERS` | `your_org` | Comma-separated usernames/orgs to exclude from upstream stats |
| **Variable** | `UPDATE_README` | `false` | Set to `true` if `TARGET_REPO/README.md` contains telemetry markers |

### 2. Embed in Your Profile `README.md`
Add the `<picture>` block to your profile `README.md` so GitHub automatically switches between dark and light SVG themes:

```html
<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="telemetry/hero.svg">
    <source media="(prefers-color-scheme: light)" srcset="telemetry/hero-light.svg">
    <img alt="Open Source Impact" src="telemetry/hero.svg">
  </picture>
</p>
```

### 3. Run the Workflow
Go to Actions → Sync OSS Telemetry → Run workflow. The schedule will then automatically refresh your telemetry every 6 hours.

---

## Website / SVG API (Beta)

The beta branch also runs as a website: users paste one link into their
README and the SVG keeps itself updated from public GitHub data. No script,
no secrets, no workflow on their side.

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="https://YOUR-DOMAIN/u/your_username.svg?theme=dark&exclude=your_org">
  <source media="(prefers-color-scheme: light)" srcset="https://YOUR-DOMAIN/u/your_username.svg?theme=light&exclude=your_org">
  <img alt="Open Source Impact" src="https://YOUR-DOMAIN/u/your_username.svg?theme=dark">
</picture>
```

- `GET /` — login-gated generator page (username + exclude owners, live preview, copy snippet)
- `GET /u/<username>.svg?theme=dark|light&exclude=org1,org2` — public-data SVG
- `GET /p/<blob>.svg?theme=dark|light&exclude=org1,org2` — complete-data SVG (incl. private repos) for a logged-in user

Card options (both routes):

- `style=` — 13 designs: `mecha` (default), `minimal`, `terminal`,
  `blueprint`, `brutal`, `pastel`, `editorial`, `neon`, `carbon`,
  `ledger`, `ocean`, `sunset`, `mono`. Each works with `theme=dark|light`.
- `top=1` — adds a Top Collaborations strip: your 4 most-starred
  upstream repos with star counts and merged PRs. On complete-data
  links this can include private repo names, so it is opt-in only.
- Animated styles (mecha, terminal, blueprint, pastel, neon, carbon,
  ocean, sunset) have subtle background motion that plays inside
  README images; `anim=0` turns it off. The rest are static.
- If a complete-data token expires or is revoked, its link falls back
  to public data instead of showing an error image; login again and
  replace the snippet to restore complete data. OAuth refresh tokens
  are used automatically when GitHub provides them.
- `GET /health` — JSON health check

The website requires login: **Login with GitHub** (OAuth) or a **GitHub
token** (`ghp_…`). SVG links stay public because GitHub's README image
proxy cannot log in — a private link's blob is the user's token inside
AES-GCM ciphertext keyed by `SESSION_SECRET`, so link holders see counts
only. Tokens are never stored in a database or logged. Revoking the token
or OAuth grant on GitHub stops new data fetches: private links revalidate
the token hourly, so an already-cached README image can keep showing the
old counts for up to about an hour after revocation.

OAuth permissions requested (all the script needs, read-only use):
`read:user` (who is logging in), `repo` (complete PR data incl. private
repos; `public_repo` would cover public data only), `read:org` (private
organisation repos the user can access). Token login needs the same scopes;
a credential without a verifiable `repo` scope (including fine-grained
tokens, which report no scopes) gets only the public-data link. Public
`/u/` searches always use `is:public`, so a host token that can see
private repos never leaks private counts into a public SVG.

Create the OAuth App at https://github.com/settings/applications/new with
Homepage URL `https://YOUR-DOMAIN` and Authorization callback URL
`https://YOUR-DOMAIN/auth/callback`, then set `GITHUB_CLIENT_ID`,
`GITHUB_CLIENT_SECRET` and a long random `SESSION_SECRET` on the host
(see `.env.example`).

Counts refresh about every 24 hours: the SVG is cached for a day at every
layer (browser `max-age`, CDN `s-maxage`, per-instance cache, shared
repo-star cache; stale served if GitHub errors), so each user costs roughly
2 GitHub search calls a day plus star lookups shared across users. That
keeps rate-limit use tiny even with many READMEs embedding the SVG. GitHub
proxies README images through its Camo cache, so the visible update can lag
a little past the 24h mark. Users with more than 1,000 matching PRs are
paged through with a created-date cursor so projects/stars stay complete,
every individual search request is paced against GitHub's search budget
(30/min authenticated, 10/min without a token), star lookups run with
bounded concurrency, and uncached public/private requests are throttled
per instance/token to protect the shared budget.

Set `GITHUB_TOKEN` on the host (see `.env.example`). It is optional, but
without it GitHub's unauthenticated rate limit (60 requests/hour) will break
the API under real use. Never commit a real token.

### Deploy on Vercel

Import the repo, keep the `beta` branch as the production branch for testing,
add `GITHUB_TOKEN` in Project Settings → Environment Variables, deploy.
`vercel.json` rewrites every route (homepage, auth, SVGs) to the function
in `api/svg.mjs`.

### Deploy on Netlify

Import the repo, add `GITHUB_TOKEN` in Site configuration → Environment
variables (Functions scope), deploy. The function in `netlify/functions/svg.mjs` declares its own routes
(`/`, `/auth/*`, `/u/:username.svg`, `/p/:blob.svg`).

### Deploy on Cloudflare Workers

```bash
npx wrangler secret put GITHUB_TOKEN
npx wrangler deploy
```

`wrangler.toml` points at `src/worker.mjs`, which serves the homepage and
the SVG route from the same shared handler (`lib/handler.mjs`) used by the
Vercel and Netlify adapters. Zero dependencies on every platform.

### Local checks

```bash
npm test
npm run build
```
