// The same app on online storage: stand-ins for Redis and a private Blob store. Needs `npm run build`, openssl and Chrome.
// Four parts that share nothing, side by side: two people's page, and 20 judges at once while Sign-Speak fails, while the storage fails, and after Sign-Speak's approval.
//   npm run test:online -- pair | before | storage | after        runs only that part
import { execFile, execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import https from "node:https";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { fakeOnline } from "./fake-online.mjs";
import { fakeSignSpeak, hash } from "./fake-signspeak.mjs";
import { judges, lane } from "./judges.mjs";
mkdirSync("shots", { recursive: true });
let bad = 0; const check = (n, ok, more = "") => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", n, more); };
const dir = mkdtempSync(path.join(os.tmpdir(), "bt-")), f = (n) => path.join(dir, n), sh = (...a) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=2", ...a]); sh("-c:v", "libx264", "-pix_fmt", "yuv420p", f("a.mp4")); sh("-frames:v", "1", f("a.jpg"));
const api = await fakeSignSpeak(3432), cloud = await fakeOnline(dir, 3433, 3434, 3435), { UPSTASH_REDIS_REST_URL: url, UPSTASH_REDIS_REST_TOKEN: tok, ...rest } = cloud.env, env = { ...process.env, ...rest, UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", KV_REST_API_URL: url, KV_REST_API_TOKEN: tok, DATA_DIR: f("none"), SIGN_SPEAK_API_BASE: "http://localhost:3432/v1", SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_APPROVED: "yes", SIGN_SPEAK_OFF: "no", JUDGE_CODE: "" };
const serve = (port, e) => new Promise((ok) => { const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: e }); p.stdout.on("data", (d) => /Ready/.test(d) && ok(p)); }), [app, bare] = await Promise.all([serve(3431, env), serve(3436, { ...env, KV_REST_API_URL: "", KV_REST_API_TOKEN: "" })]), U = "http://localhost:3431", A = "2026-12-30";
const post = async (u, body) => { const r = await fetch(U + u, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }); return { status: r.status, ...(await r.json()) }; }, act = (t, b) => post(`/api/pair/${t}`, b);
const send = async (t, what) => { const x = new FormData(); x.set("video", new Blob([readFileSync(f("a.mp4"))]), "a.mp4"); x.set("poster", new Blob([readFileSync(f("a.jpg"))]), "a.jpg"); x.set("seconds", "2"); const r = await fetch(`${U}/api/pair/${t}/film?for=${what}`, { method: "POST", body: x }); return { status: r.status, ...(await r.json()) }; };
async function pair() {
  const s = (await post("/api/pair", { me: "Ana", other: "Ravi", agreed: A })).token; check("KV_REST_API_* names work", !!s); const inv = (await act(s, { action: "invite" })).invite, two = await Promise.all([1, 2, 3].map(() => act(inv, { action: "open", agreed: A }))); check("three presses at once, one winner", two.filter((x) => x.token).length === 1 && two.filter((x) => x.status !== 200).length === 2); const l = two.find((x) => x.token).token;
  const a = await send(s, "sentence"); await act(s, { action: "words", id: a.made, english: "Hello" }); const t = await send(l, `try:${a.made}`); check("films go to the online store, as private files", a.status === 200 && cloud.files.size === 4 && [...cloud.files.values()].every((x) => x.access === "private") && !readdirSync(dir).includes("none"));
  const file = [...cloud.files.keys()][0]; check("a file's own address opens nothing without our key", (await new Promise((ok) => https.get(`https://localhost:3434${file}`, { rejectUnauthorized: false }, (r) => ok(r.statusCode)))) === 403); const m = await fetch(`${U}/api/pair/${l}/media/${a.made}`, { headers: { Range: "bytes=0-99" } }); check("our page serves it, in pieces too", m.status === 206 && (await m.arrayBuffer()).byteLength === 100 && m.headers.get("location") === null); check("no address of a file leaves the server", !/localhost:3434|films\//.test(JSON.stringify([a, t, await (await fetch(`${U}/api/pair/${l}`)).json()])));
  api.words.set(hash(readFileSync(f("a.mp4"))), "Hello there."); await act(l, { action: "read", id: t.made, consent: A }); const v = await (await fetch(`${U}/api/pair/${l}/read/${t.made}`)).json(); check("IRIS reads the stored film itself", v.sentences[0].tries[0].reading.text === "Hello there." && api.seen.reads[0].hash === hash(readFileSync(f("a.mp4"))) && api.seen.reads[0].key === t.made);
  cloud.broken.deletes = true; const fail = await act(s, { action: "delete-all" }); cloud.broken.deletes = false; check("if files can't be deleted, he is out already and she can try again", fail.status === 500 && (await fetch(`${U}/api/pair/${l}`)).status === 404 && (await act(s, { action: "delete-all" })).deleted && cloud.files.size === 0 && (await fetch(`${U}/api/pair/${s}`)).status === 404);
  cloud.broken.redis = true; const n = api.seen.reads.length, down = await fetch(`${U}/api/pair/${s}`), home = await fetch(U); cloud.broken.redis = false; check("storage down: the first page still opens, private pages say why, nothing is paid", home.status === 200 && down.status === 503 && /storage/.test((await down.json()).error) && api.seen.reads.length === n); check("storage not set up: the first page opens", (await fetch("http://localhost:3436")).status === 200);
  let out = ""; try { out = (await promisify(execFile)(process.execPath, ["scripts/check-live.mjs", U], { env })).stdout; } catch (e) { out = "BROKEN " + e.stdout; } check("check:live says the site works", /Nothing broken/.test(out), out.split("\n").filter((x) => /FAIL/.test(x)).join(" | "));
}
const live = async (l, more = []) => { try { return (await promisify(execFile)(process.execPath, ["scripts/check-live.mjs", `${l.at}/?judge=${l.code}`, ...more], { env })).stdout; } catch (e) { return "BROKEN " + e.stdout; } }, fails = (out) => out.split("\n").filter((x) => /FAIL|BROKEN/.test(x)).join(" | ");
const sub = (n) => { const d = f(n); mkdirSync(d); return d; }, copies = (l) => [...l.cloud.keys.keys()].filter((k) => k.startsWith("bt:family:")).length;
/** Today: the judges' link is open, and people's own films stay away from IRIS. */
async function before() {
  const l = await lane({ port: 3450, dir: sub("before"), film: f("a.mp4"), serve, env: process.env, approved: false }), { trouble } = l.api, films = l.cloud.files.size;
  try {
    const n = copies(l), out = await live(l, ["--iris"]); check("check:live walks the whole sample path, and leaves nothing behind", /Nothing broken/.test(out) && /her new answer plays/.test(out) && copies(l) === n && l.cloud.files.size === films, fails(out));
    for (const status of [402, 429, 500]) await judges(l, `Sign-Speak answers ${status}`, check, { before: () => { trouble.status = status; }, says: "IRIS is not answering right now.", after: ({ reads }) => check(`Sign-Speak answers ${status}: nothing was read`, reads === 0) });
  } finally { l.close(); }
}
/** The worst days: no answer from Sign-Speak, and a storage that stumbles. */
async function storage() {
  const l = await lane({ port: 3470, dir: sub("storage"), film: f("a.mp4"), serve, env: process.env, approved: false }), { trouble } = l.api;
  try {
    await judges(l, "Sign-Speak answers nothing", check, { before: () => { trouble.silent = true; }, says: "IRIS is not answering right now." });
    await judges(l, "storage fails once for every command, then for everybody at once", check, { before: () => { l.cloud.broken.once = new Set(); l.cloud.broken.files = new Set(); }, says: "IRIS read: “", saved: false, outage: true, after: ({ reads }) => check("storage fails once: it really did, and each film was read once", l.cloud.seen.failedOnce > 100 && reads === 20, `${l.cloud.seen.failedOnce} failures, ${reads} readings`) });
    l.cloud.broken.redis = true; const page = await (await fetch(`${l.at}/?judge=${l.code}`)).text(); l.cloud.broken.redis = false; check("storage down: the judges' first page says so, and offers to try again", /sample family is not answering/.test(page) && !/data-step="open-sample"/.test(page));
    l.cloud.broken.redis = true; const down = await live(l); l.cloud.broken.redis = false; check("check:live reports it when the sample family is gone", /BROKEN/.test(down));
  } finally { l.close(); }
}
/** After approval the live line comes first. It must lead to the same end. */
async function after() {
  const l = await lane({ port: 3460, dir: sub("after"), film: f("a.mp4"), serve, env: process.env, approved: true }), { trouble } = l.api, films = l.cloud.files.size;
  try {
    await judges(l, "today's limit is used up", check, { before: () => { l.cloud.broken.used = true; }, says: "New readings are used up for now.", after: ({ reads }) => check("today's limit is used up: nothing went to Sign-Speak, not even for a live line", reads === 0 && l.api.seen.other === 0, `${reads} readings, ${l.api.seen.other} other`) });
    await judges(l, "the live line and the file both get no answer", check, { before: () => { trouble.silent = true; }, says: "IRIS is not answering right now." });
    // Old copies go when the next judge opens one. The shared films stay.
    const old = "2026-12-20T00:00:00.000Z", list = l.cloud.keys.get("bt:sample-copies") ?? new Map(), n = copies(l); for (const id of [...list.keys()].slice(0, 5)) list.set(id, JSON.stringify(old)); const r = await fetch(`${l.at}/api/family`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sample: true }) }); await new Promise((ok) => setTimeout(ok, 1500)); check("old copies of the sample family are deleted, the shared films are not", r.status === 200 && n === 40 && copies(l) === 36 && l.cloud.files.size === films, `${n} copies, then ${copies(l)}`);
  } finally { l.close(); }
}
const parts = { pair, before, storage, after }, only = process.argv.slice(2);
await Promise.all(Object.entries(parts).filter(([k]) => !only.length || only.includes(k)).map(async ([k, run]) => { const t = Date.now(); try { await run(); } catch (e) { check(`${k}: ${e.message}`, false); } console.log(`     ${k} took ${Math.round((Date.now() - t) / 1000)} s`); }));
app.kill(); bare.kill(); api.close(); cloud.close(); await new Promise((ok) => setTimeout(ok, 300)); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
