(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const { icon, num } = window.ruang;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nav = $("#navbar"), menu = $("#menuBtn");
  const links = [...document.querySelectorAll('#nav a[href^="#"]')];
  const sections = links.map(a => $(a.hash));

  function toggleMenu(open) {
    nav.classList.toggle("open", open);
    menu.setAttribute("aria-expanded", open);
    menu.innerHTML = icon(open ? "close" : "menu");
  }
  menu.onclick = () => toggleMenu(!nav.classList.contains("open"));
  document.addEventListener("click", event => {
    if (nav.classList.contains("open") && !event.composedPath().includes(menu)) toggleMenu(false);
  });
  let ticking = false;
  function updateNav() {
    const max = document.documentElement.scrollHeight - innerHeight;
    const position = Math.min(1, Math.max(0, scrollY / max));
    $("#progress").style.transform = "scaleX(" + position + ")";
    nav.classList.toggle("scrolled", scrollY > 16);
    let current = 0;
    sections.forEach((section, i) => {
      if (section.getBoundingClientRect().top <= nav.offsetHeight + 60) current = i;
    });
    if (position > .997) current = sections.length - 1;
    links.forEach((link, i) => {
      if (current === i) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
    ticking = false;
  }
  window.addEventListener("scroll", () => {
    if (!ticking) requestAnimationFrame(updateNav);
    ticking = true;
  }, { passive: true });
  updateNav();
  if (!reduced && "IntersectionObserver" in window) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        entry.target.classList.remove("waiting");
        reveal.unobserve(entry.target);
      }
    });
    document.querySelectorAll(".reveal").forEach(el => {
      el.classList.add("waiting");
      reveal.observe(el);
    });
    const counters = document.querySelectorAll(".stats b");
    const start = performance.now();
    function count(now) {
      const t = Math.min(1, (now - start) / 1050);
      counters.forEach(el => {
        const value = Number(el.dataset.value);
        el.textContent = num(value * (1 - (1 - t) ** 3), Number.isInteger(value) ? 0 : 2);
      });
      if (t < 1) requestAnimationFrame(count);
    }
    requestAnimationFrame(count);
  }

  // Links in the offline copy open the local registration service when it is running.
  // Only an availability check crosses origins. No form data is sent from file:.
  if (location.protocol === "file:") {
    const local = "http://127.0.0.1:8787/";
    fetch(local + "api/pendakian/ready", { cache:"no-store", credentials:"omit", signal:AbortSignal.timeout(2000) })
      .then(response => response.ok && response.json())
      .then(data => {
        if (!data?.available || data.service !== "ruang-peta") return;
        for (const link of document.querySelectorAll('a[href^="buthak-pendaftaran.html"],a[href="buthak-pengelola.html"]')) {
          link.href = local + link.getAttribute("href").replace("buthak-pendaftaran.html","pendaftaran.html").replace("buthak-pengelola.html","pengelola.html");
        }
      }).catch(() => {});
  }

  const frame = $("#gis");
  // An older service worker can serve a cached map while a new version installs.
  if (location.protocol !== "file:" && navigator.serviceWorker?.controller) {
    navigator.serviceWorker.addEventListener("controllerchange",() => {
      ready = false;
      frame.src = frame.getAttribute("src");
    }, {once:true});
  }
  let ready = false, queued;
  function send(data) {
    if (ready) frame.contentWindow.postMessage(data, "*");
    else queued = data;
  }
  document.addEventListener("click", event => {
    const link = event.target.closest("a[data-point]");
    if (link) send({ point:link.dataset.point });
  });
  function expand(on) {
    $("#peta").classList.toggle("expanded", on);
    const label = on ? "Tutup layar penuh" : "Perbesar peta";
    $("#expand").innerHTML = icon(on ? "collapse" : "expand") + label;
    $("#expand").title = label;
    $("#expand").setAttribute("aria-pressed", on);
    send({ expanded:on });
    if (!on) $("#peta").scrollIntoView({ behavior:"instant" });
  }
  $("#expand").onclick = () => expand(!$("#peta").classList.contains("expanded"));
  document.addEventListener("keydown", e => {
    if (e.key !== "Escape") return;
    if (nav.classList.contains("open")) { toggleMenu(false); menu.focus(); }
    if ($("#peta").classList.contains("expanded")) expand(false);
  });

  const posts = window.buthakPosts;
  const samples = window.buthakCurve;
  const range = $("#crosshair");
  const chart = $("#profile");
  const last = posts.at(-1).distance;
  range.max = last;
  let x, y;
  function plot() {
    const width = chart.clientWidth, height = chart.clientHeight;
    if (!width) return;
    x = d => 48 + d / last * (width - 58);
    y = e => 14 + (3000 - e) / 2500 * (height - 46);
    const polyline = samples.map(([d,e]) => x(d).toFixed(1) + "," + y(e).toFixed(1)).join(" ");
    const grid = [500,1000,1500,2000,2500,3000].map(e =>
      `<path d="M48 ${y(e)}H${width-10}" stroke="var(--line)" stroke-dasharray="4 5"/>
       <text x="38" y="${y(e)+4}" text-anchor="end" fill="currentColor">${num(e)}</text>`).join("");
    const ticks = width < 350 ? [0, 5] : width < 510 ? [0, 4, 8] : [0, 2, 4, 6, 8, 10];
    const labels = [...ticks, last/1000].map(d => {
      const end = d === last/1000;
      return `<text x="${x(d*1000)}" y="${height-6}" text-anchor="${end ? "end" : "middle"}" fill="currentColor">${num(d,end ? 2 : 0)} km</text>`;
    }).join("");
    chart.innerHTML = `
      <defs><linearGradient id="slope" x1="0" y1="0" x2="0" y2="1">
        <stop stop-color="#8a4f7d" stop-opacity=".6"/><stop offset="1" stop-color="#e3a45c" stop-opacity=".08"/>
      </linearGradient></defs>
      ${grid}${labels}
      <polygon fill="url(#slope)" points="48,${height-32} ${polyline} ${width-10},${height-32}"/>
      <polyline points="${polyline}" fill="none" stroke="#8a4d6e" stroke-width="2" stroke-linejoin="round"/>
      ${posts.map(p => `<circle r="4.5" fill="var(--ink)" stroke="var(--surface)" stroke-width="2" cx="${x(p.distance)}" cy="${y(p.elevation)}"><title>${p.name} · ${num(p.elevation)} mdpl</title></circle>`).join("")}
      <path id="markerLine" stroke="var(--orange)" stroke-width="1.5" stroke-dasharray="5 4"/>
      <circle id="marker" r="6" fill="var(--orange)" stroke="var(--surface)" stroke-width="2"/>`;
    readSample();
  }
  function readSample() {
    const d = Number(range.value);
    let left = 0, right = samples.length - 1;
    while (right - left > 1) {
      const mid = (left + right) >> 1;
      if (samples[mid][0] < d) left = mid;
      else right = mid;
    }
    const [d0,e0] = samples[left], [d1,e1] = samples[right];
    const e = e0 + (e1 - e0) * (d - d0) / (d1 - d0);
    const text = num(d/1000,2) + " km · " + num(e) + " mdpl";
    $("#sample").textContent = text;
    range.setAttribute("aria-valuetext", text);
    const idx = posts.reduce((best,p,i) => Math.abs(p.distance-d) < Math.abs(posts[best].distance-d) ? i : best, 0);
    $("#locate").dataset.point = posts[idx].key;
    $("#locate span").textContent = "Lihat " + posts[idx].name + " di peta";
    document.querySelectorAll("#stops button").forEach((btn,i) => btn.setAttribute("aria-pressed", idx === i));
    if (!$("#marker")) return;
    $("#markerLine").setAttribute("d", "M" + x(d) + " 10V" + (chart.clientHeight - 32));
    $("#marker").setAttribute("cx", x(d));
    $("#marker").setAttribute("cy", y(e));
  }
  range.oninput = readSample;
  range.onpointermove = event => {
    if (event.pointerType !== "mouse" || event.buttons) return;
    const r = range.getBoundingClientRect();
    const d = (event.clientX-r.left)/r.width * last;
    range.value = d;
    readSample();
  };
  for (const post of posts) {
    const btn = document.createElement("button");
    btn.textContent = post.name;
    btn.onclick = () => {
      range.value = post.distance;
      readSample();
    };
    $("#stops").append(btn);
  }
  new ResizeObserver(plot).observe(chart);
  const rows = posts.map((post,i) => ({
    ...post, leg:i ? post.distance - posts[i-1].distance : 0
  }));
  $("#legs").innerHTML = rows.map((post,i) => {
    const route = i ? posts[i-1].name + " → " + post.name : post.name;
    return `<tr><td><a href="#peta" data-point="${post.key}">${route}</a></td>
      <td>${num(post.leg/1000,2)} km</td><td>${num(post.distance/1000,2)} km</td>
      <td>${num(post.elevation)} mdpl</td></tr>`;
  }).join("");
  const csv = ["Titik,Jarak dari titik sebelumnya (m),Jarak dari basecamp (m),Elevasi (mdpl)",
    ...rows.map(p => [p.name,p.leg,p.distance,Math.round(p.elevation)].join(","))
  ].join("\r\n");
  $("#stopsCsv").href = "data:text/csv;charset=utf-8," + encodeURIComponent("\uFEFF" + csv);
  const tabs = document.querySelectorAll(".switch button");
  tabs.forEach(btn => btn.onclick = () => {
    tabs.forEach(other => {
      other.setAttribute("aria-pressed", other === btn);
      document.getElementById(other.getAttribute("aria-controls")).hidden = other !== btn;
    });
  });

  let risks = [], current = 0;
  function slide(direction) {
    if (!risks.length) return;
    current = (current + direction + risks.length) % risks.length;
    $("#step").textContent = "SEGMEN 0" + (current+1) + " / 0" + risks.length;
    const title = document.createElement("h3"), description = document.createElement("p");
    title.textContent = risks[current].name;
    description.textContent = risks[current].hazard;
    $("#guideSlide").replaceChildren(title,description);
  }
  $("#prev").onclick = () => slide(-1);
  $("#next").onclick = () => slide(1);
  $("#showSegment").onclick = () => send({ segment:current });
  window.addEventListener("message", event => {
    if (!window.ruang.samePage(event, frame.contentWindow)) return;
    if (event.data?.exit) expand(false);
    if (!Array.isArray(event.data?.risks)) return;
    ready = true;
    risks = event.data.risks;
    slide(0);
    send({ night:document.documentElement.classList.contains("night") });
    send({ expanded:$("#peta").classList.contains("expanded") });
    if (queued) send(queued);
    queued = null;
  });
  frame.contentWindow.postMessage({ requestRisks:true }, "*");
  if (new URLSearchParams(location.search).get("embed") === "1") {
    location.replace("buthak-peta-risiko.html?embed=1");
  }
})();
