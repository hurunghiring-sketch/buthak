import { createServer } from "node:http";
import { DatabaseSync } from "node:sqlite";
import { randomBytes } from "node:crypto";
import { readFileSync, mkdirSync, writeFileSync, existsSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { join, extname } from "node:path";
import { homedir } from "node:os";
import { Readable } from "node:stream";
import { api } from "./api.mjs";
import { publicFiles } from "./public-files.mjs";

const types = {
  ".html":"text/html; charset=utf-8", ".js":"text/javascript; charset=utf-8", ".css":"text/css; charset=utf-8",
  ".geojson":"application/geo+json", ".json":"application/json", ".csv":"text/csv", ".pdf":"application/pdf",
  ".svg":"image/svg+xml", ".png":"image/png", ".webp":"image/webp", ".jpg":"image/jpeg"
};

export function createApp(filename, key) {
  const storage = new DatabaseSync(filename);
  storage.exec(readFileSync(new URL("./schema.sql",import.meta.url),"utf8"));
  const db = {
    get:(sql,...args) => storage.prepare(sql).get(...args),
    all:(sql,...args) => storage.prepare(sql).all(...args),
    run:(sql,...args) => storage.prepare(sql).run(...args).changes
  };
  const server = createServer(async (req,res) => {
    try {
      if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "")) {
        res.writeHead(403).end(); return;
      }
      const url = new URL(req.url,"http://" + req.headers.host);
      if (url.pathname.startsWith("/api/pendakian/")) {
        const init = {method:req.method, headers:req.headers};
        if (!["GET","HEAD"].includes(req.method)) Object.assign(init,{body:Readable.toWeb(req), duplex:"half"});
        const response = await api(new Request(url,init),db,key);
        // The file: home page may test availability, but cannot read or submit registrations.
        if (req.method === "GET" && url.pathname === "/api/pendakian/ready" && req.headers.origin === "null") {
          response.headers.set("Access-Control-Allow-Origin","null");
        }
        res.writeHead(response.status,Object.fromEntries(response.headers));
        res.end(Buffer.from(await response.arrayBuffer()));
        return;
      }
      const file = url.pathname.slice(1) || "index.html";
      const type = types[extname(file)];
      if (!["GET","HEAD"].includes(req.method) || !type || !publicFiles.has(file)) {
        res.writeHead(404).end(); return;
      }
      const body = await readFile(new URL("../" + file,import.meta.url));
      res.writeHead(200,{"Content-Type":type,"Cache-Control":"no-cache","X-Content-Type-Options":"nosniff"});
      res.end(body);
    } catch (e) {
      if (!res.headersSent) res.writeHead(e.code === "ENOENT" ? 404 : 500);
      res.end();
    }
  });
  server.on("close", () => storage.close());
  return server;
}

if (import.meta.main) {
  const dir = join(process.env.LOCALAPPDATA || join(homedir(),".local","share"),"RuangPeta");
  mkdirSync(dir,{ recursive:true, mode:0o700 });
  const keyFile = join(dir,"kunci-pengelola.txt");
  if (!process.env.RUANG_ADMIN_KEY && !existsSync(keyFile)) {
    writeFileSync(keyFile,randomBytes(32).toString("hex"), {flag:"wx",mode:0o600});
  }
  const key = process.env.RUANG_ADMIN_KEY || readFileSync(keyFile,"utf8").trim();
  if (key.length < 24) throw Error("Gunakan kunci pengelola minimal 24 karakter.");
  const port = Number(process.env.PORT || 8787);
  createApp(join(dir,"pendakian.sqlite"),key).listen(port,"127.0.0.1", () => {
    console.log("Ruang Peta berjalan di http://127.0.0.1:" + port);
    if (!process.env.RUANG_ADMIN_KEY) console.log("Berkas kunci pengelola di " + keyFile);
  });
}
