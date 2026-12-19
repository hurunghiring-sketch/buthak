"use strict";

const SHELL_CACHE = "buthak-ekspor-shell-v23";
const root = new URL("./", self.registration.scope);
const mapPage = new URL("buthak-peta-risiko.html", root);
const files = [
  "buthak-peta-risiko.html", "buthak-bg-659201940.webp", "assets/gunung.svg",
  "assets/alam.css", "assets/alam.js", "assets/acuan.js", "assets/peta.css", "assets/peta.js",
  "buthak_3d_landcover.png", "buthak_3d_landcover.json",
  "buthak_offline_basemap.png", "buthak_offline_basemap.json",
  "segmen-buthak-osm.geojson", "jalur_lain_buthak.geojson"
];
const urls = new Set(files.map(file => new URL(file, root).href));

self.addEventListener("install", event => {
  event.waitUntil(caches.open(SHELL_CACHE)
    .then(cache => cache.addAll([...urls].map(url => new Request(url, { cache:"reload" }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names
      .filter(name => name.startsWith("buthak-ekspor-shell-") && name !== SHELL_CACHE)
      .map(name => caches.delete(name))))
    .then(() => self.clients.claim()));
});

self.addEventListener("fetch", event => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  url.search = "";
  url.hash = "";
  // Keep the portal and registration online. When the network is gone, only the map is available.
  if (request.mode === "navigate" && (url.href === root.href || url.href === new URL("buthak-senja.html", root).href)) {
    event.respondWith(fetch(request).catch(() => caches.open(SHELL_CACHE).then(cache => cache.match(mapPage.href))));
    return;
  }
  const key = url.href === new URL("buthak-peta-risiko",root).href ? mapPage.href : url.href;
  if (!urls.has(key)) return;
  event.respondWith(caches.open(SHELL_CACHE)
    .then(cache => cache.match(key))
    .then(hit => hit || fetch(request)));
});
