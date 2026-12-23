import { SVG_DARK_TEMPLATE, SVG_LIGHT_TEMPLATE } from "./templates.mjs";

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

export function renderSvg({ username, merged, stars, projects, open }, theme) {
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
  return svg;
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

// GitHub Search returns at most 1,000 items per query. When a user has
// more matching PRs than that, split the search into non-overlapping
// created-date ranges (recursively) so projects/stars cover every PR,
// not just the first 1,000. Partitioning only kicks in past 1,000.
async function searchPrs(username, exclude, qualifiers, token, fetchImpl, range = null) {
  const excludeQuery = exclude.map((owner) => `-user:${owner}`).join(" ");
  const rangeQuery = range ? ` created:${fmtDay(range[0])}..${fmtDay(range[1])}` : "";
  const query = `author:${username} type:pr ${qualifiers} ${excludeQuery}${rangeQuery}`;
  const page = (n) =>
    githubApi(
      `/search/issues?q=${encodeURIComponent(query)}&per_page=100&page=${n}`,
      token,
      fetchImpl,
    );
  const first = await page(1);
  const total = first.total_count;
  if (total > 1000) {
    const [from, to] = range || [Date.UTC(2008, 0, 1), Date.now() + DAY_MS];
    if (to - from > DAY_MS) {
      const mid = from + Math.floor((to - from) / 2 / DAY_MS) * DAY_MS;
      const [left, right] = await Promise.all([
        searchPrs(username, exclude, qualifiers, token, fetchImpl, [from, mid]),
        searchPrs(username, exclude, qualifiers, token, fetchImpl, [mid + DAY_MS, to]),
      ]);
      return { total: left.total + right.total, items: [...left.items, ...right.items] };
    }
    // Over 1,000 PRs created on a single day: totals stay exact, but
    // projects/stars can only cover the 1,000 items GitHub returns.
  }
  const items = [...first.items];
  for (let n = 2; items.length < Math.min(total, 1000); n += 1) {
    const data = await page(n);
    items.push(...data.items);
    if (data.items.length === 0) break;
  }
  return { total, items };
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
  { token = "", fetchImpl = fetch, publicOnly = false } = {},
) {
  // Public links stay public even if the host token can see private
  // repos: is:public restricts the search to public repositories.
  const visibility = publicOnly ? " is:public" : "";
  const [merged, open] = await Promise.all([
    searchPrs(username, exclude, `is:merged${visibility}`, token, fetchImpl),
    searchPrs(username, exclude, `is:open${visibility}`, token, fetchImpl),
  ]);
  const mergedRepos = [...new Set(merged.items.map(repoOf))];
  const projects = new Set([...mergedRepos, ...open.items.map(repoOf)]).size;
  const starCounts = await mapLimit(mergedRepos, 5, (repo) =>
    repoStars(repo, token, fetchImpl),
  );
  return {
    username,
    merged: merged.total,
    stars: starCounts.reduce((sum, n) => sum + n, 0),
    projects,
    open: open.total,
  };
}

// Per-instance cache. The HTTP cache headers do the heavy lifting across
// instances; this stops one warm instance hammering the GitHub search API.
const cache = new Map();
const inFlight = new Map();
const MAX_COUNT_ENTRIES = 500;

// Uncached public fetches share the host token's GitHub search budget
// (30 searches/min authenticated; each fetch is 2 searches). Cap cache
// misses per instance so varying exclude values cannot burn the quota;
// cached and private-token requests are unaffected.
const publicFetchTimes = [];
const MAX_PUBLIC_FETCHES_PER_MINUTE = 12;

export async function getCounts(username, exclude, options = {}) {
  // Scope by token so complete (private) counts never leak into the
  // public cache, and public counts never mask a private link.
  const key = `${tokenScope(options.token)}|${options.publicOnly ? "pub" : "all"}|${username.toLowerCase()}|${exclude.join(",")}`;
  const hit = cache.get(key);
  if (hit && Date.now() - hit.at < CACHE_TTL_MS) return hit.counts;
  if (inFlight.has(key)) return inFlight.get(key);
  if (options.throttle) {
    const cutoff = Date.now() - 60 * 1000;
    while (publicFetchTimes.length && publicFetchTimes[0] < cutoff) {
      publicFetchTimes.shift();
    }
    if (publicFetchTimes.length >= MAX_PUBLIC_FETCHES_PER_MINUTE) {
      if (hit) return hit.counts;
      const error = new Error("Too many uncached requests");
      error.status = 429;
      throw error;
    }
    publicFetchTimes.push(Date.now());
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

export function clearCacheForTests() {
  cache.clear();
  inFlight.clear();
  starCache.clear();
  starInFlight.clear();
  publicFetchTimes.length = 0;
}

export function cacheSizesForTests() {
  return { counts: cache.size, stars: starCache.size };
}
