(() => {
  "use strict";

  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const { num, icon, setNight } = window.ruang;
  const canvas = $("#map");
  const ctx = canvas.getContext("2d");
  const small = matchMedia("(max-width:790px)");
  const embed = document.documentElement.classList.contains("embed");
  const files = {
    segments:"segmen-buthak-osm.geojson", roads:"jalur_lain_buthak.geojson",
    landcover:"buthak_3d_landcover.json",
    satellite:"buthak_offline_basemap.json"
  };

  async function localData() {
    await new Promise((resolve,reject) => {
      const script = document.createElement("script");
      script.onload = resolve;
      script.onerror = reject;
      script.src = "assets/data-lokal.js";
      document.head.append(script);
    });
    const bytes = Uint8Array.from(atob(window.buthakGzip), c => c.charCodeAt(0));
    delete window.buthakGzip;
    const json = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    return new Response(json).json();
  }
  async function load() {
    const local = location.protocol === "file:" ? await localData() : null;
    const data = {};
    await Promise.all(Object.entries(files).map(async ([key,url]) => {
      if (local) data[key] = local[url];
      else {
        const response = await fetch(url);
        if (!response.ok) throw new Error(url);
        data[key] = await response.json();
      }
    }));
    return data;
  }

  const palettes = {
    risk: [["Rendah","#a173c4","1–4"],["Sedang","#ffcf41","5–9"],["Tinggi","#ff8a30","10–15"],["Ekstrem","#fa4345","16–25"]],
    slope: [["Datar","#b18ad0","0–8%"],["Landai","#d9ad7d","8–15%"],["Agak curam","#ffda50","15–30%"],
            ["Curam","#ff8738","30–70%"],["Sangat curam","#fa4450","70–140%"],["Ekstrem","#b948bc",">140%"]],
    width: [["Tanpa jurang","#b18ad0"],["Satu sisi","#ffc844"],["Dua sisi","#ff5353"]],
    ndvi: [["Terbuka","#d9ad7d","<0,2"],["Semak","#c98a57","0,2–0,5"],["Hutan campuran","#9a78a8","0,5–0,7"],["Rimba","#6a4f7d",">0,7"]]
  };
  function classify(p, mode) {
    let idx;
    if (mode === "risk") idx = palettes.risk.findIndex(row => row[0] === p.risiko_kls);
    if (mode === "width") idx = ["Tidak Ada","Satu Sisi","Kanan-Kiri"].indexOf(p.jurang);
    if (mode === "slope") idx = [8,15,30,70,140,Infinity].findIndex(upper => p.slope_pct <= upper);
    if (mode === "ndvi") idx = p.ndvi_val < .2 ? 0 : p.ndvi_val < .5 ? 1 : p.ndvi_val <= .7 ? 2 : 3;
    return palettes[mode][idx] || ["Belum dinilai","#9da39f"];
  }
  const dot = color => '<i class="dot" style="--dot:' + color + '"></i>';
  const esc = value => String(value ?? "—").replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;");
  const reference = new Map(window.buthakPosts.map(post => [post.key,post]));
  const displayName = key => ({
    "Basecamp":"Basecamp Kucur", "Puncak":"Puncak Buthak"
  })[key] || reference.get(key)?.name || key;
  const segmentName = segment => {
    const keys = segment.properties.route_checkpoint_names;
    return displayName(keys[0]) + " → " + displayName(keys.at(-1));
  };
  const el = point => reference.get(point.key).elevation;
  const segmentDistance = segment => num(segment.properties.jarak_m/1000,2) + " km";

  // A local equirectangular plane, in metres, shared by raster, overlays and hit testing.
  const mx = 111195 * Math.cos(7.96 * Math.PI / 180), my = 111195;
  const xy = ([lon,lat]) => [(lon - 112.5) * mx, (-7.96 - lat) * my];
  const lonlat = ([x,y]) => [112.5 + x / mx, -7.96 - y / my];
  const path = features => {
    const result = new Path2D();
    function trace(points) {
      if (typeof points[0]?.[0] !== "number") return points.forEach(trace);
      points.forEach((p,i) => i ? result.lineTo(...xy(p)) : result.moveTo(...xy(p)));
    }
    features.forEach(f => trace(f.geometry.coordinates));
    return result;
  };
  const state = {
    points:[], segments:[], layers:{}, center:[0,0], zoom:1, style:"risk", risk:"all",
    basemap:"landcover", basemapAlpha:1, gps:null, selected:null
  };
  window.appState = state;
  let w, h, dpr, baseScale, origin, loaded = false, pending = false;
  let labels = [];
  const scale = () => state.zoom * baseScale;
  const offsetY = () => small.matches && state.selected ? h * .30 : h / 2;
  function project([x,y]) {
    return [(x-state.center[0])*scale() + w/2, (y-state.center[1])*scale() + offsetY()];
  }
  function unproject(x,y) {
    return [(x-w/2)/scale() + state.center[0], (y-offsetY())/scale() + state.center[1]];
  }
  function bounds(points) {
    const xs = points.map(p => p[0]), ys = points.map(p => p[1]);
    const x1 = Math.min(...xs), x2 = Math.max(...xs), y1 = Math.min(...ys), y2 = Math.max(...ys);
    return { center:[(x1+x2)/2,(y1+y2)/2], width:x2-x1, height:y2-y1 };
  }
  const bases = {};
  function addBase(key, meta, src) {
    const img = new Image();
    img.onload = redraw;
    img.onerror = () => notify("Gambar peta dasar tidak tersedia.");
    img.src = src;
    bases[key] = { img, top:xy([meta.minX,meta.maxY]), bottom:xy([meta.maxX,meta.minY]) };
  }
  function resize() {
    w = canvas.clientWidth;
    h = canvas.clientHeight;
    if (!loaded || !w || !h) return;
    dpr = Math.min(3,devicePixelRatio || 1);
    canvas.width = Math.round(w*dpr);
    canvas.height = Math.round(h*dpr);
    const extent = bounds(state.points.map(p => p.xy));
    origin = extent.center;
    baseScale = Math.min(Math.max(60,w-2*Math.min(50,w*.085)) / extent.width, Math.max(50,h-155)/extent.height);
    if (!state.selected && state.zoom === 1) state.center = origin;
    redraw();
  }
  const active = f => state.risk === "all" || f.properties.risiko_kls === state.risk;
  function redraw() {
    if (!pending && loaded) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }
  function draw() {
    pending = false;
    if (!w || !h) return;
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.clearRect(0,0,w,h);
    ctx.save();
    const s = scale();
    ctx.translate(...project([0,0]));
    ctx.scale(s,s);
    const { img,top,bottom } = bases[state.basemap];
    if (img.naturalWidth) {
      ctx.globalAlpha = state.basemapAlpha;
      ctx.drawImage(img,...top,bottom[0]-top[0],bottom[1]-top[1]);
      ctx.globalAlpha = 1;
    }
    ctx.lineJoin = ctx.lineCap = "round";
    function line(shape,color,width,dash=[]) {
      ctx.lineWidth = width/s;
      ctx.setLineDash(dash.map(d => d/s));
      ctx.strokeStyle = color;
      ctx.stroke(shape);
    }
    const layers = state.layers;

    line(layers.route.path,"#241530ab",4);
    line(layers.route.path,"#ffeccfd0",1.8);
    const visible = state.segments.filter(active);
    for (const f of visible) {
      if (f === state.selected) line(f.path,"#ffefd6",12);
      line(f.path,"#2a1a33",8);
    }
    for (const f of visible) {
      const width = state.style === "width" ? 2.5 + f.properties.lebar_m*2.5 : 4.5;
      line(f.path,classify(f.properties, state.style)[1],width);
    }
    ctx.restore();

    function spot(point,r,fill,stroke) {
      ctx.beginPath();
      ctx.arc(...project(point),r,0,Math.PI*2);
      ctx.fillStyle = fill;
      ctx.fill();
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    labels = [];
    const posts = state.points.filter(p => layers.posts.show || p === state.selected);
    for (const point of posts) spot(point.xy,5.4,"#fff1dc","#3b2340");
    const selected = posts.find(p => p === state.selected);
    if (selected) spot(selected.xy,8,"#e98536","#fff");
    if (state.gps) {
      spot(state.gps,state.accuracy*s,"#2387ee26","#2387ee88");
      spot(state.gps,8,"#2387ee","white");
    }
    ctx.font = '600 12px "Segoe UI",sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    // Give endpoint and main post names priority over nearby water sources.
    for (const f of [...posts].sort((a,b) => priority(b)-priority(a))) {
      const [x,y] = project(f.xy);
      if (x < 0 || y < 0 || x > w || y > h) continue;
      const name = reference.get(f.key)?.name || f.key;
      const width = ctx.measureText(name).width + 16;
      const left = Math.max(5,Math.min(w-width-5,x-width/2));
      const topFirst = ["Puncak","Pos 3","Pos 1","Pos 5","Sumber Air 1","Pos Bayangan 4"].includes(f.key);
      const tops = topFirst ? [y-39,y+15] : [y+15,y-39];
      const top = tops.find(t => t > 4 && t+24 < h-36 &&
        !(left+width > w-64 && t < (small.matches ? 191 : 154) && t+24 > 14) &&
        !labels.some(l => left < l.left+l.width+4 && left+width > l.left-4 && Math.abs(t-l.top) < 28));
      if (top === undefined) continue;
      ctx.beginPath();
      ctx.roundRect(left,top,width,24,7);
      ctx.fillStyle = f === state.selected ? "#ae511d" : "#2b1a35e8";
      ctx.fill();
      ctx.fillStyle = "#fff6ea";
      ctx.fillText(name,left+width/2,top+12);
      labels.push({ left,top,width,f });
    }
    const meters = [1,2,5,10,20,50,100,200,500,1000,2000,5000].filter(m => m*s < w*.26 && m*s < 120).pop() || 1;
    $("#scale").style.width = meters*s + "px";
    $("#scale").textContent = meters >= 1000 ? meters/1000 + " km" : meters + " m";
    $("#zoomIn").disabled = state.zoom >= 32;
    $("#zoomOut").disabled = state.zoom <= .5;
  }
  function priority(point) {
    if (point === state.selected) return 4;
    if (["Puncak","Basecamp"].includes(point.key)) return 3;
    return /^Pos \d$/.test(point.key) ? 2 : 1;
  }
  function notify(text) {
    const status = $("#mapStatus");
    status.textContent = text;
    status.hidden = false;
    clearTimeout(notify.timer);
    notify.timer = setTimeout(() => status.hidden = true, cancelLocation ? 16000 : 4800);
  }
  function menu(open) {
    $("#drawer").classList.toggle("open",open);
    $("#menuBtn").setAttribute("aria-expanded",open);
  }
  function closeDetails() {
    $("#popup").hidden = true;
    $("#jump").value = "";
    $("#drawer").inert = false;
    state.selected = null;
    redraw();
  }
  function reset() {
    cancelLocation?.();
    $("#mapStatus").hidden = true;
    closeDetails();
    state.zoom = 1;
    state.center = origin;
    redraw();
  }
  function zoom(factor,x=w/2,y=offsetY()) {
    const point = unproject(x,y);
    state.zoom = Math.min(32,Math.max(.5,state.zoom*factor));
    const moved = unproject(x,y);
    state.center = state.center.map((n,i) => n+point[i]-moved[i]);
    redraw();
  }

  function renderLists() {
    const segments = state.segments.map((f,i) => {
      const p = f.properties;
      if (!active(f)) return "";
      return `<button class="row" data-segment="${i}">${dot(classify(p,"risk")[1])}
        <span><b>${esc(segmentName(f))}</b><small>${esc(p.risiko_kls)} · ${segmentDistance(f)} · ${num(p.slope_pct,1)}%</small></span>
        ${icon("arrow")}</button>`;
    });
    $("#segments").innerHTML = segments.join("") || '<p class="note">Tidak ada segmen dalam kategori ini.</p>';
    $$("[data-segment]").forEach(btn => btn.onclick = () => show(state.segments[btn.dataset.segment]));
  }
  function renderLegend() {
    const items = palettes[state.style];
    $("#legend").innerHTML = items.map(([label,color,desc]) =>
      `<span>${dot(color)} ${label} ${desc || ""}</span>`).join("");
    $("#mapKey").innerHTML = items.map(([label,color]) =>
      `<span>${dot(color)} ${label}</span>`).join("");
    if (state.style === "width") $("#legend").append("Garis lebih tebal menunjukkan jalur lebih lebar.");
  }
  function branches(segment) {
    if (segment.branches !== undefined) return segment.branches;
    const points = segment.positions;
    function nearRoute(endpoint) {
      const [x,y] = xy(endpoint);
      for (let i=1; i<points.length; i++) {
        const [a,b] = points[i-1], dx = points[i][0]-a, dy = points[i][1]-b;
        const t = Math.max(0,Math.min(1,((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy)));
        if (Math.hypot(x-a-t*dx,y-b-t*dy) < 30) return true;
      }
      return false;
    }
    const nearby = state.layers.roads.features.filter(f => {
      const lines = f.geometry.coordinates;
      return nearRoute(lines[0][0]) || nearRoute(lines.at(-1).at(-1));
    });
    return segment.branches = nearby.length;
  }
  function show(f) {
    cancelLocation?.();
    $("#mapStatus").hidden = true;
    if (!f) return;
    const point = f.geometry.type === "Point";
    const segment = point ? state.segments.find(s => s.properties.route_checkpoint_names.includes(f.key)) : f;
    const p = segment.properties;
    if (!active(segment)) {
      state.risk = $("#riskFilter").value = "all";
      renderLists();
    }
    state.selected = f;
    menu(false);
    $("#drawer").inert = true;
    $("#jump").value = point ? f.key : "";
    const title = point ? displayName(f.key) : segmentName(f);
    const elevation = point ? num(el(f)) : num(p.elev_awal) + "–" + num(p.elev_akhir);
    const metrics = [
      ["Elevasi", elevation + " mdpl"],
      ["Kemiringan",num(p.slope_pct,1) + "% · " + classify(p,"slope")[0]],
      ["Lebar / jurang",num(p.lebar_m,2) + " m · " + p.jurang],
      ["Cabang OSM",branches(segment) + " jalur"],
      ["NDVI",num(p.ndvi_val,2) + " · " + classify(p,"ndvi")[0]],
      ["Tutupan",p.landcover],["Hujan",p.hujan_kls]
    ];
    if (point) {
      const post = reference.get(f.key);
      if (post) metrics.splice(1,0,["Dari basecamp",num(post.distance/1000,2) + " km"]);
      const previous = window.buthakPosts[window.buthakPosts.indexOf(post)-1];
      if (previous && previous.key !== "Basecamp") {
        metrics.splice(2,0,["Dari " + previous.name,num((post.distance-previous.distance)/1000,2) + " km"]);
      }
      if (f.key === "Pos 3") {
        metrics.splice(3,0,["Acuan dari Pos 2",num((post.distance-reference.get("Pos 2").distance)/1000,2) + " km"]);
      }
      metrics.push(["Koordinat",coordinates(f.xy)]);
      $("#coordReadout").textContent = coordinates(f.xy);
      state.center = f.xy;
      state.zoom = Math.max(3,state.zoom);
    } else {
      metrics.splice(1,0,["Jarak segmen",segmentDistance(segment)]);
      const area = bounds(f.positions);
      state.center = area.center;
      const fit = Math.min(w*.72/area.width,h*(small.matches ? .27 : .55)/area.height);
      state.zoom = Math.max(1,Math.min(32,fit/baseScale));
    }
    $("#content").innerHTML = `
      <p class="eyebrow">${point ? "Titik jalur" : "Segmen " + p.segment_order}</p>
      <h2>${esc(title)}</h2>
      ${point ? '<p class="note">Segmen jalur · ' + esc(segmentName(segment)) + '</p>' : ""}
      <span class="risk">${dot(classify(p,"risk")[1])} ${esc(p.risiko_kls)} · HIRARC ${num(p.skor_hirarc)}/25</span>
      <h3>Bahaya utama</h3><p>${esc(p.bahaya_utama)}</p>
      <dl>${metrics.map(([k,v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join("")}</dl>
      <p class="note">Data awal HIRARC. Pastikan kondisi jalur dengan pengelola. Cabang OSM dihitung dari ujung jalan dalam radius 30 m dari jalur OSM 3D.</p>
      <button class="btn primary" id="overview">Lihat seluruh jalur</button>`;
    $("#popup").hidden = false;
    $("#popup").scrollTop = 0;
    $("#overview").onclick = reset;
    $("#closePopup").focus({preventScroll:true});
    redraw();
  }
  const coordinates = point => {
    const [lon,lat] = lonlat(point);
    return lat.toFixed(6) + ", " + lon.toFixed(6);
  };
  function hit(x,y) {
    const label = labels.find(l => x >= l.left && x <= l.left+l.width && y >= l.top && y <= l.top+24);
    if (label) return label.f;
    let nearestPoint, best = 15;
    if (state.layers.posts.show) for (const f of state.points) {
      const [a,b] = project(f.xy);
      const distance = Math.hypot(x-a,y-b);
      if (distance < best) { best=distance; nearestPoint=f; }
    }
    if (nearestPoint) return nearestPoint;
    const coord = unproject(x,y);
    ctx.save();
    ctx.resetTransform();
    ctx.lineWidth = 20/scale();
    const segment = state.segments.find(f => active(f) && ctx.isPointInStroke(f.path,...coord));
    ctx.restore();
    return segment;
  }

  function gestures() {
    const pointers = new Map();
    let moved = false, start;
    const position = e => {
      const r = canvas.getBoundingClientRect();
      return [e.clientX-r.left,e.clientY-r.top];
    };
    const gap = () => {
      const [a,b] = [...pointers.values()];
      return Math.hypot(a[0]-b[0],a[1]-b[1]);
    };
    canvas.onpointerdown = e => {
      if (e.button !== 0) return;
      menu(false);
      const p = position(e);
      canvas.setPointerCapture(e.pointerId);
      pointers.set(e.pointerId,p);
      moved = pointers.size > 1;
      start = p;
      $("#coordReadout").textContent = coordinates(unproject(...p));
    };
    canvas.onpointermove = e => {
      const [x,y] = position(e);
      $("#coordReadout").textContent = coordinates(unproject(x,y));
      const previous = pointers.get(e.pointerId);
      if (!previous) return;
      if (!moved && Math.hypot(x-start[0],y-start[1]) < 5) return;
      moved = true;
      if (pointers.size === 2) {
        const old = gap();
        pointers.set(e.pointerId,[x,y]);
        const [a,b] = [...pointers.values()];
        if (old > 0) zoom(gap()/old,(a[0]+b[0])/2,(a[1]+b[1])/2);
      } else {
        pointers.set(e.pointerId,[x,y]);
        state.center = [state.center[0]-(x-previous[0])/scale(),state.center[1]-(y-previous[1])/scale()];
        redraw();
      }
    };
    canvas.onpointerup = e => {
      if (!pointers.delete(e.pointerId) || moved) return;
      const feature = hit(...position(e));
      if (feature) show(feature);
      else closeDetails();
    };
    canvas.onpointercancel = e => pointers.delete(e.pointerId);
    canvas.addEventListener("wheel", event => {
      if (embed && !document.documentElement.classList.contains("expanded") && !event.ctrlKey) return;
      event.preventDefault();
      zoom(Math.exp(-Math.sign(event.deltaY)*.18),...position(event));
    }, { passive:false });
    canvas.onkeydown = e => {
      const shift = { ArrowUp:[0,-1], ArrowDown:[0,1], ArrowLeft:[-1,0], ArrowRight:[1,0] }[e.key];
      if (shift) {
        state.center = state.center.map((x,i) => x+shift[i]*60/scale());
        redraw();
      } else if (e.key === "+" || e.key === "=") zoom(1.35);
      else if (e.key === "-") zoom(1/1.35);
      else if (e.key === "Home") reset();
      else return;
      e.preventDefault();
    };
  }

  let cancelLocation;
  function locate() {
    cancelLocation?.();
    const geo = navigator.geolocation;
    state.gps = null;
    redraw();
    if (!geo) return locationHelp("Peramban ini tidak mendukung lokasi.");
    const button = $("#gpsBtn");
    button.setAttribute("aria-busy","true");
    notify("Mencari posisi perangkat…");
    let best, watch, done = false;
    const timer = setTimeout(() => finish("Lokasi belum ditemukan. Coba lagi di tempat terbuka."), 15000);
    function stop() {
      done = true;
      clearTimeout(timer);
      if (watch != null) geo.clearWatch(watch);
      button.removeAttribute("aria-busy");
      cancelLocation = null;
    }
    cancelLocation = stop;
    function finish(message) {
      if (done) return;
      stop();
      if (!best) return locationHelp(message);
      const {point,accuracy,base} = best;
      const precision = "±" + num(Math.ceil(accuracy)) + " m";
      if (!base || accuracy > 500) {
        return locationHelp(accuracy > 100 || best.gap <= accuracy
          ? "Lokasi masih perkiraan (" + precision + "). Coba lagi dengan lokasi presisi."
          : "Titik yang dikirim perangkat berada di luar peta (" + precision + "). Coba lagi.");
      }
      if (base !== state.basemap) {
        $("#basemapSelect").value = base;
        $("#basemapSelect").dispatchEvent(new Event("change"));
      }
      closeDetails();
      menu(false);
      state.gps = state.center = point;
      state.accuracy = accuracy;
      const fit = Math.min(w,h) / (Math.max(accuracy,1)*3*baseScale);
      state.zoom = Math.max(1,Math.min(fit,Math.max(3,state.zoom)));
      $("#coordReadout").textContent = coordinates(point);
      notify((accuracy > 100 ? "Perkiraan lokasi" : "Posisi perangkat") + " · " + precision);
      redraw();
    }
    watch = geo.watchPosition(({coords}) => {
      if (done) return;
      const {longitude,latitude,accuracy} = coords;
      if (![longitude,latitude,accuracy].every(Number.isFinite) || accuracy < 0) return;
      const point = xy([longitude,latitude]);
      // Check the actual footprints of both rasters, independently of the current zoom.
      const coverage = [state.basemap,...Object.keys(bases).filter(k => k !== state.basemap)].map(key => {
        const { top,bottom } = bases[key];
        const gap = Math.hypot(...point.map((v,i) => Math.max(0,top[i]-v,v-bottom[i])));
        return {key,gap};
      }).sort((a,b) => a.gap-b.gap)[0];
      const base = coverage.gap === 0 ? coverage.key : null;
      if (!best || accuracy < best.accuracy || (accuracy === best.accuracy && base)) {
        best = {point,accuracy,base,gap:coverage.gap};
      }
      if (base && accuracy <= 50) finish();
      else notify("Memperbarui lokasi · ±" + num(Math.ceil(accuracy)) + " m");
    }, error => {
      if (done) return;
      if (error.code === 1) {
        best = null;
        finish("Izin lokasi ditolak. Aktifkan izin lokasi di peramban.");
      } else if (error.code === 3) finish("Pencarian lokasi habis waktu. Coba lagi.");
    }, { enableHighAccuracy:true, timeout:15000, maximumAge:0 });
    if (done) geo.clearWatch(watch);
  }
  function locationHelp(message) {
    notify(message);
    clearTimeout(notify.timer);
    const status = $("#mapStatus");
    const action = (label,fn) => {
      const button = document.createElement("button");
      button.textContent = label;
      button.onclick = () => { status.hidden = true; fn(); };
      status.append(button);
    };
    status.append(document.createElement("br"));
    action("Coba lagi",locate);
    action("Lihat Basecamp",() => show(state.points.find(p => p.key === "Basecamp")));
    action("Tutup",() => {});
  }
  window.addEventListener("pagehide",() => cancelLocation?.());
  function controls() {
    $("#menuBtn").onclick = () => { closeDetails(); menu(true); };
    $("#closeDrawer").onclick = () => menu(false);
    $("#closePopup").onclick = closeDetails;
    $("#zoomIn").onclick = () => zoom(1.4);
    $("#zoomOut").onclick = () => zoom(1/1.4);
    $("#reset").onclick = reset;
    $("#gpsBtn").onclick = locate;
    $("#jump").onchange = e => {
      const point = state.points.find(f => f.key === e.target.value);
      if (point) show(point);
      else reset();
    };
    $$(".tabs [aria-controls]").forEach(btn => btn.onclick = () => {
      $$(".tabs [aria-controls]").forEach(tab => {
        tab.setAttribute("aria-pressed", tab === btn);
        document.getElementById(tab.getAttribute("aria-controls")).hidden = tab !== btn;
      });
    });
    $("#riskFilter").onchange = event => {
      state.risk = event.target.value;
      renderLists();
      reset();
    };
    $("#styleSelect").onchange = event => {
      state.style = event.target.value;
      renderLegend();
      redraw();
    };
    $("#basemapSelect").onchange = event => {
      state.basemap = event.target.value;
      $("#vegetation").hidden = state.basemap !== "landcover";
      redraw();
    };
    $("#basemapAlpha").oninput = event => {
      state.basemapAlpha = event.target.value / 100;
      $("#basemapAlphaVal").textContent = event.target.value + "%";
      redraw();
    };
    $$("#overlays input").forEach(input => input.onchange = () => {
      state.layers[input.value].show = input.checked;
      redraw();
    });
    document.addEventListener("keydown", event => {
      if (event.key !== "Escape" || $("#sopModal").open) return;
      if (state.selected) closeDetails();
      else if ($("#drawer").classList.contains("open")) menu(false);
      else if (embed && document.documentElement.classList.contains("expanded")) parent.postMessage({ exit:true }, "*");
    });
    gestures();
  }

  function sendRisks() {
    if (window === parent || !loaded) return;
    const risks = state.segments.map(f => ({ name:segmentName(f), hazard:f.properties.bahaya_utama }));
    parent.postMessage({ risks }, "*");
  }
  window.addEventListener("message", event => {
    if (window === parent || !window.ruang.samePage(event, parent)) return;
    const msg = event.data;
    if (typeof msg?.night === "boolean") setNight(msg.night);
    if (typeof msg?.expanded === "boolean") document.documentElement.classList.toggle("expanded",msg.expanded);
    if (!loaded) return;
    if (msg?.requestRisks) sendRisks();
    if (typeof msg?.point === "string") show(state.points.find(f => f.key === msg.point));
    if (Number.isInteger(msg?.segment)) show(state.segments[msg.segment]);
  });

  async function init() {
    const data = await load();
    addBase("landcover", data.landcover, "buthak_3d_landcover.png");
    addBase("satellite", data.satellite.bounds, "buthak_offline_basemap.png");
    state.segments = data.segments.features;
    for (const segment of state.segments) {
      segment.path = path([segment]);
      segment.positions = segment.geometry.coordinates.map(xy);
    }
    state.layers.route = { path:path(state.segments) };
    state.layers.roads = data.roads;
    state.layers.posts = {show:true};
    state.points = window.buthakPosts.map(post => ({
      key:post.key, xy:xy(post.coordinates),
      geometry:{ type:"Point", coordinates:[...post.coordinates,post.elevation] }
    }));
    state.points.forEach((f,i) => {
      const btn = document.createElement("button");
      btn.className = "row";
      btn.innerHTML = `<span class="number">${String(i+1).padStart(2,"0")}</span>
        <span><b>${esc(displayName(f.key))}</b><small>${num(reference.get(f.key).distance/1000,2)} km · ${num(el(f))} mdpl</small></span>${icon("pin")}`;
      btn.onclick = () => show(f);
      $("#points").append(btn);
      $("#jump").add(new Option(displayName(f.key), f.key));
    });
    loaded = true;
    resize();
    new ResizeObserver(resize).observe(canvas);
    renderLists();
    renderLegend();
    controls();
    $("#loading").hidden = true;
    sendRisks();
  }
  init().catch(error => {
    console.error(error);
    $("#loading").textContent = "Peta gagal dimuat. Pastikan berkas data dan folder assets tersedia. Coba muat ulang melalui localhost.";
  });
})();
