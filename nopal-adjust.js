(function () {
  window.addEventListener("load", function () {
    setTimeout(function () {
      var root = document.documentElement;
      root.style.setProperty("--bg", "#091718");
      root.style.setProperty("--glass", "rgba(16,34,34,.76)");
      root.style.setProperty("--glass2", "rgba(16,34,34,.92)");
      root.style.setProperty("--line", "rgba(184,228,204,.22)");
      root.style.setProperty("--text", "#edf5ed");
      root.style.setProperty("--muted", "#a7bbb0");
      root.style.setProperty("--green", "#b8e4cc");
      root.style.setProperty("--blue", "#79c8c4");
      root.style.setProperty("--yellow", "#c8a56a");
      root.style.setProperty("--orange", "#d99a58");
      root.style.setProperty("--red", "#c96f5b");
      var mapCanvas = document.querySelector("#map");
      if (mapCanvas) mapCanvas.style.filter = "saturate(.72) brightness(.84) sepia(.10) hue-rotate(8deg)";
      if (window.appState && window.appState.layers) { window.appState.layers.contours = { features: [] }; if (window.onresize) window.onresize(); }
      if (!document.querySelector("#monitorHud")) {
        var hudStyle = document.createElement("style");
        hudStyle.textContent = ".monitor-hud{position:fixed;z-index:4;right:22px;top:132px;width:min(300px,calc(100vw - 44px));padding:16px;border:1px solid rgba(184,228,204,.18);border-radius:22px;background:linear-gradient(145deg,rgba(25,36,35,.88),rgba(15,24,25,.78));box-shadow:0 20px 60px rgba(0,0,0,.38);backdrop-filter:blur(18px);color:#edf5ed}.monitor-hud .eyebrow,.route-hud .eyebrow{font-size:10px;letter-spacing:.14em;text-transform:uppercase;color:#a7bbb0}.monitor-hud h2{font-size:15px;margin:7px 0 12px}.monitor-alert{padding:11px 0;border-top:1px solid rgba(184,228,204,.12);font-size:11px}.monitor-alert b{display:block;color:#d99a58;margin-bottom:3px}.monitor-alert span{color:#a7bbb0}.route-hud{position:fixed;z-index:4;left:50%;bottom:22px;transform:translateX(-50%);display:flex;align-items:center;gap:26px;padding:17px 24px;min-width:min(560px,calc(100vw - 32px));border:1px solid rgba(184,228,204,.18);border-radius:22px;background:rgba(20,29,29,.84);box-shadow:0 20px 60px rgba(0,0,0,.36);backdrop-filter:blur(18px)}.route-hud strong{font-size:17px;letter-spacing:.04em}.route-stat{margin-left:auto}.route-stat b{display:block;font-size:22px;color:#b8e4cc}.route-stat span{font-size:10px;color:#a7bbb0}@media(max-width:700px){.monitor-hud{right:10px;top:118px;width:calc(100vw - 20px);padding:12px}.monitor-hud .monitor-alert:nth-of-type(3){display:none}.route-hud{left:10px;right:10px;bottom:78px;transform:none;min-width:0;padding:12px 14px;gap:12px}.route-hud strong{font-size:12px}.route-stat b{font-size:16px}.route-stat span{font-size:9px}}";
        document.head.appendChild(hudStyle);
        document.body.insertAdjacentHTML("afterbegin", "<div class='terrain-shade' id='terrainShade'></div>");
        var terrainShade = document.querySelector("#terrainShade"); if (terrainShade) terrainShade.style.cssText = "position:fixed;z-index:1;inset:0;pointer-events:none;opacity:.48;background:radial-gradient(ellipse at 18% 22%,rgba(135,161,137,.30),transparent 25%),radial-gradient(ellipse at 78% 18%,rgba(9,14,15,.62),transparent 30%),radial-gradient(ellipse at 42% 72%,rgba(80,112,91,.20),transparent 24%),linear-gradient(132deg,rgba(0,0,0,.10),rgba(190,205,180,.08) 48%,rgba(0,0,0,.34));mix-blend-mode:screen";
        document.body.insertAdjacentHTML("beforeend", "<section class='monitor-hud' id='monitorHud'><div class='eyebrow'>Monitoring jalur</div><h2>Peringatan perjalanan</h2><div class='monitor-alert'><b>POS 1 → POS 2</b><span>Percabangan OSM · rawan tersesat</span></div><div class='monitor-alert'><b>POS 2 → POS 3</b><span>Punggungan sempit · risiko ekstrem</span></div><div class='monitor-alert'><b>POS 5 → PUNCAK</b><span>Area terbuka · perhatikan cuaca</span></div></section><section class='route-hud' id='routeHud'><div><div class='eyebrow'>Buthak via Kucur</div><strong>Jalur pendakian aktif</strong></div><div class='route-stat'><b>12,24</b><span>KM TOTAL</span></div><div class='route-stat'><b>12</b><span>TITIK POS</span></div><div class='route-stat'><b>2868</b><span>MDPL</span></div></section>");
      }
      var distances = [2.95, 3.23, 1.09, 1.91, 1.18, 1.89];
      var status = document.querySelector("#mapStatus");
      if (status) status.textContent = "11 segmen · 12,24 km";
      document.querySelectorAll("#segments .segment").forEach(function (button, i) {
        var label = button.querySelector("span");
        if (label) label.textContent += " · " + distances[i].toFixed(2) + " km";
      });
      var meta = document.querySelector("#profileMeta");
      if (meta) meta.textContent = "Jalur 12,24 km · 12 titik pos";
      var profileTotal = document.querySelector("#profile text:last-of-type");
      if (profileTotal) profileTotal.textContent = "Jalur 12,24 km · 767–2868 mdpl";
      document.querySelectorAll("#profile title").forEach(function (title) {
        if (title.textContent.toLowerCase().indexOf("puncak") >= 0) title.textContent = "Puncak Buthak · 2868.00 mdpl";
      });
      var base = window.appState && window.appState.bounds;
      if (base) {
        window.addEventListener("resize", function () {
          var b = window.appState.bounds, z = Math.max(1, window.appState.zoom);
          var w = base.maxX - base.minX, h = base.maxY - base.minY;
          var cx = (b.minX + b.maxX) / 2, cy = (b.minY + b.maxY) / 2;
          var bx = (base.minX + base.maxX) / 2, by = (base.minY + base.maxY) / 2;
          var dx = w * (z - 1) / (2 * z), dy = h * (z - 1) / (2 * z);
          cx = Math.max(bx - dx, Math.min(bx + dx, cx));
          cy = Math.max(by - dy, Math.min(by + dy, cy));
          window.appState.bounds = { minX: cx - w / 2, maxX: cx + w / 2, minY: cy - h / 2, maxY: cy + h / 2 };
          if (window.onresize) window.onresize();
        });
      }
      var popup = document.querySelector("#popup");
      if (status) new MutationObserver(function () {
        if (status.textContent.indexOf("12,24") < 0) status.textContent = "11 segmen · 12,24 km";
      }).observe(status, { childList: true, characterData: true, subtree: true });
      var legs = [
        ["Basecamp Kucur", "Pintu Rimba", 1.67],
        ["Pintu Rimba", "Pos 1 Buthak", 1.28],
        ["Pos 1", "Pos 2 Bayangan", 1.34],
        ["Pos 2 Bayangan", "Sumber Air 1", 0.07],
        ["Sumber Air 1", "Pos 2 Buthak", 1.82],
        ["Pos 2 Buthak", "Sumber Air 3", 0.20],
        ["Sumber Air 3", "Pos 3 Gunung Malang", 0.89],
        ["Pos 3 Gunung Malang", "Pos Bayangan 4", 1.71],
        ["Pos Bayangan 4", "Pos 4", 0.20],
        ["Pos 4", "Pos 5 Buthak", 1.18],
        ["Pos 5 Buthak", "Puncak", 1.89]
      ];
      if (meta && !document.querySelector("#nopalLegs")) {
        var list = document.createElement("div");
        list.id = "nopalLegs";
        list.className = "segment-list";
        list.innerHTML = "<h2>Jarak BC → Puncak</h2>" + legs.map(function (item, i) { return "<div class='segment'><span>" + String(i + 1).padStart(2, "0") + " · " + item[0] + " → " + item[1] + "</span><span class='badge medium'>" + item[2].toFixed(2) + " km</span></div>"; }).join("");
        meta.insertAdjacentElement("afterend", list);
      }
      if (popup) { var observer = new MutationObserver(function () {
        var title = popup.querySelector("h2");
        var value = popup.querySelector(".stat:nth-child(2) strong");
        if (!title || !value) return;
        var name = title.textContent;
        var leg = name.indexOf("Basecamp Kucur - Pos 1") >= 0 ? ["Basecamp Kucur", "Pos 1", 2.95] : name.indexOf("Pos 1 - Pos 2") >= 0 ? ["Pos 1", "Pos 2", 3.23] : name.indexOf("Pos 2 - Pos 3") >= 0 || /pos\s+3/i.test(name) ? ["Pos 2", "Pos 3", 1.09] : name.indexOf("Pos 3 - Pos 4") >= 0 ? ["Pos 3", "Pos 4", 1.91] : name.indexOf("Pos 4 - Pos 5") >= 0 ? ["Pos 4", "Pos 5", 1.18] : name.indexOf("Pos 5 - Puncak") >= 0 ? ["Pos 5", "Puncak", 1.89] : /sumber\s+mata\s+air\s+3|sumber\s+air\s+3/i.test(name) ? ["Pos 2", "Sumber Air 3", 0.20] : legs.find(function (item) { return name.indexOf(item[0]) >= 0 || name.indexOf(item[1]) >= 0; });
        if (/sumber\s+mata\s+air\s+3|sumber\s+air\s+3/i.test(name)) leg = ["Pos 2", "Sumber Air 3", 0.20];
        var km = leg ? leg[2] : null;
        var route = popup.querySelector(".stat:nth-child(2) small");
        if (route && leg && route.textContent !== leg[0] + " → " + leg[1]) route.textContent = leg[0] + " → " + leg[1];
        var ndviRow = popup.querySelector("dl dd:nth-of-type(4)");
        if (ndviRow) { var ndviParts = ndviRow.textContent.split(" · "), ndvi = parseFloat(ndviParts[0].replace(",", ".")); if (Number.isFinite(ndvi)) { var ndviClass = ndvi > 0.7 ? "Rimba Rapat" : ndvi >= 0.5 ? "Hutan Campuran" : ndvi >= 0.2 ? "Semak" : "Terbuka / Sabana", rawCover = ndviParts.length > 2 ? ndviParts.slice(2).join(" · ") : (ndviParts[1] || ""); var ndviText = ndvi.toFixed(2) + " · " + ndviClass + (rawCover && rawCover !== ndviClass ? " · " + rawCover : ""); if (ndviRow.textContent !== ndviText) ndviRow.textContent = ndviText; } }
        if (name.toLowerCase().indexOf("puncak") >= 0) {
          var elevation = popup.querySelector(".stat:first-child strong");
          if (elevation) elevation.textContent = "2868 mdpl";
        }
        if (km !== null && value.textContent !== km.toFixed(2) + " km") value.textContent = km.toFixed(2) + " km";
      }); observer.observe(popup, { childList: true, subtree: true }); document.addEventListener("click", function () { setTimeout(function () { var title = popup.querySelector("h2"), value = popup.querySelector(".stat:nth-child(2) strong"), route = popup.querySelector(".stat:nth-child(2) small"); if (!title || !value) return; var n = title.textContent, fixed = /sumber mata air 3|sumber air 3/i.test(n) ? ["Pos 2", "Sumber Air 3", 0.20] : /pos 3/i.test(n) ? ["Pos 2", "Pos 3", 1.09] : null; if (fixed) { value.textContent = fixed[2].toFixed(2) + " km"; if (route) route.textContent = fixed[0] + " → " + fixed[1]; } }, 30); }); }
    }, 1800);
  });
})();

