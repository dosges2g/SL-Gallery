// Design of the download email (HTML + plain-text versions).
// Used by functions/api/request-zip.js and by the local preview
// (functions/api/email-preview.js).

export function fmt(d) {
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/* =========================================================
   DOWNLOAD EMAIL — design
   Images live in public/img/email/ (PNG: Gmail doesn't show SVG):
     sl-logo.png   Skinny Louie script logo (top)
     enjoy-and-share.png  "ENJOY AND SHARE" in Liberator, cream
     download-all.png     (optional) "DOWNLOAD ALL PICS" in Liberator, cream
     sl-badge.png  round logo (footer)
     instagram.png / tiktok.png   icons (footer)
     download.png  small download arrow (photo list)
   ========================================================= */
const RED = "#9b292c";
const CREAM = "#f7e0d2";
const SITE = "https://www.skinnylouie.com/";
const INSTAGRAM = "https://www.instagram.com/skinnylouie.burgers";
const TIKTOK = "https://www.tiktok.com/@skinnylouie.burgers";
const MAX_ROWS = 40;    // longer lists get cut by Gmail; the zip still has them all

const TITLE_FONT = "'Liberator','Arial Narrow',Arial,Helvetica,sans-serif";
// Roboto Mono loads in Apple Mail / iOS Mail; elsewhere the closest monospace
// font on the device is used, same size and proportion.
const MONO_FONT = "'Roboto Mono',Menlo,Consolas,'Liberation Mono','Courier New',monospace";

// Liberator titles go as images (most email apps can't load web fonts).
// Set to true once public/img/email/download-all.png exists to show the
// big button as an image too.
const BUTTON_AS_IMAGE = false;

const enc = (key) => key.split("/").map(encodeURIComponent).join("/");
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

function photoLinks(base, key) {
  return {
    name: key.split("/").pop(),
    thumb: `${base}/media/thumbs/${enc(key)}`,
    download: `${base}/media/photos/${enc(key)}?dl=1`
  };
}

export function emailText({ link, base, files, expires }) {
  const n = files.length;
  return `SKINNY LOUIE

Hi! Your files are ready.
Click the link to collect the ${n} pic${n === 1 ? "" : "s"} you selected from our gallery:

DOWNLOAD ALL PICS
${link}

${files.slice(0, MAX_ROWS).map((k) => { const p = photoLinks(base, k); return `${p.name}\n${p.download}`; }).join("\n\n")}

The links work until ${fmt(expires)}.

ENJOY AND SHARE
Tag us if you post them (@skinnylouie.burgers): ${INSTAGRAM}
See u around ;)

${SITE}`;
}

export function emailHTML({ link, base, files, expires }) {
  const n = files.length;
  const img = (file) => `${base}/img/email/${file}`;
  const rows = files.slice(0, MAX_ROWS).map((k) => {
    const p = photoLinks(base, k);
    return `
      <tr>
        <td width="56" valign="top" style="padding:0 0 14px;">
          <a href="${p.download}"><img src="${p.thumb}" width="56" alt="" style="display:block;width:56px;height:auto;border:0;"></a>
        </td>
        <td valign="top" style="padding:0 10px 14px 14px;">
          <div class="fname" style="font-family:${MONO_FONT};font-size:17px;line-height:1.25;color:${RED};text-transform:uppercase;overflow-wrap:anywhere;word-break:break-word;">${esc(p.name)}</div>
          <a href="${p.download}" style="display:inline-block;margin-top:8px;background:none;font-family:${TITLE_FONT};font-weight:bold;font-size:15px;line-height:1;letter-spacing:.3px;color:${RED};text-decoration:underline;text-underline-offset:2px;">DOWNLOAD THIS</a>
        </td>
        <td width="24" valign="top" align="right" style="padding:24px 0 14px;">
          <a href="${p.download}"><img src="${img("download.png")}" width="20" height="20" alt="Download" style="display:block;border:0;"></a>
        </td>
      </tr>`;
  }).join("");
  const more = n > MAX_ROWS
    ? `<tr><td colspan="3" style="padding:4px 0 0;font-family:${MONO_FONT};font-size:13px;color:${RED};">+ ${n - MAX_ROWS} more in the zip</td></tr>`
    : "";

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light only">
<meta name="supported-color-schemes" content="light">
<title>Your pics are ready</title>
<style>
  @font-face { font-family: 'Liberator'; src: url('${base}/fonts/Liberator-Medium.otf') format('opentype'); font-weight: 400 800; }
  @font-face { font-family: 'Roboto Mono'; src: url('${base}/fonts/RobotoMono-Regular.ttf') format('truetype'); font-weight: 400; }
  @font-face { font-family: 'Roboto Mono'; src: url('${base}/fonts/RobotoMono-SemiBold.ttf') format('truetype'); font-weight: 600 700; }
  @media (max-width: 620px) {
    .px { padding-left: 24px !important; padding-right: 24px !important; }
    .h1 { font-size: 23px !important; }
    .fname { font-size: 13px !important; }
    .btn { font-size: 24px !important; padding: 16px 28px 13px !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:#ffffff;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your ${n} pic${n === 1 ? "" : "s"} from Louie's Gallery ${n === 1 ? "is" : "are"} ready to download.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#ffffff" style="background:#ffffff;">
<tr><td align="center">
  <table role="presentation" width="600" cellpadding="0" cellspacing="0" border="0" style="width:100%;max-width:600px;">

    <tr><td class="px" style="padding:44px 48px 0;">
      <a href="${SITE}"><img src="${img("sl-logo.png")}" width="300" alt="Skinny Louie" style="display:block;width:300px;max-width:75%;height:auto;border:0;"></a>
    </td></tr>

    <tr><td class="px h1" style="padding:64px 48px 0;font-family:${MONO_FONT};font-weight:bold;font-size:27px;line-height:1.25;color:${RED};">
      Hi! Your files are ready
    </td></tr>
    <tr><td class="px" style="padding:12px 48px 0;font-family:${MONO_FONT};font-size:16px;line-height:1.4;color:${RED};">
      Click the download button to collect the ${n === 1 ? "pic" : `${n} pics`} you selected from our gallery.
    </td></tr>

    <tr><td align="center" class="px" style="padding:48px 48px 0;">
      ${BUTTON_AS_IMAGE
        ? `<a href="${link}" style="display:inline-block;background:${RED};padding:22px 48px;"><img src="${img("download-all.png")}" width="250" alt="DOWNLOAD ALL PICS" style="display:block;width:250px;max-width:100%;height:auto;border:0;font-family:${TITLE_FONT};font-weight:bold;font-size:28px;color:${CREAM};"></a>`
        : `<a class="btn" href="${link}" style="display:inline-block;background:${RED};color:${CREAM};font-family:${TITLE_FONT};font-weight:bold;font-size:30px;line-height:1;letter-spacing:.5px;text-decoration:none;padding:20px 48px 16px;">DOWNLOAD ALL PICS</a>`}
    </td></tr>

    <tr><td class="px" style="padding:52px 48px 30px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0">${rows}${more}</table>
      <div style="padding-top:12px;font-family:${MONO_FONT};font-size:12px;line-height:1.4;color:${RED};opacity:.8;">The links work until ${fmt(expires)}.</div>
    </td></tr>

    <tr><td bgcolor="${RED}" style="background:${RED};padding:30px 30px 22px;">
      <img src="${img("enjoy-and-share.png")}" width="240" alt="ENJOY AND SHARE" style="display:block;width:240px;max-width:100%;height:auto;border:0;font-family:${TITLE_FONT};font-weight:bold;font-size:28px;color:${CREAM};">
      <div style="padding-top:14px;font-family:${MONO_FONT};font-size:14px;line-height:1.35;color:${CREAM};">
        Tag us if you post them (<a href="${INSTAGRAM}" style="color:${CREAM};text-decoration:underline;">@skinnylouie.burgers</a>)<br>See u around ;)
      </div>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;">
        <tr>
          <td valign="bottom"><a href="${SITE}"><img src="${img("sl-badge.png")}" width="92" height="92" alt="Skinny Louie" style="display:block;border:0;"></a></td>
          <td valign="bottom" align="right">
            <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
              <td style="padding-right:16px;"><a href="${INSTAGRAM}"><img src="${img("instagram.png")}" width="32" height="32" alt="Instagram" style="display:block;border:0;"></a></td>
              <td><a href="${TIKTOK}"><img src="${img("tiktok.png")}" width="32" height="32" alt="TikTok" style="display:block;border:0;"></a></td>
            </tr></table>
          </td>
        </tr>
      </table>
    </td></tr>

  </table>
  <p style="margin:16px 0 24px;font-family:${MONO_FONT};font-size:11px;color:${RED};opacity:.7;">This is an automatic email, please don’t reply.</p>
</td></tr>
</table>
</body>
</html>`;
}