import base64
import json
import os
import re
import urllib.error
import urllib.parse
import urllib.request

# Generic defaults (override via GitHub Environment Variables/Secrets or edit locally)
# `or` (not a .get default) so empty workflow variables fall back too.
USER = os.environ.get("GH_USER") or "your_username"
TARGET_REPO = os.environ.get("TARGET_REPO") or "your_username"
TARGET_DIR = (os.environ.get("TARGET_DIR") or "telemetry").strip("/")
UPDATE_README = (os.environ.get("UPDATE_README") or "false").lower() == "true"

TOKEN = os.environ.get("GH_PAT") or os.environ.get("GITHUB_TOKEN") or ""

_extra_excludes = {
    x.strip().lower()
    for x in (os.environ.get("EXCLUDE_OWNERS") or "your_org").split(",")
    if x.strip()
}
EXCLUDE_OWNERS = {USER.lower()} | _extra_excludes

REVIEW_ROWS = 12
AREAS = {
    "docling-project/docling": "document AI · VLMs",
    "BerriAI/litellm": "LLM gateway · billing",
    "sshuttle/sshuttle": "networking · firewalls",
    "tox-dev/tox": "Python test tooling",
    "aboutcode-org/scancode-toolkit": "license compliance",
    "fossasia/voxbento": "web API · access control",
    "pypa/distlib": "Python packaging",
}

