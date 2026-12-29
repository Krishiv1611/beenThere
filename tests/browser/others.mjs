// The main paths in Safari's engine and Firefox. Needs `npm run build` and `npx playwright install webkit firefox`.
import { execFileSync, spawn } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { devices, firefox, webkit } from "playwright";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { fakeLiveLine, fakeSignSpeak } from "./fake-signspeak.mjs";
import { approveAll } from "./helpers.mjs";
mkdirSync("shots", { recursive: true });
const dir = mkdtempSync(path.join(os.tmpdir(), "been-there-")), film = path.join(dir, "film.mp4"), api = await fakeSignSpeak(3298, () => film);
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=2", film]);
const env = { ...process.env, DATA_DIR: dir, ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: "http://localhost:3298", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", BLOB_READ_WRITE_TOKEN: "", SIGN_SPEAK_API_BASE: "http://localhost:3298/v1", SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_OFF: "no", SIGN_SPEAK_APPROVED: "yes" };
const run = (...a) => new Promise((ok, no) => spawn(process.execPath, a, { env, stdio: ["ignore", "ignore", "inherit"] }).on("exit", (c) => (c ? no(new Error(a.join(" "))) : ok())));
const made = await promisify(execFile)(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", "person", "ana", "Ana Test", "Test only", "2026-12-28"], { env }), token = /review\/(\S+)/.exec(made.stdout)[1]; for (const q of ["lunch", "where-to-sit"]) await run("node_modules/tsx/dist/cli.mjs", "scripts/library.ts", "answer", "ana", q, film);
for (const c of ["generated-set", "read"]) await run("node_modules/tsx/dist/cli.mjs", "scripts/library.ts", c);
const s = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", "3307"], { env }); await new Promise((r) => s.stdout.on("data", (d) => /Ready/.test(d) && r())); await approveAll("http://localhost:3307", token);
let bad = 0; const check = (n, ok, more = "") => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", n, more); };
try {
  for (const [name, type, o] of [["safari", webkit, { viewport: { width: 1280, height: 900 } }], ["iphone", webkit, devices["iPhone 13"]], ["firefox", firefox, { viewport: { width: 1280, height: 900 } }]]) {
    const b = await type.launch(), c = await b.newContext(o), p = await c.newPage(), errors = []; p.setDefaultTimeout(12_000); p.on("pageerror", (e) => errors.push(e.message));
    const part = async (what, fn) => { try { await fn(); } catch (e) { check(`${name}: ${what}`, false, e.message.split("\n")[0]); } };
    await part("first screen", async () => { await p.goto("http://localhost:3307/"); await p.screenshot({ path: `shots/${name}-1-first.png` }); check(`${name}: nothing sticks out sideways`, (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0); });
    await part("one tap plays", async () => { await p.locator(".star").click(); await p.waitForSelector(".stage[data-phase=play]"); await p.waitForTimeout(1500); check(`${name}: the answer really plays`, await p.locator(".stage video").evaluate((v) => v.currentTime > 0.3 && v.videoWidth > 0), await p.locator(".stage video").evaluate((v) => `${v.currentTime.toFixed(1)}s ${v.error?.message ?? ""}`)); await p.screenshot({ path: `shots/${name}-2-answer.png` }); await p.getByRole("button", { name: "Ask something else" }).click(); });
    await part("typing", async () => { await p.getByRole("button", { name: "Type your question" }).click(); await p.locator("textarea").fill("alone at lunch"); await p.getByRole("button", { name: "Ask", exact: true }).click(); await p.waitForSelector(".choose"); check(`${name}: typing finds lunch`, /lunch/i.test(await p.locator(".choose li").first().innerText())); await p.getByRole("button", { name: "None of these" }).click(); await p.waitForSelector(".nobody"); await p.getByRole("button", { name: "Ask something else" }).click(); });
    await part("recorded question, busy line", async () => { await p.route("**/api/live", (r) => r.fulfill({ status: 502, json: { error: "busy" } })); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Ask this" }).click(); await p.waitForSelector(".choose:not(.recorded)", { timeout: 20_000 }); check(`${name}: a recorded question reaches answers`, true); await p.screenshot({ path: `shots/${name}-3-did-you-mean.png` }); });
    await part("live line", async () => {
      const l = await c.newPage(); l.setDefaultTimeout(12_000); await l.addInitScript(fakeLiveLine); await l.goto("http://localhost:3307/"); const can = await l.evaluate(() => typeof RTCPeerConnection !== "undefined" && typeof HTMLCanvasElement.prototype.captureStream === "function"); const sent = []; l.on("request", (r) => /\/api\/read/.test(r.url()) && sent.push(1));
      await l.getByRole("button", { name: "Watch a question find its answer" }).click(); await l.getByRole("checkbox").check(); await l.getByRole("button", { name: "Ask this" }).click(); await l.waitForSelector(".choose:not(.recorded)", { timeout: 40_000 }); check(`${name}: live reading works, or falls back by itself`, true, sent.length ? `fell back to a file (live possible in this test browser: ${can})` : "read live"); });
    await part("agreement", async () => { const a = await c.newPage(); a.setDefaultTimeout(12_000); await a.goto("http://localhost:3307/"); await a.getByRole("button", { name: "Sign your question" }).click(); await a.getByRole("checkbox").check(); check(`${name}: can agree to the camera`, await a.getByRole("button", { name: "Open camera" }).isEnabled()); });
    check(`${name}: no errors`, !errors.length, errors.join(" | ")); await b.close();
  }
} finally { s.kill(); api.close(); rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
