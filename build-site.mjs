import { cp, mkdir, readdir, rm, writeFile } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/client", { recursive: true });
await mkdir("dist/.openai", { recursive: true });
for (const entry of await readdir(".", { withFileTypes: true })) {
  if ([".git", "dist", "node_modules"].includes(entry.name)) continue;
  await cp(entry.name, `dist/client/${entry.name}`, { recursive: true });
}
await writeFile("dist/server/index.js", `export default { async fetch(request, env) { return env.ASSETS.fetch(request); } };\n`);
await writeFile("dist/.openai/hosting.json", JSON.stringify({ static: true }, null, 2));