SVG_DARK_TEMPLATE = """<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="300" viewBox="0 0 1200 300" role="img">
  <title>Open Source Impact - @{{USER}}</title>
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#191b20"/>
      <stop offset=".5" stop-color="#08090c"/>
      <stop offset="1" stop-color="#15171b"/>
    </linearGradient>
    <linearGradient id="edge" x1="0" y1="0" x2="1" y2="0">
      <stop stop-color="#ff5900"/>
      <stop offset=".5" stop-color="#ff9b28"/>
      <stop offset="1" stop-color="#ff5900"/>
    </linearGradient>
    <filter id="glow" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <path d="M65 20H175L192 35H550L575 47H1015L1038 35H1120L1142 20H1165L1180 38V246L1155 270H1090L1075 258H805L788 270H85L58 245V45Z"
        fill="url(#bg)" stroke="#34363c" stroke-width="2"/>

  <path d="M65 20H175L192 35H550L575 47H1015L1038 35H1120L1142 20H1165L1180 38"
        fill="none" stroke="url(#edge)" stroke-width="3.5" filter="url(#glow)"/>
  <path d="M58 245L85 270H275L288 258H788L805 258H1075L1090 270H1155L1180 246"
        fill="none" stroke="url(#edge)" stroke-width="3.5" filter="url(#glow)"/>
  <path d="M58 45V245" fill="none" stroke="#ff6900" stroke-width="3"/>
  <path d="M1180 38V246" fill="none" stroke="#ff6900" stroke-width="3"/>

  <circle cx="126" cy="82" r="29" fill="#f5f5f5"/>
  <g transform="translate(103 59) scale(.96)" fill="#111318">
    <path d="M24 0C10.7 0 0 10.8 0 24.1c0 10.6 6.9 19.6 16.5 22.8 1.2.2 1.6-.5 1.6-1.1v-4c-6.7 1.5-8.1-2.9-8.1-2.9-1.1-2.8-2.7-3.5-2.7-3.5-2.2-1.5.2-1.5.2-1.5 2.4.2 3.7 2.5 3.7 2.5 2.2 3.7 5.8 2.6 7.2 2 .2-1.6.9-2.6 1.6-3.2-5.4-.6-11-2.7-11-11.9 0-2.6.9-4.7 2.5-6.4-.2-.6-1.1-3 .2-6.3 0 0 2-.6 6.6 2.5a23 23 0 0 1 12 0c4.6-3.1 6.6-2.5 6.6-2.5 1.3 3.3.5 5.7.2 6.3 1.6 1.7 2.5 3.8 2.5 6.4 0 9.2-5.6 11.3-11 11.9.9.8 1.7 2.3 1.7 4.6v7c0 .6.4 1.3 1.7 1.1A24.1 24.1 0 0 0 24 0Z"/>
  </g>

  <text x="174" y="89" fill="#f7f7f8" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="25" font-weight="750">Open Source Impact</text>
  <circle cx="423" cy="80" r="2.5" fill="#999"/>
  <text x="441" y="89" fill="#ff8618" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="25" font-weight="750">@{{USER}}</text>

  <g fill="#ff7200">
    <path d="M1092 39H1108L1091 57H1075Z"/>
    <path d="M1117 39H1133L1116 57H1100Z"/>
    <path d="M1142 39H1158L1141 57H1125Z"/>
  </g>

  <g stroke="#55575c" stroke-width="1.5">
    <path d="M345 137V218"/>
    <path d="M585 137V218"/>
    <path d="M825 137V218"/>
  </g>

  <g transform="translate(135 151)" fill="none" stroke="#36b8ff" stroke-width="4" stroke-linecap="round">
    <circle cx="8" cy="8" r="6"/>
    <circle cx="8" cy="48" r="6"/>
    <circle cx="37" cy="38" r="6"/>
    <path d="M8 14V42M14 8H23Q37 8 37 22V32"/>
  </g>
  <text x="192" y="188" fill="#42baff" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="43" font-weight="800">{{MERGED}}</text>
  <text x="192" y="218" fill="#c1c3c9" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17">Merged PRs</text>

  <g transform="translate(-65 0)">
    <path d="M465 148L473 165L492 168L478 181L481 200L465 191L448 200L451 181L437 168L456 165Z" fill="#ffbd20"/>
    <text x="510" y="188" fill="#ffbd20" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="40" font-weight="800">{{STARS}}</text>
    <text x="510" y="218" fill="#c1c3c9" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17">Repo Stars</text>
  </g>

  <g transform="translate(627 149)" fill="none" stroke="#35dc75" stroke-width="4" stroke-linejoin="round">
    <path d="M21 0L42 12V37L21 49L0 37V12Z"/>
    <path d="M0 12L21 24L42 12M21 24V49"/>
  </g>
  <text x="680" y="188" fill="#35dc75" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="43" font-weight="800">{{PROJECTS}}</text>
  <text x="680" y="218" fill="#c1c3c9" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17">Upstream Projects</text>

  <g transform="translate(868 151)" fill="none" stroke="#b64cff" stroke-width="4" stroke-linejoin="round">
    <path d="M3 2H35Q41 2 41 8V31Q41 37 35 37H21L10 47V37H3Q-3 37-3 31V8Q-3 2 3 2Z"/>
    <path d="M8 14H30M8 24H24" stroke-linecap="round"/>
  </g>
  <text x="920" y="188" fill="#bd50ff" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="43" font-weight="800">{{OPEN}}</text>
  <text x="920" y="218" fill="#c1c3c9" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17">In Review</text>

  <path d="M78 246H186L199 258H262M802 258H908L920 246H1035" fill="none" stroke="#ff6a00" stroke-width="1.5" opacity=".5"/>
  <g fill="#ff6a00" opacity=".85">
    <path d="M92 236H104L119 251H107Z"/>
    <path d="M111 236H123L138 251H126Z"/>
    <path d="M130 236H142L157 251H145Z"/>
  </g>
</svg>
"""

