// The app as it runs online: Redis for data, Blob on another address for clips, and nothing in the server's own folder.
import { execFile, execFileSync, spawn } from "node:child_process";
import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { fakeOnline } from "./fake-online.mjs";
import { fakeLiveLine, fakeSignSpeak } from "./fake-signspeak.mjs";
let bad = 0; const check = (n, ok, more = "") => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", n, more); };
const mine = mkdtempSync(path.join(os.tmpdir(), "been-there-")), theirs = mkdtempSync(path.join(os.tmpdir(), "been-there-")), film = path.join(mine, "film.mp4"), U = "http://localhost:3319";
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=2", film]);
const api = await fakeSignSpeak(3315, () => film), store = await fakeOnline(mine, 3316, 3317, 3318);
const base = { ...process.env, ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: "http://localhost:3315", SIGN_SPEAK_API_BASE: "http://localhost:3315/v1", SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_OFF: "no", SIGN_SPEAK_APPROVED: "yes", ...store.env };
const run = async (args, env = {}) => { try { return (await promisify(execFile)(process.execPath, args, { env: { ...base, DATA_DIR: mine, ...env } })).stdout; } catch (e) { return `EXIT ${e.code}\n${e.stdout}${e.stderr}`; } };
const lib = async (...a) => { const o = await run(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a]); if (!/done\s*$/.test(o)) throw new Error(`${a.join(" ")}: ${o}`); return o; };
let app, b;
try {
  await lib("generated-set"); api.seen.refuse = true; const half = await run(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", "read"]), readings = () => JSON.parse(store.keys.get("bt:library")).clips.filter((x) => x.drafts.length).length, kept = readings(), rest = await lib("read");
  check("one failed reading keeps the others", /^EXIT 1/.test(half) && /1 failed\. Run it again\./.test(half) && kept === 15 && /1 clips to read/.test(rest) && readings() === 16, `${kept}, then ${readings()} of 16`); const first = store.files.size;
  const token = /review\/(\S+)/.exec(await lib("person", "test", "Test Person", "Test only", "2026-12-28"))[1]; await lib("answer", "test", "lunch", film);
  check("clips are stored online", first === 16 * 2 && [...store.files.keys()].every((k) => /^\/clips\/[0-9a-f]{24}\.(mp4|jpg)$/.test(k)), `${first} files, names nobody can guess`);
  check("a signer's clip is stored online too", store.files.size === first + 2, `${store.files.size} files`);
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3319"], { env: { ...base, DATA_DIR: theirs, SIGNER_ON_DUTY: "yes", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", KV_REST_API_URL: base.UPSTASH_REDIS_REST_URL, KV_REST_API_TOKEN: base.UPSTASH_REDIS_REST_TOKEN } }); let log = ""; app.stderr.on("data", (d) => (log += d)); await new Promise((ok, no) => { app.stdout.on("data", (d) => /Ready/.test(d) && ok()); setTimeout(() => no(new Error("app did not start " + log)), 30_000); });
  b = await chromium.launch({ channel: "chrome" }); const c = await b.newContext({ ignoreHTTPSErrors: true }); await c.addInitScript(fakeLiveLine); const p = await c.newPage(), errors = []; p.setDefaultTimeout(15_000); p.on("pageerror", (e) => errors.push(e.message));
  const pub = async () => (await fetch(`${U}/api/library`)).text(), video = (sel) => p.waitForFunction((s) => { const v = document.querySelector(s); return v?.videoWidth > 0 && v.currentSrc && !v.error; }, sel).then(() => true, () => false);

  await p.goto(`${U}/review/${token}`); check("signer sees their clip before anyone else", await video(".review video")); check("nobody else can", (await fetch(`${U}/api/media/test-lunch`, { redirect: "manual" })).status === 404);
  const r = p.locator(".review").first(); await r.locator("textarea").first().fill("I bring a book."); await r.getByRole("button", { name: "Approve this clip" }).click(); await r.getByText("Approved. Visitors can see this clip.").waitFor(); check("approval is kept online", (await pub()).includes("I bring a book.")); check("KV_REST_API_URL works too", (await pub()).includes("Test Person"));
  await p.goto(U); await p.locator(".seat-card", { hasText: "lunch" }).click(); check("an approved answer plays", await video("video"));

  await p.goto(U); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Ask this" }).click(); await p.locator(".receipt").waitFor({ timeout: 40_000 });
  const l = await p.evaluate(() => ({ ...window.__live })); check("IRIS can be sent a clip from another address", l.frames > 5, `${l.frames} frames`); check("it went live, not the slow way", api.seen.files.length === 16 || api.seen.secrets > 0, `${api.seen.secrets} live calls`);

  const live = await run(["scripts/check-live.mjs", U, "--iris"], { NODE_TLS_REJECT_UNAUTHORIZED: "1" }); check("check:live finds nothing broken", /Nothing broken/.test(live), /Nothing broken/.test(live) ? "" : live);

  const send = async (at, body, h = {}) => { const r = await fetch(U + at, { method: "POST", headers: { "Content-Type": "application/json", "x-consent": "2026-12-28", ...h }, body }); return { status: r.status, body: await r.json() }; };
  const w = (await send("/api/waiting", JSON.stringify({ text: "Where can I park near the lab?" }))).body.id; check("a waiting question is kept", (await lib("waiting")).includes("park near the lab")); await lib("unwait", w); await p.goto(`${U}/waiting/${w}`); check("a waiting question can be deleted", !(await lib("waiting")).includes("park near") && !JSON.stringify([...store.keys.get("bt:waiting")]).includes("park") && /can't find that question/.test(await p.locator("h1").innerText()));

  store.broken.redis = true; const paid = () => [api.seen.claude, api.seen.secrets, api.seen.files.length].join(), was = paid(); await p.goto(U); const said = await p.locator("body").innerText();
  check("store down: twelve questions, nobody's clips, no crash", (await p.locator(".seat-card").count()) === 12 && !(await p.locator("main img, main video").count()) && /storage is not answering/.test(said) && !/Test Person|No Deaf person has recorded/.test(said)); await p.goto(`${U}/proof`); check("store down: the judges' page claims nothing about people", /storage is not answering/.test(await p.locator("main").innerText()) && !/No Deaf person has recorded/.test(await p.locator("main").innerText()));
  const found = await send("/api/ask", JSON.stringify({ texts: ["My interpreter never came"] })), line = await send("/api/live", "{}"), file = await send("/api/read", Buffer.from("x"), { "Content-Type": "video/webm" });
  check("store down: no IRIS call and no Claude call", found.body.by === "words" && found.body.suggestions[0]?.questionId === "no-show" && line.status === 503 && file.status === 503 && paid() === was, `${found.body.by}, ${line.status}, ${file.status}, ${paid()}`); await p.goto(`${U}/waiting/abc`); check("store down: a waiting link does not say the question is gone", /can't look that up right now/.test(await p.locator("h1").innerText())); store.broken.redis = false;
  const bare = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3320"], { env: { ...base, DATA_DIR: theirs, UPSTASH_REDIS_REST_URL: "", KV_REST_API_URL: "" } }); await new Promise((ok) => bare.stdout.on("data", (d) => /Ready/.test(d) && ok())); await p.goto("http://localhost:3320/"); check("storage never set up: still twelve questions", (await p.locator(".seat-card").count()) === 12); bare.kill();

  const mineOnline = [...JSON.parse(store.keys.get("bt:library")).clips.find((x) => x.id === "test-lunch") ? [JSON.parse(store.keys.get("bt:library")).clips.find((x) => x.id === "test-lunch")] : []].flatMap((x) => [x.src, x.poster]).map((x) => new URL(x).pathname);
  await p.goto(`${U}/review/${token}`); await p.getByRole("button", { name: "Hide all my clips now" }).click(); await p.getByText("You are hidden.").waitFor(); check("hiding works at once", (await fetch(`${U}/api/media/test-lunch`, { redirect: "manual" })).status === 404 && !(await pub()).includes("I bring a book."));
  store.broken.deletes = true; const failed = await run(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", "forget", "test"]), still = (await lib("status")).includes("test: 1 clips"); store.broken.deletes = false; check("a failed delete says so, keeps the person on the list and hides them", /^EXIT 1/.test(failed) && still && store.keys.get("bt:hidden")?.has("test"));
  await lib("forget", "test"); check("forget can be run again after a failed delete", !(await lib("status")).includes("test:") && !store.keys.get("bt:hidden")?.size); const left = JSON.stringify([...store.keys].map(([k, v]) => [k, v instanceof Map ? [...v] : v])); check("forgetting a person deletes their files", mineOnline.length === 2 && mineOnline.every((f) => !store.files.has(f)) && !readdirSync(path.join(mine, "media")).some((f) => f.startsWith("test-lunch"))); check("and every word about them", !/test-lunch|Test Person|I bring a book/.test(left)); check("their private link stops working", (await fetch(`${U}/api/review/${token}`)).status === 404);
  check("the server kept nothing in its own folder", !readdirSync(theirs).length, readdirSync(theirs).join()); check("no errors on any page", !errors.length, errors.join("; ")); check("no refused storage calls", !store.seen.refused);
} catch (e) { check("the run finished", false, e.stack); }
await b?.close(); app?.kill(); api.close(); store.close(); for (const d of [mine, theirs]) rmSync(d, { recursive: true, force: true });
console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0);
