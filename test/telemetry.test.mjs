import assert from "node:assert/strict";
import test from "node:test";

import { decryptJson, encryptJson, sessionCookie } from "../lib/auth.mjs";
import { handleRequest } from "../lib/handler.mjs";
import {
  clearCacheForTests,
  fetchCounts,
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
  });
  const gated = await handleRequest(
    new Request("https://example.test/", { headers: { cookie: cookie.split(";")[0] } }),
    env,
  );
  const generator = await gated.text();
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
      return Promise.resolve(Response.json({ login: "octocat" }));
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