SVG_LIGHT_TEMPLATE = """<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="300" viewBox="0 0 1200 300" role="img">
  <title>Open Source Impact - @{{USER}}</title>
  <defs>
    <linearGradient id="bgLight" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#ffffff"/>
      <stop offset=".5" stop-color="#f6f8fa"/>
      <stop offset="1" stop-color="#eef2f6"/>
    </linearGradient>
    <linearGradient id="edgeLight" x1="0" y1="0" x2="1" y2="0">
      <stop stop-color="#ea580c"/>
      <stop offset=".5" stop-color="#f97316"/>
      <stop offset="1" stop-color="#ea580c"/>
    </linearGradient>
    <filter id="glowLight" x="-30%" y="-30%" width="160%" height="160%">
      <feGaussianBlur stdDeviation="3.5" result="blur"/>
      <feMerge>
        <feMergeNode in="blur"/>
        <feMergeNode in="SourceGraphic"/>
      </feMerge>
    </filter>
  </defs>

  <path d="M65 20H175L192 35H550L575 47H1015L1038 35H1120L1142 20H1165L1180 38V246L1155 270H1090L1075 258H805L788 270H85L58 245V45Z"
        fill="url(#bgLight)" stroke="#cbd5e1" stroke-width="2"/>

  <path d="M65 20H175L192 35H550L575 47H1015L1038 35H1120L1142 20H1165L1180 38"
        fill="none" stroke="url(#edgeLight)" stroke-width="3.5" filter="url(#glowLight)"/>
  <path d="M58 245L85 270H275L288 258H788L805 258H1075L1090 270H1155L1180 246"
        fill="none" stroke="url(#edgeLight)" stroke-width="3.5" filter="url(#glowLight)"/>
  <path d="M58 45V245" fill="none" stroke="#ea580c" stroke-width="3"/>
  <path d="M1180 38V246" fill="none" stroke="#ea580c" stroke-width="3"/>

  <circle cx="126" cy="82" r="29" fill="#18181b"/>
  <g transform="translate(103 59) scale(.96)" fill="#ffffff">
    <path d="M24 0C10.7 0 0 10.8 0 24.1c0 10.6 6.9 19.6 16.5 22.8 1.2.2 1.6-.5 1.6-1.1v-4c-6.7 1.5-8.1-2.9-8.1-2.9-1.1-2.8-2.7-3.5-2.7-3.5-2.2-1.5.2-1.5.2-1.5 2.4.2 3.7 2.5 3.7 2.5 2.2 3.7 5.8 2.6 7.2 2 .2-1.6.9-2.6 1.6-3.2-5.4-.6-11-2.7-11-11.9 0-2.6.9-4.7 2.5-6.4-.2-.6-1.1-3 .2-6.3 0 0 2-.6 6.6 2.5a23 23 0 0 1 12 0c4.6-3.1 6.6-2.5 6.6-2.5 1.3 3.3.5 5.7.2 6.3 1.6 1.7 2.5 3.8 2.5 6.4 0 9.2-5.6 11.3-11 11.9.9.8 1.7 2.3 1.7 4.6v7c0 .6.4 1.3 1.7 1.1A24.1 24.1 0 0 0 24 0Z"/>
  </g>

  <text x="174" y="89" fill="#0f172a" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="25" font-weight="750">Open Source Impact</text>
  <circle cx="423" cy="80" r="2.5" fill="#94a3b8"/>
  <text x="441" y="89" fill="#ea580c" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="25" font-weight="750">@{{USER}}</text>

  <g fill="#f97316">
    <path d="M1092 39H1108L1091 57H1075Z"/>
    <path d="M1117 39H1133L1116 57H1100Z"/>
    <path d="M1142 39H1158L1141 57H1125Z"/>
  </g>

  <g stroke="#cbd5e1" stroke-width="1.5">
    <path d="M345 137V218"/>
    <path d="M585 137V218"/>
    <path d="M825 137V218"/>
  </g>

  <g transform="translate(135 151)" fill="none" stroke="#0284c7" stroke-width="4" stroke-linecap="round">
    <circle cx="8" cy="8" r="6"/>
    <circle cx="8" cy="48" r="6"/>
    <circle cx="37" cy="38" r="6"/>
    <path d="M8 14V42M14 8H23Q37 8 37 22V32"/>
  </g>
  <text x="192" y="188" fill="#0284c7" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="43" font-weight="800">{{MERGED}}</text>
  <text x="192" y="218" fill="#475569" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17" font-weight="500">Merged PRs</text>

  <g transform="translate(-65 0)">
    <path d="M465 148L473 165L492 168L478 181L481 200L465 191L448 200L451 181L437 168L456 165Z" fill="#d97706"/>
    <text x="510" y="188" fill="#d97706" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="40" font-weight="800">{{STARS}}</text>
    <text x="510" y="218" fill="#475569" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17" font-weight="500">Repo Stars</text>
  </g>

  <g transform="translate(627 149)" fill="none" stroke="#16a34a" stroke-width="4" stroke-linejoin="round">
    <path d="M21 0L42 12V37L21 49L0 37V12Z"/>
    <path d="M0 12L21 24L42 12M21 24V49"/>
  </g>
  <text x="680" y="188" fill="#16a34a" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="43" font-weight="800">{{PROJECTS}}</text>
  <text x="680" y="218" fill="#475569" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17" font-weight="500">Upstream Projects</text>

  <g transform="translate(868 151)" fill="none" stroke="#7c3aed" stroke-width="4" stroke-linejoin="round">
    <path d="M3 2H35Q41 2 41 8V31Q41 37 35 37H21L10 47V37H3Q-3 37-3 31V8Q-3 2 3 2Z"/>
    <path d="M8 14H30M8 24H24" stroke-linecap="round"/>
  </g>
  <text x="920" y="188" fill="#7c3aed" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="43" font-weight="800">{{OPEN}}</text>
  <text x="920" y="218" fill="#475569" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="17" font-weight="500">In Review</text>

  <path d="M78 246H186L199 258H262M802 258H908L920 246H1035" fill="none" stroke="#ea580c" stroke-width="1.5" opacity=".55"/>
  <g fill="#ea580c" opacity=".85">
    <path d="M92 236H104L119 251H107Z"/>
    <path d="M111 236H123L138 251H126Z"/>
    <path d="M130 236H142L157 251H145Z"/>
  </g>
</svg>
"""


