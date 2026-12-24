// Login sessions and private SVG links.
//
// A user's GitHub token is never stored in a database and never sent in
// plain text: it lives only inside AES-GCM ciphertext (the session cookie
// and the private /p/<blob>.svg link), keyed by the server's SESSION_SECRET.
// Anyone holding a private link can see the counts it renders, nothing else.

export const OAUTH_SCOPES = "read:user repo read:org";
// read:user  -> who is logging in
// repo       -> complete data: PRs in private repos too (public_repo would
//               cover public data only)
// read:org   -> PRs in private organisation repos the user can access

const encoder = new TextEncoder();
const decoder = new TextDecoder();

function toBase64Url(bytes) {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

function fromBase64Url(value) {
  const padded = value.replaceAll("-", "+").replaceAll("_", "/").padEnd(
    Math.ceil(value.length / 4) * 4,
    "=",
  );
  const binary = atob(padded);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

async function keyFor(secret) {
  const digest = await crypto.subtle.digest("SHA-256", encoder.encode(secret));
  return crypto.subtle.importKey("raw", digest, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptJson(secret, value) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const cipher = await crypto.subtle.encrypt(
    { name: "AES-GCM", iv },
    await keyFor(secret),
    encoder.encode(JSON.stringify(value)),
  );
  const packed = new Uint8Array(iv.length + cipher.byteLength);
  packed.set(iv);
  packed.set(new Uint8Array(cipher), iv.length);
  return toBase64Url(packed);
}

export async function decryptJson(secret, blob) {
  const packed = fromBase64Url(blob);
  const plain = await crypto.subtle.decrypt(
    { name: "AES-GCM", iv: packed.slice(0, 12) },
    await keyFor(secret),
    packed.slice(12),
  );
  return JSON.parse(decoder.decode(plain));
}

export function parseCookies(request) {
  const cookies = {};
  for (const part of (request.headers.get("cookie") || "").split(";")) {
    const index = part.indexOf("=");
    if (index > 0) cookies[part.slice(0, index).trim()] = part.slice(index + 1).trim();
  }
  return cookies;
}

const COOKIE_ATTRS = "Path=/; HttpOnly; Secure; SameSite=Lax";

export async function sessionCookie(secret, session) {
  const value = await encryptJson(secret, {
    ...session,
    exp: Date.now() + 30 * 24 * 60 * 60 * 1000,
  });
  return `tsun_session=${value}; ${COOKIE_ATTRS}; Max-Age=${30 * 24 * 60 * 60}`;
}

export async function readSession(request, secret) {
  if (!secret) return null;
  const value = parseCookies(request).tsun_session;
  if (!value) return null;
  try {
    const session = await decryptJson(secret, value);
    if (!session.login || !session.token || session.exp < Date.now()) return null;
    return session;
  } catch {
    return null;
  }
}

export function clearSessionCookie() {
  return `tsun_session=; ${COOKIE_ATTRS}; Max-Age=0`;
}

export function hasCompleteAccess(scopes) {
  return Array.isArray(scopes) && scopes.includes("repo");
}

// Identity plus the credential's classic OAuth scopes (x-oauth-scopes).
// Fine-grained tokens report no scopes header, so their private access
// cannot be verified here and `complete` stays false for them.
// Returns null only for a definitively invalid/revoked credential (401).
// Transient failures (5xx, rate limit, network) throw with .status so
// callers can serve cached data instead of reporting a revocation.
export async function githubIdentity(token, fetchImpl = fetch) {
  let response;
  try {
    response = await fetchImpl("https://api.github.com/user", {
      headers: {
        Accept: "application/vnd.github+json",
      Authorization: `Bearer ${token}`,
        "User-Agent": "tsun-oss-telemetry-beta",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    });
  } catch (cause) {
    const error = new Error("GitHub identity check failed");
    error.status = 502;
    error.cause = cause;
    throw error;
  }
  if (response.status === 401) return null;
  if (!response.ok) {
    const error = new Error(`GitHub identity check ${response.status}`);
    error.status = response.status;
    throw error;
  }
  const user = await response.json();
  if (!user.login) return null;
  const scopes = (response.headers.get("x-oauth-scopes") || "")
    .split(",")
    .map((scope) => scope.trim())
    .filter(Boolean);
  return { login: user.login, scopes, complete: hasCompleteAccess(scopes) };
}

export async function githubUser(token, fetchImpl = fetch) {
  const identity = await githubIdentity(token, fetchImpl);
  return identity?.login || null;
}

// GitHub OAuth access tokens can expire (8h when the app opts into
// expiring tokens). Exchange the stored refresh token for a fresh
// access token; returns null when refresh is impossible/rejected.
export async function refreshOAuthToken(env, refreshToken, fetchImpl = fetch) {
  if (!refreshToken || !env.GITHUB_CLIENT_ID || !env.GITHUB_CLIENT_SECRET) return null;
  try {
    const response = await fetchImpl("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: { Accept: "application/json", "Content-Type": "application/json" },
      body: JSON.stringify({
        client_id: env.GITHUB_CLIENT_ID,
        client_secret: env.GITHUB_CLIENT_SECRET,
        grant_type: "refresh_token",
        refresh_token: refreshToken,
      }),
    });
    const data = await response.json().catch(() => ({}));
    return data.access_token
      ? { token: data.access_token, refresh: data.refresh_token || refreshToken }
      : null;
  } catch {
    return null;
  }
}
