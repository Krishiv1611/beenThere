// 20 judges at the same time, while something is broken. Every one must get from the first page to Rosa's film. Used by online.mjs.
// 4 of them use the pages in real Chrome. The other 16 make the calls that the pages make, because one computer can't draw 20 browsers with films. IN_CHROME=20 changes the split.
import { execFile, execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { fakeOnline } from "./fake-online.mjs";
import { fakeSignSpeak, hash } from "./fake-signspeak.mjs";

const N = 20, CHROME = Number(process.env.IN_CHROME ?? 4), CODE = "judges-code-1", Q = "What did you think when you first saw me?", READ_AT = "2026-12-29T15:00:00.000Z", SAVED = "IRIS read this film on December 29, 2026";
/** All wait for the last one, and go on together. */
const together = (n, then = () => {}) => { let left = n, go; const all = new Promise((ok) => (go = ok)); return () => { if (!--left) { then(); go(); } return all; }; };

/** One app with its own stand-ins, and the sample family in its online storage. */
export async function lane({ port, dir, film, serve, env, approved }) {
  const api = await fakeSignSpeak(port + 1, () => film), cloud = await fakeOnline(dir, port + 2, port + 3, port + 4), all = { ...env, ...cloud.env, KV_REST_API_URL: "", KV_REST_API_TOKEN: "", SIGN_SPEAK_API_BASE: `http://localhost:${port + 1}/v1`, SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_APPROVED: approved ? "yes" : "no", SIGN_SPEAK_OFF: "no", JUDGE_CODE: CODE };
  await promisify(execFile)(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/family.ts", "sample"], { env: all });
  // The stand-in can't read. Give each film the saved words that IRIS would have left there.
  const films = cloud.keys.get("bt:family-sample"); for (const [id, x] of films) { const s = JSON.parse(x); films.set(id, JSON.stringify({ ...s, reading: { ...s.reading, text: s.kind === "ask" ? s.question : s.english, at: READ_AT } })); }
  // Twenty films in 720p at once are too much for one computer, so the stored ones are swapped for tiny ones. Everything else stays as it is online.
  const tiny = (...a) => { const out = path.join(dir, a.pop()); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=160x90:d=2:r=10", ...a, out]); return readFileSync(out); }, mp4 = tiny("-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "tiny.mp4"), jpg = tiny("-frames:v", "1", "tiny.jpg");
  for (const [name, x] of cloud.files) x.bytes = name.endsWith(".mp4") ? mp4 : jpg; api.words.set(hash(mp4), Q);
  // A host such as Vercel runs several copies of the app on one storage. So does this.
  const ports = [port, port + 5], apps = await Promise.all(ports.map((p) => serve(p, all))), ats = ports.map((p) => `http://localhost:${p}`);
  return { api, cloud, at: ats[0], ats, code: CODE, env: all, close: () => { for (const a of apps) a.kill(); api.close(); cloud.close(); } };
}

export async function judges(l, name, check, { before, says, saved = true, outage, after } = {}) {
  const browser = await chromium.launch({ channel: "chrome", args: ["--disable-gpu"] }), t0 = Date.now(), broke = [], reads = l.api.seen.reads.length;
  // Each round is another hour of another day. Otherwise the readings of the rounds before would use up the limits.
  for (const k of [...l.cloud.keys.keys()]) if (k.startsWith("bt:n:judge")) l.cloud.keys.delete(k);
  before?.(); const down = together(N, () => { l.cloud.broken.redis = true; }), up = together(N, () => { l.cloud.broken.redis = false; });
  const inChrome = async (i) => {
    // A profile for each judge, as on different computers. They ask for less motion, so this one computer has time for all: each judge presses Play for the film that counts.
    const c = await browser.newContext({ viewport: { width: 390, height: 844 }, reducedMotion: "reduce" }), p = await c.newPage(); p.setDefaultTimeout(45_000); p.on("pageerror", (e) => broke.push(e.message)); const tap = (step) => p.locator(`[data-step="${step}"]`).first().click(), see = (text) => p.getByText(text).first().waitFor(), headline = () => p.getByRole("heading", { name: "Mom never told you that." }).waitFor(); let where = "first page";
    try {
      await p.goto(`${l.ats[i % l.ats.length]}/?judge=${CODE}`); await tap("open-sample"); await see("Pick a signed question"); where = "her unanswered question"; await tap("ready-ask"); await headline(); await see(SAVED);
      where = "a new reading"; await tap("open-read-again"); await p.getByRole("checkbox").check(); await tap("read-again"); if (says) await see(says); if (saved) await see(SAVED); await headline();
      where = "asking her"; if (outage) { await down(); await tap("ask-her"); await see("Our storage is not answering. Please try again in a minute."); await up(); } await tap("ask-her"); await see("Mom has your question.");
      where = "Rosa's side"; await tap("be-teller"); await see("Emma asks"); await tap("ready-answer"); await tap("use-film"); await see("Emma has your film"); await tap("english"); await see(SAVED); await tap("show"); await see("Nobody is waiting for you.");
      where = "her film"; await tap("be-family"); await tap("watch-answer"); await see("They were so small"); await see("Computer-generated signer"); await p.locator("section.watch").getByRole("button", { name: "Play", exact: true }).click(); await p.waitForFunction(() => { const v = document.querySelector("section.watch video"); return v && v.readyState >= 2 && v.currentTime > 0; });
      await c.close();
      return (Date.now() - t0) / 1000;
    } catch (e) { await p.screenshot({ path: `shots/judge-stuck-${name.replace(/\W+/g, "-")}-${i}.png` }).catch(() => {}); throw new Error(`${where}: ${e.message.split("\n")[0]}`); }
  };
  /** The same way without a screen. Each call goes to another copy of the app, as it may online. */
  const byCalls = async (i) => {
    let n = i, where = "first page"; const call = async (path, body, head = {}) => { const r = await fetch(l.ats[n++ % l.ats.length] + path, { ...(body ? { method: "POST", headers: { "Content-Type": "application/json", ...head }, body: JSON.stringify(body) } : { headers: head }), signal: AbortSignal.timeout(45_000) }), b = r.headers.get("content-type")?.includes("json") ? await r.json() : Buffer.from(await r.arrayBuffer()); return { status: r.status, b }; };
    const must = (ok, r) => { if (!ok) throw new Error(`${where}: ${r.status} ${JSON.stringify(r.b?.error ?? r.b?.view?.asks ?? "").slice(0, 200)}`); return r.b; };
    must((await call(`/?judge=${CODE}`)).b.includes('data-step="open-sample"'), { status: "no door" }); const opened = await call("/api/family", { sample: true, judge: CODE }), links = opened.b; must(links.family, opened); const emma = `/api/family/${links.family}`, rosa = `/api/family/${links.teller}`;
    where = "her unanswered question"; let r = await call(emma); const q = must(r.status === 200, r).ready[0]; await Promise.all([...r.b.answers, ...r.b.ready].map(async (x) => { const f = await call(`${emma}/media/${x.id}?poster`); must(f.status === 200, f); })); r = await call(emma, { action: "ready", id: q.id }); must(r.b.made, r); const id = r.b.made, draft = (v) => v?.asks.find((x) => x.id === id)?.draft; must(draft(r.b.view).saved.text === Q, r); r = await call(emma, { action: "find", text: Q }); must(r.b.found?.kind !== "answered" && r.b.found, r);
    where = "a new reading"; if ((await call(emma)).b.canLive) { r = await call(`${emma}/live`, {}, { "x-consent": "2026-12-30" }); must([429, 502].includes(r.status), r); } r = await call(emma, { action: "read", id, consent: "2026-12-30" });
    if (says.startsWith("New readings")) must(draft(r.b.view)?.limit && draft(r.b.view).saved.text === Q, r); else if (saved) must(r.status === 502 && r.b.error === says && draft((await call(emma)).b).saved.text === Q, r); else { for (let k = 0; k < 10 && draft(r.b.view)?.state === "working"; k++) { await new Promise((ok) => setTimeout(ok, 1000)); r = await call(`${emma}/read/${id}`); } must(draft(r.b.view)?.text === Q, r); }
    where = "asking her"; if (outage) { await down(); r = await call(emma, { action: "ask", id, text: Q }); must(r.status === 503 && /storage/.test(r.b.error), r); await up(); } r = await call(emma, { action: "ask", id, text: Q }); must(r.b.view?.asks.some((x) => x.id === id && x.state === "waiting"), r);
    where = "Rosa's side"; r = await call(rosa); must(r.b.asks?.some((x) => x.id === id), r); r = await call(rosa, { action: "ready", id: r.b.ready[0].id, value: id }); must(r.b.made, r); const a = r.b.made, words = r.b.view.answers.find((x) => x.id === a).draft.saved.text; r = await call(rosa, { action: "words", id: a, text: words, value: Q }); must(r.b.view?.answers.some((x) => x.id === a && x.shown), r);
    where = "her film"; r = await call(emma); must(r.b.asks?.some((x) => x.answer === a), r); r = await call(`${emma}/media/${a}`, undefined, { Range: "bytes=0-" }); must(r.status === 206 && r.b.toString("latin1", 4, 8) === "ftyp", r); return (Date.now() - t0) / 1000;
  };
  try {
    const one = (i) => (i < CHROME ? inChrome(i) : byCalls(i)), done = await Promise.allSettled(Array.from({ length: N }, (_, i) => one(i))), stuck = done.filter((d) => d.status === "rejected").map((d) => d.reason.message), slow = Math.max(0, ...done.filter((d) => d.status === "fulfilled").map((d) => d.value));
    check(`${name}: ${N - stuck.length} of ${N} judges at once reach Rosa's film, ${CHROME} in Chrome`, !stuck.length, stuck.length ? [...new Set(stuck)].join(" | ") : `slowest ${slow.toFixed(0)} s`); check(`${name}: no page broke`, !broke.length, [...new Set(broke)].join("; ")); await after?.({ reads: l.api.seen.reads.length - reads });
  } finally { await browser.close(); Object.assign(l.api.trouble, { status: 0, silent: false }); Object.assign(l.cloud.broken, { redis: false, once: null, files: null, used: false }); }
}
