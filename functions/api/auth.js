// GET /api/auth → 200 if x-upload-user / x-upload-key match UPLOAD_USER / UPLOAD_PASSWORD
import { json, isAuthorized } from "../../lib/helpers.js";

export async function onRequestGet({ request, env }) {
  if (!env.UPLOAD_USER || !env.UPLOAD_PASSWORD) {
    return json({ error: "UPLOAD_USER / UPLOAD_PASSWORD are not set. See README, step 5." }, 500);
  }
  if (isAuthorized(request, env)) return json({ ok: true });
  await new Promise((r) => setTimeout(r, 900));   // slows down password guessing
  return json({ error: "Wrong user or password" }, 401);
}