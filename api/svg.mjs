import { handleRequest } from "../lib/handler.mjs";

// Vercel Web-standard function. vercel.json rewrites every route here.
export async function GET(request) {
  return handleRequest(request, process.env);
}

export async function HEAD(request) {
  return handleRequest(request, process.env);
}

export async function POST(request) {
  return handleRequest(request, process.env);
}
