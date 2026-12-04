// Sends the download email.
//
// Option A — Gmail / Google Workspace (the account Skinny gave us):
//   SMTP_USER      marketing@skinnylouieburgers.com
//   SMTP_PASSWORD  the 16-letter Google "app password" (not the normal password)
//   MAIL_FROM      (optional) Louie's Gallery <marketing@skinnylouieburgers.com>
//   SMTP_HOST / SMTP_PORT / SMTP_SECURE  (optional, default smtp.gmail.com / 465 / on)
//
// Option B — Resend:
//   RESEND_API_KEY + MAIL_FROM
//
// sendMail() returns "sent" | "not-configured" and throws if sending fails.
import { connect } from "cloudflare:sockets";

const enc = new TextEncoder();
const dec = new TextDecoder();

export async function sendMail(env, { to, subject, html, text }) {
  if (env.SMTP_USER && env.SMTP_PASSWORD) {
    const user = String(env.SMTP_USER).trim();
    const from = parseAddress(env.MAIL_FROM || `Louie's Gallery <${user}>`);
    const secure = String(env.SMTP_SECURE || "on").toLowerCase();
    await sendSMTP({
      host: env.SMTP_HOST || "smtp.gmail.com",
      port: Number(env.SMTP_PORT || (secure === "starttls" ? 587 : 465)),
      secure,
      user,
      pass: String(env.SMTP_PASSWORD).replace(/\s+/g, ""),   // Google shows it as "abcd efgh ijkl mnop"
      from: from.email,
      to,
      message: buildMessage({ from, to, subject, html, text })
    });
    return "sent";
  }

  if (env.RESEND_API_KEY && env.MAIL_FROM) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${env.RESEND_API_KEY}`, "content-type": "application/json" },
      body: JSON.stringify({ from: env.MAIL_FROM, to: [to], subject, html, text })
    });
    if (!res.ok) throw new Error(`Resend ${res.status}: ${await res.text()}`);
    return "sent";
  }

  return "not-configured";
}

// ---------- message ----------

function b64(str) {
  const bytes = enc.encode(str);
  let bin = "";
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}
const wrap = (s) => s.replace(/.{1,76}/g, "$&\r\n");
const ascii = (s) => /^[\x20-\x7e]*$/.test(s);
const encodeWord = (s) => (ascii(s) ? s : `=?UTF-8?B?${b64(s)}?=`);

function parseAddress(value) {
  const m = String(value).trim().match(/^(.*?)\s*<([^<>\s]+@[^<>\s]+)>$/);
  if (m) return { name: m[1].replace(/^"|"$/g, "").trim(), email: m[2] };
  return { name: "", email: String(value).trim() };
}

function formatAddress({ name, email }) {
  if (!name) return `<${email}>`;
  const shown = ascii(name) ? `"${name.replace(/["\\]/g, "")}"` : encodeWord(name);
  return `${shown} <${email}>`;
}

export function buildMessage({ from, to, subject, html, text }) {
  const boundary = "=_lg_" + crypto.randomUUID().replace(/-/g, "");
  const domain = from.email.split("@")[1] || "localhost";
  const head = [
    `From: ${formatAddress(from)}`,
    `To: <${to}>`,
    `Subject: ${encodeWord(subject)}`,
    `Date: ${new Date().toUTCString().replace("GMT", "+0000")}`,
    `Message-ID: <${crypto.randomUUID()}@${domain}>`,
    "MIME-Version: 1.0",
    "Auto-Submitted: auto-generated",
    `Content-Type: multipart/alternative; boundary="${boundary}"`
  ];
  const part = (type, body) => [
    `--${boundary}`,
    `Content-Type: ${type}; charset=UTF-8`,
    "Content-Transfer-Encoding: base64",
    "",
    wrap(b64(body))
  ].join("\r\n");
  return [head.join("\r\n"), "", part("text/plain", text || ""), part("text/html", html || ""), `--${boundary}--`, ""].join("\r\n");
}

// ---------- SMTP over a Cloudflare TCP socket ----------

export async function sendSMTP({ host, port, secure, user, pass, from, to, message, timeoutMs = 20000 }) {
  let socket = connect({ hostname: host, port }, {
    secureTransport: secure === "starttls" ? "starttls" : (secure === "off" ? "off" : "on"),
    allowHalfOpen: false
  });
  let reader = socket.readable.getReader();
  let writer = socket.writable.getWriter();
  let buf = "";

  const reply = async () => {
    for (;;) {
      const lines = buf.split("\r\n");
      for (let i = 0; i < lines.length - 1; i++) {
        if (/^\d{3}(?: |$)/.test(lines[i])) {
          buf = lines.slice(i + 1).join("\r\n");
          return { code: Number(lines[i].slice(0, 3)), text: lines.slice(0, i + 1).join(" | ") };
        }
      }
      const { value, done } = await reader.read();
      if (done) throw new Error("SMTP connection closed");
      buf += dec.decode(value, { stream: true });
    }
  };
  const expect = async (r, codes, step) => {
    if (!codes.includes(r.code)) throw new Error(`SMTP ${step} failed: ${r.text}`);
    return r;
  };
  const cmd = async (line, codes, step) => {
    await writer.write(enc.encode(line + "\r\n"));
    return expect(await reply(), codes, step || line.split(" ")[0]);
  };

  const run = async () => {
    await expect(await reply(), [220], "greeting");
    await cmd("EHLO louies-gallery", [250]);
    if (secure === "starttls") {
      await cmd("STARTTLS", [220]);
      reader.releaseLock();
      writer.releaseLock();
      socket = socket.startTls();
      reader = socket.readable.getReader();
      writer = socket.writable.getWriter();
      await cmd("EHLO louies-gallery", [250]);
    }
    await cmd("AUTH PLAIN " + b64(`\0${user}\0${pass}`), [235], "AUTH (user or app password)");
    await cmd(`MAIL FROM:<${from}>`, [250]);
    await cmd(`RCPT TO:<${to}>`, [250, 251]);
    await cmd("DATA", [354]);
    const body = message.replace(/\r\n\./g, "\r\n..");
    await writer.write(enc.encode(body + "\r\n.\r\n"));
    await expect(await reply(), [250], "DATA");
    try { await cmd("QUIT", [221]); } catch (e) { /* already delivered */ }
  };

  let timer;
  try {
    await Promise.race([
      run(),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error("SMTP timeout")), timeoutMs); })
    ]);
  } finally {
    clearTimeout(timer);
    try { await socket.close(); } catch (e) { /* ignore */ }
  }
}