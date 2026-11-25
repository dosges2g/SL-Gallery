/* =========================================================
   LOUIE'S GALLERY — upload page (/upload)
   Each photo is uploaded as-is, plus a light version (max 900px)
   made in the browser for the gallery grid.
   ========================================================= */
(function () {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const THUMB_MAX = 900;
  const PARALLEL = 3;
  const ACCEPT = /^image\/(jpeg|png|webp)$/;

  let user = sessionStorage.getItem("louie:user") || "";
  let key = sessionStorage.getItem("louie:key") || "";
  const authHeaders = () => ({ "x-upload-user": user, "x-upload-key": key });
  let days = [];
  const queue = [];
  let running = 0;

  const MONTHS = ["JAN.", "FEB.", "MAR.", "APR.", "MAY", "JUN.", "JUL.", "AUG.", "SEP.", "OCT.", "NOV.", "DEC."];
  const dayLabel = (id) => {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(id);
    return m ? `${MONTHS[+m[2] - 1]} ${m[3]} [${m[1]}]` : id.toUpperCase();
  };
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const encKey = (k) => k.split("/").map(encodeURIComponent).join("/");
  const mb = (b) => (b / 1048576).toFixed(1) + " MB";

  function today() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  /* ---------- login ---------- */
  async function check(u, pass) {
    const res = await fetch("/api/auth", { headers: { "x-upload-user": u, "x-upload-key": pass } });
    if (res.ok) return true;
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Wrong user or password");
  }

  $("#login-form").addEventListener("submit", async (e) => {
    e.preventDefault();
    const u = $("#username").value.trim();
    const pass = $("#password").value;
    const msg = $("#login-msg");
    msg.textContent = "Checking…";
    try {
      await check(u, pass);
      user = u;
      key = pass;
      sessionStorage.setItem("louie:user", user);
      sessionStorage.setItem("louie:key", key);
      start();
    } catch (err) {
      msg.textContent = err.message;
    }
  });

  $("#logout").addEventListener("click", () => {
    sessionStorage.removeItem("louie:user");
    sessionStorage.removeItem("louie:key");
    location.reload();
  });

  /* ---------- day ---------- */
  const dayInput = $("#day");
  dayInput.value = today();
  dayInput.addEventListener("change", () => { if (!dayInput.value) dayInput.value = today(); showDay(); });

  function showDay() {
    $("#day-label").textContent = dayLabel(dayInput.value);
    $("#chips").innerHTML = days.map((d) =>
      `<button class="btn btn--line${d.id === dayInput.value ? " is-on" : ""}" type="button" data-day="${esc(d.id)}">${esc(dayLabel(d.id))} · ${d.photos.length}</button>`
    ).join("");
    const day = days.find((d) => d.id === dayInput.value);
    const photos = day ? day.photos : [];
    $("#count").textContent = photos.length;
    $("#existing").innerHTML = photos.length
      ? photos.map((p) =>
          `<figure><img src="/media/thumbs/${encKey(p.key)}" alt="" loading="lazy">` +
          `<figcaption>${esc(p.name)}</figcaption>` +
          `<button class="del" type="button" data-key="${esc(p.key)}" title="Delete ${esc(p.name)}">✕</button></figure>`
        ).join("")
      : '<p class="up-empty">No photos in this day yet.</p>';
  }

  $("#chips").addEventListener("click", (e) => {
    const b = e.target.closest("[data-day]");
    if (!b) return;
    dayInput.value = b.dataset.day;
    showDay();
  });

  async function refresh() {
    try {
      const res = await fetch("/api/gallery?fresh=1", { cache: "no-store" });
      const data = await res.json();
      days = data.days || [];
    } catch (e) { /* keep previous */ }
    showDay();
  }

  $("#existing").addEventListener("click", async (e) => {
    const b = e.target.closest(".del");
    if (!b) return;
    if (!confirm(`Delete ${b.dataset.key.split("/").pop()}? It will disappear from the gallery.`)) return;
    b.disabled = true;
    const res = await fetch("/api/delete", {
      method: "POST",
      headers: Object.assign({ "content-type": "application/json" }, authHeaders()),
      body: JSON.stringify({ key: b.dataset.key })
    });
    if (!res.ok) alert("Couldn't delete it. Try again.");
    refresh();
  });

  /* ---------- CRC32 (for the zip downloads) ---------- */
  const CRC_TABLE = (() => {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  async function crc32(file) {
    const bytes = new Uint8Array(await file.arrayBuffer());
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }

  /* ---------- thumbnails ---------- */
  async function makeThumb(file) {
    let src;
    try {
      src = await createImageBitmap(file, { imageOrientation: "from-image" });
    } catch (e) {
      src = await new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error("Can't read this image"));
        img.src = URL.createObjectURL(file);
      });
    }
    const w = src.width || src.naturalWidth;
    const h = src.height || src.naturalHeight;
    const scale = Math.min(1, THUMB_MAX / Math.max(w, h));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(w * scale);
    canvas.height = Math.round(h * scale);
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(src, 0, 0, canvas.width, canvas.height);
    if (src.close) src.close();
    const blob = await new Promise((r) => canvas.toBlob(r, "image/jpeg", 0.82));
    if (!blob) throw new Error("Can't make preview");
    return { blob, w, h };
  }

  /* ---------- queue ---------- */
  function addFiles(list) {
    const day = dayInput.value;
    Array.from(list).forEach((file) => {
      const li = document.createElement("li");
      li.innerHTML = `<span class="nm">${esc(file.name)} · ${mb(file.size)}</span><span class="st">WAITING</span><span class="bar"></span>`;
      $("#queue").appendChild(li);
      const item = { file, day, li, status: "waiting" };
      if (!ACCEPT.test(file.type)) {
        setStatus(item, "error", "NOT JPG / PNG / WEBP");
      } else if (file.size > 95 * 1048576) {
        setStatus(item, "error", "TOO BIG (MAX 95 MB)");
      } else {
        queue.push(item);
      }
    });
    summary();
    pump();
  }

  function setStatus(item, status, text, pct) {
    item.status = status;
    item.li.className = status === "done" ? "is-done" : status === "error" ? "is-error" : "";
    item.li.querySelector(".st").textContent = text;
    if (pct != null) item.li.querySelector(".bar").style.width = pct + "%";
    summary();
  }

  function summary() {
    const items = Array.from($("#queue").children);
    $("#queue-head").hidden = !items.length;
    const done = items.filter((li) => li.classList.contains("is-done")).length;
    const err = items.filter((li) => li.classList.contains("is-error")).length;
    const left = items.length - done - err;
    $("#queue-summary").textContent =
      `${done} uploaded` + (err ? ` · ${err} failed` : "") + (left ? ` · ${left} to go — keep this tab open` : " · all done");
  }

  function pump() {
    while (running < PARALLEL && queue.length) {
      const item = queue.shift();
      running++;
      upload(item).finally(() => {
        running--;
        pump();
        if (!running && !queue.length) refresh();
      });
    }
  }

  async function upload(item) {
    try {
      setStatus(item, "working", "PREPARING");
      const t = await makeThumb(item.file);
      const crc = await crc32(item.file);
      const form = new FormData();
      form.append("crc", crc);
      form.append("day", item.day);
      form.append("w", t.w);
      form.append("h", t.h);
      form.append("thumb", t.blob, "thumb.jpg");
      form.append("file", item.file, item.file.name);

      await new Promise((resolve, reject) => {
        const xhr = new XMLHttpRequest();
        xhr.open("POST", "/api/upload");
        xhr.setRequestHeader("x-upload-user", user);
        xhr.setRequestHeader("x-upload-key", key);
        xhr.upload.onprogress = (e) => {
          if (e.lengthComputable) {
            const pct = Math.round((e.loaded / e.total) * 100);
            setStatus(item, "working", `UPLOADING ${pct}%`, pct);
          }
        };
        xhr.onload = () => {
          let data = {};
          try { data = JSON.parse(xhr.responseText); } catch (e) { /* ignore */ }
          if (xhr.status >= 200 && xhr.status < 300) resolve(data);
          else reject(new Error(data.error || "HTTP " + xhr.status));
        };
        xhr.onerror = () => reject(new Error("Connection lost"));
        xhr.send(form);
      });
      setStatus(item, "done", "DONE ✓", 100);
    } catch (err) {
      setStatus(item, "error", ("ERROR: " + err.message).toUpperCase(), 0);
    }
  }

  $("#files").addEventListener("change", (e) => { addFiles(e.target.files); e.target.value = ""; });

  const drop = $("#drop");
  ["dragenter", "dragover"].forEach((ev) => drop.addEventListener(ev, (e) => { e.preventDefault(); drop.classList.add("is-over"); }));
  ["dragleave", "drop"].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove("is-over")));
  drop.addEventListener("drop", (e) => { e.preventDefault(); if (e.dataTransfer.files.length) addFiles(e.dataTransfer.files); });

  $("#queue-clear").addEventListener("click", () => {
    Array.from($("#queue").children).forEach((li) => {
      if (li.classList.contains("is-done") || li.classList.contains("is-error")) li.remove();
    });
    summary();
  });

  window.addEventListener("beforeunload", (e) => {
    if (running || queue.length) { e.preventDefault(); e.returnValue = ""; }
  });

  /* ---------- emails csv ---------- */
  $("#emails").addEventListener("click", async () => {
    const res = await fetch("/api/email", { headers: authHeaders() });
    if (!res.ok) { alert("Couldn't get the emails."); return; }
    const blob = await res.blob();
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = "louies-gallery-emails.csv";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  });

  /* ---------- go ---------- */
  function start() {
    $("#login").hidden = true;
    $("#app").hidden = false;
    refresh();
  }

  const setPageWidth = () =>
    document.documentElement.style.setProperty("--page-w", document.documentElement.clientWidth + "px");
  setPageWidth();
  window.addEventListener("resize", setPageWidth);
  if ("ResizeObserver" in window) new ResizeObserver(setPageWidth).observe(document.documentElement);

  if (user && key) check(user, key).then(start).catch(() => { sessionStorage.removeItem("louie:user"); sessionStorage.removeItem("louie:key"); });
})();