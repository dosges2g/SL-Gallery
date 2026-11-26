// GET /download/<id> → zip with the photos of that request (link sent by email)
import { zipStream } from "../../lib/zip.js";

const ID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;

export async function onRequestGet({ params, env, waitUntil }) {
  if (!env.BUCKET) return page("Something went wrong", "The gallery isn't configured yet.", 500);

  const id = String(params.id || "");
  if (!ID_RE.test(id)) return page("Link not found", "Check that you copied the whole link from the email.", 404);

  const obj = await env.BUCKET.get(`zips/${id}.json`);
  if (!obj) return page("Link not found", "Check that you copied the whole link from the email.", 404);
  const req = await obj.json();
  if (req.expires && new Date(req.expires) < new Date()) {
    return page("This link has expired", "Go back to the gallery, save your favs again and ask for a new link.", 410);
  }

  const heads = await Promise.all(req.keys.map((k) => env.BUCKET.head(`photos/${k}`)));
  const used = new Set();
  const files = [];
  req.keys.forEach((k, i) => {
    const h = heads[i];
    if (!h || !h.customMetadata || !h.customMetadata.crc) return;   // deleted since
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

function page(title, text, status) {
  const html = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Louie's Gallery</title><link rel="icon" href="/img/favicon.svg" type="image/svg+xml"><link rel="stylesheet" href="/css/styles.css"></head>
<body><header class="hdr"><a class="hdr__cell hdr__logo" href="/">LOUIE’S GALLERY</a></header>
<main class="panel"><p class="state">${title.toUpperCase()}<small>${text}<br><br><a href="/">← Back to the gallery</a></small></p></main></body></html>`;
  return new Response(html, { status, headers: { "content-type": "text/html; charset=utf-8" } });
}