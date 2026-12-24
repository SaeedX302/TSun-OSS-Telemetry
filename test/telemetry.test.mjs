import assert from "node:assert/strict";
import test from "node:test";

import { decryptJson, encryptJson, sessionCookie } from "../lib/auth.mjs";
import { handleRequest } from "../lib/handler.mjs";
import {
  cacheSizesForTests,
  clearCacheForTests,
  fetchCounts,
  getCounts,
  resetSearchBudgetForTests,
  isValidUsername,
  parseExclude,
  renderSvg,
  shortNumber,
} from "../lib/telemetry.mjs";

function fakeFetch(url) {
  const parsed = new URL(url);
  if (parsed.pathname === "/search/issues") {
    const q = parsed.searchParams.get("q");
    const merged = q.includes("is:merged");
    const items = merged
      ? [
          { repository_url: "https://api.github.com/repos/acme/widgets" },
          { repository_url: "https://api.github.com/repos/acme/widgets" },
          { repository_url: "https://api.github.com/repos/other/tools" },
        ]
      : [{ repository_url: "https://api.github.com/repos/third/lib" }];
    return Promise.resolve(
      Response.json({ total_count: items.length, items }),
    );
  }
  if (parsed.pathname === "/repos/acme/widgets") {
    return Promise.resolve(Response.json({ stargazers_count: 1500 }));
  }
  if (parsed.pathname === "/repos/other/tools") {
    return Promise.resolve(Response.json({ stargazers_count: 42 }));
  }
  return Promise.resolve(new Response("not found", { status: 404 }));
}

test("username and exclude parsing", () => {
  assert.equal(isValidUsername("SaeedX302"), true);
  assert.equal(isValidUsername("-bad"), false);
  assert.equal(isValidUsername("bad name"), false);
  assert.deepEqual(parseExclude("ahnaf-lab, SaeedX302, bad name", "SaeedX302"), [
    "ahnaf-lab",
    "saeedx302",
  ]);
});

test("short numbers", () => {
  assert.equal(shortNumber(999), "999");
  assert.equal(shortNumber(2612), "2.6k");
  assert.equal(shortNumber(20000), "20k");
});

test("fetchCounts aggregates merged, open, projects and stars", async () => {
  const counts = await fetchCounts("octocat", ["octocat"], { fetchImpl: fakeFetch });
  assert.deepEqual(counts, {
    username: "octocat",
    merged: 3,
    stars: 1542,
    projects: 3,
    open: 1,
    topRepos: [
      { name: "acme/widgets", stars: 1500, prs: 1 },
      { name: "other/tools", stars: 42, prs: 1 },
    ],
  });
});

test("renderSvg fills both themes with no placeholders left", () => {
  const counts = { username: "octocat", merged: 3, stars: 1542, projects: 3, open: 1 };
  for (const theme of ["dark", "light"]) {
    const svg = renderSvg(counts, theme);
    assert.match(svg, /@octocat/);
    assert.match(svg, /1\.5k\+/);
    assert.equal(svg.includes("{{"), false);
  }
});

