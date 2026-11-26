// POST /api/request-zip {email, keys: ["2026-11-02/PHOTO.jpg", ...]}
// 1. saves the email (CSV in /upload)
// 2. saves a download request in R2 (zips/<id>.json, valid 30 days)
// 3. emails the download link from noreply@… via Resend
//    → {sent: true}
// If email isn't configured or can't be sent, it returns the link so the
// download starts right away: → {sent: false, link}
import { json, missingBucket } from "../../lib/helpers.js";
import { emailHTML, emailText } from "../../lib/email.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const KEY_RE = /^[^/]+\/[^/]+$/;
const MAX_FILES = 150;
const VALID_DAYS = 30;

export async function onRequestPost({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid body" }, 400); }

  const email = String(body.email || "").trim().toLowerCase();
  if (email.length > 200 || !EMAIL_RE.test(email)) return json({ error: "Invalid email" }, 400);

  const keys = Array.from(new Set((Array.isArray(body.keys) ? body.keys : []).map(String)))
    .filter((k) => KEY_RE.test(k) && !k.includes(".."))
    .slice(0, MAX_FILES);
  if (!keys.length) return json({ error: "No photos" }, 400);

  const at = new Date();

  // lead (same format as /api/email)
  await env.BUCKET.put(`emails/${at.toISOString().replace(/[:.]/g, "-")}-${crypto.randomUUID()}.json`,
    JSON.stringify({ email, photos: keys.length, at: at.toISOString() }), {
      httpMetadata: { contentType: "application/json" },
      customMetadata: { email, photos: String(keys.length), at: at.toISOString() }
    });

  // every photo must exist and have its CRC (photos uploaded with this version do)
  const heads = await Promise.all(keys.map((k) => env.BUCKET.head(`photos/${k}`)));
  const found = keys.filter((k, i) => heads[i]);
  if (!found.length) return json({ error: "Photos not found" }, 404);
  if (heads.some((h) => h && !(h.customMetadata && h.customMetadata.crc))) {
    return json({ sent: false, reason: "old-photos" });   // browser builds the zip instead
  }

  const id = crypto.randomUUID();
  const expires = new Date(at.getTime() + VALID_DAYS * 86400000);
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