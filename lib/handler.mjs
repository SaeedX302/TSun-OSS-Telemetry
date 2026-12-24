import {
  OAUTH_SCOPES,
  clearSessionCookie,
  decryptJson,
  encryptJson,
  githubIdentity,
  refreshOAuthToken,
  hasCompleteAccess,
  parseCookies,
  readSession,
  sessionCookie,
} from "./auth.mjs";
import { renderLogin, renderPage } from "./page.mjs";
import {
  errorSvg,
  getCounts,
  invalidateTokenCache,
  isValidStyle,
  isValidUsername,
  parseExclude,
  renderSvg,
} from "./telemetry.mjs";

function etagFor(body) {
  let hash = 5381;
  for (let i = 0; i < body.length; i += 1) {
    hash = ((hash << 5) + hash + body.charCodeAt(i)) >>> 0;
  }
  return `"${hash.toString(16)}"`;
}

// cacheable: true = public link (24h everywhere), "private" = complete-data
// link (1h, so revoking the token cuts the README image within about an
// hour while counts themselves still refresh daily), false = no-store.
function svgResponse(request, body, status = 200, cacheable = true) {
  const etag = etagFor(body);
  const cacheControl =
    cacheable === "private"
      ? "public, max-age=3600, s-maxage=3600"
      : cacheable
        ? "public, max-age=86400, s-maxage=86400, stale-while-revalidate=86400"
        : "no-store";
  const cdnControl =
    cacheable === "private"
      ? "public, s-maxage=3600"
      : "public, s-maxage=86400, stale-while-revalidate=86400";
  const headers = {
    "Content-Type": "image/svg+xml; charset=utf-8",
    "Cache-Control": cacheControl,
    ...(cacheable
      ? { "CDN-Cache-Control": cdnControl, "Netlify-CDN-Cache-Control": cdnControl }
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

async function countsSvg(request, url, username, token, options = {}) {
  const theme = url.searchParams.get("theme") === "light" ? "light" : "dark";
  const styleParam = url.searchParams.get("style") || "mecha";
  const style = isValidStyle(styleParam) ? styleParam : "mecha";
  const showTop = url.searchParams.get("top") === "1";
  const anim = url.searchParams.get("anim") !== "0";
  const exclude = parseExclude(url.searchParams.get("exclude"), username);
  try {
    const counts = await getCounts(username, exclude, { token, ...options });
    return svgResponse(
      request,
      renderSvg(counts, theme, style, showTop, anim),
      200,
      options.privateLink ? "private" : true,
    );
  } catch (error) {
    if (error.status === 422) {
      return svgResponse(request, errorSvg("GitHub user not found"), 404, false);
    }
    if (error.status === 401) {
      return svgResponse(request, errorSvg("GitHub token revoked or invalid"), 401, false);
    }
    const message =
      error.status === 403 || error.status === 429
        ? "GitHub rate limit — try again soon"
        : "Could not load GitHub data";
    return svgResponse(request, errorSvg(message), error.status === 429 ? 429 : 502, false);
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
    // Revalidate the session token: an expired OAuth token must send the
    // user back to login (or refresh silently), never show a generator
    // whose private link is already dead.
    let identity = null;
    let refreshed = null;
    try {
      identity = await githubIdentity(session.token);
    } catch {
      identity = { login: session.login, complete: session.complete === true };
    }
    if (!identity && session.refresh) {
      refreshed = await refreshOAuthToken(env, session.refresh);
      if (refreshed) {
        identity = await githubIdentity(refreshed.token).catch(() => null);
        if (identity) {
          session.token = refreshed.token;
          session.refresh = refreshed.refresh;
        }
      }
    }
    if (!identity) {
      return htmlResponse(
        request,
        renderLogin({
          error: "Your GitHub session expired. Login again to get a fresh complete-data link.",
          oauthReady,
          sessionReady: Boolean(secret),
        }),
        { "Set-Cookie": clearSessionCookie() },
      );
    }
    const complete = session.complete === true && identity.complete !== false;
    const privateBlob = complete
      ? await encryptJson(secret, {
          login: session.login,
          token: session.token,
          refresh: session.refresh || null,
        })
      : null;
    return htmlResponse(
      request,
      renderPage({ login: session.login, privateBlob, complete }),
      refreshed
        ? { "Set-Cookie": await sessionCookie(secret, session) }
        : {},
    );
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
    const identity = data.access_token
      ? await githubIdentity(data.access_token).catch(() => null)
      : null;
    if (!identity) return redirect("/?error=GitHub+login+failed.+Try+again.");
    const granted = String(data.scope || "").split(/[ ,]+/).filter(Boolean);
    return redirect("/", {
      "Set-Cookie": await sessionCookie(secret, {
        login: identity.login,
        token: data.access_token,
        refresh: data.refresh_token || null,
        via: "oauth",
        complete: hasCompleteAccess(granted) || identity.complete,
      }),
    });
  }

  if (pathname === "/auth/token") {
    if (request.method !== "POST") return new Response("Method not allowed", { status: 405 });
    if (!secret) return redirect("/?error=Token+login+is+not+configured+on+this+server+yet");
    const form = await request.formData().catch(() => null);
    const token = String(form?.get("token") || "").trim();
    const identity = token ? await githubIdentity(token).catch(() => null) : null;
    if (!identity) return redirect("/?error=That+token+did+not+work.+Check+it+and+try+again.");
    return redirect("/", {
      "Set-Cookie": await sessionCookie(secret, {
        login: identity.login,
        token,
        via: "token",
        complete: identity.complete,
      }),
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
    // Revalidate on every origin request so a revoked token (or one that
    // lost its repo scope) stops the private link at the next hourly
    // cache revalidation, not in 24h. Transient GitHub failures serve
    // cached counts only, never a false "revoked".
    let identity;
    try {
      identity = await githubIdentity(payload.token);
    } catch {
      return countsSvg(request, url, payload.login, payload.token, {
        privateLink: true,
        cacheOnly: true,
      });
    }
    let token = payload.token;
    if (!identity && payload.refresh) {
      const refreshed = await refreshOAuthToken(env, payload.refresh);
      if (refreshed) {
        identity = await githubIdentity(refreshed.token).catch(() => null);
        if (identity) token = refreshed.token;
      }
    }
    if (
      !identity ||
      identity.login.toLowerCase() !== payload.login.toLowerCase() ||
      !identity.complete
    ) {
      // Expired/revoked credential: never leave a broken image in a
      // README. Fall back to public data (1h cache) until the owner
      // logs in again and replaces the snippet with a fresh link.
      invalidateTokenCache(payload.token);
      return countsSvg(request, url, payload.login, env.GITHUB_TOKEN || env.GH_PAT || "", {
        privateLink: true,
        publicOnly: true,
      });
    }
    return countsSvg(request, url, payload.login, token, {
      privateLink: true,
      throttle: "private",
    });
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
  return countsSvg(request, url, username, env.GITHUB_TOKEN || env.GH_PAT || "", {
    publicOnly: true,
    throttle: true,
  });
}
