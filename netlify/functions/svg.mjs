import { handleRequest } from "../../lib/handler.mjs";

const KEYS = [
  "GITHUB_TOKEN",
  "GH_PAT",
  "GITHUB_CLIENT_ID",
  "GITHUB_CLIENT_SECRET",
  "SESSION_SECRET",
];

// Netlify Functions 2.0: config.path gives this function its public routes.
export default async (request) => {
  const env = {};
  for (const key of KEYS) {
    env[key] = globalThis.Netlify?.env?.get(key) || process.env[key] || "";
  }
  return handleRequest(request, env);
};

export const config = {
  path: ["/", "/health", "/auth/*", "/u/:username.svg", "/p/:blob.svg"],
};
