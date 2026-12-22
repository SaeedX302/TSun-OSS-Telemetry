import { PAGE_HTML } from "./page.mjs";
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
    "Cache-Control": cacheable
      ? "public, max-age=3600, s-maxage=21600, stale-while-revalidate=86400"
      : "no-store",
    ETag: etag,
    "Access-Control-Allow-Origin": "*",
  };
  if (cacheable && request.headers.get("if-none-match") === etag) {
    return new Response(null, { status: 304, headers });
  }
  return new Response(request.method === "HEAD" ? null : body, { status, headers });
}

export async function handleRequest(request, env = {}) {
  const url = new URL(request.url);

  if (request.method !== "GET" && request.method !== "HEAD") {
    return new Response("Method not allowed", { status: 405 });
  }

  if (url.pathname === "/" || url.pathname === "/index.html") {
    return new Response(request.method === "HEAD" ? null : PAGE_HTML, {
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "public, max-age=300",
      },
    });
  }

  if (url.pathname === "/health" || url.searchParams.has("health")) {
    return Response.json({ ok: true, service: "tsun-oss-telemetry", version: "beta" });
  }

  const match = url.pathname.match(/^\/u\/([^/]+)\.svg$/);
  const username = match
    ? decodeURIComponent(match[1])
    : url.searchParams.get("username") || "";

  if (!match && url.pathname !== "/api/svg") {
    return new Response("Not found", { status: 404 });
  }
  if (!isValidUsername(username)) {
    return svgResponse(request, errorSvg("Enter a valid GitHub username"), 400, false);
  }

  const theme = url.searchParams.get("theme") === "light" ? "light" : "dark";
  const exclude = parseExclude(url.searchParams.get("exclude"), username);
  const token = env.GITHUB_TOKEN || env.GH_PAT || "";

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
