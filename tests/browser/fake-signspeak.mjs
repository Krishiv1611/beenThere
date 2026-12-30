// A stand-in for Sign-Speak, so the whole flow can be tested without a key, credit or anyone's video.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import http from "node:http";
export const hash = (bytes) => createHash("sha256").update(bytes).digest("hex");
/** trouble.down: the credit is gone. trouble.status: every call gets this error. trouble.silent: the call is taken, and no answer ever comes. seen.refused counts both.
 * queuedFirst: the first look at a job finds it queued, so an app that keeps that answer never gets the words.
 * What it reads depends on the film itself: words.get(hash). A film it does not know gives nonsense made from its hash. */
export function fakeSignSpeak(port, film = () => "", queuedFirst = false) {
  const words = new Map(), seen = { reads: [], other: 0, refused: 0 }, jobs = new Map(), asked = new Set(), trouble = { down: false, status: 0, silent: false }; let n = 0;
  const srv = http.createServer((q, r) => {
    const parts = []; q.on("data", (d) => parts.push(d)); q.on("end", () => {
      const send = (s, b) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(b)); }, body = Buffer.concat(parts).toString();
      if (trouble.silent) { seen.refused++; return; }
      if (trouble.status) { seen.refused++; const code = { 402: "insufficient_credits", 429: "rate_limited", 500: "internal_error" }[trouble.status]; if (trouble.status === 429) r.setHeader("Retry-After", "1"); return send(trouble.status, { error: { code } }); }
      if (trouble.down) return send(402, { error: { code: "credit_used_up" } });
      if (q.url.endsWith("/film.mp4")) { r.writeHead(200, { "Content-Type": "video/mp4" }); return r.end(readFileSync(film())); }
      if (q.url.includes("/sign/generations")) return send(200, { id: "slg_t1", status: "completed", model: "slg-test", output: { url: `http://localhost:${port}/film.mp4` } });
      if (q.method === "POST" && q.url.endsWith("/sign/translations")) { const b = JSON.parse(body), h = hash(Buffer.from(b.input.data, "base64")), id = `slrtx_t${++n}`; jobs.set(id, h); seen.reads.push({ hash: h, keys: Object.keys(b).concat(Object.keys(b.input)).sort().join(), body: JSON.stringify({ ...b, input: { ...b.input, data: "" } }), key: q.headers["idempotency-key"] }); return send(202, { id, status: "queued", model: b.model }); }
      const id = /translations\/(\w+)$/.exec(q.url)?.[1], h = jobs.get(id); if (h) { if (queuedFirst && !asked.has(id)) { asked.add(id); return send(200, { id, status: "queued" }); } const text = words.has(h) ? words.get(h) : `nonsense ${h.slice(0, 8)}`; return send(200, text === null ? { id, status: "failed" } : { id, status: "completed", model: "iris.5.glance", text }); }
      seen.other++; send(404, { error: { code: "not_found" } });
    });
  });
  return new Promise((ok) => srv.listen(port, () => ok({ seen, words, trouble, close: () => { srv.close(); srv.closeAllConnections(); } })));
}
