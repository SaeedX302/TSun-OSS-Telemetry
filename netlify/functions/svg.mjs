import { handleRequest } from "../../lib/handler.mjs";

// Netlify Functions 2.0: config.path gives this function its public route.
export default async (request) => {
  const env = {
    GITHUB_TOKEN: globalThis.Netlify?.env?.get("GITHUB_TOKEN") || process.env.GITHUB_TOKEN || "",
    GH_PAT: globalThis.Netlify?.env?.get("GH_PAT") || process.env.GH_PAT || "",
  };
  return handleRequest(request, env);
};

export const config = {
  path: "/u/:username.svg",
  method: ["GET", "HEAD"],
};
