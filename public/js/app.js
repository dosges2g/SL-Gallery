/* =========================================================
   LOUIE'S GALLERY — front-end
   Routes:  #/            → days (folders)
            #/day/<id>    → photos of a day
            #/favs        → your favs
   Favs and grid/list choice live in the visitor's browser.
   ========================================================= */
(function () {
  "use strict";

  const CFG = Object.assign(
    { mediaBase: "", zipName: "louies-gallery-favs.zip", refreshSeconds: 90 },
    window.GALLERY_CONFIG || {}
  );
  const MEDIA = (CFG.mediaBase || "/media").replace(/\/+$/, "");

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const main = $("#main");
  const root = document.documentElement;

  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } }
  };

  const state = {
    loaded: false,
    failed: false,
    days: [],
    photos: new Map(),           // key -> photo
    signature: "",
    view: store.get("louie:view", "grid") === "list" ? "list" : "grid",
    favs: new Set(store.get("louie:favs", [])),
    lastRoute: ""
  };

  const isTouch = window.matchMedia("(hover: none)").matches;
  const isIOS = /iP(hone|od|ad)/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);

  /* ---------- icons ---------- */
  const ICON = {
    back: '<svg viewBox="0 0 80 149" aria-hidden="true"><path d="M68 0 80 12 17.5 74.5 80 137 68 149 0 83V66z"/></svg>',
    folder:
      '<svg class="folder-svg" viewBox="0 0 137 123" aria-hidden="true">' +
      '<path class="f-back" d="M3 114V11Q3 3 11 3H52Q57 3 59 6L67 19Q69 23 73 23H112.5Q119.5 23 119.5 30V50Z"/>' +
      '<path class="f-front" d="M32 40.5H122Q137 40.5 134 54L118.5 106Q114.5 119.5 105 119.5H11Q2.5 119.5 3.6 110L20 52Q23.5 40.5 32 40.5Z"/>' +
      "</svg>",
    heart: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" d="M12 20.3 4.2 12.6a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.8.8.8-.8a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7z"/></svg>',
    heartFull: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21.4 3.3 12.8a5.7 5.7 0 0 1 0-8 5.6 5.6 0 0 1 8 0l.7.7.7-.7a5.6 5.6 0 0 1 8 0 5.7 5.7 0 0 1 0 8z"/></svg>',
    heartOff: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" d="M12 20.3 4.2 12.6a4.9 4.9 0 0 1 0-7 4.9 4.9 0 0 1 7 0l.8.8.8-.8a4.9 4.9 0 0 1 7 0 4.9 4.9 0 0 1 0 7z"/><path class="stroke" d="M3 21 21 3"/></svg>',
    download: '<svg viewBox="0 0 24 24" aria-hidden="true"><path class="stroke" d="M12 3v12m-5-5 5 5 5-5M3 15v5.2h18V15"/></svg>'
  };

  /* ---------- helpers ---------- */
  const MONTHS = ["JAN.", "FEB.", "MAR.", "APR.", "MAY", "JUN.", "JUL.", "AUG.", "SEP.", "OCT.", "NOV.", "DEC."];

  function dayLabel(id) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(id);
    if (!m) return id.replace(/[-_]+/g, " ").toUpperCase();
    return `${MONTHS[+m[2] - 1]} ${m[3]} [${m[1]}]`;
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  const encKey = (key) => key.split("/").map(encodeURIComponent).join("/");
  const thumbUrl = (p) => `${MEDIA}/thumbs/${encKey(p.key)}`;
  const fullUrl = (p) => `${MEDIA}/photos/${encKey(p.key)}`;

  // deterministic pseudo-random (same layout on every visit)
  function seeded(str) {
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909);
      return ((h ^= h >>> 16) >>> 0) / 4294967296;
    };
  }

  const isMobile = () => window.innerWidth < 768;
  const masonryCols = () => (window.innerWidth >= 1200 ? 4 : window.innerWidth >= 768 ? 3 : 2);

  function setPageWidth() {
    root.style.setProperty("--page-w", root.clientWidth + "px");
  }

  /* ---------- data ---------- */
  async function load(silent) {
    try {
      const res = await fetch("/api/gallery", { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      const data = await res.json();
      const days = Array.isArray(data.days) ? data.days : [];
      const signature = days.map((d) => d.id + ":" + d.photos.length).join("|");
      const changed = signature !== state.signature;

      state.days = days;
      state.photos = new Map();
      days.forEach((d) => d.photos.forEach((p) => state.photos.set(p.key, Object.assign({ day: d.id }, p))));
      state.signature = signature;
      state.loaded = true;
      state.failed = false;

      // drop favs that no longer exist
      let pruned = false;
      state.favs.forEach((k) => { if (!state.photos.has(k)) { state.favs.delete(k); pruned = true; } });
      if (pruned) saveFavs();

      if (!silent || changed) render({ keepScroll: silent });
    } catch (err) {
      console.error(err);
      if (!silent) { state.failed = true; render(); }
    }
  }

  function saveFavs() { store.set("louie:favs", Array.from(state.favs)); }

  /* ---------- routing ---------- */
  function route() {
    const h = location.hash.replace(/^#\/?/, "");
    const parts = h.split("/");
    if (parts[0] === "day" && parts[1]) return { name: "day", id: decodeURIComponent(parts[1]) };
    if (parts[0] === "favs") return { name: "favs" };
    return { name: "home" };
  }

  function render(opts) {
    opts = opts || {};
    const r = route();
    const routeKey = r.name + ":" + (r.id || "");
    const y = window.scrollY;

    $$(".hdr__btn[data-view]").forEach((b) => {
      const on = b.dataset.view === state.view;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    });

    if (state.failed && !state.loaded) {
      main.innerHTML = '<p class="state">COULDN’T LOAD THE PHOTOS<small>Check your connection and refresh the page.</small></p>';
    } else if (!state.loaded) {
      main.innerHTML = '<p class="state">LOADING…</p>';
    } else if (r.name === "day") {
      renderDay(r.id);
    } else if (r.name === "favs") {
      renderFavs();
    } else {
      renderHome();
    }

    if (routeKey !== state.lastRoute) {
      window.scrollTo(0, 0);
      state.lastRoute = routeKey;
      document.title = r.name === "day" ? `${dayLabel(r.id)} · Louie's Gallery`
        : r.name === "favs" ? "Your favs · Louie's Gallery" : "Louie's Gallery";
    } else if (opts.keepScroll) {
      window.scrollTo(0, y);
    }
    watchImages();
  }

  /* ---------- views ---------- */
  function renderHome() {
    const days = state.days;
    if (!days.length) {
      main.innerHTML = '<p class="state">PHOTOS COMING SOON<small>Come back after the party.</small></p>';
      return;
    }

    if (state.view === "list") {
      main.innerHTML =
        '<ul class="rows rows--folders">' +
        days.map((d) =>
          `<li><a class="row row--folder" href="#/day/${encodeURIComponent(d.id)}">` +
          `<span class="row__icon">${ICON.folder}</span>` +
          `<span class="row__name">${esc(dayLabel(d.id))}</span></a></li>`
        ).join("") +
        "</ul>";
      return;
    }

    // scattered folders, stable positions
    const mobile = isMobile();
    const cols = mobile ? 1 : Math.min(5, Math.max(3, days.length));
    const slotH = mobile ? 1.24 : days.length <= 5 ? 3.7 : 3.0;   // in cell widths
    const top = mobile ? 0.85 : 0.75;
    const rows = Math.ceil(days.length / cols);
    const html = days.map((d, i) => {
      const rnd = seeded(d.id);
      const col = i % cols;
      const row = Math.floor(i / cols);
      let fx, fy;
      if (mobile) {
        fx = i % 2 === 0 ? 0.04 + rnd() * 0.32 : 0.55 + rnd() * 0.4;
        fy = top + row * slotH + rnd() * 0.15;
      } else {
        fx = (col + 0.1 + rnd() * 0.8) / cols;
        fy = top + row * slotH + rnd() * (slotH - 1.15);
      }
      return `<a class="folder" href="#/day/${encodeURIComponent(d.id)}" ` +
        `style="left:calc((100% - var(--folder-w)) * ${fx.toFixed(4)});top:calc(var(--cw) * ${fy.toFixed(3)})">` +
        `<span class="folder__icon">${ICON.folder}</span>` +
        `<span class="folder__label">${esc(dayLabel(d.id))}</span></a>`;
    }).join("");
    const height = top + rows * slotH + (mobile ? 0.3 : 0.2);
    main.innerHTML = `<div class="folders" style="height:calc(var(--cw) * ${height.toFixed(3)})">${html}</div>`;
  }

  function renderDay(id) {
    const day = state.days.find((d) => d.id === id);
    const head =
      '<div class="sec-head">' +
      '<a class="sec-head__left" href="#/" title="Back to all days">' +
      `<span class="back">${ICON.back}</span>` +
      `<span class="sec-icon">${ICON.folder}</span>` +
      `<h1 class="sec-title">${esc(dayLabel(id))}</h1></a></div>`;

    if (!day || !day.photos.length) {
      main.innerHTML = head + '<p class="state">NO PHOTOS YET<small>New photos show up here automatically.</small></p>';
      return;
    }
    const photos = day.photos.map((p) => state.photos.get(p.key));
    main.innerHTML = head + (state.view === "list" ? listHTML(photos, false) : masonryHTML(photos, false));
  }

  function renderFavs() {
    const photos = Array.from(state.favs).map((k) => state.photos.get(k)).filter(Boolean)
      .sort((a, b) => (a.day + a.name).localeCompare(b.day + b.name));
    const head =
      '<div class="sec-head sec-head--split">' +
      '<a class="sec-head__left" href="#/" title="Back to all days">' +
      `<span class="back">${ICON.back}</span>` +
      `<span class="sec-icon sec-icon--heart">${ICON.heartFull}</span>` +
      '<h1 class="sec-title">YOUR FAVS</h1></a>' +
      `<button class="btn btn--line" type="button" data-act="dlall"${photos.length ? "" : " disabled"}>${ICON.download}DOWNLOAD ALL</button>` +
      "</div>";

    if (!photos.length) {
      main.innerHTML = head + '<p class="state">NO FAVS YET<small>Tap the heart on any photo to save it here.</small></p>';
      return;
    }
    main.innerHTML = head + (state.view === "list" ? listHTML(photos, true) : masonryHTML(photos, true));
  }

  function favButton(p, inFavs) {
    const on = state.favs.has(p.key);
    const icon = inFavs ? ICON.heartOff : on ? ICON.heartFull : ICON.heart;
    const label = inFavs ? "Remove from favs" : on ? "Remove from favs" : "Add to favs";
    return `<button class="ico" type="button" data-act="fav" data-key="${esc(p.key)}" aria-pressed="${on}" aria-label="${label}">${icon}</button>`;
  }

  function dlButton(p) {
    return `<button class="ico" type="button" data-act="dl" data-key="${esc(p.key)}" aria-label="Download ${esc(p.name)}">${ICON.download}</button>`;
  }

  function imgTag(p) {
    const w = p.w || 4, h = p.h || 5;
    return `<img src="${thumbUrl(p)}" width="${w}" height="${h}" loading="lazy" decoding="async" alt="${esc(p.name)}">`;
  }

  function masonryHTML(photos, inFavs) {
    const n = masonryCols();
    const cols = Array.from({ length: n }, () => ({ h: 0, items: [] }));
    photos.forEach((p) => {
      const ratio = p.w && p.h ? p.h / p.w : 1.25;
      let c = cols[0];
      for (const col of cols) if (col.h < c.h - 0.02) c = col;
      c.items.push(p);
      c.h += ratio + 0.08;
    });
    return '<div class="masonry">' + cols.map((c) =>
      '<div class="masonry__col">' + c.items.map((p) =>
        `<figure class="tile" data-key="${esc(p.key)}">${imgTag(p)}` +
        `<div class="tile__ov">${favButton(p, inFavs)}${dlButton(p)}</div></figure>`
      ).join("") + "</div>"
    ).join("") + "</div>";
  }

  function listHTML(photos, inFavs) {
    return '<ul class="rows">' + photos.map((p) =>
      `<li class="row" data-key="${esc(p.key)}">` +
      `<span class="row__thumb">${imgTag(p)}</span>` +
      `<span class="row__name">${esc(p.name)}</span>` +
      `<span class="row__actions">${favButton(p, inFavs)}${dlButton(p)}</span></li>`
    ).join("") + "</ul>";
  }

  // fade images in once loaded
  function watchImages() {
    $$("img", main).forEach((img) => {
      if (img.complete && img.naturalWidth) img.classList.add("is-loaded");
      else img.addEventListener("load", () => img.classList.add("is-loaded"), { once: true });
    });
  }

  /* ---------- favs ---------- */
  function toggleFav(key, btn) {
    if (state.favs.has(key)) state.favs.delete(key);
    else state.favs.add(key);
    saveFavs();

    if (route().name === "favs") { render({ keepScroll: true }); return; }
    const p = state.photos.get(key);
    if (btn && p) {
      const wrap = document.createElement("div");
      wrap.innerHTML = favButton(p, false);
      const next = wrap.firstChild;
      next.classList.add("pop");
      btn.replaceWith(next);
    }
  }

  /* ---------- downloads ---------- */
  async function fetchBlob(url) {
    const res = await fetch(url, { mode: "cors" });
    if (!res.ok) throw new Error("HTTP " + res.status);
    return res.blob();
  }

  function saveBlob(blob, name) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.rel = "noopener";
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  function fallbackOpen(p) {
    const sep = fullUrl(p).includes("?") ? "&" : "?";
    window.open(fullUrl(p) + sep + "dl=1", "_blank", "noopener");
  }

  // iPhone: share sheet lets people "Save Image" straight to Photos
  function canShareFile(file) {
    try { return isIOS && navigator.canShare && navigator.canShare({ files: [file] }); } catch (e) { return false; }
  }

  let pending = null;

  function openConfirm(key) {
    const p = state.photos.get(key);
    if (!p) return;
    pending = { p, blob: null };
    const job = pending;
    job.promise = fetchBlob(fullUrl(p)).then((b) => (job.blob = b)).catch(() => null);
    openOverlay("#dlg-confirm");
    $("#dlg-confirm-yes").focus();
  }

  async function confirmDownload() {
    const job = pending;
    closeOverlays();
    if (!job) return;
    const { p } = job;
    const type = (job.blob && job.blob.type) || "image/jpeg";

    // already downloaded: share/save inside the tap (needed on iOS)
    if (job.blob) {
      const file = new File([job.blob], p.name, { type });
      if (canShareFile(file)) {
        try { await navigator.share({ files: [file] }); return; }
        catch (e) { if (e && e.name === "AbortError") return; }
      }
      saveBlob(job.blob, p.name);
      return;
    }
    const blob = await job.promise;
    if (blob) saveBlob(blob, p.name);
    else fallbackOpen(p);
  }

  /* ---------- download all (favs) ---------- */
  function openEmail() {
    const input = $("#email-input");
    input.value = store.get("louie:email", "");
    input.classList.remove("is-error");
    $("#email-status").textContent = "";
    const btn = $("#email-submit");
    btn.disabled = false;
    btn.textContent = "GET MY PICS";
    openOverlay("#dlg-email");
    setTimeout(() => input.focus(), 50);
  }

  async function submitEmail(e) {
    e.preventDefault();
    const input = $("#email-input");
    const status = $("#email-status");
    const btn = $("#email-submit");
    const email = input.value.trim();

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      input.classList.add("is-error");
      status.textContent = "Please enter a valid email.";
      input.focus();
      return;
    }
    input.classList.remove("is-error");
    store.set("louie:email", email);

    const photos = Array.from(state.favs).map((k) => state.photos.get(k)).filter(Boolean);
    if (!photos.length) { closeOverlays(); return; }

    btn.disabled = true;
    status.textContent = "";

    fetch("/api/email", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ email, count: photos.length })
    }).catch(() => {});

    try {
      if (photos.length === 1) {
        btn.textContent = "PREPARING…";
        saveBlob(await fetchBlob(fullUrl(photos[0])), photos[0].name);
      } else {
        const files = new Array(photos.length);
        let done = 0;
        btn.textContent = `PREPARING 0/${photos.length}`;
        let next = 0;
        async function worker() {
          while (next < photos.length) {
            const i = next++;
            const p = photos[i];
            const blob = await fetchBlob(fullUrl(p));
            files[i] = { name: `${p.day}/${p.name}`, data: new Uint8Array(await blob.arrayBuffer()), date: new Date(p.t || Date.now()) };
            done++;
            btn.textContent = `PREPARING ${done}/${photos.length}`;
          }
        }
        await Promise.all([worker(), worker(), worker()]);
        saveBlob(window.makeZip(files), CFG.zipName);
      }
      btn.textContent = "DONE!";
      status.textContent = isIOS ? "Check your Downloads in the Files app." : "Check your downloads folder.";
      setTimeout(closeOverlays, 2600);
    } catch (err) {
      console.error(err);
      btn.disabled = false;
      btn.textContent = "TRY AGAIN";
      status.textContent = "Something went wrong. Please try again.";
    }
  }

  /* ---------- overlays ---------- */
  let lastFocus = null;
  function openOverlay(sel) {
    lastFocus = document.activeElement;
    $(sel).hidden = false;
    document.body.classList.add("is-locked");
  }
  function closeOverlays() {
    $$(".dim").forEach((d) => (d.hidden = true));
    document.body.classList.remove("is-locked");
    if (lastFocus && lastFocus.focus) lastFocus.focus({ preventScroll: true });
  }
  const overlayOpen = () => $$(".dim").some((d) => !d.hidden);

  /* ---------- events ---------- */
  main.addEventListener("click", (e) => {
    const act = e.target.closest("[data-act]");
    if (act) {
      e.preventDefault();
      const key = act.dataset.key;
      if (act.dataset.act === "fav") toggleFav(key, act);
      else if (act.dataset.act === "dl") openConfirm(key);
      else if (act.dataset.act === "dlall") openEmail();
      return;
    }
    // touch: first tap on a photo shows its buttons
    const tile = e.target.closest(".tile");
    if (tile) {
      const wasActive = tile.classList.contains("is-active");
      $$(".tile.is-active", main).forEach((t) => t.classList.remove("is-active"));
      if (!wasActive || !isTouch) tile.classList.add("is-active");
    }
  });

  // tap outside a photo hides its buttons
  document.addEventListener("click", (e) => {
    if (!e.target.closest(".tile")) $$(".tile.is-active", main).forEach((t) => t.classList.remove("is-active"));
  });

  $$(".hdr__btn[data-view]").forEach((b) =>
    b.addEventListener("click", () => {
      state.view = b.dataset.view;
      store.set("louie:view", state.view);
      render({ keepScroll: false });
    })
  );

  $("#dlg-confirm-yes").addEventListener("click", confirmDownload);
  $("#email-form").addEventListener("submit", submitEmail);
  $$("[data-close]").forEach((b) => b.addEventListener("click", closeOverlays));
  $$(".dim").forEach((d) => d.addEventListener("click", (e) => { if (e.target === d && !$("#email-submit").disabled) closeOverlays(); }));
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && overlayOpen()) closeOverlays(); });

  window.addEventListener("hashchange", () => render());

  let resizeT, lastCols = masonryCols(), lastMobile = isMobile();
  window.addEventListener("resize", () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(() => {
      setPageWidth();
      const c = masonryCols(), m = isMobile();
      if (c !== lastCols || m !== lastMobile) { lastCols = c; lastMobile = m; render({ keepScroll: true }); }
    }, 120);
  });

  // keep the gallery fresh while people browse
  const refresh = () => { if (!document.hidden && !overlayOpen()) load(true); };
  setInterval(refresh, Math.max(30, CFG.refreshSeconds) * 1000);
  document.addEventListener("visibilitychange", refresh);

  /* ---------- go ---------- */
  setPageWidth();
  // also when a scrollbar appears/disappears (no resize event for that)
  if ("ResizeObserver" in window) new ResizeObserver(setPageWidth).observe(root);
  render();
  load(false);
})();