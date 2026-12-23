import { mkdir, writeFile } from "node:fs/promises";

// No static homepage: "/" is login-gated and rendered by the function /
// Worker on every platform, so the build only prepares the publish folder.
await mkdir(new URL("../public/", import.meta.url), { recursive: true });
await writeFile(new URL("../public/.gitkeep", import.meta.url), "");
console.log("public/ prepared (homepage is served by the function)");
