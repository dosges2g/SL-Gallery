// Shared helpers for the Pages Functions.

export function json(data, status = 200, headers = {}) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...headers }
  });
}

export function missingBucket(env) {
  if (env.BUCKET) return null;
  return json({ error: 'R2 bucket binding "BUCKET" is missing. See README, step 3.' }, 500);
}

// User and password for the /upload page live in the UPLOAD_USER and
// UPLOAD_PASSWORD secrets (Cloudflare Pages → Settings → Variables and Secrets).
function same(a, b) {
  if (!b || a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < b.length; i++) diff |= b.charCodeAt(i) ^ a.charCodeAt(i);
  return diff === 0;
}

export function isAuthorized(request, env) {
  const user = request.headers.get("x-upload-user") || "";
  const key = request.headers.get("x-upload-key") || "";
  const okUser = same(user.trim().toLowerCase(), String(env.UPLOAD_USER || "").trim().toLowerCase());
  const okPass = same(key, String(env.UPLOAD_PASSWORD || ""));
  return okUser && okPass;
}

// Day folders: 2026-11-02 (or a short slug like "afterparty")
export const DAY_RE = /^[a-z0-9][a-z0-9-]{0,39}$/i;

export function cleanName(name) {
  const raw = String(name || "photo").normalize("NFKD").replace(/[̀-ͯ]/g, "");
  const dot = raw.lastIndexOf(".");
  let base = dot > 0 ? raw.slice(0, dot) : raw;
  let ext = dot > 0 ? raw.slice(dot + 1).toLowerCase() : "jpg";
  if (ext === "jpeg") ext = "jpg";
  if (!["jpg", "png", "webp"].includes(ext)) ext = "jpg";
  base = base.replace(/[^A-Za-z0-9_-]+/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").slice(0, 100) || "photo";
  return `${base}.${ext}`;
}

// The gallery listing is cached for a few seconds at the edge.
export function galleryCacheKey(request) {
  return new Request(new URL("/api/gallery", request.url).toString());
}

export async function purgeGallery(request) {
  try { await caches.default.delete(galleryCacheKey(request)); } catch (e) { /* no cache on *.pages.dev */ }
}