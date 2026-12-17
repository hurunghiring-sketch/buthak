import { cp, mkdir, rm } from "node:fs/promises";

await rm("dist", { recursive: true, force: true });
await mkdir("dist/server", { recursive: true });
await mkdir("dist/client", { recursive: true });
await cp(".", "dist/client", {
  recursive: true,
  filter: (source) => !/[\\/]dist([\\/]|$)/.test(source) && !/[\\/]node_modules([\\/]|$)/.test(source) && !/[\\/]\.git([\\/]|$)/.test(source)
});
await import("node:fs/promises").then(({ writeFile }) => writeFile("dist/server/index.js", `export default { async fetch(request, env) { return env.ASSETS.fetch(request); } };\n`));
