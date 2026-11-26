import { onRequestGet as __api_auth_js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/auth.js"
import { onRequestPost as __api_delete_js_onRequestPost } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/delete.js"
import { onRequestGet as __api_email_js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/email.js"
import { onRequestPost as __api_email_js_onRequestPost } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/email.js"
import { onRequestGet as __api_email_preview_js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/email-preview.js"
import { onRequestGet as __api_gallery_js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/gallery.js"
import { onRequestPost as __api_request_zip_js_onRequestPost } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/request-zip.js"
import { onRequestPost as __api_upload_js_onRequestPost } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/api/upload.js"
import { onRequestGet as __download__id__js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/download/[id].js"
import { onRequestGet as __media___path___js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/louies-gallery/functions/media/[[path]].js"

export const routes = [
    {
      routePath: "/api/auth",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_auth_js_onRequestGet],
    },
  {
      routePath: "/api/delete",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_delete_js_onRequestPost],
    },
  {
      routePath: "/api/email",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_email_js_onRequestGet],
    },
  {
      routePath: "/api/email",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_email_js_onRequestPost],
    },
  {
      routePath: "/api/email-preview",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_email_preview_js_onRequestGet],
    },
  {
      routePath: "/api/gallery",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_gallery_js_onRequestGet],
    },
  {
      routePath: "/api/request-zip",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_request_zip_js_onRequestPost],
    },
  {
      routePath: "/api/upload",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_upload_js_onRequestPost],
    },
  {
      routePath: "/download/:id",
      mountPath: "/download",
      method: "GET",
      middlewares: [],
      modules: [__download__id__js_onRequestGet],
    },
  {
      routePath: "/media/:path*",
      mountPath: "/media",
      method: "GET",
      middlewares: [],
      modules: [__media___path___js_onRequestGet],
    },
  ]