def api(path, method="GET", payload=None):
    data = json.dumps(payload).encode("utf-8") if payload is not None else None
    req = urllib.request.Request("https://api.github.com" + path, data=data, method=method)
    req.add_header("Accept", "application/vnd.github+json")
    req.add_header("User-Agent", f"{USER}-oss-telemetry")
    if TOKEN:
        req.add_header("Authorization", f"Bearer {TOKEN}")
    if data is not None:
        req.add_header("Content-Type", "application/json")
    with urllib.request.urlopen(req) as resp:
        raw = resp.read().decode("utf-8")
        return json.loads(raw) if raw else {}


def get_remote_file(file_path):
    endpoint = f"/repos/{USER}/{TARGET_REPO}/contents/{file_path}"
    try:
        res = api(endpoint)
        content = base64.b64decode(res["content"]).decode("utf-8")
        return content, res.get("sha")
    except urllib.error.HTTPError as e:
        if e.code == 404:
            return None, None
        raise


def push_file_to_github(file_path, content_str, commit_msg, sha=None):
    endpoint = f"/repos/{USER}/{TARGET_REPO}/contents/{file_path}"
    if sha is None:
        _, sha = get_remote_file(file_path)

    payload = {
        "message": commit_msg,
        "content": base64.b64encode(content_str.encode("utf-8")).decode("ascii"),
    }
    if sha:
        payload["sha"] = sha

    api(endpoint, method="PUT", payload=payload)
    print(f"Synced: {USER}/{TARGET_REPO}/{file_path}")


def search_prs(qualifiers):
    exclude = " ".join(f"-user:{o}" for o in sorted(EXCLUDE_OWNERS))
    q = f"author:{USER} type:pr {qualifiers} {exclude}"
    items, page = [], 1
    while True:
        data = api(f"/search/issues?q={urllib.parse.quote(q)}&per_page=100&page={page}")
        items += data["items"]
        if len(items) >= data["total_count"] or not data["items"]:
            return items
        page += 1


def repo_of(pr):
    return pr["repository_url"].split("/repos/", 1)[1]


_repos = {}


def repo_info(repo):
    if repo not in _repos:
        _repos[repo] = api(f"/repos/{repo}")
    return _repos[repo]


def stars(repo):
    return repo_info(repo)["stargazers_count"]


def area(repo):
    if repo in AREAS:
        return AREAS[repo]
    topics = repo_info(repo).get("topics") or []
    return topics[0].replace("-", " ") if topics else ""


def short(n):
    if n >= 10_000:
        return f"{n / 1000:.0f}k"
    if n >= 1_000:
        return f"{n / 1000:.1f}k".replace(".0k", "k")
    return str(n)


PREFIX = re.compile(r"^\W*(?:\[\w+\]\s*|(?:fix|feat|bug|bf|docs?|types?|refactor|chore)(?:)?\s*:\s*)", re.I)


def md_title(title):
    title = PREFIX.sub("", title.strip())
    title = re.sub(r"\s+#\d+$", "", title)
    if len(title.split(" ", 1)[0]) > 2:
        title = title[:1].upper() + title[1:]
    return title.replace("|", "\\|").replace("\n", " ").strip()