test("handler gates the homepage behind login, serves health, rejects bad usernames", async () => {
  clearCacheForTests();
  const env = { SESSION_SECRET: "test-secret", GITHUB_CLIENT_ID: "id", GITHUB_CLIENT_SECRET: "secret" };
  const home = await handleRequest(new Request("https://example.test/"), env);
  assert.equal(home.status, 200);
  const loginPage = await home.text();
  assert.match(loginPage, /Login with GitHub/);
  assert.match(loginPage, /Login with token/);

  const cookie = await sessionCookie(env.SESSION_SECRET, {
    login: "octocat",
    token: "ghp_test",
    via: "token",
    complete: true,
  });
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (url) =>
    String(url) === "https://api.github.com/user"
      ? Promise.resolve(
          Response.json(
            { login: "octocat" },
            { headers: { "x-oauth-scopes": "read:user, repo, read:org" } },
          ),
        )
      : fakeFetch(url);
  let generator;
  try {
    const gated = await handleRequest(
      new Request("https://example.test/", { headers: { cookie: cookie.split(";")[0] } }),
      env,
    );
    generator = await gated.text();
  } finally {
    globalThis.fetch = originalFetch;
  }
  assert.match(generator, /Logged in as <strong>@octocat<\/strong>/);
  assert.match(generator, /\/p\//);

  const health = await handleRequest(new Request("https://example.test/health"));
  assert.deepEqual(await health.json(), {
    ok: true,
    service: "tsun-oss-telemetry",
    version: "beta",
  });

  const bad = await handleRequest(new Request("https://example.test/u/bad%20name.svg"));
  assert.equal(bad.status, 400);
  assert.match(bad.headers.get("content-type"), /image\/svg\+xml/);
});

test("handler renders an SVG through the shared cache", async () => {
  clearCacheForTests();
  const originalFetch = globalThis.fetch;
  globalThis.fetch = fakeFetch;
  try {
    const response = await handleRequest(
      new Request("https://example.test/u/octocat.svg?theme=light&exclude=acme"),
      {},
    );
    assert.equal(response.status, 200);
    assert.match(response.headers.get("cache-control"), /s-maxage=86400/);
    const body = await response.text();
    assert.match(body, /@octocat/);

    const etag = response.headers.get("etag");
    const cached = await handleRequest(
      new Request("https://example.test/u/octocat.svg?theme=light&exclude=acme", {
        headers: { "if-none-match": etag },
      }),
      {},
    );
    assert.equal(cached.status, 304);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("auth encryption round-trips and rejects tampering", async () => {
  const blob = await encryptJson("test-secret", { login: "octocat", token: "ghp_test" });
  assert.deepEqual(await decryptJson("test-secret", blob), {
    login: "octocat",
    token: "ghp_test",
  });
  await assert.rejects(() => decryptJson("other-secret", blob));
});

test("token login sets a session and private links render complete data", async () => {
  clearCacheForTests();
  const env = { SESSION_SECRET: "test-secret" };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (url, options) => {
    if (String(url) === "https://api.github.com/user") {
      assert.equal(options.headers.Authorization, "Bearer ghp_test");
      return Promise.resolve(
        Response.json(
          { login: "octocat" },
          { headers: { "x-oauth-scopes": "read:user, repo, read:org" } },
        ),
      );
    }
    return fakeFetch(url);
  };
  try {
    const form = new FormData();
    form.set("token", "ghp_test");
    const login = await handleRequest(
      new Request("https://example.test/auth/token", { method: "POST", body: form }),
      env,
    );
    assert.equal(login.status, 302);
    assert.match(login.headers.get("set-cookie"), /tsun_session=/);
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const home = await handleRequest(
      new Request("https://example.test/", { headers: { cookie } }),
      env,
    );
    const generator = await home.text();
    assert.match(generator, /Complete-data snippet/);
    assert.match(generator, /\/p\//);

    const blob = await encryptJson(env.SESSION_SECRET, { login: "octocat", token: "ghp_test" });
    const svg = await handleRequest(new Request(`https://example.test/p/${blob}.svg`), env);
    assert.equal(svg.status, 200);
    assert.match(await svg.text(), /@octocat/);

    const bad = await handleRequest(new Request("https://example.test/p/not-a-blob.svg"), env);
    assert.equal(bad.status, 404);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("login page escapes attacker-controlled error markup", async () => {
  const res = await handleRequest(
    new Request("https://example.test/?error=" + encodeURIComponent('<script>alert(1)</script>')),
    {},
  );
  const html = await res.text();
  assert.equal(html.includes("<script>alert(1)</script>"), false);
  assert.match(html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
});

test("search partitions past the 1000-result window", async () => {
  clearCacheForTests();
  const prs = Array.from({ length: 1500 }, (_, i) => ({
    created: new Date(Date.UTC(2020, 0, 1) + i * 86400000).toISOString().slice(0, 10),
    id: i,
    repository_url: `https://api.github.com/repos/owner${i}/repo${i}`,
  }));
  const fake = (url) => {
    const parsed = new URL(url);
    if (parsed.pathname === "/search/issues") {
      const q = parsed.searchParams.get("q");
      if (!q.includes("is:merged")) {
        return Promise.resolve(Response.json({ total_count: 0, items: [] }));
      }
      const range = q.match(/created:>=(\d{4}-\d{2}-\d{2})/);
      const matching = range ? prs.filter((pr) => pr.created >= range[1]) : prs;
      const page = Number(parsed.searchParams.get("page"));
      return Promise.resolve(
        Response.json({
          total_count: matching.length,
          items: matching
            .slice((page - 1) * 100, page * 100)
            .map((pr) => ({ ...pr, created_at: `${pr.created}T00:00:00Z` })),
        }),
      );
    }
    if (parsed.pathname.startsWith("/repos/")) {
      return Promise.resolve(Response.json({ stargazers_count: 1 }));
    }
    return Promise.resolve(new Response("not found", { status: 404 }));
  };
  const counts = await fetchCounts("octocat", ["octocat"], {
    fetchImpl: fake,
    token: "ghp_test",
  });
  assert.equal(counts.merged, 1500);
  assert.equal(counts.projects, 1500);
  assert.equal(counts.stars, 1500);
});

test("star lookups use bounded concurrency and public search is public-only", async () => {
  clearCacheForTests();
  let active = 0;
  let maxActive = 0;
  const queries = [];
  const fake = async (url) => {
    const parsed = new URL(url);
    if (parsed.pathname === "/search/issues") {
      queries.push(parsed.searchParams.get("q"));
      const merged = parsed.searchParams.get("q").includes("is:merged");
      const items = merged
        ? Array.from({ length: 40 }, (_, i) => ({
            repository_url: `https://api.github.com/repos/o${i}/r${i}`,
          }))
        : [];
      return Response.json({ total_count: items.length, items });
    }
    active += 1;
    maxActive = Math.max(maxActive, active);
    await new Promise((resolve) => setTimeout(resolve, 5));
    active -= 1;
    return Response.json({ stargazers_count: 2 });
  };
  const counts = await fetchCounts("octocat", ["octocat"], {
    fetchImpl: fake,
    publicOnly: true,
  });
  assert.equal(counts.stars, 80);
  assert.ok(maxActive <= 5, `maxActive=${maxActive}`);
  assert.ok(maxActive > 1, "lookups should still run in parallel");
  assert.ok(queries.every((q) => q.includes("is:public")));
});

test("public cache-miss throttle protects the shared search budget", async () => {
  clearCacheForTests();
  let searches = 0;
  const fake = (url) => {
    if (new URL(url).pathname === "/search/issues") searches += 1;
    return Promise.resolve(Response.json({ total_count: 0, items: [] }));
  };
  for (let i = 0; i < 5; i += 1) {
    await getCounts(`user${i}`, [`user${i}`], {
      fetchImpl: fake,
      publicOnly: true,
      throttle: true,
    });
  }
  await assert.rejects(
    () =>
      getCounts("user6", ["user6"], {
        fetchImpl: fake,
        publicOnly: true,
        throttle: true,
      }),
    (error) => error.status === 429,
  );
  assert.equal(searches, 10);
  assert.ok(cacheSizesForTests().counts <= 500);
});

test("token without repo scope gets no complete-data link", async () => {
  clearCacheForTests();
  const env = { SESSION_SECRET: "test-secret" };
  const originalFetch = globalThis.fetch;
  globalThis.fetch = (url) => {
    if (String(url) === "https://api.github.com/user") {
      return Promise.resolve(
        Response.json(
          { login: "octocat" },
          { headers: { "x-oauth-scopes": "read:user" } },
        ),
      );
    }
    return fakeFetch(url);
  };
  try {
    const form = new FormData();
    form.set("token", "ghp_public_only");
    const login = await handleRequest(
      new Request("https://example.test/auth/token", { method: "POST", body: form }),
      env,
    );
    const cookie = login.headers.get("set-cookie").split(";")[0];
    const home = await handleRequest(
      new Request("https://example.test/", { headers: { cookie } }),
      env,
    );
    const html = await home.text();
    assert.match(html, /Complete-data link unavailable/);
    assert.equal(html.includes('id="snippet"'), false);
    assert.match(html, /id="public-snippet"/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("private link: transient serves cache, expired/lost-scope falls back to public card", async () => {
  clearCacheForTests();
  const env = { SESSION_SECRET: "test-secret" };
  const originalFetch = globalThis.fetch;
  let userResponse = () =>
    Response.json(
      { login: "octocat" },
      { headers: { "x-oauth-scopes": "read:user, repo, read:org" } },
    );
  globalThis.fetch = (url) =>
    String(url) === "https://api.github.com/user"
      ? Promise.resolve(userResponse())
      : fakeFetch(url);
  try {
    const blob = await encryptJson(env.SESSION_SECRET, {
      login: "octocat",
      token: "ghp_test",
    });
    const ok = await handleRequest(new Request(`https://example.test/p/${blob}.svg`), env);
    assert.equal(ok.status, 200);
    assert.match(ok.headers.get("cache-control"), /max-age=3600/);

    userResponse = () => new Response("upstream down", { status: 503 });
    const cached = await handleRequest(
      new Request(`https://example.test/p/${blob}.svg`),
      env,
    );
    assert.equal(cached.status, 200);
    assert.match(await cached.text(), /@octocat/);

    userResponse = () =>
      Response.json(
        { login: "octocat" },
        { headers: { "x-oauth-scopes": "read:user" } },
      );
    const incomplete = await handleRequest(
      new Request(`https://example.test/p/${blob}.svg`),
      env,
    );
    // Lost scope: public-data fallback card, never a broken image.
    assert.equal(incomplete.status, 200);
    assert.match(await incomplete.text(), /@octocat/);

    // Definitive rejection invalidated the fallback: a later transient
    // identity failure must not serve the cached private counts again.
    userResponse = () => new Response("upstream down", { status: 503 });
    const afterRejection = await handleRequest(
      new Request(`https://example.test/p/${blob}.svg`),
      env,
    );
    assert.equal(afterRejection.status, 502);

    // Expired/revoked token (401): public fallback, not an error image.
    userResponse = () => new Response("bad credentials", { status: 401 });
    const expired = await handleRequest(
      new Request(`https://example.test/p/${blob}.svg`),
      env,
    );
    assert.equal(expired.status, 200);
    const expiredSvg = await expired.text();
    assert.match(expiredSvg, /@octocat/);
    assert.doesNotMatch(expiredSvg, /revoked or invalid/);
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test("private cache misses are throttled per token", async () => {
  clearCacheForTests();
  const fake = () =>
    Promise.resolve(Response.json({ total_count: 0, items: [] }));
  for (let i = 0; i < 12; i += 1) {
    await getCounts("octocat", ["octocat", `org${i}`], {
      fetchImpl: fake,
      token: "ghp_test",
      throttle: "private",
    });
  }
  // A different token has its own budget: its cache miss still works.
  await getCounts("octocat", ["octocat", "org13"], {
    fetchImpl: fake,
    token: "ghp_other",
    throttle: "private",
  });
  await assert.rejects(
    () =>
      getCounts("octocat", ["octocat", "org14"], {
        fetchImpl: fake,
        token: "ghp_test",
        throttle: "private",
      }),
    (error) => error.status === 429,
  );
});

test("search partitions a two-day leaf past 1000 results", async () => {
  clearCacheForTests();
  const prs = Array.from({ length: 1500 }, (_, i) => ({
    created: i < 750 ? "2024-01-01" : "2024-01-02",
    id: i,
    repository_url: `https://api.github.com/repos/owner${i}/repo${i}`,
  }));
  const fake = (url) => {
    const parsed = new URL(url);
    if (parsed.pathname === "/search/issues") {
      const q = parsed.searchParams.get("q");
      if (!q.includes("is:merged")) {
        return Promise.resolve(Response.json({ total_count: 0, items: [] }));
      }
      const range = q.match(/created:>=(\d{4}-\d{2}-\d{2})/);
      const matching = range ? prs.filter((pr) => pr.created >= range[1]) : prs;
      const page = Number(parsed.searchParams.get("page"));
      return Promise.resolve(
        Response.json({
          total_count: matching.length,
          items: matching
            .slice((page - 1) * 100, page * 100)
            .map((pr) => ({ ...pr, created_at: `${pr.created}T00:00:00Z` })),
        }),
      );
    }
    return Promise.resolve(Response.json({ stargazers_count: 1 }));
  };
  const counts = await fetchCounts("octocat", ["octocat"], {
    fetchImpl: fake,
    token: "ghp_test",
  });
  assert.equal(counts.merged, 1500);
  assert.equal(counts.projects, 1500);
});

function searchFake(prs, counter = { searches: 0 }) {
  return (url) => {
    const parsed = new URL(url);
    if (parsed.pathname === "/search/issues") {
      counter.searches += 1;
      const q = parsed.searchParams.get("q");
      if (!q.includes("is:merged")) {
        return Promise.resolve(Response.json({ total_count: 0, items: [] }));
      }
      const range = q.match(/created:>=(\d{4}-\d{2}-\d{2})/);
      const matching = range ? prs.filter((pr) => pr.created >= range[1]) : prs;
      const page = Number(parsed.searchParams.get("page"));
      return Promise.resolve(
        Response.json({
          total_count: matching.length,
          items: matching
            .slice((page - 1) * 100, page * 100)
            .map((pr) => ({ ...pr, created_at: `${pr.created}T00:00:00Z` })),
        }),
      );
    }
    return Promise.resolve(Response.json({ stargazers_count: 1 }));
  };
}

test("saturated cursor day still counts later dates", async () => {
  clearCacheForTests();
  const prs = [
    ...Array.from({ length: 1000 }, (_, i) => ({
      created: "2020-01-01",
      id: i,
      repository_url: `https://api.github.com/repos/owner${i}/repo${i}`,
    })),
    {
      created: "2024-01-01",
      id: 1000,
      repository_url: "https://api.github.com/repos/later/repo",
    },
  ];
  const counts = await fetchCounts("octocat", ["octocat"], {
    fetchImpl: searchFake(prs),
    token: "ghp_test",
  });
  assert.equal(counts.merged, 1001);
  assert.equal(counts.projects, 1001);
});

test("search progress resumes across budget windows", async () => {
  clearCacheForTests();
  const prs = Array.from({ length: 3000 }, (_, i) => ({
    created: new Date(Date.UTC(2020, 0, 1) + i * 86400000)
      .toISOString()
      .slice(0, 10),
    id: i,
    repository_url: `https://api.github.com/repos/owner${i}/repo${i}`,
  }));
  const counter = { searches: 0 };
  const fake = searchFake(prs, counter);
  // 31 searches needed, budget is 30/min: first attempt runs out.
  await assert.rejects(
    () => fetchCounts("octocat", ["octocat"], { fetchImpl: fake, token: "ghp_test" }),
    (error) => error.status === 429,
  );
  const firstSearches = counter.searches;
  resetSearchBudgetForTests(); // next budget window
  const counts = await fetchCounts("octocat", ["octocat"], {
    fetchImpl: fake,
    token: "ghp_test",
  });
  assert.equal(counts.merged, 3000);
  assert.equal(counts.projects, 3000);
  assert.ok(
    counter.searches - firstSearches < 10,
    `resume used ${counter.searches - firstSearches} searches, expected only the remainder`,
  );
});

test("generator page keeps snippet labels, focus and theme state accessible", async () => {
  const { renderPage, renderLogin } = await import("../lib/page.mjs");
  const page = renderPage({ login: "a".repeat(39), privateBlob: "blob", complete: true });
  assert.match(page, /class="visually-hidden">Complete-data snippet/);
  assert.match(page, /aria-label="Copy complete-data snippet"/);
  assert.match(page, /aria-label="Copy public-data snippet"/);
  assert.match(page, /id="dark" class="active" aria-pressed="true"/);
  assert.match(page, /Link cache: <strong>1h \(private\)<\/strong>/);
  assert.doesNotMatch(page, /display:none/);
  assert.doesNotMatch(page, /24h at every layer/);
  const login = renderLogin({ oauthReady: true, sessionReady: true });
  assert.doesNotMatch(login, /Always current, never stale/);
});

test("every style renders dark/light with metrics and optional top repos", async () => {
  const { STYLES } = await import("../lib/telemetry.mjs");
  assert.ok(STYLES.length >= 11, `expected 10+ styles, got ${STYLES.length}`);
  const counts = {
    username: "octocat",
    merged: 24,
    stars: 2612,
    projects: 13,
    open: 10,
    topRepos: [
      { name: "bitcookies/winrar-keygen", stars: 2526, prs: 2 },
      { name: "ncholis/muse-workspace", stars: 71, prs: 1 },
      { name: "acme/widgets", stars: 42, prs: 3 },
      { name: "other/tools", stars: 7, prs: 1 },
    ],
  };
  for (const style of STYLES) {
    for (const theme of ["dark", "light"]) {
      const svg = renderSvg(counts, theme, style, false);
      assert.match(svg, /@octocat/, `${style}/${theme} username`);
      assert.match(svg, /24/, `${style}/${theme} merged`);
      assert.equal(svg.includes("{{"), false, `${style}/${theme} placeholders`);
      assert.equal(svg.includes("TOP COLLABORATIONS"), false, `${style}/${theme} top off by default`);
      const withTop = renderSvg(counts, theme, style, true);
      assert.match(withTop, /TOP COLLABORATIONS/, `${style}/${theme} top strip`);
      assert.match(withTop, /bitcookies\/winrar-keygen/, `${style}/${theme} top repo`);
      assert.match(withTop, /height="404"/, `${style}/${theme} taller with top`);
    }
  }
  // Unknown style falls back to mecha, never breaks the image.
  assert.match(renderSvg(counts, "dark", "nope"), /Open Source Impact/);
});

test("animated styles move, straight styles stay static, anim=0 stops motion", async () => {
  const { ANIMATED_STYLES } = await import("../lib/styles.mjs");
  const counts = { username: "octocat", merged: 1, stars: 2, projects: 3, open: 4, topRepos: [] };
  for (const style of ANIMATED_STYLES) {
    assert.match(renderSvg(counts, "dark", style, false, true), /<animate/, `${style} animated`);
    assert.doesNotMatch(renderSvg(counts, "dark", style, false, false), /<animate/, `${style} anim=0`);
  }
  for (const style of ["minimal", "brutal", "editorial", "ledger", "mono"]) {
    assert.doesNotMatch(renderSvg(counts, "dark", style, false, true), /<animate/, `${style} straight`);
  }
});
