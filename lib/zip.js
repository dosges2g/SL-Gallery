// Streaming ZIP (STORE, no compression) built from R2 objects.
// CRC32 and size of every photo are known in advance (CRC is computed in
// the browser at upload time), so the bytes are piped straight from R2 to
// the visitor without being processed: almost no CPU, any size up to 4 GB.

const enc = new TextEncoder();

function dos(date) {
  const d = date instanceof Date && !isNaN(date) ? date : new Date(date || Date.now());
  return {
    time: (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | Math.floor(d.getUTCSeconds() / 2),
    day: ((Math.max(1980, d.getUTCFullYear()) - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate()
  };
}

function localHeader(e) {
  const b = new Uint8Array(30 + e.nameBytes.length);
  const v = new DataView(b.buffer);
  v.setUint32(0, 0x04034b50, true);
  v.setUint16(4, 20, true);
  v.setUint16(6, 0x0800, true);          // UTF-8 names
  v.setUint16(8, 0, true);               // STORE
  v.setUint16(10, e.dos.time, true);
  v.setUint16(12, e.dos.day, true);
  v.setUint32(14, e.crc, true);
  v.setUint32(18, e.size, true);
  v.setUint32(22, e.size, true);
  v.setUint16(26, e.nameBytes.length, true);
  v.setUint16(28, 0, true);
  b.set(e.nameBytes, 30);
  return b;
}

function centralDirectory(entries) {
  const parts = [];
  let size = 0;
  for (const e of entries) {
    const b = new Uint8Array(46 + e.nameBytes.length);
    const v = new DataView(b.buffer);
    v.setUint32(0, 0x02014b50, true);
    v.setUint16(4, 20, true);
    v.setUint16(6, 20, true);
    v.setUint16(8, 0x0800, true);
    v.setUint16(10, 0, true);
    v.setUint16(12, e.dos.time, true);
    v.setUint16(14, e.dos.day, true);
    v.setUint32(16, e.crc, true);
    v.setUint32(20, e.size, true);
    v.setUint32(24, e.size, true);
    v.setUint16(28, e.nameBytes.length, true);
    v.setUint32(42, e.offset, true);
    b.set(e.nameBytes, 46);
    parts.push(b);
    size += b.length;
  }
  const end = new Uint8Array(22);
  const v = new DataView(end.buffer);
  v.setUint32(0, 0x06054b50, true);
  v.setUint16(8, entries.length, true);
  v.setUint16(10, entries.length, true);
  v.setUint32(12, size, true);
  v.setUint32(16, entries.reduce((s, e) => s + 30 + e.nameBytes.length + e.size, 0), true);
  parts.push(end);
  return parts;
}

/**
 * files: [{ key: "photos/2026-11-02/A.jpg", name: "2026-11-02/A.jpg", size, crc, date }]
 * returns a ReadableStream with exact Content-Length.
 */
export function zipStream(bucket, files, waitUntil) {
  let offset = 0;
  const entries = files.map((f) => {
    const e = { ...f, nameBytes: enc.encode(f.name), dos: dos(f.date), offset };
    offset += 30 + e.nameBytes.length + f.size;
    return e;
  });
  const tail = centralDirectory(entries);
  const total = offset + tail.reduce((s, p) => s + p.length, 0);

  const { readable, writable } = new FixedLengthStream(total);

  const pump = async () => {
    for (const e of entries) {
      let w = writable.getWriter();
      await w.write(localHeader(e));
      w.releaseLock();
      const obj = await bucket.get(e.key);
      if (!obj) throw new Error("Missing " + e.key);
      await obj.body.pipeTo(writable, { preventClose: true });
    }
    const w = writable.getWriter();
    for (const p of tail) await w.write(p);
    await w.close();
  };

  waitUntil(pump().catch((err) => writable.abort(err).catch(() => {})));
  return { stream: readable, size: total };
}