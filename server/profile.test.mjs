import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { gunzipSync } from "node:zlib";
import { buildProfile } from "../scripts/profile.mjs";

const read = file => readFileSync(new URL("../"+file,import.meta.url),"utf8");
const route = JSON.parse(read("jalur_buthak_aktual.geojson"));
const waypoints = JSON.parse(read("waypoint_buthak_aktual.geojson"));
const hazards = JSON.parse(read("buthak_kucur_hirarc_template.geojson"));
const {posts,curve,segments} = buildProfile(route,waypoints,hazards);

test("Profil mengikuti elevasi OSM 3D dan 12 titik dari layer waypoint", () => {
  assert.equal(posts.length,12);
  assert.ok(curve.every(([d,e],i) => Number.isFinite(e) && (!i || d > curve[i-1][0])));
  const ids = [2,3,5,16,7,8,17,10,13,22,12,14];
  for (const [i,post] of posts.entries()) {
    const f = waypoints.features.find(f => f.properties.fid === ids[i]);
    assert.deepEqual(post.coordinates,f.geometry.coordinates.slice(0,2));
    assert.equal(post.elevation,({22:2442,14:2868})[ids[i]] ?? f.properties.ele);
    assert.deepEqual(curve.find(([d]) => d === post.distance),[post.distance,post.elevation]);
  }
  const modified = structuredClone(route);
  modified.features[0].geometry.coordinates[30][2] += 3;
  const altered = buildProfile(modified,waypoints,hazards);
  const changed = altered.curve;
  assert.notDeepEqual(altered.segments,segments);
  assert.deepEqual(changed,curve);
  modified.features[0].geometry.coordinates.reverse();
  assert.deepEqual(buildProfile(modified,waypoints,hazards).curve,changed);
});

test("Pos 3 Gunung Malang, Pos 4 di 9,18 km dan puncak di 12,24 km", () => {
  assert.equal(posts.find(p => p.key === "Pos 3").name,"Pos 3 Gunung Malang");
  const pos4 = posts.find(p => p.key === "Pos 4");
  assert.equal(pos4.distance,9180);
  assert.equal(pos4.elevation,2442);
  const at = d => curve.find(([x]) => x >= d)[1];
  assert.ok(at(9440) < 2442 && at(9440) > 2390);
  assert.ok(at(11680) < at(11170) && at(11680) < at(12190));
  assert.equal(curve[0][0],0);
  assert.deepEqual(curve.at(-1),[12240,2868]);
});

test("Enam segmen OSM saling tersambung, total 12,24 km dan bebas data lintasan lama", () => {
  assert.equal(segments.features.length,6);
  assert.doesNotMatch(JSON.stringify(segments),/gps|Morning Trail|14782\.36/i);
  let total = 0;
  const combined = [];
  for (const [i,f] of segments.features.entries()) {
    const c = f.geometry.coordinates, p = f.properties;
    if (i) assert.deepEqual(combined.at(-1),c[0]);
    total += p.jarak_m;
    assert.equal(c[0][2],p.elev_awal);
    assert.equal(c.at(-1)[2],p.elev_akhir);
    combined.push(...c.slice(i ? 1 : 0));
  }
  assert.equal(total,12240);
  assert.ok(combined.length <= curve.length);
  const positions = new Set(combined.map(p => p.slice(0,2).join(",")));
  for (const xyz of route.features[0].geometry.coordinates) {
    assert.ok(positions.has(xyz.slice(0,2).join(",")));
  }
});

test("Profil web dan peta luring memakai hasil pengolahan yang sama", () => {
  const window = {};
  for (const file of ["acuan.js","kurva.js","data-lokal.js"]) {
    runInNewContext(read("assets/"+file),{window});
  }
  const offline = JSON.parse(gunzipSync(Buffer.from(window.buthakGzip,"base64")));
  assert.deepEqual(JSON.parse(JSON.stringify(window.buthakPosts)),posts);
  assert.deepEqual(JSON.parse(JSON.stringify(window.buthakCurve)),curve);
  assert.deepEqual(offline["segmen-buthak-osm.geojson"],segments);
  assert.deepEqual(JSON.parse(read("segmen-buthak-osm.geojson")),segments);
  assert.equal(offline["buthak_kucur_hirarc_template.geojson"],undefined);
});
