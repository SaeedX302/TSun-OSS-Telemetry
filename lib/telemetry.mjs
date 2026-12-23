import { SVG_DARK_TEMPLATE, SVG_LIGHT_TEMPLATE } from "./templates.mjs";
import { appendTopStrip, isValidStyle, renderStyledSvg, STYLES } from "./styles.mjs";

export { isValidStyle, STYLES };

// One refresh per user per day: README SVGs update about every 24 hours
// while GitHub API use stays tiny (2 search calls + shared repo-star cache).
export const CACHE_TTL_MS = 24 * 60 * 60 * 1000;

const USERNAME_RE = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,37}[A-Za-z0-9])?$/;

export function isValidUsername(name) {
  return typeof name === "string" && USERNAME_RE.test(name);
}

export function parseExclude(raw, username) {
  const owners = new Set([username.toLowerCase()]);
  for (const part of String(raw || "").split(",")) {
    const owner = part.trim();
    if (owner && isValidUsername(owner) && owners.size < 11) {
      owners.add(owner.toLowerCase());
    }
  }
  return [...owners].sort();
}

export function shortNumber(n) {
  if (n >= 10000) return `${Math.round(n / 1000)}k`;
  if (n >= 1000) return `${(n / 1000).toFixed(1).replace(/\.0$/, "")}k`;
  return String(n);
}

function escapeXml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

export function renderSvg(counts, theme, style = "mecha", showTop = false, anim = true) {
  if (style && style !== "mecha" && isValidStyle(style)) {
    return renderStyledSvg(counts, theme, style, showTop, anim);
  }
  const { username, merged, stars, projects, open } = counts;
  const template = theme === "light" ? SVG_LIGHT_TEMPLATE : SVG_DARK_TEMPLATE;
  const values = {
    USER: escapeXml(username),
    MERGED: String(merged),
    STARS: `${shortNumber(stars)}+`,
    PROJECTS: String(projects),
    OPEN: String(open),
  };
  let svg = template;
  for (const [key, value] of Object.entries(values)) {
    svg = svg.replaceAll(`{{${key}}}`, value);
  }
  if (anim) {
    // Mecha edge glow breathes; SMIL runs inside README <img> tags.
    svg = svg.replaceAll(
      'filter="url(#glow)"/>',
      'filter="url(#glow)"><animate attributeName="opacity" values="1;.55;1" dur="3.6s" repeatCount="indefinite"/></path>',
    ).replaceAll(
      'filter="url(#glowLight)"/>',
      'filter="url(#glowLight)"><animate attributeName="opacity" values="1;.6;1" dur="3.6s" repeatCount="indefinite"/></path>',
    );
  }
  return showTop ? appendTopStrip(svg, counts, theme) : svg;
}