def merged_table(merged):
    by_repo = {}
    for pr in merged:
        by_repo.setdefault(repo_of(pr), []).append(pr)
    lines = ["| Project | ⭐ | Area | What I fixed |", "|---|:--:|---|---|"]
    for repo in sorted(by_repo, key=lambda r: (-stars(r), r)):
        prs = sorted(by_repo[repo], key=lambda p: p["closed_at"])
        fixes = "<br/>".join(f"[{md_title(p['title'])}]({p['html_url']})" for p in prs)
        lines.append(
            f"| [**{repo}**](https://github.com/{repo}) | `{short(stars(repo))}` | {area(repo)} | {fixes} |"
        )
    return "\n".join(lines)


def review_section(open_prs):
    repos = {repo_of(p) for p in open_prs}
    best = {}
    for pr in sorted(open_prs, key=lambda p: p["created_at"], reverse=True):
        best.setdefault(repo_of(pr), pr)
    top = sorted(best.values(), key=lambda p: -stars(repo_of(p)))[:REVIEW_ROWS]
    names = ", ".join(repo_of(p).split("/")[1] for p in top[:7])
    lines = [
        "<details>",
        f"<summary><b>🕐 In review: {len(open_prs)} PRs across {len(repos)} projects</b>, including {names}…</summary>",
        "",
        "<br/>",
        "",
        "| Project | ⭐ | Fix |",
        "|---|:--:|---|",
    ]
    for pr in top:
        repo = repo_of(pr)
        lines.append(f"| [{repo}]({pr['html_url']}) | `{short(stars(repo))}` | {md_title(pr['title'])} |")
    q = urllib.parse.quote(f"is:pr is:open author:{USER} " + " ".join(f"-user:{o}" for o in sorted(EXCLUDE_OWNERS)))
    lines += ["", f"<sub>[See every open PR →](https://github.com/pulls?q={q})</sub>", "", "</details>"]
    return "\n".join(lines)


def latest_line(merged):
    pr = max(merged, key=lambda p: p["closed_at"])
    return f"**Latest merge:** [{md_title(pr['title'])}]({pr['html_url']}) in **{repo_of(pr)}** · {pr['closed_at'][:10]}"


def replace_section(text, name, body):
    pattern = re.compile(rf"(<!-- {name} starts -->\n).*?(<!-- {name} ends -->)", re.S)
    if not pattern.search(text):
        raise SystemExit(f"README is missing the '{name}' markers")
    return pattern.sub(lambda m: m.group(1) + body + "\n" + m.group(2), text)


def main():
    if not TOKEN:
        raise SystemExit("Missing GH_PAT or GITHUB_TOKEN environment variable")
    if USER == "your_username" or TARGET_REPO == "your_username":
        raise SystemExit(
            "Set GH_USER and TARGET_REPO environment variables "
            "(script defaults are your_username placeholders)"
        )

    merged = search_prs("is:merged")
    open_prs = search_prs("is:open")
    if not merged:
        raise SystemExit("search returned no merged PRs, refusing to overwrite")

    merged_repos = {repo_of(p) for p in merged}
    counts = {
        "USER": USER,
        "MERGED": str(len(merged)),
        "STARS": short(sum(stars(r) for r in merged_repos)) + "+",
        "OPEN": str(len(open_prs)),
        "PROJECTS": str(len(merged_repos | {repo_of(p) for p in open_prs})),
    }

    prefix = f"{TARGET_DIR}/" if TARGET_DIR else ""
    svgs = {
        f"{prefix}hero.svg": SVG_DARK_TEMPLATE,
        f"{prefix}hero-light.svg": SVG_LIGHT_TEMPLATE,
    }
    for path, template in svgs.items():
        rendered = template
        for key, value in counts.items():
            rendered = rendered.replace("{{" + key + "}}", value)
        existing_svg, svg_sha = get_remote_file(path)
        if rendered != existing_svg:
            push_file_to_github(path, rendered, f"chore(telemetry): update {path} [skip ci]", svg_sha)

    if UPDATE_README:
        readme_text, readme_sha = get_remote_file("README.md")
        if not readme_text:
            raise SystemExit(f"README.md not found in {USER}/{TARGET_REPO}")
        updated_readme = replace_section(readme_text, "latest", latest_line(merged))
        updated_readme = replace_section(updated_readme, "merged", merged_table(merged))
        updated_readme = replace_section(updated_readme, "review", review_section(open_prs))
        if updated_readme != readme_text:
            push_file_to_github("README.md", updated_readme, "chore(telemetry): update PR stats [skip ci]", readme_sha)

    print("Telemetry sync complete:", counts)


if __name__ == "__main__":
    main()
