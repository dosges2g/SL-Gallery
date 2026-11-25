// POST /api/upload  (password protected)
// multipart form: day, file (original), thumb (jpeg made in the browser), w, h
import { json, missingBucket, isAuthorized, cleanName, DAY_RE, purgeGallery } from "../../lib/helpers.js";

const MAX_BYTES = 95 * 1024 * 1024; // Workers request limit is 100 MB

export async function onRequestPost({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  if (!isAuthorized(request, env)) return json({ error: "Wrong user or password" }, 401);

  let form;
  try { form = await request.formData(); }
  catch (e) { return json({ error: "Invalid upload" }, 400); }

  const day = String(form.get("day") || "").trim();
  const file = form.get("file");
  const thumb = form.get("thumb");
  const w = parseInt(form.get("w"), 10) || 0;
  const h = parseInt(form.get("h"), 10) || 0;
  const crc = String(form.get("crc") || "");   // CRC32 of the original, needed for the zip downloads

  if (!DAY_RE.test(day)) return json({ error: "Invalid day" }, 400);
  if (!file || typeof file === "string" || !thumb || typeof thumb === "string") {
    return json({ error: "Missing file" }, 400);
  }
  if (!/^image\/(jpeg|png|webp)$/.test(file.type)) return json({ error: "Only JPG, PNG or WEBP" }, 415);
  if (file.size > MAX_BYTES) return json({ error: "File too big (max 95 MB)" }, 413);

  // keep the original name; add -2, -3… if it already exists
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
  // thumb is written last: the gallery lists thumbs, so a photo only
  // appears once both files are in place
  await env.BUCKET.put(`thumbs/${day}/${name}`, thumb, {
    httpMetadata: { contentType: thumb.type || "image/jpeg" },
    customMetadata: meta
  });

  await purgeGallery(request);
  return json({ ok: true, key: `${day}/${name}`, name });
}