export function errorSvg(message) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="300" viewBox="0 0 1200 300" role="img"><rect width="1200" height="300" fill="#08090c"/><text x="60" y="145" fill="#f7f7f8" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="34" font-weight="750">Open Source Impact</text><text x="60" y="195" fill="#ff8618" font-family="Inter,Segoe UI,Arial,sans-serif" font-size="24">${escapeXml(message)}</text></svg>`;
}

async function githubApi(path, token, fetchImpl) {
  const headers = {
    Accept: "application/vnd.github+json",
    "User-Agent": "tsun-oss-telemetry-beta",
    "X-GitHub-Api-Version": "2022-11-28",
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const response = await fetchImpl(`https://api.github.com${path}`, { headers });
  if (!response.ok) {
    const error = new Error(`GitHub API ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

const DAY_MS = 24 * 60 * 60 * 1000;
const fmtDay = (ms) => new Date(ms).toISOString().slice(0, 10);

// GitHub Search budget: 30 requests/min authenticated, 10/min without a
// token. Every individual search/page is charged to its token scope and
// paced; a lookup that cannot fit before its deadline fails with 429
// (stale cache is served by getCounts) instead of bursting past the cap.
const searchBudgets = new Map();
const MAX_SEARCH_BUDGET_SCOPES = 500;

function acquireSearchSlot(token, deadline) {
  const scope = tokenScope(token);
  const limit = token ? 30 : 10;
  let budget = searchBudgets.get(scope);
  if (!budget) {
    budget = { times: [], queue: Promise.resolve() };
    setBounded(searchBudgets, scope, budget, MAX_SEARCH_BUDGET_SCOPES);
  }
  const task = budget.queue.then(async () => {
    const prune = () => {
      const cutoff = Date.now() - 60 * 1000;
      while (budget.times.length && budget.times[0] < cutoff) budget.times.shift();
    };
    prune();
    if (budget.times.length >= limit) {
      const waitMs = budget.times[0] + 60 * 1000 - Date.now() + 10;
      if (Date.now() + waitMs > deadline) {
        const error = new Error("GitHub search budget exhausted");
        error.status = 429;
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, waitMs));
      prune();
    }
    budget.times.push(Date.now());
  });
  budget.queue = task.catch(() => {});
  return task;
}

// GitHub Search returns at most 1,000 items per query. Page through
// results oldest-first; past 1,000, continue with a created:>= cursor at
// the last day seen (deduplicating the overlap) so projects/stars cover
// every PR with near-minimal search calls: ceil(total/100) pages. A day
// with over 1,000 PRs is saturated: its extra items are unreachable, but
// later dates still count. Progress is kept per lookup for an hour, so a
// search-budget 429 resumes where it stopped instead of starting over.
const searchProgress = new Map();
const MAX_PROGRESS_ENTRIES = 100;

async function searchPrs(username, exclude, qualifiers, token, fetchImpl, deadline) {
  const excludeQuery = exclude.map((owner) => `-user:${owner}`).join(" ");
  const progressKey = `${tokenScope(token)}|${username.toLowerCase()}|${exclude.join(",")}|${qualifiers}`;
  let state = searchProgress.get(progressKey);
  if (!state || Date.now() - state.at > 60 * 60 * 1000) {
    state = {
      seen: new Set(),
      items: [],
      total: 0,
      cursorDay: null,
      nextPage: 1,
      chunkItems: 0,
      chunkTotal: 0,
      firstDay: null,
      lastDay: null,
      at: Date.now(),
    };
    setBounded(searchProgress, progressKey, state, MAX_PROGRESS_ENTRIES);
  }
  try {
    for (;;) {
      const cursor = state.cursorDay ? ` created:>=${state.cursorDay}` : "";
      const query = `author:${username} type:pr ${qualifiers} ${excludeQuery}${cursor}`;
      while (state.nextPage <= 10) {
        await acquireSearchSlot(token, deadline);
        const data = await githubApi(
          `/search/issues?q=${encodeURIComponent(query)}&per_page=100&page=${state.nextPage}&sort=created&order=asc`,
          token,
          fetchImpl,
        );
        if (!state.cursorDay && state.nextPage === 1 && state.chunkItems === 0) {
          state.total = data.total_count;
        }
        state.chunkTotal = data.total_count;
        state.chunkItems += data.items.length;
        for (const item of data.items) {
          const day = String(item.created_at || "").slice(0, 10);
          if (day) {
            state.firstDay = state.firstDay || day;
            state.lastDay = day;
          }
          const id = item.id ?? item.html_url ?? item.repository_url;
          if (!state.seen.has(id)) {
            state.seen.add(id);
            state.items.push(item);
          }
        }
        state.nextPage += 1;
        state.at = Date.now();
        if (
          state.chunkItems >= Math.min(state.chunkTotal, 1000) ||
          data.items.length === 0
        ) {
          break;
        }
      }
      if (state.items.length >= state.total || state.chunkItems < 1000) break;
      if (!state.lastDay) break;
      if (state.firstDay === state.lastDay || state.lastDay === state.cursorDay) {
        // Saturated day: skip past it and keep counting later dates.
        state.cursorDay = fmtDay(Date.parse(`${state.lastDay}T00:00:00Z`) + DAY_MS);
      } else {
        state.cursorDay = state.lastDay;
      }
      state.nextPage = 1;
      state.chunkItems = 0;
      state.chunkTotal = 0;
      state.firstDay = null;
      state.lastDay = null;
      state.at = Date.now();
    }
  } catch (error) {
    state.at = Date.now(); // progress stays for the next attempt
    throw error;
  }
  searchProgress.delete(progressKey);
  return { total: state.total, items: state.items };
}

const repoOf = (pr) => pr.repository_url.split("/repos/")[1];

// Repo star counts are shared by every user who contributed to that repo,
// so cache them separately for 24h instead of refetching per user. The
// scope keeps a private-token lookup from feeding the public cache.
const starCache = new Map();
const starInFlight = new Map();
const MAX_STAR_ENTRIES = 2000;

function setBounded(map, key, value, max) {
  map.delete(key);
  map.set(key, value);
  while (map.size > max) map.delete(map.keys().next().value); // oldest first
}

function tokenScope(token) {
  if (!token) return "public";
  let hash = 5381;
  for (let i = 0; i < token.length; i += 1) {
    hash = ((hash << 5) + hash + token.charCodeAt(i)) >>> 0;
  }
  return `t${hash.toString(16)}`;
}

async function repoStars(repo, token, fetchImpl) {
  const key = `${tokenScope(token)}|${repo.toLowerCase()}`;
  const hit = starCache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.stars;
  if (starInFlight.has(key)) return starInFlight.get(key);
  const promise = (async () => {
    try {
      const info = await githubApi(`/repos/${repo}`, token, fetchImpl);
      return info.stargazers_count || 0;
    } catch (error) {
      if (error.status === 404) return 0; // deleted repo
      if (error.status === 401) {
        starCache.delete(key); // revoked token: never serve stale private data
        throw error;
      }
      if (hit) return hit.stars; // stale stars beat a broken README
      throw error; // rate limit etc: never cache silently-wrong stars
    }
  })()
    .then((stars) => {
      setBounded(starCache, key, { at: Date.now(), stars }, MAX_STAR_ENTRIES);
      return stars;
    })
    .finally(() => starInFlight.delete(key));
  starInFlight.set(key, promise);
  return promise;
}

// Bounded concurrency: a user merged into hundreds of repos must not fire
// hundreds of simultaneous GitHub calls on a cache miss.
async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (next < items.length) {
        const index = next;
        next += 1;
        results[index] = await fn(items[index]);
      }
    }),
  );
  return results;
}

export async function fetchCounts(
  username,
  exclude,
  { token = "", fetchImpl = fetch, publicOnly = false, searchDeadline } = {},
) {
  // Public links stay public even if the host token can see private
  // repos: is:public restricts the search to public repositories.
  const visibility = publicOnly ? " is:public" : "";
  const deadline = searchDeadline || Date.now() + 25000;
  const [merged, open] = await Promise.all([
    searchPrs(username, exclude, `is:merged${visibility}`, token, fetchImpl, deadline),
    searchPrs(username, exclude, `is:open${visibility}`, token, fetchImpl, deadline),
  ]);
  const mergedRepos = [...new Set(merged.items.map(repoOf))];
  const projects = new Set([...mergedRepos, ...open.items.map(repoOf)]).size;
  const starCounts = await mapLimit(mergedRepos, 5, (repo) =>
    repoStars(repo, token, fetchImpl),
  );
  const prsPerRepo = new Map();
  for (const item of merged.items) {
    const repo = repoOf(item);
    prsPerRepo.set(repo, (prsPerRepo.get(repo) || 0) + 1);
  }
  const topRepos = mergedRepos
    .map((repo, i) => ({
      name: repo.replace("https://api.github.com/repos/", ""),
      stars: starCounts[i],
      prs: prsPerRepo.get(repo) || 0,
    }))
    .sort((a, b) => b.stars - a.stars || b.prs - a.prs || a.name.localeCompare(b.name))
    .slice(0, 4);
  return {
    username,
    merged: merged.total,
    stars: starCounts.reduce((sum, n) => sum + n, 0),
    projects,
    open: open.total,
    topRepos,
  };
}

// Per-instance cache. The HTTP cache headers do the heavy lifting across
// instances; this stops one warm instance hammering the GitHub search API.
const cache = new Map();
const inFlight = new Map();
const MAX_COUNT_ENTRIES = 500;

// Cap cache misses per instance so varying exclude values cannot burn
// the shared quota: public misses share the host budget (token-aware:
// 12/min with a host token, 5/min without, since each miss is 2 searches
// against a 30/min or 10/min search cap), private misses are capped per
// token so a shared private link cannot exhaust the owner's budget.
const publicFetchTimes = [];
const privateFetchTimes = new Map();

function checkFetchThrottle(times, max, hit) {
  const cutoff = Date.now() - 60 * 1000;
  while (times.length && times[0] < cutoff) times.shift();
  if (times.length >= max) {
    if (hit) return false;
    const error = new Error("Too many uncached requests");
    error.status = 429;
    throw error;
  }
  times.push(Date.now());
  return true;
}

export async function getCounts(username, exclude, options = {}) {
  // Scope by token so complete (private) counts never leak into the
  // public cache, and public counts never mask a private link.
  const key = `${tokenScope(options.token)}|${options.publicOnly ? "pub" : "all"}|${username.toLowerCase()}|${exclude.join(",")}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.counts;
  if (options.cacheOnly) {
    if (hit) return hit.counts;
    const error = new Error("GitHub identity check unavailable");
    error.status = 502;
    throw error;
  }
  if (inFlight.has(key)) return inFlight.get(key);
  if (options.throttle === "private") {
    const scope = tokenScope(options.token);
    let times = privateFetchTimes.get(scope);
    if (!times) {
      times = [];
      setBounded(privateFetchTimes, scope, times, MAX_SEARCH_BUDGET_SCOPES);
    }
    if (!checkFetchThrottle(times, 12, hit)) return hit.counts;
  } else if (options.throttle) {
    const max = options.token ? 12 : 5;
    if (!checkFetchThrottle(publicFetchTimes, max, hit)) return hit.counts;
  }

  const promise = fetchCounts(username, exclude, options)
    .then((counts) => {
      setBounded(cache, key, { at: Date.now(), counts }, MAX_COUNT_ENTRIES);
      return counts;
    })
    .catch((error) => {
      if (error.status === 401) {
        cache.delete(key); // revoked token: stop serving its counts
        throw error;
      }
      if (hit) return hit.counts; // serve stale instead of breaking READMEs
      throw error;
    })
    .finally(() => inFlight.delete(key));
  inFlight.set(key, promise);
  return promise;
}

// Definitive identity rejection (revoked / wrong login / lost scope):
// drop every cached count and star entry for that credential so a later
// transient failure cannot serve its private data as fallback.
export function invalidateTokenCache(token) {
  const prefix = `${tokenScope(token)}|`;
  for (const map of [cache, starCache, searchProgress]) {
    for (const key of [...map.keys()]) {
      if (key.startsWith(prefix)) map.delete(key);
    }
  }
}

export function resetSearchBudgetForTests() {
  searchBudgets.clear();
}

export function clearCacheForTests() {
  cache.clear();
  inFlight.clear();
  starCache.clear();
  starInFlight.clear();
  publicFetchTimes.length = 0;
  privateFetchTimes.clear();
  searchBudgets.clear();
  searchProgress.clear();
}

export function cacheSizesForTests() {
  return { counts: cache.size, stars: starCache.size };
}
