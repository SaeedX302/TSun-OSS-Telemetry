import { handleRequest } from "../lib/handler.mjs";

// Cloudflare Workers entry point. Secrets arrive on env (wrangler secret put).
export default {
  async fetch(request, env) {
    return handleRequest(request, env);
  },
};
