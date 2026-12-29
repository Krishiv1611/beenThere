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
const base = { ...process.env, ANTHROPIC_API_KEY: "", SIGN_SPEAK_API_BASE: "http://localhost:3315/v1", SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_OFF: "no", SIGN_SPEAK_APPROVED: "no", ...store.env };
const run = async (args, env = {}) => { try { return (await promisify(execFile)(process.execPath, args, { env: { ...base, DATA_DIR: mine, ...env } })).stdout; } catch (e) { return `EXIT ${e.code}\n${e.stdout}${e.stderr}`; } };
const lib = async (...a) => { const o = await run(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a]); if (!/done\s*$/.test(o)) throw new Error(`${a.join(" ")}: ${o}`); return o; };
let app, b;
try {
  await run(["scripts/make-samples.mjs"]); await lib("samples"); await lib("generated-set"); await lib("read"); const first = store.files.size;
  const token = /review\/(\S+)/.exec(await lib("person", "test", "Test Person", "Test only", "2026-12-28"))[1]; await lib("answer", "test", "lunch", film);
  check("clips are stored online", first === (16 + 3) * 2 && [...store.files.keys()].every((k) => /^\/clips\/[0-9a-f]{24}\.(mp4|jpg)$/.test(k)), `${first} files, names nobody can guess`);
  check("the first real signer clears the empty seats", store.files.size === first - 6 + 2, `${store.files.size} files`);
  app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3319"], { env: { ...base, DATA_DIR: theirs } }); let log = ""; app.stderr.on("data", (d) => (log += d)); await new Promise((ok, no) => { app.stdout.on("data", (d) => /Ready/.test(d) && ok()); setTimeout(() => no(new Error("app did not start " + log)), 30_000); });
  b = await chromium.launch({ channel: "chrome" }); const c = await b.newContext({ ignoreHTTPSErrors: true }); await c.addInitScript(fakeLiveLine); const p = await c.newPage(), errors = []; p.setDefaultTimeout(15_000); p.on("pageerror", (e) => errors.push(e.message));
  const pub = async () => (await fetch(`${U}/api/library`)).text(), video = (sel) => p.waitForFunction((s) => { const v = document.querySelector(s); return v?.videoWidth > 0 && v.currentSrc && !v.error; }, sel).then(() => true, () => false);

  await p.goto(`${U}/review/${token}`); check("signer sees their clip before anyone else", await video(".review video")); check("nobody else can", (await fetch(`${U}/api/media/test-lunch`, { redirect: "manual" })).status === 404);
  const r = p.locator(".review").first(); await r.locator("textarea").first().fill("I bring a book."); await r.getByRole("button", { name: "Approve this clip" }).click(); await r.getByText("Approved. People can see this clip.").waitFor(); check("approval is kept online", (await pub()).includes("I bring a book."));
  await p.goto(U); await p.locator(".list button", { hasText: "lunch" }).click(); check("an approved answer plays", await video("video"));

  await p.goto(U); await p.getByRole("button", { name: "Ask with a recorded question" }).click(); await p.locator(".recorded li").first().getByRole("button", { name: "Ask this" }).click(); await p.locator(".heard").first().waitFor({ timeout: 40_000 });
  const l = await p.evaluate(() => ({ ...window.__live })); check("IRIS can be sent a clip from another address", l.frames > 5, `${l.frames} frames`); check("it went live, not the slow way", api.seen.files.length === 16 || api.seen.secrets > 0, `${api.seen.secrets} live calls`);

  const live = await run(["scripts/check-live.mjs", U, "--iris"], { NODE_TLS_REJECT_UNAUTHORIZED: "1" }); check("check:live finds nothing broken", /Nothing broken/.test(live), /Nothing broken/.test(live) ? "" : live);

  const mineOnline = [...JSON.parse(store.keys.get("bt:library")).clips.find((x) => x.id === "test-lunch") ? [JSON.parse(store.keys.get("bt:library")).clips.find((x) => x.id === "test-lunch")] : []].flatMap((x) => [x.src, x.poster]).map((x) => new URL(x).pathname);
  await p.goto(`${U}/review/${token}`); await p.getByRole("button", { name: "Hide all my clips now" }).click(); await p.getByText("You are hidden.").waitFor(); check("hiding works at once", (await fetch(`${U}/api/media/test-lunch`, { redirect: "manual" })).status === 404 && !(await pub()).includes("I bring a book."));
  await lib("forget", "test"); const left = JSON.stringify([...store.keys].map(([k, v]) => [k, v instanceof Map ? [...v] : v])); check("forgetting a person deletes their files", mineOnline.length === 2 && mineOnline.every((f) => !store.files.has(f)) && !readdirSync(path.join(mine, "media")).some((f) => f.startsWith("test-lunch"))); check("and every word about them", !/test-lunch|Test Person|I bring a book/.test(left)); check("their private link stops working", (await fetch(`${U}/api/review/${token}`)).status === 404);
  check("the server kept nothing in its own folder", !readdirSync(theirs).length, readdirSync(theirs).join()); check("no errors on any page", !errors.length, errors.join("; ")); check("no refused storage calls", !store.seen.refused);
} catch (e) { check("the run finished", false, e.stack); }
await b?.close(); app?.kill(); api.close(); store.close(); for (const d of [mine, theirs]) rmSync(d, { recursive: true, force: true });
console.log(bad ? `${bad} failed` : "all passed"); process.exit(bad ? 1 : 0);
