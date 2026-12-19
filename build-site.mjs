import { cp, mkdir, rm, writeFile } from "node:fs/promises";
import "./build-offline.mjs";

import { publicFiles } from "./server/public-files.mjs";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/client", { recursive: true });
await mkdir("dist/_appgen_meta", { recursive: true });
for (const file of publicFiles) await cp(file, `dist/client/${file}`);
await cp("server/api.mjs", "dist/server/api.mjs");
await cp("server/worker.mjs", "dist/server/index.js");
await writeFile("dist/_appgen_meta/appgarden.json", JSON.stringify({}, null, 2));
