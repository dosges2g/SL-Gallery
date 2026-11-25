// POST /api/delete {key: "2026-11-02/PHOTO.jpg"}  (password protected)
import { json, missingBucket, isAuthorized, purgeGallery } from "../../lib/helpers.js";

export async function onRequestPost({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  if (!isAuthorized(request, env)) return json({ error: "Wrong user or password" }, 401);

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid body" }, 400); }
  const key = String(body.key || "");
  if (!/^[^/]+\/[^/]+$/.test(key) || key.includes("..")) return json({ error: "Invalid key" }, 400);

  await env.BUCKET.delete([`thumbs/${key}`, `photos/${key}`]);
  await purgeGallery(request);
  return json({ ok: true });
}