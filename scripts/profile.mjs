// Jarak kumulatif pada acuan 12,24 km. FID mengacu ke Waypoint Buthak via Kucur.
// Di OSM, Sumber Air 1 dilewati sebelum Pos 2 Bayangan.
const stops = [
  [2, "Basecamp", 0],
  [3, "Pintu Rimba", 1670],
  [5, "Pos 1", 2950],
  [16, "Sumber Air 1", 4300],
  [7, "Pos 2 Bayangan", 4360],
  [8, "Pos 2", 6180],
  [17, "Sumber Air 3", 6380],
  [10, "Pos 3", 7270, "Pos 3 Gunung Malang"],
  [13, "Pos Bayangan 4", 8980],
  [22, "Pos 4", 9180],
  [12, "Pos 5", 10350],
  [14, "Puncak", 12240]
];
const corrections = new Map([[22,2442], [14,2868]]);
const boundaries = ["Basecamp","Pos 1","Pos 2","Pos 3","Pos 4","Pos 5","Puncak"];
const fields = ["slope_pct","lebar_m","jurang","ndvi_val","landcover","hujan_kls",
  "bahaya_utama","skor_hirarc","risiko_kls"];
const round = n => Number(n.toFixed(5));
const mix = (a,b,t) => a + (b-a)*t;

// Approximate local horizontal distances in metres. Only relative distances
// between waypoints are used to place the intermediate OSM elevations.
const delta = ([x,y],[u,v]) => [(x-u)*110250,(y-v)*110600];
function project([lon,lat], line) {
  let best;
  for (let i=1; i<line.length; i++) {
    const a = line[i-1], b = line[i];
    const [x,y] = delta(b.xyz,a.xyz), [u,v] = delta([lon,lat],a.xyz);
    const t = Math.max(0,Math.min(1,(x*u+y*v)/(x*x+y*y)));
    const offset = Math.hypot(u-x*t,v-y*t);
    if (!best || offset < best.offset) {
      best = { offset, along:mix(a.along,b.along,t), xyz:a.xyz.map((n,j) => mix(n,b.xyz[j],t)) };
    }
  }
  return best;
}

// Approximate the red trace from the supplied chart, in image pixels.
// Each row starts at the corresponding waypoint in stops. The next row
// supplies the far endpoint, so distance and elevation remain exact at posts.
const trace = [
  [[92,186],[103,183],[115,180],[124,177],[132,176]],
  [[143,175],[151,171],[158,169],[171,164],[178,162]],
  [[184,159],[192,155],[207,149],[215,144]],
  [[224,139]],
  [[226,138],[234,137],[243,131],[254,126],[264,120],[269,117],[275,116]],
  [[281,115]],
  [[287,116],[293,113],[296,110],[302,107],[307,103],[314,102]],
  [[319,100],[327,100],[335,98],[341,94],[346,89],[352,87],[358,82],[365,78],[373,74]],
  [[378,69],[381,65]],
  [[385,59],[391,60],[396,61],[403,60],[408,54],[414,49],[419,43]],
  [[425,41],[432,37],[442,35],[449,35],[459,36],[465,38],[471,32],[476,30]],
  [[481,26]]
];

function displayCurve(posts, samples) {
  const knots = [];
  for (let i=1; i<posts.length; i++) {
    const start = posts[i-1], end = posts[i];
    const [x0,y0] = trace[i-1][0], [x1,y1] = trace[i][0];
    for (const [x,y] of trace[i-1]) {
      const t = (x-x0)/(x1-x0);
      // The chart's 500 m grid lines are about 38 pixels apart.
      const z = mix(start.elevation,end.elevation,t) + (mix(y0,y1,t)-y)*500/38;
      knots.push([mix(start.distance,end.distance,t),z]);
    }
  }
  knots.push([posts.at(-1).distance,posts.at(-1).elevation]);
  const distances = new Set([...samples.map(p => p.distance),...knots.map(k => k[0])]);
  let k = 1;
  return [...distances].sort((a,b) => a-b).map(d => {
    while (knots[k][0] < d) k++;
    const [x0,y0] = knots[k-1], [x1,y1] = knots[k];
    return [d,round(mix(y0,y1,(d-x0)/(x1-x0)))];
  });
}

