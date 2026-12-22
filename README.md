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
