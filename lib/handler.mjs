import {
  OAUTH_SCOPES,
  clearSessionCookie,
  decryptJson,
  encryptJson,
  githubUser,
  parseCookies,
  readSession,
  sessionCookie,
} from "./auth.mjs";
import { renderLogin, renderPage } from "./page.mjs";
import { errorSvg, getCounts, isValidUsername, parseExclude, renderSvg } from "./telemetry.mjs";

function etagFor(body) {
  let hash = 5381;
  for (let i = 0; i < body.length; i += 1) {
    hash = ((hash << 5) + hash + body.charCodeAt(i)) >>> 0;
  }
  return `"${hash.toString(16)}"`;
}

function svgResponse(request, body, status = 200, cacheable = true) {
  const etag = etagFor(body);
  const headers = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    // 24h everywhere: GitHub Camo, the CDN and browsers revalidate about
    // once a day, so READMEs refresh daily without burning rate limit.
    // stale-while-revalidate keeps the old SVG up if GitHub is slow/down.
    "Cache-Control": cacheable
      ? "public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400"
      : "no-store",
    ...(cacheable
      ? {
          "CDN-Cache-Control":
            "public, s-maxage=86400, stale-while-revalidate=86400",
          "Netlify-CDN-Cache-Control":
            "public, s-maxage=86400, stale-while-revalidate=86400",
        }
      : {}),
    ETag: etag,
    "Access-Control-Allow-Origin": "*",
  };
  if (cacheable && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(request.method === "HEAD" ? null : body, { status, headers });
}

function htmlResponse(request, body, headers = {}) {
  return new Response(request.method === "HEAD" ? null : body, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
      "Cache-Control": "no-store",
      ...headers,
    },
  });
}

function redirect(location, headers = {}) {
  return new Response(null, { status: 302, headers: { Location: location, ...headers } });
}

async function countsSvg(request, url, username, token) {
  const theme = url.searchParams.get("theme") === "light" ? "light" : "dark";
  const exclude = parseExclude(url.searchParams.get("exclude"), username);
  try {
    const counts = await getCounts(username, exclude, { token });
    return svgResponse(request, renderSvg(counts, theme));
  } catch (error) {
    if (error.status === 422) {
      return svgResponse(request, errorSvg("GitHub user not found"), 404, false);
    }
    const message =
      error.status === 403 || error.status === 429
        ? "GitHub rate limit — try again soon"
        : "Could not load GitHub data";
    return svgResponse(request, errorSvg(message), 502, false);
  }
}

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);
  // Behind a proxy (e.g. Vercel domain -> Cloudflare Worker) the public
  // origin is in x-forwarded-host; OAuth redirect URIs must use it.
  const forwardedHost = request.headers.get("x-forwarded-host");
  const origin = forwardedHost
    ? `${request.headers.get("x-forwarded-proto") || "https"}://${forwardedHost}`
    : url.origin;
  // Vercel rewrites pass the original route as ?path= (see vercel.json).
  const pathname = url.searchParams.get("path") || url.pathname;
  const secret = env.SESSION_SECRET || "";
  const oauthReady = Boolean(env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET && secret);

  if (pathname === "/health" || url.searchParams.has("health")) {
    return Response.json({ ok: true, service: "tsun-oss-telemetry", version: "beta" });
  }

  // --- Login gate: the website itself needs a GitHub login or a token. ---
  if (pathname === "/" || pathname === "/index.html") {
    if (request.method !== "GET" && request.method !== "HEAD") {
      return new Response("Method not allowed", { status: 405 });
    }
    const session = await readSession(request, secret);
    if (!session) {
      return htmlResponse(
        request,
        renderLogin({
          error: url.searchParams.get("error") || "",
          oauthReady,
          sessionReady: Boolean(secret),
        }),
      );
    }
    const privateBlob = await encryptJson(secret, {
      login: session.login,
      token: session.token,
    });
    return htmlResponse(request, renderPage({ login: session.login, privateBlob }));
  }

  if (pathname === "/auth/github") {
    if (!oauthReady) return redirect("/?error=GitHub+login+is+not+configured+on+this+server+yet");
    const state = crypto.randomUUID();
    const authorize = new URL("https://github.com/login/oauth/authorize");
    authorize.searchParams.set("client_id", env.GITHUB_CLIENT_ID);
    authorize.searchParams.set("redirect_uri", `${origin}/auth/callback`);
    authorize.searchParams.set("scope", OAUTH_SCOPES);
    authorize.searchParams.set("state", state);
    return redirect(authorize.toString(), {
      "Set-Cookie": `tsun_oauth_state=${state}; Path=/; HttpOnly; Secure; SameSite=Lax; Max-Age=600`,
    });
  }

  if (pathname === "/auth/callback") {
    const code = url.searchParams.get("code") || "";
    const state = url.searchParams.get("state") || "";
    if (!oauthReady || !code || state !== parseCookies(request).tsun_oauth_state) {
      return redirect("/?error=GitHub+login+failed.+Try+again.");
    }
    const exchange = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        code,
        redirect_uri: `${origin}/auth/callback`,
      }),
    });
    const data = await exchange.json().catch(() => ({}));
    const login = data.access_token ? await githubUser(data.access_token) : null;
    if (!login) return redirect("/?error=GitHub+login+failed.+Try+again.");
    return redirect("/", {
      "Set-Cookie": await sessionCookie(secret, {
        login,
        token: data.access_token,
        via: "oauth",
      }),
    });
  }

  if (pathname === "/auth/token") {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    if (!secret) return redirect("/?error=Token+login+is+not+configured+on+this+server+yet");
    const form = await request.formData().catch(() => null);
    const token = String(form?.get("token") || "").trim();
    const login = token ? await githubUser(token) : null;
    if (!login) return redirect("/?error=That+token+did+not+work.+Check+it+and+try+again.");
    return redirect("/", {
      "Set-Cookie": await sessionCookie(secret, { login, token, via: "token" }),
    });
  }

  if (pathname === "/auth/logout") {
    return redirect("/", { "Set-Cookie": clearSessionCookie() });
  }

  // --- SVG links stay public: GitHub's README image proxy cannot log in. ---
  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  const privateMatch = pathname.match(/^\/p\/([A-Za-z0-9_-]+)\.svg$/);
  if (privateMatch) {
    if (!secret) return svgResponse(request, errorSvg("Private links not configured"), 503, false);
    let payload;
    try {
      payload = await decryptJson(secret, privateMatch[1]);
    } catch {
      return svgResponse(request, errorSvg("Invalid private link"), 404, false);
    }
    if (!isValidUsername(payload.login) || !payload.token) {
      return svgResponse(request, errorSvg("Invalid private link"), 404, false);
    }
    return countsSvg(request, url, payload.login, payload.token);
  }

  const match = pathname.match(/^\/u\/([^/]+)\.svg$/);
  const username = match
    ? decodeURIComponent(match[1])
    : url.searchParams.get("username") || "";

  if (!match && pathname !== "/api/svg") {
    return new Response("Not found", { status: 404 });
  }
  if (!isValidUsername(username)) {
    return svgResponse(request, errorSvg("Enter a valid GitHub username"), 400, false);
  }
  return countsSvg(request, url, username, env.GITHUB_TOKEN || env.GH_PAT || "");
}