export function buildProfile(route, waypoints, hazards) {
  const byId = new Map(waypoints.features.map(f => [f.properties.fid,f]));
  const posts = stops.map(([id,key,distance,name=key]) => {
    const waypoint = byId.get(id);
    const elevation = corrections.get(id) ?? waypoint?.properties.ele;
    if (!waypoint || !Number.isFinite(elevation)) throw Error("Waypoint tidak lengkap untuk " + key);
    return { key,name,distance,elevation,coordinates:waypoint.geometry.coordinates.slice(0,2) };
  });

  const coords = route.features[0].geometry.coordinates.slice();
  if (route.features.length !== 1 || route.features[0].geometry.type !== "LineString" ||
      !coords.every(p => p.length === 3 && p.every(Number.isFinite))) throw Error("Jalur OSM 3D tidak valid.");
  const fromStart = p => Math.hypot(...delta(p,posts[0].coordinates));
  if (fromStart(coords.at(-1)) < fromStart(coords[0])) coords.reverse();
  const line = [];
  for (const xyz of coords) {
    const prev = line.at(-1);
    const step = prev ? Math.hypot(...delta(xyz,prev.xyz)) : 0;
    if (prev && step === 0) continue;
    line.push({ xyz,along:(prev?.along ?? 0)+step });
  }
  const anchors = posts.map((post,i) => {
    if (i === 0) return line[0];
    if (i === posts.length-1) return line.at(-1);
    return project(post.coordinates,line);
  });

  // Keep waypoint markers at the actual coordinates. Only their stations
  // are projected onto the path, without adding connecting detours.
  const samples = [];
  for (let i=1; i<posts.length; i++) {
    const a = anchors[i-1], b = anchors[i], start = posts[i-1], end = posts[i];
    if (!(b.along > a.along)) throw Error("Tinjau urutan waypoint " + end.name);
    samples.push({ distance:start.distance, xyz:[...a.xyz.slice(0,2),start.elevation] });
    for (const v of line) {
      if (v.along <= a.along || v.along >= b.along) continue;
      const t = (v.along-a.along)/(b.along-a.along);
      // Linear correction of differences at the endpoints preserves the Z variations inside a leg.
      const z = v.xyz[2] + mix(start.elevation-a.xyz[2],end.elevation-b.xyz[2],t);
      samples.push({ distance:round(mix(start.distance,end.distance,t)), xyz:[v.xyz[0],v.xyz[1],round(z)] });
    }
  }
  const last = posts.at(-1);
  samples.push({ distance:last.distance,xyz:[...line.at(-1).xyz.slice(0,2),last.elevation] });

  // Carry over the risk assessments only. Every segment follows the OSM line.
  const features = boundaries.slice(1).map((key,i) => {
    const a = posts.find(p => p.key === boundaries[i]), b = posts.find(p => p.key === key);
    const risk = hazards.features.find(f => f.properties.segment_order === i+1).properties;
    const inRange = p => p.distance >= a.distance && p.distance <= b.distance;
    return {
      type:"Feature",
      properties:{
        segment_order:i+1, name:a.name + " - " + b.name,
        route_checkpoint_names:posts.filter(inRange).map(p => p.key),
        jarak_m:b.distance-a.distance, elev_awal:a.elevation, elev_akhir:b.elevation,
        ...Object.fromEntries(fields.map(k => [k,risk[k]]))
      },
      geometry:{ type:"LineString", coordinates:samples.filter(inRange).map(p => p.xyz) }
    };
  });
  return {
    posts,curve:displayCurve(posts,samples),
    segments:{ type:"FeatureCollection",name:"Jalur Buthak via Kucur - OSM 3D",
      waypoint_source:"Waypoint Buthak via Kucur",distance_m:last.distance,features }
  };
}
