"use strict";

const SHELL_CACHE = "buthak-navigator-shell-v10";
const APP_URL = new URL("./index.html", self.registration.scope);
const ROOT_PATH = new URL("./", self.registration.scope).pathname;
const BASEMAP_URL = new URL("./buthak_offline_basemap.png", self.registration.scope);
const HIRARC_URL = new URL("./buthak_kucur_hirarc_template.geojson", self.registration.scope);
const WAYPOINT_URL = new URL("./waypoint_buthak_aktual.geojson", self.registration.scope);
const BOUNDARY_URL = new URL("./batas_kawasan_buthak.geojson", self.registration.scope);
const ROUTE_URL = new URL("./jalur_buthak_aktual.geojson", self.registration.scope);
const ROADS_URL = new URL("./jalur_lain_buthak.geojson", self.registration.scope);
const CONTOUR_URL = new URL("./kontur_buthak_web.geojson", self.registration.scope);
const RIVER_URL = new URL("./sungai_buthak.geojson", self.registration.scope);
const PORTAL_URL = new URL("./buthak-hirarc-gis.html", self.registration.scope);
const PROFILE_URL = new URL("./buthak_via_kucur_profil_elevasi.csv", self.registration.scope);
const PROFILE_POSTS_URL = new URL("./buthak_via_kucur_titik_pos_elevasi.csv", self.registration.scope);
const SHELL_URLS = [APP_URL.href, PORTAL_URL.href, BASEMAP_URL.href, HIRARC_URL.href, WAYPOINT_URL.href, BOUNDARY_URL.href, ROUTE_URL.href, ROADS_URL.href, CONTOUR_URL.href, RIVER_URL.href, PROFILE_URL.href, PROFILE_POSTS_URL.href];
const SHELL_PATHS = new Set(SHELL_URLS.map(url => new URL(url).pathname));

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(SHELL_CACHE)
      .then(cache => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names
        .filter(name => name.startsWith("buthak-navigator-shell-") && name !== SHELL_CACHE)
        .map(name => caches.delete(name))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", event => {
  const request = event.request;
  const url = new URL(request.url);
  const rootNavigation = request.mode === "navigate" && url.pathname === ROOT_PATH;
  if (request.method !== "GET" || url.origin !== self.location.origin || (!SHELL_PATHS.has(url.pathname) && !rootNavigation)) return;
  event.respondWith(
    caches.open(SHELL_CACHE).then(async cache => {
      const cacheRequest = rootNavigation ? APP_URL.href : request;
      const cached = await cache.match(cacheRequest, { ignoreSearch: true });
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) await cache.put(cacheRequest, response.clone());
      return response;
    })
  );
});
