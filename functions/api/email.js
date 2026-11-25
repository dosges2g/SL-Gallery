// POST /api/email {email, count} → saved in the bucket under emails/
// GET  /api/email                 → CSV with every email (password protected)
import { json, missingBucket, isAuthorized } from "../../lib/helpers.js";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export async function onRequestPost({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;

  let body;
  try { body = await request.json(); } catch (e) { return json({ error: "Invalid body" }, 400); }
  const email = String(body.email || "").trim().toLowerCase();
  if (email.length > 200 || !EMAIL_RE.test(email)) return json({ error: "Invalid email" }, 400);

  const count = Math.max(0, Math.min(10000, parseInt(body.count, 10) || 0));
  const at = new Date().toISOString();
  const id = `${at.replace(/[:.]/g, "-")}-${crypto.randomUUID()}`; // unguessable name
  await env.BUCKET.put(`emails/${id}.json`, JSON.stringify({ email, photos: count, at }), {
    httpMetadata: { contentType: "application/json" },
    customMetadata: { email, photos: String(count), at }
  });
  return json({ ok: true });
}

export async function onRequestGet({ request, env }) {
  const err = missingBucket(env);
  if (err) return err;
  if (!isAuthorized(request, env)) return json({ error: "Wrong user or password" }, 401);

  const rows = [];
  let cursor;
  do {
    const page = await env.BUCKET.list({ prefix: "emails/", cursor, limit: 1000, include: ["customMetadata"] });
    for (const o of page.objects) {
      const m = o.customMetadata || {};
      if (m.email) rows.push([m.at || "", m.email, m.photos || "0"]);
    }
    cursor = page.truncated ? page.cursor : undefined;
  } while (cursor);

  rows.sort((a, b) => a[0].localeCompare(b[0]));
  const csv = [["date", "email", "photos"], ...rows]
    .map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(","))
    .join("\n");

  return new Response("﻿" + csv, {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": 'attachment; filename="louies-gallery-emails.csv"',
      "cache-control": "no-store"
    }
  });
}