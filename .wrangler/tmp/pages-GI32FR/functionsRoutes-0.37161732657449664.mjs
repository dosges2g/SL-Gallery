import { onRequestGet as __api_auth_js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/SL-Gallery/functions/api/auth.js"
import { onRequestPost as __api_delete_js_onRequestPost } from "/Users/raquelgago/Documents/Skinny/SL-Gallery/functions/api/delete.js"
import { onRequestGet as __api_email_js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/SL-Gallery/functions/api/email.js"
import { onRequestPost as __api_email_js_onRequestPost } from "/Users/raquelgago/Documents/Skinny/SL-Gallery/functions/api/email.js"
import { onRequestGet as __api_gallery_js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/SL-Gallery/functions/api/gallery.js"
import { onRequestPost as __api_upload_js_onRequestPost } from "/Users/raquelgago/Documents/Skinny/SL-Gallery/functions/api/upload.js"
import { onRequestGet as __media___path___js_onRequestGet } from "/Users/raquelgago/Documents/Skinny/SL-Gallery/functions/media/[[path]].js"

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
      routePath: "/api/gallery",
      mountPath: "/api",
      method: "GET",
      middlewares: [],
      modules: [__api_gallery_js_onRequestGet],
    },
  {
      routePath: "/api/upload",
      mountPath: "/api",
      method: "POST",
      middlewares: [],
      modules: [__api_upload_js_onRequestPost],
    },
  {
      routePath: "/media/:path*",
      mountPath: "/media",
      method: "GET",
      middlewares: [],
      modules: [__media___path___js_onRequestGet],
    },
  ]