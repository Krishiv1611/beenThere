// Stand-ins for the online storage: Upstash Redis over REST, and a Vercel Blob store on another https address.
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import http from "node:http";
import https from "node:https";
import path from "node:path";
const body = (q) => new Promise((ok) => { const parts = []; q.on("data", (d) => parts.push(d)); q.on("end", () => ok(Buffer.concat(parts))); });

export async function fakeOnline(dir, redisPort, blobPort, apiPort) {
  const keys = new Map(), files = new Map(), seen = { refused: 0, locked: 0, commands: new Set(), failedOnce: 0 }, broken = { redis: false, deletes: false, once: null, files: null, used: false };
  const run = ([op, k, ...v]) => {
    seen.commands.add(op);
    if (op === "GET") return keys.get(k) ?? null;
    if (op === "SET") { keys.set(k, v[0]); return "OK"; }
    if (op === "HGET") return keys.get(k)?.get(v[0]) ?? null;
    if (op === "HSET") { if (!keys.has(k)) keys.set(k, new Map()); keys.get(k).set(v[0], v[1]); return 1; }
    if (op === "HSETNX") { if (!keys.has(k)) keys.set(k, new Map()); if (keys.get(k).has(v[0])) return 0; keys.get(k).set(v[0], v[1]); return 1; }
    if (op === "DEL") return keys.delete(k) ? 1 : 0;
    if (op === "HDEL") return keys.get(k)?.delete(v[0]) ? 1 : 0;
    if (op === "HGETALL") return [...(keys.get(k) ?? [])].flat();
    // broken.used: today's limit of everything is used up. Those counts end with the day, the others with an address.
    if (op === "INCRBY" && broken.used && /:\d+$/.test(k)) return 1e6;
    if (op === "INCRBY") { const n = Number(keys.get(k) ?? 0) + Number(v[0]); keys.set(k, String(n)); return n; }
    if (op === "EXPIRE") return 1;
    throw new Error(`unknown command ${op}`);
  };
  const redis = http.createServer(async (q, r) => {
    const b = await body(q), send = (s, o) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
    if (broken.redis) return send(500, { error: "ERR down" });
    // broken.once is a set: the first time a command comes, it fails. One in two gets no answer at all, only a closed line.
    if (broken.once && !broken.once.has(b.toString())) { broken.once.add(b.toString()); return seen.failedOnce++ % 2 ? q.socket.destroy() : send(500, { error: "ERR down" }); }
    if (q.headers.authorization !== "Bearer redis-test") { seen.refused++; return send(401, { error: "WRONGPASS" }); }
    try { send(200, { result: run(JSON.parse(b)) }); } catch (e) { send(400, { error: e.message }); }
  });
  execFileSync("openssl", ["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "2", "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost", "-keyout", path.join(dir, "key.pem"), "-out", path.join(dir, "cert.pem")], { stdio: "ignore", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
  const blob = https.createServer({ key: readFileSync(path.join(dir, "key.pem")), cert: readFileSync(path.join(dir, "cert.pem")) }, (q, r) => {
    const f = files.get(q.url), cors = { "Access-Control-Allow-Origin": "*" }; if (!f) { r.writeHead(404, cors); return r.end(); }
    if (broken.files && !broken.files.has(q.url)) { broken.files.add(q.url); seen.failedOnce++; r.writeHead(503, cors); return r.end(); }
    if (f.access === "private" && !/^Bearer vercel_blob_rw_/.test(q.headers.authorization ?? "")) { seen.locked++; r.writeHead(403, cors); return r.end(); }
    const m = /^bytes=(\d+)-(\d*)$/.exec(q.headers.range ?? ""), from = m ? Number(m[1]) : 0, to = m?.[2] ? Math.min(Number(m[2]), f.bytes.length - 1) : f.bytes.length - 1;
    r.writeHead(m ? 206 : 200, { ...cors, "Content-Type": f.type, "Content-Length": to - from + 1, "Accept-Ranges": "bytes", ...(m ? { "Content-Range": `bytes ${from}-${to}/${f.bytes.length}` } : {}) }); r.end(f.bytes.subarray(from, to + 1));
  });
  const api = http.createServer(async (q, r) => {
    const b = await body(q), u = new URL(q.url, "http://x"), send = (s, o) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(o)); };
    if (!/^Bearer vercel_blob_rw_/.test(q.headers.authorization ?? "")) { seen.refused++; return send(403, { error: { code: "forbidden" } }); }
    if (u.pathname.endsWith("/delete") && broken.deletes) return send(500, { error: { code: "unknown_error" } });
    if (u.pathname.endsWith("/delete")) { for (const x of JSON.parse(b).urls) files.delete(new URL(x).pathname); return send(200, null); }
    const p = "/" + u.searchParams.get("pathname"), url = `https://localhost:${blobPort}${p}`; files.set(p, { bytes: b, type: q.headers["x-content-type"], access: q.headers["x-vercel-blob-access"] });
    send(200, { url, downloadUrl: url + "?download=1", pathname: p.slice(1), contentType: q.headers["x-content-type"], contentDisposition: "inline", etag: "x" });
  });
  await Promise.all([[redis, redisPort], [blob, blobPort], [api, apiPort]].map(([s, port]) => new Promise((ok) => s.listen(port, ok))));
  return { keys, files, seen, broken, env: { VERCEL: "1", VERCEL_BLOB_RETRIES: "0", UPSTASH_REDIS_REST_URL: `http://localhost:${redisPort}`, UPSTASH_REDIS_REST_TOKEN: "redis-test", BLOB_READ_WRITE_TOKEN: "vercel_blob_rw_teststore_secret", VERCEL_BLOB_API_URL: `http://localhost:${apiPort}`, NODE_EXTRA_CA_CERTS: path.join(dir, "cert.pem") }, close: () => { for (const s of [redis, blob, api]) s.close(); } };
}
