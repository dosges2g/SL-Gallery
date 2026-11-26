var __defProp = Object.defineProperty;
var __name = (target, value) => __defProp(target, "name", { value, configurable: true });

// .wrangler/tmp/pages-SDyDmR/functionsWorker-0.41112882036779275.mjs
var __defProp2 = Object.defineProperty;
var __name2 = /* @__PURE__ */ __name((target, value) => __defProp2(target, "name", { value, configurable: true }), "__name");
function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}
__name(json, "json");
__name2(json, "json");
function missingBucket(env) {
  if (env.BUCKET) return null;
  return json({ error: 'R2 bucket binding "BUCKET" is missing. See README, step 3.' }, 500);
}
__name(missingBucket, "missingBucket");
__name2(missingBucket, "missingBucket");
function same(a, b) {
  if (!b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < b.length; i++) diff |= b.charCodeAt(i) ^ a.charCodeAt(i);
  return diff === 0;
}
__name(same, "same");
__name2(same, "same");
function isAuthorized(request, env) {
  const user = request.headers.get("x-upload-user") || "";
  const key = request.headers.get("x-upload-key") || "";
  const okUser = same(user.trim().toLowerCase(), String(env.UPLOAD_USER || "").trim().toLowerCase());
  const okPass = same(key, String(env.UPLOAD_PASSWORD || ""));
  return okUser && okPass;
}
__name(isAuthorized, "isAuthorized");
__name2(isAuthorized, "isAuthorized");
var DAY_RE = /^[a-z0-9][a-z0-9-]{0,39}$/i;
function cleanName(name) {
  const raw = String(name || "photo").normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const dot = raw.lastIndexOf(".");
  let base = dot > 0 ? raw.slice(0, dot) : raw;
  let ext = dot > 0 ? raw.slice(dot + 1).toLowerCase() : "jpg";
  if (ext === "jpeg") ext = "jpg";
  if (!["jpg", "png", "webp"].includes(ext)) ext = "jpg";
  base = base.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 100) || "photo";
  return `${base}.${ext}`;
}
__name(cleanName, "cleanName");
__name2(cleanName, "cleanName");
function galleryCacheKey(request) {
  return new Request(new URL("/api/gallery", request.url).toString());
}
__name(galleryCacheKey, "galleryCacheKey");
__name2(galleryCacheKey, "galleryCacheKey");
async function purgeGallery(request) {
  try {
    await caches.default.delete(galleryCacheKey(request));
  } catch (e) {
  }
}
__name(purgeGallery, "purgeGallery");
__name2(purgeGallery, "purgeGallery");
async function onRequestGet({ request, env }) {
  if (!env.UPLOAD_USER || !env.UPLOAD_PASSWORD) {
    return json({ error: "UPLOAD_USER / UPLOAD_PASSWORD are not set. See README, step 5." }, 500);
  }
  if (isAuthorized(request, env)) return json({ ok: true });
  await new Promise((r) => setTimeout(r, 900));
  return json({ error: "Wrong user or password" }, 401);
}
__name(onRequestGet, "onRequestGet");
__name2(onRequestGet, "onRequestGet");
async function onRequestPost({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  if (!isAuthorized(request, env)) return json({ error: "Wrong user or password" }, 401);
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Invalid body" }, 400);
  }
  const key = String(body.key || "");
  if (!/^[^/]+\/[^/]+$/.test(key) || key.includes("..")) return json({ error: "Invalid key" }, 400);
  await env.BUCKET.delete([`thumbs/${key}`, `photos/${key}`]);
  await purgeGallery(request);
  return json({ ok: true });
}
__name(onRequestPost, "onRequestPost");
__name2(onRequestPost, "onRequestPost");
var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
async function onRequestPost2({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Invalid body" }, 400);
  }
  const email = String(body.email || "").trim().toLowerCase();
  if (email.length > 200 || !EMAIL_RE.test(email)) return json({ error: "Invalid email" }, 400);
  const count = Math.max(0, Math.min(1e4, parseInt(body.count, 10) || 0));
  const at = (/* @__PURE__ */ new Date()).toISOString();
  const id = `${at.replace(/[:.]/g, "-")}-${crypto.randomUUID()}`;
  await env.BUCKET.put(`emails/${id}.json`, JSON.stringify({ email, photos: count, at }), {
    httpMetadata: { contentType: "application/json" },
    customMetadata: { email, photos: String(count), at }
  });
  return json({ ok: true });
}
__name(onRequestPost2, "onRequestPost2");
__name2(onRequestPost2, "onRequestPost");
async function onRequestGet2({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  if (!isAuthorized(request, env)) return json({ error: "Wrong user or password" }, 401);
  const rows = [];
  let cursor;
  do {
    const page2 = await env.BUCKET.list({ prefix: "emails/", cursor, limit: 1e3, include: ["customMetadata"] });
    for (const o of page2.objects) {
      const m = o.customMetadata || {};
      if (m.email) rows.push([m.at || "", m.email, m.photos || "0"]);
    }
    cursor = page2.truncated ? page2.cursor : void 0;
  } while (cursor);
  rows.sort((a, b) => a[0].localeCompare(b[0]));
  const csv = [["date", "email", "photos"], ...rows].map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
  return new Response("\uFEFF" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="louies-gallery-emails.csv"',
      "cache-control": "no-store"
    }
  });
}
__name(onRequestGet2, "onRequestGet2");
__name2(onRequestGet2, "onRequestGet");
function fmt(d) {
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}
__name(fmt, "fmt");
__name2(fmt, "fmt");
var RED = "#9b292c";
var CREAM = "#f7e0d2";
var SITE = "https://www.skinnylouie.com/";
var INSTAGRAM = "https://www.instagram.com/skinnylouie.burgers";
var TIKTOK = "https://www.tiktok.com/@skinnylouie.burgers";
var MAX_ROWS = 40;
var TITLE_FONT = "'Liberator','Arial Narrow',Arial,Helvetica,sans-serif";
var MONO_FONT = "'Roboto Mono',Menlo,Consolas,'Liberation Mono','Courier New',monospace";
var BUTTON_AS_IMAGE = false;
var enc = /* @__PURE__ */ __name2((key) => key.split("/").map(encodeURIComponent).join("/"), "enc");
var esc = /* @__PURE__ */ __name2((t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]), "esc");
function photoLinks(base, key) {
  return {
    name: key.split("/").pop(),
    thumb: `${base}/media/thumbs/${enc(key)}`,
    download: `${base}/media/photos/${enc(key)}?dl=1`
  };
}
__name(photoLinks, "photoLinks");
__name2(photoLinks, "photoLinks");
function emailText({ link, base, files, expires }) {
  const n = files.length;
  return `SKINNY LOUIE

Hi! Your files are ready.
Click the link to collect the ${n} pic${n === 1 ? "" : "s"} you selected from our gallery:

DOWNLOAD ALL PICS
${link}

${files.slice(0, MAX_ROWS).map((k) => {
    const p = photoLinks(base, k);
    return `${p.name}
${p.download}`;
  }).join("\n\n")}

The links work until ${fmt(expires)}.

ENJOY AND SHARE
Tag us if you post them (@skinnylouie.burgers): ${INSTAGRAM}
See u around ;)

${SITE}`;
}
__name(emailText, "emailText");
__name2(emailText, "emailText");
function emailHTML({ link, base, files, expires }) {
  const n = files.length;
  const img = /* @__PURE__ */ __name2((file) => `${base}/img/email/${file}`, "img");
  const rows = files.slice(0, MAX_ROWS).map((k) => {
    const p = photoLinks(base, k);
    return `
      <tr>
        <td width="56" valign="top" style="padding:0 0 14px;">
          <a href="${p.download}"><img src="${p.thumb}" width="56" alt="" style="display:block;width:56px;height:auto;border:0;"></a>
        </td>
        <td valign="top" style="padding:0 10px 14px 14px;">
          <div class="fname" style="font-family:${MONO_FONT};font-size:17px;line-height:1.25;color:${RED};text-transform:uppercase;overflow-wrap:anywhere;word-break:break-word;">${esc(p.name)}</div>
          <a href="${p.download}" style="display:inline-block;margin-top:8px;background:none;font-family:${TITLE_FONT};font-weight:bold;font-size:15px;line-height:1;letter-spacing:.3px;color:${RED};text-decoration:underline;text-underline-offset:2px;">DOWNLOAD THIS</a>
        </td>
        <td width="24" valign="top" align="right" style="padding:24px 0 14px;">
          <a href="${p.download}"><img src="${img("download.png")}" width="20" height="20" alt="Download" style="display:block;border:0;"></a>
        </td>
      </tr>`;
  }).join("");
  const more = n > MAX_ROWS ? `<tr><td colspan="3" style="padding:4px 0 0;font-family:${MONO_FONT};font-size:13px;color:${RED};">+ ${n - MAX_ROWS} more in the zip</td></tr>` : "";
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>Your pics are ready</title>
<style>
  @font-face { font-family: 'Liberator'; src: url('${base}/fonts/Liberator-Medium.otf') format('opentype'); font-weight: 400 800; }
  @font-face { font-family: 'Roboto Mono'; src: url('${base}/fonts/RobotoMono-Regular.ttf') format('truetype'); font-weight: 400; }
  @font-face { font-family: 'Roboto Mono'; src: url('${base}/fonts/RobotoMono-SemiBold.ttf') format('truetype'); font-weight: 600 700; }
  @media (max-width: 620px) {
    .px { padding-left: 24px !important; padding-right: 24px !important; }
    .h1 { font-size: 23px !important; }
    .fname { font-size: 13px !important; }
    .btn { font-size: 24px !important; padding: 16px 28px 13px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your ${n} pic${n === 1 ? "" : "s"} from Louie's Gallery ${n === 1 ? "is" : "are"} ready to download.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;">
<tr><td align="center">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">

    <tr><td class="px" style="padding:44px 48px 0;">
      <a href="${SITE}"><img src="${img("sl-logo.png")}" width="300" alt="Skinny Louie" style="display:block;width:300px;max-width:75%;height:auto;border:0;"></a>
    </td></tr>

    <tr><td class="px h1" style="padding:64px 48px 0;font-family:${MONO_FONT};font-weight:bold;font-size:27px;line-height:1.25;color:${RED};">
      Hi! Your files are ready
    </td></tr>
    <tr><td class="px" style="padding:12px 48px 0;font-family:${MONO_FONT};font-size:16px;line-height:1.4;color:${RED};">
      Click the download button to collect the ${n === 1 ? "pic" : `${n} pics`} you selected from our gallery.
    </td></tr>

    <tr><td align="center" class="px" style="padding:48px 48px 0;">
      ${BUTTON_AS_IMAGE ? `<a href="${link}" style="display:inline-block;background:${RED};padding:22px 48px;"><img src="${img("download-all.png")}" width="250" alt="DOWNLOAD ALL PICS" style="display:block;width:250px;max-width:100%;height:auto;border:0;font-family:${TITLE_FONT};font-weight:bold;font-size:28px;color:${CREAM};"></a>` : `<a class="btn" href="${link}" style="display:inline-block;background:${RED};color:${CREAM};font-family:${TITLE_FONT};font-weight:bold;font-size:30px;line-height:1;letter-spacing:.5px;text-decoration:none;padding:20px 48px 16px;">DOWNLOAD ALL PICS</a>`}
    </td></tr>

    <tr><td class="px" style="padding:52px 48px 30px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}${more}</table>
      <div style="padding-top:12px;font-family:${MONO_FONT};font-size:12px;line-height:1.4;color:${RED};opacity:.8;">The links work until ${fmt(expires)}.</div>
    </td></tr>

    <tr><td bgcolor="${RED}" style="background:${RED};padding:30px 30px 22px;">
      <img src="${img("enjoy-and-share.png")}" width="240" alt="ENJOY AND SHARE" style="display:block;width:240px;max-width:100%;height:auto;border:0;font-family:${TITLE_FONT};font-weight:bold;font-size:28px;color:${CREAM};">
      <div style="padding-top:14px;font-family:${MONO_FONT};font-size:14px;line-height:1.35;color:${CREAM};">
        Tag us if you post them (<a href="${INSTAGRAM}" style="color:${CREAM};text-decoration:underline;">@skinnylouie.burgers</a>)<br>See u around ;)
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
        <tr>
          <td valign="bottom"><a href="${SITE}"><img src="${img("sl-badge.png")}" width="92" height="92" alt="Skinny Louie" style="display:block;border:0;"></a></td>
          <td valign="bottom" align="right">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="padding-right:16px;"><a href="${INSTAGRAM}"><img src="${img("instagram.png")}" width="32" height="32" alt="Instagram" style="display:block;border:0;"></a></td>
              <td><a href="${TIKTOK}"><img src="${img("tiktok.png")}" width="32" height="32" alt="TikTok" style="display:block;border:0;"></a></td>
            </tr></table>
          </td>
        </tr>
      </table>
    </td></tr>

  </table>
  <p style="margin:16px 0 24px;font-family:${MONO_FONT};font-size:11px;color:${RED};opacity:.7;">This is an automatic email, please don\u2019t reply.</p>
</td></tr>
</table>
</body>
</html>`;
}
__name(emailHTML, "emailHTML");
__name2(emailHTML, "emailHTML");
async function onRequestGet3({ request, env }) {
  if (env.EMAIL_PREVIEW !== "1" || !env.BUCKET) return new Response("Not found", { status: 404 });
  const url = new URL(request.url);
  const n = Math.max(1, Math.min(200, parseInt(url.searchParams.get("n"), 10) || 3));
  const wantDay = url.searchParams.get("day");
  const keys = [];
  let cursor;
  do {
    const page2 = await env.BUCKET.list({ prefix: "thumbs/", cursor, limit: 1e3 });
    page2.objects.forEach((o) => keys.push(o.key.slice("thumbs/".length)));
    cursor = page2.truncated ? page2.cursor : void 0;
  } while (cursor);
  const days = [...new Set(keys.map((k) => k.split("/")[0]))].sort();
  const day = wantDay || days[days.length - 1];
  const files = keys.filter((k) => k.startsWith(day + "/")).sort().slice(0, n);
  const base = (env.SITE_URL || url.origin).replace(/\/+$/, "");
  const expires = new Date(Date.now() + 30 * 864e5);
  const id = crypto.randomUUID();
  await env.BUCKET.put(`zips/${id}.json`, JSON.stringify({ email: "preview", keys: files, at: (/* @__PURE__ */ new Date()).toISOString(), expires: expires.toISOString() }), {
    httpMetadata: { contentType: "application/json" }
  });
  const data = { link: `${base}/download/${id}`, base, files, expires };
  if (url.searchParams.has("text")) {
    return new Response(emailText(data), { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return new Response(emailHTML(data), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}
__name(onRequestGet3, "onRequestGet3");
__name2(onRequestGet3, "onRequestGet");
async function onRequestGet4({ request, env, waitUntil }) {
  const err = missingBucket(env);
  if (err) return err;
  const fresh = new URL(request.url).searchParams.has("fresh");
  const cacheKey = galleryCacheKey(request);
  if (!fresh) {
    try {
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
    } catch (e) {
    }
  }
  const days = /* @__PURE__ */ new Map();
  let cursor;
  do {
    const page2 = await env.BUCKET.list({ prefix: "thumbs/", cursor, limit: 1e3, include: ["customMetadata"] });
    for (const obj of page2.objects) {
      const rest = obj.key.slice("thumbs/".length);
      const slash = rest.indexOf("/");
      if (slash < 1 || slash === rest.length - 1) continue;
      const day = rest.slice(0, slash);
      const name = rest.slice(slash + 1);
      const meta = obj.customMetadata || {};
      if (!days.has(day)) days.set(day, []);
      days.get(day).push({
        key: rest,
        name,
        w: parseInt(meta.w, 10) || 0,
        h: parseInt(meta.h, 10) || 0,
        size: parseInt(meta.size, 10) || 0,
        t: obj.uploaded ? new Date(obj.uploaded).getTime() : 0
      });
    }
    cursor = page2.truncated ? page2.cursor : void 0;
  } while (cursor);
  const body = {
    updated: Date.now(),
    days: Array.from(days.entries()).sort(([a], [b]) => a.localeCompare(b)).map(([id, photos]) => ({ id, photos: photos.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })) }))
  };
  const res = json(body, 200, { "cache-control": "public, max-age=20" });
  if (!fresh) {
    try {
      waitUntil(caches.default.put(cacheKey, res.clone()));
    } catch (e) {
    }
  }
  return res;
}
__name(onRequestGet4, "onRequestGet4");
__name2(onRequestGet4, "onRequestGet");
var EMAIL_RE2 = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
var KEY_RE = /^[^/]+\/[^/]+$/;
var MAX_FILES = 150;
var VALID_DAYS = 30;
async function onRequestPost3({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  let body;
  try {
    body = await request.json();
  } catch (e) {
    return json({ error: "Invalid body" }, 400);
  }
  const email = String(body.email || "").trim().toLowerCase();
  if (email.length > 200 || !EMAIL_RE2.test(email)) return json({ error: "Invalid email" }, 400);
  const keys = Array.from(new Set((Array.isArray(body.keys) ? body.keys : []).map(String))).filter((k) => KEY_RE.test(k) && !k.includes("..")).slice(0, MAX_FILES);
  if (!keys.length) return json({ error: "No photos" }, 400);
  const at = /* @__PURE__ */ new Date();
  await env.BUCKET.put(
    `emails/${at.toISOString().replace(/[:.]/g, "-")}-${crypto.randomUUID()}.json`,
    JSON.stringify({ email, photos: keys.length, at: at.toISOString() }),
    {
      httpMetadata: { contentType: "application/json" },
      customMetadata: { email, photos: String(keys.length), at: at.toISOString() }
    }
  );
  const heads = await Promise.all(keys.map((k) => env.BUCKET.head(`photos/${k}`)));
  const found = keys.filter((k, i) => heads[i]);
  if (!found.length) return json({ error: "Photos not found" }, 404);
  if (heads.some((h) => h && !(h.customMetadata && h.customMetadata.crc))) {
    return json({ sent: false, reason: "old-photos" });
  }
  const id = crypto.randomUUID();
  const expires = new Date(at.getTime() + VALID_DAYS * 864e5);
  await env.BUCKET.put(`zips/${id}.json`, JSON.stringify({ email, keys: found, at: at.toISOString(), expires: expires.toISOString() }), {
    httpMetadata: { contentType: "application/json" }
  });
  const base = (env.SITE_URL || new URL(request.url).origin).replace(/\/+$/, "");
  const link = `${base}/download/${id}`;
  if (!env.RESEND_API_KEY || !env.MAIL_FROM) return json({ sent: false, reason: "email-not-configured", link });
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({
        from: env.MAIL_FROM,
        to: [email],
        subject: "Your pics from Louie's Gallery are ready",
        html: emailHTML({ link, base, files: found, expires }),
        text: emailText({ link, base, files: found, expires })
      })
    });
    if (!res.ok) {
      console.error("Resend error", res.status, await res.text());
      return json({ sent: false, reason: "send-failed", link });
    }
  } catch (e) {
    console.error(e);
    return json({ sent: false, reason: "send-failed", link });
  }
  return json({ sent: true });
}
__name(onRequestPost3, "onRequestPost3");
__name2(onRequestPost3, "onRequestPost");
var MAX_BYTES = 95 * 1024 * 1024;
async function onRequestPost4({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  if (!isAuthorized(request, env)) return json({ error: "Wrong user or password" }, 401);
  let form;
  try {
    form = await request.formData();
  } catch (e) {
    return json({ error: "Invalid upload" }, 400);
  }
  const day = String(form.get("day") || "").trim();
  const file = form.get("file");
  const thumb = form.get("thumb");
  const w = parseInt(form.get("w"), 10) || 0;
  const h = parseInt(form.get("h"), 10) || 0;
  const crc = String(form.get("crc") || "");
  if (!DAY_RE.test(day)) return json({ error: "Invalid day" }, 400);
  if (!file || typeof file === "string" || !thumb || typeof thumb === "string") {
    return json({ error: "Missing file" }, 400);
  }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return json({ error: "Only JPG, PNG or WEBP" }, 415);
  if (file.size > MAX_BYTES) return json({ error: "File too big (max 95 MB)" }, 413);
  let name = cleanName(file.name);
  const dot = name.lastIndexOf(".");
  const base = name.slice(0, dot);
  const ext = name.slice(dot);
  for (let i = 2; await env.BUCKET.head(`photos/${day}/${name}`); i++) {
    name = `${base}-${i}${ext}`;
    if (i > 500) return json({ error: "Too many files with this name" }, 409);
  }
  const meta = { w: String(w), h: String(h), size: String(file.size) };
  if (/^\d{1,10}$/.test(crc)) meta.crc = crc;
  await env.BUCKET.put(`photos/${day}/${name}`, file, {
    httpMetadata: { contentType: file.type },
    customMetadata: meta
  });
  await env.BUCKET.put(`thumbs/${day}/${name}`, thumb, {
    httpMetadata: { contentType: thumb.type || "image/jpeg" },
    customMetadata: meta
  });
  await purgeGallery(request);
  return json({ ok: true, key: `${day}/${name}`, name });
}
__name(onRequestPost4, "onRequestPost4");
__name2(onRequestPost4, "onRequestPost");
var enc2 = new TextEncoder();
function dos(date) {
  const d = date instanceof Date && !isNaN(date) ? date : new Date(date || Date.now());
  return {
    time: d.getUTCHours() << 11 | d.getUTCMinutes() << 5 | Math.floor(d.getUTCSeconds() / 2),
    day: Math.max(1980, d.getUTCFullYear()) - 1980 << 9 | d.getUTCMonth() + 1 << 5 | d.getUTCDate()
  };
}
__name(dos, "dos");
__name2(dos, "dos");
function localHeader(e) {
  const b = new Uint8Array(30 + e.nameBytes.length);
  const v = new DataView(b.buffer);
  v.setUint32(0, 67324752, true);
  v.setUint16(4, 20, true);
  v.setUint16(6, 2048, true);
  v.setUint16(8, 0, true);
  v.setUint16(10, e.dos.time, true);
  v.setUint16(12, e.dos.day, true);
  v.setUint32(14, e.crc, true);
  v.setUint32(18, e.size, true);
  v.setUint32(22, e.size, true);
  v.setUint16(26, e.nameBytes.length, true);
  v.setUint16(28, 0, true);
  b.set(e.nameBytes, 30);
  return b;
}
__name(localHeader, "localHeader");
__name2(localHeader, "localHeader");
function centralDirectory(entries) {
  const parts = [];
  let size = 0;
  for (const e of entries) {
    const b = new Uint8Array(46 + e.nameBytes.length);
    const v2 = new DataView(b.buffer);
    v2.setUint32(0, 33639248, true);
    v2.setUint16(4, 20, true);
    v2.setUint16(6, 20, true);
    v2.setUint16(8, 2048, true);
    v2.setUint16(10, 0, true);
    v2.setUint16(12, e.dos.time, true);
    v2.setUint16(14, e.dos.day, true);
    v2.setUint32(16, e.crc, true);
    v2.setUint32(20, e.size, true);
    v2.setUint32(24, e.size, true);
    v2.setUint16(28, e.nameBytes.length, true);
    v2.setUint32(42, e.offset, true);
    b.set(e.nameBytes, 46);
    parts.push(b);
    size += b.length;
  }
  const end = new Uint8Array(22);
  const v = new DataView(end.buffer);
  v.setUint32(0, 101010256, true);
  v.setUint16(8, entries.length, true);
  v.setUint16(10, entries.length, true);
  v.setUint32(12, size, true);
  v.setUint32(16, entries.reduce((s, e) => s + 30 + e.nameBytes.length + e.size, 0), true);
  parts.push(end);
  return parts;
}
__name(centralDirectory, "centralDirectory");
__name2(centralDirectory, "centralDirectory");
function zipStream(bucket, files, waitUntil) {
  let offset = 0;
  const entries = files.map((f) => {
    const e = { ...f, nameBytes: enc2.encode(f.name), dos: dos(f.date), offset };
    offset += 30 + e.nameBytes.length + f.size;
    return e;
  });
  const tail = centralDirectory(entries);
  const total = offset + tail.reduce((s, p) => s + p.length, 0);
  const { readable, writable } = new FixedLengthStream(total);
  const pump = /* @__PURE__ */ __name2(async () => {
    for (const e of entries) {
      let w2 = writable.getWriter();
      await w2.write(localHeader(e));
      w2.releaseLock();
      const obj = await bucket.get(e.key);
      if (!obj) throw new Error("Missing " + e.key);
      await obj.body.pipeTo(writable, { preventClose: true });
    }
    const w = writable.getWriter();
    for (const p of tail) await w.write(p);
    await w.close();
  }, "pump");
  waitUntil(pump().catch((err) => writable.abort(err).catch(() => {
  })));
  return { stream: readable, size: total };
}
__name(zipStream, "zipStream");
__name2(zipStream, "zipStream");
var ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
async function onRequestGet5({ params, env, waitUntil }) {
  if (!env.BUCKET) return page("Something went wrong", "The gallery isn't configured yet.", 500);
  const id = String(params.id || "");
  if (!ID_RE.test(id)) return page("Link not found", "Check that you copied the whole link from the email.", 404);
  const obj = await env.BUCKET.get(`zips/${id}.json`);
  if (!obj) return page("Link not found", "Check that you copied the whole link from the email.", 404);
  const req = await obj.json();
  if (req.expires && new Date(req.expires) < /* @__PURE__ */ new Date()) {
    return page("This link has expired", "Go back to the gallery, save your favs again and ask for a new link.", 410);
  }
  const heads = await Promise.all(req.keys.map((k) => env.BUCKET.head(`photos/${k}`)));
  const used = /* @__PURE__ */ new Set();
  const files = [];
  req.keys.forEach((k, i) => {
    const h = heads[i];
    if (!h || !h.customMetadata || !h.customMetadata.crc) return;
    let name = k;
    for (let n = 2; used.has(name); n++) name = k.replace(/(\.[^.]+)?$/, `-${n}$1`);
    used.add(name);
    files.push({ key: `photos/${k}`, name, size: h.size, crc: Number(h.customMetadata.crc) >>> 0, date: h.uploaded });
  });
  if (!files.length) return page("These photos are no longer available", "Go back to the gallery to see what's online.", 410);
  const { stream } = zipStream(env.BUCKET, files, waitUntil);
  return new Response(stream, {
    headers: {
      "content-type": "application/zip",
      "content-disposition": 'attachment; filename="louies-gallery.zip"',
      "cache-control": "private, no-store"
    }
  });
}
__name(onRequestGet5, "onRequestGet5");
__name2(onRequestGet5, "onRequestGet");
function page(title, text, status) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Louie's Gallery</title><link rel="icon" href="/img/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/styles.css"></head>
<body><header class="hdr"><a class="hdr__cell hdr__logo" href="/">LOUIE\u2019S GALLERY</a></header>
<main class="panel"><p class="state">${title.toUpperCase()}<small>${text}<br><br><a href="/">\u2190 Back to the gallery</a></small></p></main></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}
__name(page, "page");
__name2(page, "page");
async function onRequestGet6({ request, env, params }) {
  if (!env.BUCKET) return new Response("Bucket not configured", { status: 500 });
  const parts = Array.isArray(params.path) ? params.path : [params.path];
  const key = parts.join("/");
  if (!/^(photos|thumbs)\/[^/]+\/[^/]+$/.test(key) || key.includes("..")) {
    return new Response("Not found", { status: 404 });
  }
  const obj = await env.BUCKET.get(key, { onlyIf: request.headers });
  if (obj === null) return new Response("Not found", { status: 404 });
  const headers = new Headers();
  obj.writeHttpMetadata(headers);
  headers.set("etag", obj.httpEtag);
  headers.set("cache-control", "public, max-age=31536000, immutable");
  headers.set("access-control-allow-origin", "*");
  if (new URL(request.url).searchParams.has("dl")) {
    const name = key.split("/").pop().replace(/"/g, "");
    headers.set("content-disposition", `attachment; filename="${name}"`);
  }
  if (!("body" in obj) || !obj.body) return new Response(null, { status: 304, headers });
  return new Response(obj.body, { headers });
}
__name(onRequestGet6, "onRequestGet6");
__name2(onRequestGet6, "onRequestGet");
var routes = [
  {
    routePath: "/api/auth",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet]
  },
  {
    routePath: "/api/delete",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost]
  },
  {
    routePath: "/api/email",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet2]
  },
  {
    routePath: "/api/email",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost2]
  },
  {
    routePath: "/api/email-preview",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet3]
  },
  {
    routePath: "/api/gallery",
    mountPath: "/api",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet4]
  },
  {
    routePath: "/api/request-zip",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost3]
  },
  {
    routePath: "/api/upload",
    mountPath: "/api",
    method: "POST",
    middlewares: [],
    modules: [onRequestPost4]
  },
  {
    routePath: "/download/:id",
    mountPath: "/download",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet5]
  },
  {
    routePath: "/media/:path*",
    mountPath: "/media",
    method: "GET",
    middlewares: [],
    modules: [onRequestGet6]
  }
];
function lexer(str) {
  var tokens = [];
  var i = 0;
  while (i < str.length) {
    var char = str[i];
    if (char === "*" || char === "+" || char === "?") {
      tokens.push({ type: "MODIFIER", index: i, value: str[i++] });
      continue;
    }
    if (char === "\\") {
      tokens.push({ type: "ESCAPED_CHAR", index: i++, value: str[i++] });
      continue;
    }
    if (char === "{") {
      tokens.push({ type: "OPEN", index: i, value: str[i++] });
      continue;
    }
    if (char === "}") {
      tokens.push({ type: "CLOSE", index: i, value: str[i++] });
      continue;
    }
    if (char === ":") {
      var name = "";
      var j = i + 1;
      while (j < str.length) {
        var code = str.charCodeAt(j);
        if (
          // `0-9`
          code >= 48 && code <= 57 || // `A-Z`
          code >= 65 && code <= 90 || // `a-z`
          code >= 97 && code <= 122 || // `_`
          code === 95
        ) {
          name += str[j++];
          continue;
        }
        break;
      }
      if (!name)
        throw new TypeError("Missing parameter name at ".concat(i));
      tokens.push({ type: "NAME", index: i, value: name });
      i = j;
      continue;
    }
    if (char === "(") {
      var count = 1;
      var pattern = "";
      var j = i + 1;
      if (str[j] === "?") {
        throw new TypeError('Pattern cannot start with "?" at '.concat(j));
      }
      while (j < str.length) {
        if (str[j] === "\\") {
          pattern += str[j++] + str[j++];
          continue;
        }
        if (str[j] === ")") {
          count--;
          if (count === 0) {
            j++;
            break;
          }
        } else if (str[j] === "(") {
          count++;
          if (str[j + 1] !== "?") {
            throw new TypeError("Capturing groups are not allowed at ".concat(j));
          }
        }
        pattern += str[j++];
      }
      if (count)
        throw new TypeError("Unbalanced pattern at ".concat(i));
      if (!pattern)
        throw new TypeError("Missing pattern at ".concat(i));
      tokens.push({ type: "PATTERN", index: i, value: pattern });
      i = j;
      continue;
    }
    tokens.push({ type: "CHAR", index: i, value: str[i++] });
  }
  tokens.push({ type: "END", index: i, value: "" });
  return tokens;
}
__name(lexer, "lexer");
__name2(lexer, "lexer");
function parse(str, options) {
  if (options === void 0) {
    options = {};
  }
  var tokens = lexer(str);
  var _a = options.prefixes, prefixes = _a === void 0 ? "./" : _a, _b = options.delimiter, delimiter = _b === void 0 ? "/#?" : _b;
  var result = [];
  var key = 0;
  var i = 0;
  var path = "";
  var tryConsume = /* @__PURE__ */ __name2(function(type) {
    if (i < tokens.length && tokens[i].type === type)
      return tokens[i++].value;
  }, "tryConsume");
  var mustConsume = /* @__PURE__ */ __name2(function(type) {
    var value2 = tryConsume(type);
    if (value2 !== void 0)
      return value2;
    var _a2 = tokens[i], nextType = _a2.type, index = _a2.index;
    throw new TypeError("Unexpected ".concat(nextType, " at ").concat(index, ", expected ").concat(type));
  }, "mustConsume");
  var consumeText = /* @__PURE__ */ __name2(function() {
    var result2 = "";
    var value2;
    while (value2 = tryConsume("CHAR") || tryConsume("ESCAPED_CHAR")) {
      result2 += value2;
    }
    return result2;
  }, "consumeText");
  var isSafe = /* @__PURE__ */ __name2(function(value2) {
    for (var _i = 0, delimiter_1 = delimiter; _i < delimiter_1.length; _i++) {
      var char2 = delimiter_1[_i];
      if (value2.indexOf(char2) > -1)
        return true;
    }
    return false;
  }, "isSafe");
  var safePattern = /* @__PURE__ */ __name2(function(prefix2) {
    var prev = result[result.length - 1];
    var prevText = prefix2 || (prev && typeof prev === "string" ? prev : "");
    if (prev && !prevText) {
      throw new TypeError('Must have text between two parameters, missing text after "'.concat(prev.name, '"'));
    }
    if (!prevText || isSafe(prevText))
      return "[^".concat(escapeString(delimiter), "]+?");
    return "(?:(?!".concat(escapeString(prevText), ")[^").concat(escapeString(delimiter), "])+?");
  }, "safePattern");
  while (i < tokens.length) {
    var char = tryConsume("CHAR");
    var name = tryConsume("NAME");
    var pattern = tryConsume("PATTERN");
    if (name || pattern) {
      var prefix = char || "";
      if (prefixes.indexOf(prefix) === -1) {
        path += prefix;
        prefix = "";
      }
      if (path) {
        result.push(path);
        path = "";
      }
      result.push({
        name: name || key++,
        prefix,
        suffix: "",
        pattern: pattern || safePattern(prefix),
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    var value = char || tryConsume("ESCAPED_CHAR");
    if (value) {
      path += value;
      continue;
    }
    if (path) {
      result.push(path);
      path = "";
    }
    var open = tryConsume("OPEN");
    if (open) {
      var prefix = consumeText();
      var name_1 = tryConsume("NAME") || "";
      var pattern_1 = tryConsume("PATTERN") || "";
      var suffix = consumeText();
      mustConsume("CLOSE");
      result.push({
        name: name_1 || (pattern_1 ? key++ : ""),
        pattern: name_1 && !pattern_1 ? safePattern(prefix) : pattern_1,
        prefix,
        suffix,
        modifier: tryConsume("MODIFIER") || ""
      });
      continue;
    }
    mustConsume("END");
  }
  return result;
}
__name(parse, "parse");
__name2(parse, "parse");
function match(str, options) {
  var keys = [];
  var re = pathToRegexp(str, keys, options);
  return regexpToFunction(re, keys, options);
}
__name(match, "match");
__name2(match, "match");
function regexpToFunction(re, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.decode, decode = _a === void 0 ? function(x) {
    return x;
  } : _a;
  return function(pathname) {
    var m = re.exec(pathname);
    if (!m)
      return false;
    var path = m[0], index = m.index;
    var params = /* @__PURE__ */ Object.create(null);
    var _loop_1 = /* @__PURE__ */ __name2(function(i2) {
      if (m[i2] === void 0)
        return "continue";
      var key = keys[i2 - 1];
      if (key.modifier === "*" || key.modifier === "+") {
        params[key.name] = m[i2].split(key.prefix + key.suffix).map(function(value) {
          return decode(value, key);
        });
      } else {
        params[key.name] = decode(m[i2], key);
      }
    }, "_loop_1");
    for (var i = 1; i < m.length; i++) {
      _loop_1(i);
    }
    return { path, index, params };
  };
}
__name(regexpToFunction, "regexpToFunction");
__name2(regexpToFunction, "regexpToFunction");
function escapeString(str) {
  return str.replace(/([.+*?=^!:${}()[\]|/\\])/g, "\\$1");
}
__name(escapeString, "escapeString");
__name2(escapeString, "escapeString");
function flags(options) {
  return options && options.sensitive ? "" : "i";
}
__name(flags, "flags");
__name2(flags, "flags");
function regexpToRegexp(path, keys) {
  if (!keys)
    return path;
  var groupsRegex = /\((?:\?<(.*?)>)?(?!\?)/g;
  var index = 0;
  var execResult = groupsRegex.exec(path.source);
  while (execResult) {
    keys.push({
      // Use parenthesized substring match if available, index otherwise
      name: execResult[1] || index++,
      prefix: "",
      suffix: "",
      modifier: "",
      pattern: ""
    });
    execResult = groupsRegex.exec(path.source);
  }
  return path;
}
__name(regexpToRegexp, "regexpToRegexp");
__name2(regexpToRegexp, "regexpToRegexp");
function arrayToRegexp(paths, keys, options) {
  var parts = paths.map(function(path) {
    return pathToRegexp(path, keys, options).source;
  });
  return new RegExp("(?:".concat(parts.join("|"), ")"), flags(options));
}
__name(arrayToRegexp, "arrayToRegexp");
__name2(arrayToRegexp, "arrayToRegexp");
function stringToRegexp(path, keys, options) {
  return tokensToRegexp(parse(path, options), keys, options);
}
__name(stringToRegexp, "stringToRegexp");
__name2(stringToRegexp, "stringToRegexp");
function tokensToRegexp(tokens, keys, options) {
  if (options === void 0) {
    options = {};
  }
  var _a = options.strict, strict = _a === void 0 ? false : _a, _b = options.start, start = _b === void 0 ? true : _b, _c = options.end, end = _c === void 0 ? true : _c, _d = options.encode, encode = _d === void 0 ? function(x) {
    return x;
  } : _d, _e = options.delimiter, delimiter = _e === void 0 ? "/#?" : _e, _f = options.endsWith, endsWith = _f === void 0 ? "" : _f;
  var endsWithRe = "[".concat(escapeString(endsWith), "]|$");
  var delimiterRe = "[".concat(escapeString(delimiter), "]");
  var route = start ? "^" : "";
  for (var _i = 0, tokens_1 = tokens; _i < tokens_1.length; _i++) {
    var token = tokens_1[_i];
    if (typeof token === "string") {
      route += escapeString(encode(token));
    } else {
      var prefix = escapeString(encode(token.prefix));
      var suffix = escapeString(encode(token.suffix));
      if (token.pattern) {
        if (keys)
          keys.push(token);
        if (prefix || suffix) {
          if (token.modifier === "+" || token.modifier === "*") {
            var mod = token.modifier === "*" ? "?" : "";
            route += "(?:".concat(prefix, "((?:").concat(token.pattern, ")(?:").concat(suffix).concat(prefix, "(?:").concat(token.pattern, "))*)").concat(suffix, ")").concat(mod);
          } else {
            route += "(?:".concat(prefix, "(").concat(token.pattern, ")").concat(suffix, ")").concat(token.modifier);
          }
        } else {
          if (token.modifier === "+" || token.modifier === "*") {
            throw new TypeError('Can not repeat "'.concat(token.name, '" without a prefix and suffix'));
          }
          route += "(".concat(token.pattern, ")").concat(token.modifier);
        }
      } else {
        route += "(?:".concat(prefix).concat(suffix, ")").concat(token.modifier);
      }
    }
  }
  if (end) {
    if (!strict)
      route += "".concat(delimiterRe, "?");
    route += !options.endsWith ? "$" : "(?=".concat(endsWithRe, ")");
  } else {
    var endToken = tokens[tokens.length - 1];
    var isEndDelimited = typeof endToken === "string" ? delimiterRe.indexOf(endToken[endToken.length - 1]) > -1 : endToken === void 0;
    if (!strict) {
      route += "(?:".concat(delimiterRe, "(?=").concat(endsWithRe, "))?");
    }
    if (!isEndDelimited) {
      route += "(?=".concat(delimiterRe, "|").concat(endsWithRe, ")");
    }
  }
  return new RegExp(route, flags(options));
}
__name(tokensToRegexp, "tokensToRegexp");
__name2(tokensToRegexp, "tokensToRegexp");
function pathToRegexp(path, keys, options) {
  if (path instanceof RegExp)
    return regexpToRegexp(path, keys);
  if (Array.isArray(path))
    return arrayToRegexp(path, keys, options);
  return stringToRegexp(path, keys, options);
}
__name(pathToRegexp, "pathToRegexp");
__name2(pathToRegexp, "pathToRegexp");
var escapeRegex = /[.+?^${}()|[\]\\]/g;
function getOriginalPathPrefix(requestPath, normalizedPrefix) {
  let end = 0;
  for (let index = 0; index < normalizedPrefix.length; index++) {
    end++;
    if (normalizedPrefix[index] === "/") {
      while (requestPath[end] === "/") {
        end++;
      }
    }
  }
  return requestPath.slice(0, end);
}
__name(getOriginalPathPrefix, "getOriginalPathPrefix");
__name2(getOriginalPathPrefix, "getOriginalPathPrefix");
function* executeRequest(request) {
  const requestPath = new URL(request.url).pathname;
  const normalizedRequestPath = requestPath.replace(/\/+/g, "/");
  for (const route of [...routes].reverse()) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath) || routeMatcher(normalizedRequestPath);
    const originalMountMatch = mountMatcher(requestPath);
    const mountMatchResult = originalMountMatch || mountMatcher(normalizedRequestPath);
    if (matchResult && mountMatchResult) {
      const path = originalMountMatch ? originalMountMatch.path : getOriginalPathPrefix(requestPath, mountMatchResult.path);
      for (const handler of route.middlewares.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path
        };
      }
    }
  }
  for (const route of routes) {
    if (route.method && route.method !== request.method) {
      continue;
    }
    const routeMatcher = match(route.routePath.replace(escapeRegex, "\\$&"), {
      end: true
    });
    const mountMatcher = match(route.mountPath.replace(escapeRegex, "\\$&"), {
      end: false
    });
    const matchResult = routeMatcher(requestPath);
    const mountMatchResult = mountMatcher(requestPath);
    if (matchResult && mountMatchResult && route.modules.length) {
      for (const handler of route.modules.flat()) {
        yield {
          handler,
          params: matchResult.params,
          path: matchResult.path
        };
      }
      break;
    }
  }
}
__name(executeRequest, "executeRequest");
__name2(executeRequest, "executeRequest");
var pages_template_worker_default = {
  async fetch(originalRequest, env, workerContext) {
    let request = originalRequest;
    const handlerIterator = executeRequest(request);
    let data = {};
    let isFailOpen = false;
    const next = /* @__PURE__ */ __name2(async (input, init) => {
      if (input !== void 0) {
        let url = input;
        if (typeof input === "string") {
          url = new URL(input, request.url).toString();
        }
        request = new Request(url, init);
      }
      const result = handlerIterator.next();
      if (result.done === false) {
        const { handler, params, path } = result.value;
        const context = {
          request: new Request(request.clone()),
          functionPath: path,
          next,
          params,
          get data() {
            return data;
          },
          set data(value) {
            if (typeof value !== "object" || value === null) {
              throw new Error("context.data must be an object");
            }
            data = value;
          },
          env,
          waitUntil: workerContext.waitUntil.bind(workerContext),
          passThroughOnException: /* @__PURE__ */ __name2(() => {
            isFailOpen = true;
          }, "passThroughOnException")
        };
        const response = await handler(context);
        if (!(response instanceof Response)) {
          throw new Error("Your Pages function should return a Response");
        }
        return cloneResponse(response);
      } else if ("ASSETS") {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      } else {
        const response = await fetch(request);
        return cloneResponse(response);
      }
    }, "next");
    try {
      return await next();
    } catch (error) {
      if (isFailOpen) {
        const response = await env["ASSETS"].fetch(request);
        return cloneResponse(response);
      }
      throw error;
    }
  }
};
var cloneResponse = /* @__PURE__ */ __name2((response) => (
  // https://fetch.spec.whatwg.org/#null-body-status
  new Response(
    [101, 204, 205, 304].includes(response.status) ? null : response.body,
    response
  )
), "cloneResponse");
var drainBody = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default = drainBody;
function reduceError(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError(e.cause)
  };
}
__name(reduceError, "reduceError");
__name2(reduceError, "reduceError");
var jsonError = /* @__PURE__ */ __name2(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default = jsonError;
var __INTERNAL_WRANGLER_MIDDLEWARE__ = [
  middleware_ensure_req_body_drained_default,
  middleware_miniflare3_json_error_default
];
var middleware_insertion_facade_default = pages_template_worker_default;
var __facade_middleware__ = [];
function __facade_register__(...args) {
  __facade_middleware__.push(...args.flat());
}
__name(__facade_register__, "__facade_register__");
__name2(__facade_register__, "__facade_register__");
function __facade_invokeChain__(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__, "__facade_invokeChain__");
__name2(__facade_invokeChain__, "__facade_invokeChain__");
function __facade_invoke__(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__(request, env, ctx, dispatch, [
    ...__facade_middleware__,
    finalMiddleware
  ]);
}
__name(__facade_invoke__, "__facade_invoke__");
__name2(__facade_invoke__, "__facade_invoke__");
var __Facade_ScheduledController__ = class ___Facade_ScheduledController__ {
  static {
    __name(this, "___Facade_ScheduledController__");
  }
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name2(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name2(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name2(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler, "wrapExportedHandler");
__name2(wrapExportedHandler, "wrapExportedHandler");
function wrapWorkerEntrypoint(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__ === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__) {
    __facade_register__(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name2((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name2((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
__name2(wrapWorkerEntrypoint, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY;
if (typeof middleware_insertion_facade_default === "object") {
  WRAPPED_ENTRY = wrapExportedHandler(middleware_insertion_facade_default);
} else if (typeof middleware_insertion_facade_default === "function") {
  WRAPPED_ENTRY = wrapWorkerEntrypoint(middleware_insertion_facade_default);
}
var middleware_loader_entry_default = WRAPPED_ENTRY;

// ../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-ensure-req-body-drained.ts
var drainBody2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } finally {
    try {
      if (request.body !== null && !request.bodyUsed) {
        const reader = request.body.getReader();
        while (!(await reader.read()).done) {
        }
      }
    } catch (e) {
      console.error("Failed to drain the unused request body.", e);
    }
  }
}, "drainBody");
var middleware_ensure_req_body_drained_default2 = drainBody2;

// ../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/middleware-miniflare3-json-error.ts
function reduceError2(e) {
  return {
    name: e?.name,
    message: e?.message ?? String(e),
    stack: e?.stack,
    cause: e?.cause === void 0 ? void 0 : reduceError2(e.cause)
  };
}
__name(reduceError2, "reduceError");
var jsonError2 = /* @__PURE__ */ __name(async (request, env, _ctx, middlewareCtx) => {
  try {
    return await middlewareCtx.next(request, env);
  } catch (e) {
    const error = reduceError2(e);
    const body = JSON.stringify(error);
    const headers = {
      "Content-Type": "application/json",
      "MF-Experimental-Error-Stack": "true"
    };
    const encoded = encodeURIComponent(body);
    if (encoded.length <= 8192) {
      headers["MF-Experimental-Error-Stack-Payload"] = encoded;
    }
    return new Response(body, { status: 500, headers });
  }
}, "jsonError");
var middleware_miniflare3_json_error_default2 = jsonError2;

// .wrangler/tmp/bundle-2lWfCa/middleware-insertion-facade.js
var __INTERNAL_WRANGLER_MIDDLEWARE__2 = [
  middleware_ensure_req_body_drained_default2,
  middleware_miniflare3_json_error_default2
];
var middleware_insertion_facade_default2 = middleware_loader_entry_default;

// ../../../.npm/_npx/32026684e21afda6/node_modules/wrangler/templates/middleware/common.ts
var __facade_middleware__2 = [];
function __facade_register__2(...args) {
  __facade_middleware__2.push(...args.flat());
}
__name(__facade_register__2, "__facade_register__");
function __facade_invokeChain__2(request, env, ctx, dispatch, middlewareChain) {
  const [head, ...tail] = middlewareChain;
  const middlewareCtx = {
    dispatch,
    next(newRequest, newEnv) {
      return __facade_invokeChain__2(newRequest, newEnv, ctx, dispatch, tail);
    }
  };
  return head(request, env, ctx, middlewareCtx);
}
__name(__facade_invokeChain__2, "__facade_invokeChain__");
function __facade_invoke__2(request, env, ctx, dispatch, finalMiddleware) {
  return __facade_invokeChain__2(request, env, ctx, dispatch, [
    ...__facade_middleware__2,
    finalMiddleware
  ]);
}
__name(__facade_invoke__2, "__facade_invoke__");

// .wrangler/tmp/bundle-2lWfCa/middleware-loader.entry.ts
var __Facade_ScheduledController__2 = class ___Facade_ScheduledController__2 {
  constructor(scheduledTime, cron, noRetry) {
    this.scheduledTime = scheduledTime;
    this.cron = cron;
    this.#noRetry = noRetry;
  }
  scheduledTime;
  cron;
  static {
    __name(this, "__Facade_ScheduledController__");
  }
  #noRetry;
  noRetry() {
    if (!(this instanceof ___Facade_ScheduledController__2)) {
      throw new TypeError("Illegal invocation");
    }
    this.#noRetry();
  }
};
function wrapExportedHandler2(worker) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return worker;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  const fetchDispatcher = /* @__PURE__ */ __name(function(request, env, ctx) {
    if (worker.fetch === void 0) {
      throw new Error("Handler does not export a fetch() function.");
    }
    return worker.fetch(request, env, ctx);
  }, "fetchDispatcher");
  return {
    ...worker,
    fetch(request, env, ctx) {
      const dispatcher = /* @__PURE__ */ __name(function(type, init) {
        if (type === "scheduled" && worker.scheduled !== void 0) {
          const controller = new __Facade_ScheduledController__2(
            Date.now(),
            init.cron ?? "",
            () => {
            }
          );
          return worker.scheduled(controller, env, ctx);
        }
      }, "dispatcher");
      return __facade_invoke__2(request, env, ctx, dispatcher, fetchDispatcher);
    }
  };
}
__name(wrapExportedHandler2, "wrapExportedHandler");
function wrapWorkerEntrypoint2(klass) {
  if (__INTERNAL_WRANGLER_MIDDLEWARE__2 === void 0 || __INTERNAL_WRANGLER_MIDDLEWARE__2.length === 0) {
    return klass;
  }
  for (const middleware of __INTERNAL_WRANGLER_MIDDLEWARE__2) {
    __facade_register__2(middleware);
  }
  return class extends klass {
    #fetchDispatcher = /* @__PURE__ */ __name((request, env, ctx) => {
      this.env = env;
      this.ctx = ctx;
      if (super.fetch === void 0) {
        throw new Error("Entrypoint class does not define a fetch() function.");
      }
      return super.fetch(request);
    }, "#fetchDispatcher");
    #dispatcher = /* @__PURE__ */ __name((type, init) => {
      if (type === "scheduled" && super.scheduled !== void 0) {
        const controller = new __Facade_ScheduledController__2(
          Date.now(),
          init.cron ?? "",
          () => {
          }
        );
        return super.scheduled(controller);
      }
    }, "#dispatcher");
    fetch(request) {
      return __facade_invoke__2(
        request,
        this.env,
        this.ctx,
        this.#dispatcher,
        this.#fetchDispatcher
      );
    }
  };
}
__name(wrapWorkerEntrypoint2, "wrapWorkerEntrypoint");
var WRAPPED_ENTRY2;
if (typeof middleware_insertion_facade_default2 === "object") {
  WRAPPED_ENTRY2 = wrapExportedHandler2(middleware_insertion_facade_default2);
} else if (typeof middleware_insertion_facade_default2 === "function") {
  WRAPPED_ENTRY2 = wrapWorkerEntrypoint2(middleware_insertion_facade_default2);
}
var middleware_loader_entry_default2 = WRAPPED_ENTRY2;
export {
  __INTERNAL_WRANGLER_MIDDLEWARE__2 as __INTERNAL_WRANGLER_MIDDLEWARE__,
  middleware_loader_entry_default2 as default
};
//# sourceMappingURL=functionsWorker-0.41112882036779275.js.map