/* Surface terrain renderer: interpolates contour elevations into a shaded 3D surface. */
(function () {
  window.addEventListener("load", function () {
    var btn=document.querySelector("#reliefBtn"), c=document.querySelector("#reliefCanvas"); if(!btn||!c)return; var x=c.getContext("2d"), samples=[], ready=false;
    function proj(p){var b=window.appState&&window.appState.bounds,w=innerWidth,h=innerHeight,pad=44,s=Math.min((w-pad*2)/(b.maxX-b.minX),(h-pad*2)/(b.maxY-b.minY));return{x:w/2+(p[0]-(b.minX+b.maxX)/2)*s,y:h/2-(p[1]-(b.minY+b.maxY)/2)*s}}
    function elevAt(lon,lat){var a=samples.map(function(s){var dx=(lon-s[0])*Math.cos(lat*Math.PI/180),dy=lat-s[1],d=Math.max(1e-7,dx*dx+dy*dy),w=1/d;return[w,s[2]]}).sort(function(a,b){return b[0]-a[0]}).slice(0,12),sw=a.reduce(function(n,v){return n+v[0]},0);return a.reduce(function(n,v){return n+v[0]*v[1]},0)/sw}
    function drawSurface(){if(!ready||c.style.display==="none")return;var b=window.appState.bounds,w=innerWidth,h=innerHeight,d=devicePixelRatio||1;c.width=w*d;c.height=h*d;x.setTransform(d,0,0,d,0,0);var bg=x.createLinearGradient(0,0,w,h);bg.addColorStop(0,"#163a35");bg.addColorStop(1,"#071012");x.fillStyle=bg;x.fillRect(0,0,w,h);var n=72,grid=[],lo=Math.min.apply(Math,samples.map(function(s){return s[2]})),hi=Math.max.apply(Math,samples.map(function(s){return s[2]}));for(var j=0;j<=n;j++){grid[j]=[];for(var i=0;i<=n;i++){var lon=b.minX+(b.maxX-b.minX)*i/n,lat=b.maxY-(b.maxY-b.minY)*j/n,e=elevAt(lon,lat);grid[j][i]=[lon,lat,e]}}function shade(e,dx,dy){var q=(e-lo)/Math.max(1,hi-lo),light=42+q*28+dx*13-dy*8;return "hsl("+(108-q*78)+" 34% "+Math.max(18,Math.min(72,light))+"%)"}for(j=n-1;j>=0;j--)for(i=0;i<n;i++){var a=grid[j][i],bb=grid[j][i+1],cc=grid[j+1][i+1],dd=grid[j+1][i],z1=(a[2]-lo)*.055,z2=(bb[2]-lo)*.055,z3=(cc[2]-lo)*.055,z4=(dd[2]-lo)*.055,pa=proj(a),pb=proj(bb),pc=proj(cc),pd=proj(dd);[pa,pb,pc,pd].forEach(function(q,k){q.x+=([z1,z2,z3,z4][k])*.32;q.y-=([z1,z2,z3,z4][k])});var dx=((bb[2]-a[2])+(cc[2]-dd[2]))/(hi-lo),dy=((dd[2]-a[2])+(cc[2]-bb[2]))/(hi-lo);x.beginPath();x.moveTo(pa.x,pa.y);x.lineTo(pb.x,pb.y);x.lineTo(pc.x,pc.y);x.lineTo(pd.x,pd.y);x.closePath();x.fillStyle=shade((a[2]+bb[2]+cc[2]+dd[2])/4,dx,dy);x.fill()}var route=window.appState.layers.route;(route&&route.features||[]).forEach(function(f){(f.geometry.coordinates||[]).forEach(function(a){x.beginPath();a.forEach(function(p,k){var q=proj(p);q.x+=12;q.y-=24;k?x.lineTo(q.x,q.y):x.moveTo(q.x,q.y)});x.strokeStyle="#fff1c2";x.lineWidth=4;x.shadowColor="#000";x.shadowBlur=5;x.stroke();x.shadowBlur=0})});(window.appState.points||[]).forEach(function(f){var q=proj(f.geometry.coordinates[0]);q.x+=12;q.y-=24;x.beginPath();x.arc(q.x,q.y,6,0,Math.PI*2);x.fillStyle="#ff756d";x.fill();x.strokeStyle="#fff";x.lineWidth=2;x.stroke()});x.fillStyle="#edf8f3";x.font="600 15px system-ui";x.fillText("3D TERRAIN · BUTHAK VIA KUCUR",24,34);x.font="11px system-ui";x.fillStyle="#a7bbb0";x.fillText("Permukaan elevasi interpolasi · bayangan relief · jalur pendakian",24,53)}
    fetch("kontur_buthak_web.geojson").then(function(r){return r.json()}).then(function(g){(g.features||[]).forEach(function(f){var e=Number(f.properties&&f.properties.ELEV);if(!Number.isFinite(e))return;(f.geometry.type==="MultiLineString"?f.geometry.coordinates:[f.geometry.coordinates]).forEach(function(line){line.forEach(function(p){samples.push([p[0],p[1],e])})})});ready=true;if(c.style.display!=="none")drawSurface()});btn.addEventListener("click",function(){setTimeout(drawSurface,40)});window.addEventListener("resize",function(){if(c.style.display!=="none")drawSurface()})
  });
})();

