// GET /api/email-preview → shows the download email in the browser, with real
// photos from the gallery. Only for testing: it works only when
// EMAIL_PREVIEW=1 is set (in .dev.vars locally). Online it answers 404.
//   /api/email-preview              → 3 photos from the latest day
//   /api/email-preview?n=10         → 10 photos
//   /api/email-preview?day=2026-11-02
//   /api/email-preview?text=1       → the plain-text version
import { emailHTML, emailText } from "../../lib/email.js";

export async function onRequestGet({ request, env }) {
  if (env.EMAIL_PREVIEW !== "1" || !env.BUCKET) return new Response("Not found", { status: 404 });

  const url = new URL(request.url);
  const n = Math.max(1, Math.min(200, parseInt(url.searchParams.get("n"), 10) || 3));
  const wantDay = url.searchParams.get("day");

  const keys = [];
  let cursor;
  do {
    const page = await env.BUCKET.list({ prefix: "thumbs/", cursor, limit: 1000 });
    page.objects.forEach((o) => keys.push(o.key.slice("thumbs/".length)));
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  const days = [...new Set(keys.map((k) => k.split("/")[0]))].sort();
  const day = wantDay || days[days.length - 1];
  const files = keys.filter((k) => k.startsWith(day + "/")).sort().slice(0, n);

  const base = (env.SITE_URL || url.origin).replace(/\/+$/, "");
  const expires = new Date(Date.now() + 30 * 86400000);

  // a real download link, so "DOWNLOAD ALL PICS" works in the preview too
  const id = crypto.randomUUID();
  await env.BUCKET.put(`zips/${id}.json`, JSON.stringify({ email: "preview", keys: files, at: new Date().toISOString(), expires: expires.toISOString() }), {
    httpMetadata: { contentType: "application/json" }
  });
  const data = { link: `${base}/download/${id}`, base, files, expires };

  if (url.searchParams.has("text")) {
    return new Response(emailText(data), { headers: { "content-type": "text/plain; charset=utf-8" } });
  }
  return new Response(emailHTML(data), { headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" } });
}