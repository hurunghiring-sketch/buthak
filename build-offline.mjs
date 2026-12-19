import { readFile, writeFile } from "node:fs/promises";
import { gzipSync } from "node:zlib";
import { buildProfile } from "./scripts/profile.mjs";

const read = async file => JSON.parse(await readFile(new URL(file,import.meta.url),"utf8"));
const write = (file,body) => writeFile(new URL(file,import.meta.url),body+"\n");
const { posts,curve,segments } = buildProfile(
  await read("jalur_buthak_aktual.geojson"),
  await read("waypoint_buthak_aktual.geojson"),
  await read("buthak_kucur_hirarc_template.geojson")
);
const header = "// Dihasilkan oleh node build-offline.mjs\n";
await write("assets/acuan.js",header+"window.buthakPosts = "+JSON.stringify(posts,null,2)+";");
await write("assets/kurva.js",header+"window.buthakCurve = "+JSON.stringify(curve)+";");
await write("segmen-buthak-osm.geojson",JSON.stringify(segments));

// Browsers block fetch() for file URLs. Store the same map data for double-click use.
const data = { "segmen-buthak-osm.geojson":segments };
for (const file of [
  "jalur_lain_buthak.geojson","buthak_3d_landcover.json","buthak_offline_basemap.json"
]) data[file] = await read(file);
const contents = gzipSync(JSON.stringify(data),{level:9}).toString("base64");
await write("assets/data-lokal.js",header+"window.buthakGzip = "+JSON.stringify(contents)+";");
