(() => {
  "use strict";

  const icons = {
    calendar: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18M8 15l3 3 5-5"/>',
    people: '<circle cx="9" cy="7" r="3.5"/><path d="M2 21v-2a7 6 0 0 1 14 0v2M16 4a3.5 3.5 0 0 1 0 7m2 3q4 1 4 7"/>',
    check: '<path d="m4 12 5 5 11-11"/>',
    ticket: '<path d="M3 5h18v4a3 3 0 0 0 0 6v4H3v-4a3 3 0 0 0 0-6ZM15 5v2m0 4v2m0 4v2"/>',
    copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M15 6V3H3v12h3"/>',
    pin: '<path d="M20 10c0 5.5-8 12-8 12s-8-6.5-8-12a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.8"/>',
    flag: '<path d="M5 22V4c5-5 9 4 15 0v10c-6 4-10-5-15 0"/>',
    moon: '<path d="M21 13A9 9 0 1 1 11 3a7.5 7.5 0 0 0 10 10Z"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4"/>',
    shield: '<path d="M12 2c-2 2-6 3-8 3v7q0 6 8 10 8-4 8-10V5c-2 0-6-1-8-3Z"/><path d="M9 12h6m-3-3v6"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    map: '<path d="m2 5 6-2 8 3 6-2v15l-6 2-8-3-6 2V5Zm6-2v15m8-12v15"/>',
    chart: '<path d="M2 4v16h20M5 15l4-5 3 3 5-7 5 8"/>',
    arrow: '<path d="M4 12h16m-7-7 7 7-7 7"/>',
    back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
    down: '<path d="M12 4v16m-7-7 7 7 7-7"/>',
    up: '<path d="M12 20V4m-7 7 7-7 7 7"/>',
    mountain: '<path d="m1 20 9-16 5 9 3-5 5 12H1Zm5-9 3 1 2-2 3 1"/>',
    layers: '<path d="m12 2 10 5-10 5L2 7Zm-10 10 10 5 10-5M2 17l10 5 10-5"/>',
    route: '<circle cx="6" cy="18" r="3"/><circle cx="18" cy="6" r="3"/><path d="M15 6H6a3 3 0 0 0 0 6h12a3 3 0 0 1 0 6H9"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5m0-9v.25"/>',
    expand: '<path d="M4 10V4h6m4 0h6v6M4 14v6h6m4 0h6v-6"/>',
    collapse: '<path d="M10 4v6H4m16 0h-6V4m0 16v-6h6M4 14h6v6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>',
    gps: '<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="2"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3"/>',
    reset: '<path d="M3 10a9 9 0 1 1 2 8M3 4v6h6"/>',
    plus: '<path d="M4 12h16M12 4v16"/>',
    minus: '<path d="M4 12h16"/>'
  };
  const icon = name => '<svg viewBox="0 0 24 24" aria-hidden="true" class="icon">' + icons[name] + '</svg>';
  document.querySelectorAll("[data-icon]").forEach(el => el.outerHTML = icon(el.dataset.icon));

  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function paintTheme(night, spin) {
    root.classList.toggle("night", night);
    for (const btn of document.querySelectorAll("[data-theme-btn]")) {
      btn.innerHTML = icon(night ? "sun" : "moon");
      btn.title = night ? "Mode siang" : "Mode malam";
      btn.setAttribute("aria-label", btn.title);
      if (spin) btn.querySelector(".icon")?.animate(
        [{ transform:"rotate(-130deg) scale(.5)", opacity:.3 }, { transform:"none", opacity:1 }],
        { duration:460, easing:"cubic-bezier(.34,1.4,.64,1)" }
      );
    }
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.content = night ? "#171222" : "#f7efe4";
    const frame = document.querySelector("#gis");
    if (frame) {
      // Keep the embedded map in step with the snapshot used by the transition.
      try { frame.contentDocument?.documentElement.classList.toggle("night", night); } catch {}
      frame.contentWindow?.postMessage({ night }, "*");
    }
  }

  function veil(night, x, y) {
    const sheet = document.createElement("div");
    sheet.className = "theme-veil" + (night ? "" : " to-day");
    sheet.setAttribute("aria-hidden", "true");
    sheet.style.setProperty("--vx", x + "px");
    sheet.style.setProperty("--vy", y + "px");
    document.body.append(sheet);
    sheet.addEventListener("animationend", () => sheet.remove(), { once:true });
  }

  let nightState = false, running = null;
  function setNight(night, animate) {
    nightState = night;
    if (!animate || reduced) { paintTheme(night); return; }
    const btn = document.querySelector("[data-theme-btn]");
    const box = btn?.getBoundingClientRect();
    const x = box?.width ? box.left + box.width / 2 : innerWidth - 42;
    const y = box?.height ? box.top + box.height / 2 : 32;
    if (!document.startViewTransition) {
      veil(night, x, y);
      paintTheme(night, true);
      return;
    }
    running?.skipTransition();
    const reveal = document.startViewTransition(() => paintTheme(night, true));
    running = reveal;
    reveal.finished.finally(() => { if (running === reveal) running = null; });
    reveal.ready.then(() => {
      const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)) + 24;
      root.animate(
        { clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + radius + "px at " + x + "px " + y + "px)"] },
        { duration:640, easing:"cubic-bezier(.42,0,.24,1)", pseudoElement:"::view-transition-new(root)" }
      );
    }).catch(() => {});
  }
  let savedTheme;
  try { savedTheme = localStorage.getItem("buthak-night"); } catch {}
  nightState = savedTheme === "true";
  paintTheme(nightState);
  for (const btn of document.querySelectorAll("[data-theme-btn]")) {
    btn.onclick = () => {
      nightState = !nightState;
      setNight(nightState, true);
      try { localStorage.setItem("buthak-night", String(nightState)); } catch {}
    };
  }

  const dialog = document.createElement("dialog");
  dialog.id = "sopModal";
  dialog.setAttribute("aria-labelledby", "sopTitle");
  dialog.innerHTML = `
    <form method="dialog"><button class="icon-btn" aria-label="Tutup panduan">${icon("close")}</button></form>
    <p class="eyebrow">Buthak via Kucur</p>
    <h2 id="sopTitle">SOP &amp; Darurat</h2>
    <ul>
      <li>Periksa cuaca, kondisi fisik, air minum, penerangan, dan perlengkapan sebelum berangkat.</li>
      <li>Ikuti jalur dan hindari jalan pintas di area jurang atau percabangan.</li>
      <li>Di atas Pos 3, utamakan langkah turun yang stabil dan jangan berjalan sendiri.</li>
      <li>Pos 5 adalah area terbuka rawan badai. <strong>Dilarang mendirikan tenda di Pos 5.</strong></li>
    </ul>
    <h3>Dalam keadaan darurat</h3>
    <p>Kembali ke pos terdekat bila aman. Hubungi pengelola atau Basecamp Kucur melalui kontak resmi yang tersedia di lapangan. Jangan meninggalkan anggota kelompok.</p>
    <p class="note">Panduan dari data proyek. Periksa kondisi aktual dan ketentuan terbaru dengan pengelola sebelum pendakian.</p>`;
  document.body.append(dialog);
  dialog.onclick = event => {
    if (event.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom) dialog.close();
  };
  document.querySelectorAll("[data-sop]").forEach(btn => btn.onclick = () => dialog.showModal());


  const num = (value, digits = 0) => Number(value).toLocaleString("id-ID", {
    minimumFractionDigits: digits, maximumFractionDigits: digits
  });
  // Chrome represents the origin of a file: message as "null" even when location.origin is "file://".
  function samePage(event, source) {
    if (event.source !== source) return false;
    return event.origin === location.origin || (location.protocol === "file:" && event.origin === "null");
  }
  window.ruang = { icon, num, setNight, samePage };

  const status = document.getElementById("offline");
  if (location.protocol === "file:") {
    if (status) status.textContent = "Berkas lokal · Buthak via Kucur";
  } else if ("serviceWorker" in navigator && window.top === window) {
    if (status) status.textContent = "Menyiapkan peta luring…";
    navigator.serviceWorker.register("service-worker.js").then(async registration => {
      const sw = registration.installing || registration.waiting;
      if (sw) {
        await new Promise((resolve, reject) => {
          const check = () => {
            if (sw.state === "activated") resolve();
            if (sw.state === "redundant") reject();
          };
          sw.addEventListener("statechange", check);
          check();
        });
      }
      await navigator.serviceWorker.ready;
      if (status) status.textContent = "Peta siap luring";
    }).catch(() => { if (status) status.textContent = "Peta belum tersimpan untuk akses luring"; });
  } else if (status) status.textContent = "Gunakan HTTPS atau localhost untuk akses luring";

  // Interactive pointer trail: alternating left/right boot prints stamped along the cursor path.
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  if (!reduced && finePointer.matches) {
    const trail = document.createElement("canvas");
    trail.className = "cursor-trail";
    trail.setAttribute("aria-hidden", "true");
    Object.assign(trail.style, { position:"fixed", inset:"0", width:"100%", height:"100%", pointerEvents:"none", zIndex:9998 });
    document.body.append(trail);
    const tctx = trail.getContext("2d");
    const LIFE = 1700, STEP = 34, SIDE = 9.5, SIZE = 11;
    let dpr = 1, prints = [], raf = 0, last = null, foot = 1, acc = 0;
    let palette = { ink:"#33202f", edge:"#f2d7ae", shade:"#f7e3c8" };
    function readPalette() {
      palette = root.classList.contains("night")
        ? { ink:"#1c1230", edge:"#d9b6ef", shade:"#f3dcc0" }
        : { ink:"#33202f", edge:"#f2d7ae", shade:"#f7e3c8" };
    }
    readPalette();
    new MutationObserver(readPalette).observe(root, { attributes:true, attributeFilter:["class"] });
    function fit() {
      dpr = Math.min(2, devicePixelRatio || 1);
      trail.width = Math.round(innerWidth * dpr);
      trail.height = Math.round(innerHeight * dpr);
      tctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }
    fit();
    addEventListener("resize", fit);
    // A boot print: a tall toe pad plus a smaller heel pad, like the reference footprints.
    function sole(ctx, s) {
      ctx.beginPath();
      ctx.ellipse(0, -s * .55, s * .5, s * .62, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, s * .85, s * .28, s * .3, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    function stamp(x, y, angle, side) {
      // Offset each print to its own side of the travel line, like a walking gait.
      const nx = Math.cos(angle + Math.PI / 2), ny = Math.sin(angle + Math.PI / 2);
      prints.push({ x:x + nx * SIDE * side, y:y + ny * SIDE * side, angle, side, t:performance.now() });
      if (prints.length > 26) prints.shift();
    }
    function draw(now) {
      raf = 0;
      tctx.clearRect(0, 0, innerWidth, innerHeight);
      prints = prints.filter(p => now - p.t < LIFE);
      for (const p of prints) {
        const age = 1 - (now - p.t) / LIFE;
        tctx.save();
        tctx.translate(p.x, p.y);
        tctx.rotate(p.angle + Math.PI / 2);
        tctx.scale(p.side, 1);
        tctx.globalAlpha = Math.min(1, age * 1.9) * .95;
        tctx.fillStyle = palette.ink;
        tctx.strokeStyle = palette.edge;
        tctx.lineWidth = 1.3;
        sole(tctx, SIZE);
        tctx.restore();
      }
      tctx.globalAlpha = 1;
      if (prints.length) raf = requestAnimationFrame(draw);
    }
    function move(e) {
      const now = performance.now();
      if (!last) { last = { x:e.clientX, y:e.clientY, t:now }; return; }
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      const distance = Math.hypot(dx, dy);
      if (distance < 1.5) return;
      acc += distance;
      const angle = Math.atan2(dy, dx);
      if (acc >= STEP) {
        acc = 0;
        foot = -foot;
        stamp(e.clientX, e.clientY, angle, foot);
      }
      last = { x:e.clientX, y:e.clientY, t:now };
      if (!raf) raf = requestAnimationFrame(draw);
    }
    addEventListener("pointermove", e => {
      if (e.pointerType !== "mouse") return;
      move(e);
    }, { passive:true });
    addEventListener("pointerdown", e => {
      if (e.pointerType !== "mouse") return;
      last = { x:e.clientX, y:e.clientY, t:performance.now() };
      acc = STEP;
      move({ clientX:e.clientX + .01, clientY:e.clientY });
    }, { passive:true });
    document.documentElement.addEventListener("pointerleave", () => { last = null; }, { passive:true });
    addEventListener("blur", () => { last = null; });
  }
})();
