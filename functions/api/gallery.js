// GET /api/gallery → every day folder with its photos.
// Reads the thumbs/ prefix of the R2 bucket (each thumb carries the
// photo's width/height/size in its custom metadata).
import { json, missingBucket, galleryCacheKey } from "../../lib/helpers.js";

export async function onRequestGet({ request, env, waitUntil }) {
  const err = missingBucket(env);
  if (err) return err;

  const fresh = new URL(request.url).searchParams.has("fresh");
  const cacheKey = galleryCacheKey(request);
  if (!fresh) {
    try {
      const hit = await caches.default.match(cacheKey);
      if (hit) return hit;
    } catch (e) { /* cache unavailable */ }
  }

  const days = new Map();
  let cursor;
  do {
    const page = await env.BUCKET.list({ prefix: "thumbs/", cursor, limit: 1000, include: ["customMetadata"] });
    for (const obj of page.objects) {
      const rest = obj.key.slice("thumbs/".length);       // 2026-11-02/PHOTO.jpg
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
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const body = {
    updated: Date.now(),
    days: Array.from(days.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([id, photos]) => ({ id, photos: photos.sort((a, b) => a.name.localeCompare(b.name, "en", { numeric: true })) }))
  };

  const res = json(body, 200, { "cache-control": "public, max-age=20" });
  if (!fresh) {
    try { waitUntil(caches.default.put(cacheKey, res.clone())); } catch (e) { /* ignore */ }
  }
  return res;
}
