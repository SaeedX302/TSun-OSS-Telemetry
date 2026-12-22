import { mkdir, writeFile } from "node:fs/promises";
import { PAGE_HTML } from "../lib/page.mjs";

// Static homepage for Vercel / Netlify, generated from the same source the
// Cloudflare Worker serves, so the page never drifts between platforms.
await mkdir(new URL("../public/", import.meta.url), { recursive: true });
await writeFile(new URL("../public/index.html", import.meta.url), PAGE_HTML);
console.log("public/index.html written");
