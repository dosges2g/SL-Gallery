// GET /media/photos/<day>/<name>  → original photo
// GET /media/thumbs/<day>/<name>  → light version for the grid
// Add ?dl=1 to force a download.
// (Once the bucket has its own domain, set mediaBase in js/config.js
//  and this route is no longer used by the gallery.)

export async function onRequestGet({ request, env, params }) {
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

  // precondition matched (If-None-Match) → no body
  if (!("body" in obj) || !obj.body) return new Response(null, { status: 304, headers });
  return new Response(obj.body, { headers });
}