/* Interactive stylized terrain relief for the Buthak–Kucur web map. */
(function () {
  window.addEventListener("load", function () {
    var button = document.querySelector("#reliefBtn"), map = document.querySelector("#map"); if (!button || !map) return;
    var relief = document.querySelector("#reliefCanvas"); if (!relief) return; var rctx=relief.getContext("2d"), contours=[], points=[];
    function size(){var d=devicePixelRatio||1;relief.width=innerWidth*d;relief.height=innerHeight*d;rctx.setTransform(d,0,0,d,0,0);if(relief.style.display!=="none")render()}
    function project(p){var b=window.appState&&window.appState.bounds,pad=44,w=innerWidth,h=innerHeight;if(!b)return{x:w/2,y:h/2};var s=Math.min((w-pad*2)/(b.maxX-b.minX),(h-pad*2)/(b.maxY-b.minY));return{x:w/2+(p[0]-(b.minX+b.maxX)/2)*s,y:h/2-(p[1]-(b.minY+b.maxY)/2)*s}}
    function render(){var w=innerWidth,h=innerHeight;rctx.clearRect(0,0,w,h);var bg=rctx.createLinearGradient(0,0,w,h);bg.addColorStop(0,"#1b3834");bg.addColorStop(1,"#050b0d");rctx.fillStyle=bg;rctx.fillRect(0,0,w,h);var elev=contours.map(function(f){return+((f.properties||{}).ELEV||0)}).filter(Number.isFinite),lo=Math.min.apply(Math,elev),hi=Math.max.apply(Math,elev),rise=function(v){return((v-lo)/Math.max(1,hi-lo))*48};contours.forEach(function(f){var e=+((f.properties||{}).ELEV||lo),lift=rise(e),parts=f.geometry.type==="MultiLineString"?f.geometry.coordinates:[f.geometry.coordinates];parts.forEach(function(a){rctx.beginPath();a.forEach(function(p,i){var q=project(p),x=q.x+lift*.33,y=q.y-lift;i?rctx.lineTo(x,y):rctx.moveTo(x,y)});rctx.strokeStyle=e>2200?"#d5cda5aa":e>1600?"#99a66eaa":"#4f8d6aaa";rctx.lineWidth=e>2200?1.3:.75;rctx.stroke()})});var route=window.appState&&window.appState.layers&&window.appState.layers.route;(route&&route.features||[]).forEach(function(f){(f.geometry.coordinates||[]).forEach(function(a){rctx.beginPath();a.forEach(function(p,i){var q=project(p),x=q.x+10,y=q.y-18;i?rctx.lineTo(x,y):rctx.moveTo(x,y)});rctx.strokeStyle="#f8efd0";rctx.lineWidth=3;rctx.stroke()})});points.forEach(function(f){var q=project(f.geometry.coordinates);rctx.beginPath();rctx.arc(q.x+10,q.y-18,5,0,Math.PI*2);rctx.fillStyle="#ff7777";rctx.fill();rctx.strokeStyle="#fff";rctx.stroke()});rctx.fillStyle="#edf8f3";rctx.font="600 15px system-ui";rctx.fillText("RELIEF 3D · BUTHAK VIA KUCUR",24,34);rctx.font="11px system-ui";rctx.fillStyle="#a7bbb0";rctx.fillText("Relief vertikal diperbesar · kontur elevasi",24,53)}
    Promise.all([fetch("kontur_buthak_web.geojson").then(function(r){return r.json()}),fetch("waypoint_buthak_aktual.geojson").then(function(r){return r.json()})]).then(function(x){contours=x[0].features||[];points=x[1].features||[]});button.addEventListener("click",function(){var on=relief.style.display==="none";relief.style.display=on?"block":"none";map.style.visibility=on?"hidden":"visible";button.classList.toggle("active",on);button.textContent=on?"Peta 2D":"Relief 3D";if(on)render()});window.addEventListener("resize",size);size()
  })
})();
(function(){var s=document.createElement('script');s.src='vintage-style.js?v=3';document.head.appendChild(s)})();
(function(){var s=document.createElement('script');s.src='zoom-sync.js?v=1';document.head.appendChild(s)})();
// Keep the visible DEM renderer synchronized with zoom/pan updates from the map.
setInterval(function(){var c=document.querySelector('#vintageRelief'),z=window.appState&&window.appState.zoom||1;if(c)c.style.transform='scale('+z+')';window.dispatchEvent(new Event('terrainredraw'))},350);
