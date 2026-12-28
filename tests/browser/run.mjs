// Real Chrome, a fake camera, a stand-in Sign-Speak. Needs `npm run build` first. Saves pictures in ./shots.
import { spawn } from "node:child_process";
import { execFile, execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { fakeLiveLine, fakeSignSpeak } from "./fake-signspeak.mjs";
mkdirSync("shots", { recursive: true });
const api = await fakeSignSpeak(3299);
const base = { ...process.env, ANTHROPIC_API_KEY: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", SIGN_SPEAK_API_BASE: "http://localhost:3299/v1", SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_OFF: "no" };
const serve = (port, env) => new Promise((ok, no) => { const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: { ...base, ...env } }); p.stdout.on("data", (d) => /Ready/.test(d) && ok(p)); p.stderr.on("data", (d) => process.env.LOUD && console.error(String(d))); setTimeout(() => no(new Error("server did not start")), 20000).unref(); });
// A separate, throwaway library with one made-up signer, to test approval without touching real data.
const tmp = mkdtempSync(path.join(os.tmpdir(), "been-there-")), lib = async (...a) => (await promisify(execFile)(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { env: { ...base, DATA_DIR: tmp, SIGN_SPEAK_APPROVED: "yes" } })).stdout;
const film = path.join(tmp, "film.mp4"); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=2", film]);
const token = /review\/(\S+)/.exec(await lib("person", "test", "Test Person", "Test only", "2026-12-28"))[1];
await lib("answer", "test", "lunch", film); await lib("question", "test", "test-q", film, "A"); await lib("read"); await lib("journey", "asked", "test-q");
const [safe, full, own] = await Promise.all([serve(3301, { SIGN_SPEAK_APPROVED: "no", SIGNER_ON_DUTY: "no" }), serve(3302, { SIGN_SPEAK_APPROVED: "yes", SIGNER_ON_DUTY: "yes" }), serve(3303, { DATA_DIR: tmp, SIGN_SPEAK_APPROVED: "yes" })]);
const b = await chromium.launch({ channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
let bad = 0; const check = (n, ok, more = "") => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", n, more); };
const open = async (port, o = {}, live = false) => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["camera"], ...o }); if (live) await c.addInitScript(fakeLiveLine); const p = await c.newPage(); p.setDefaultTimeout(9000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); p.on("console", (m) => m.type() === "error" && p.errors.push(m.text())); await p.goto(`http://localhost:${port}/`); return p; };
const shot = (p, n, full = false) => p.screenshot({ path: `shots/${n}.png`, fullPage: full });
const h1 = (p) => p.locator("h1").first().innerText();
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
try {
  const jobs = {
    async safeMode() {
      const p = await open(3301); await shot(p, "01-first-screen-waiting", true);
      check("safe: no camera button", (await p.getByRole("button", { name: "Sign your question" }).count()) === 0);
      check("safe: server refuses a visitor's video", (await p.request.post("http://localhost:3301/api/read", { headers: { "content-type": "video/webm", "x-consent": "2026-12-28" }, data: Buffer.from("x") })).status() === 403);
      check("safe: server refuses a live secret", (await p.request.post("http://localhost:3301/api/live", { data: { consent: "2026-12-28" } })).status() === 403);
      await p.locator(".card").first().click(); await p.waitForSelector(".stage[data-phase=play]"); await p.waitForTimeout(400);
      check("one tap plays an answer", await p.locator(".stage video").evaluate((v) => !v.paused && v.muted)); await shot(p, "02-answer");
      await p.goBack(); check("browser Back returns home", /Sign your question/.test(await h1(p)));
      await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("alone at lunch"); await shot(p, "03-type"); await p.keyboard.press("Enter");
      await p.waitForSelector(".choose"); check("typed question finds lunch", /lunch/i.test(await p.locator(".choose li").first().innerText())); await shot(p, "04-did-you-mean");
      await p.getByRole("button", { name: "None of these" }).click(); check("says no answer", (await h1(p)) === "No answer yet."); check("does not pretend to send", /Nobody is on duty/.test(await p.locator(".nobody").innerText())); await shot(p, "05-no-answer-nobody-on-duty");
      check("safe: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async liveCamera() {
      const p = await open(3302, {}, true); await shot(p, "06-first-screen-approved");
      await p.getByRole("button", { name: "Sign your question" }).click(); await shot(p, "07-agree"); check("camera waits for agreement", await p.getByRole("button", { name: "Open camera" }).isDisabled());
      await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Open camera" }).click(); await p.getByRole("button", { name: "Start signing" }).waitFor(); await p.waitForTimeout(900); await shot(p, "08-get-ready");
      await p.getByRole("button", { name: "Start signing" }).click(); await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(1600); await shot(p, "09-signing");
      const files = api.seen.files.length; await p.keyboard.press("Space"); await p.waitForSelector(".choose"); await shot(p, "10-did-you-mean-signed");
      const l = await p.evaluate(() => ({ ...window.__live })); check("live: sound section first, then video", l.kinds?.slice(0, 2).join() === "audio,video", String(l.kinds)); check("live: video frames arrive", l.frames > 5, `${l.frames} frames, ${l.width}px`);
      check("live: start, stop, hang up", l.events.join() === "slr.start,slr.stop" && l.hungUp, l.events.join()); check("live: no file was sent", api.seen.files.length === files); check("live: found where to sit", /sit/i.test(await p.locator(".choose li").first().innerText())); check("live: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async slowerWay() {
      const p = await open(3302, {}); await p.route("**/api/live", (r) => r.fulfill({ status: 502, json: { error: "busy" } }));
      await p.getByRole("button", { name: "Sign your question" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Open camera" }).click(); await p.getByRole("button", { name: "Start signing" }).click(); await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(2000);
      await p.getByRole("button", { name: "Done" }).click(); await p.waitForTimeout(500); await shot(p, "11-slower-way"); await p.waitForSelector(".choose", { timeout: 15000 }); const f = api.seen.files.at(-1);
      check("busy line: the same recording goes as a file", f?.bytes > 5000, JSON.stringify(f));
    },
    async dutyAndPhone() {
      const p = await open(3302, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }); await shot(p, "12-phone-first-screen", true); check("phone: nothing sticks out sideways", (await wide(p)) <= 0);
      await p.locator(".card").first().click(); await p.waitForSelector(".stage[data-phase=play]"); await shot(p, "13-phone-answer"); check("phone: answer fits", (await wide(p)) <= 0); await p.goBack();
      await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("Do you like to cook?"); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody"); await p.getByRole("button", { name: "Pass it on" }).click(); await p.locator(".nobody a").waitFor(); await shot(p, "14-phone-passed-on");
      await p.goto(await p.locator(".nobody a").getAttribute("href")); check("waiting link works", /Still waiting/.test(await h1(p)));
    },
    async signerApproves() {
      const p = await open(3303), u = "http://localhost:3303", pub = async () => JSON.stringify(await (await p.request.get(u + "/api/library")).json());
      check("nothing shows before approval", !(await pub()).includes("Test Person") && (await p.request.get(u + "/api/media/test-lunch")).status() === 404);
      await p.goto(`${u}/review/${token}`); const a = p.locator(".review").nth(0), q = p.locator(".review").nth(1); await a.waitFor();
      check("signer can watch their own clip", (await p.request.get(`${u}/api/media/test-lunch?t=${token}`)).status() === 200); check("IRIS's reading is held back at first", !/IRIS read: /.test(await q.innerText()));
      await a.locator("textarea").first().fill("I bring a book and sit near the window."); await a.locator("textarea").nth(1).fill("Hello, I am Deaf and I use ASL."); await a.getByRole("button", { name: "Approve this clip" }).click(); await a.getByText("Approved. People can see this clip.").waitFor();
      check("approved clip shows", (await pub()).includes("near the window")); check("private link stays private", !(await pub()).includes(token) && !(await pub()).includes("tokenHash"));
      await q.locator("textarea").first().fill("Where do people sit?"); await q.getByRole("button", { name: "Save my English" }).click(); await q.getByText("IRIS read:").waitFor(); check("reading appears after they write theirs", true); await q.getByRole("button", { name: "Approve this clip" }).click(); await q.getByText("Approved. People can see this clip.").waitFor(); await shot(p, "16-signer-approves", true);
      await a.locator("textarea").first().fill("Something else"); await a.getByText("Changed. Approve again to show it.").waitFor();
      const home = await p.context().newPage(); await home.goto(u); await home.locator(".list button", { hasText: "lunch" }).click(); await home.getByText("See the words Test Person used").click(); check("copied words show", await home.getByText("Hello, I am Deaf and I use ASL.").isVisible()); check("one real signer is counted", /One paid Deaf signer approved/.test(await home.locator("footer").innerText()));
      await p.getByRole("button", { name: "Hide all my clips now" }).click(); await p.getByText("You are hidden.").waitFor(); check("hiding works at once", !(await pub()).includes("Test Person") && (await p.request.get(u + "/api/media/test-lunch")).status() === 404);
    },
    async proofAndLimits() {
      const p = await open(3301); await p.goto("http://localhost:3301/proof"); await shot(p, "15-for-judges", true); check("proof: says not tested", /no Deaf person has tested/i.test(await p.locator("main").innerText()));
      check("unknown clip is refused", (await p.request.get("http://localhost:3301/api/media/nope")).status() === 404); check("bad private link is refused", (await p.request.get("http://localhost:3301/api/review/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).status() === 404);
      check("other sites cannot post", (await p.request.post("http://localhost:3301/api/ask", { headers: { origin: "https://evil.example" }, data: { texts: ["lunch"] } })).status() === 403);
    },
  };
  const r = await Promise.allSettled(Object.entries(jobs).map(([n, f]) => f().catch((e) => { throw new Error(`${n}: ${e.message.split("\n")[0]}`); })));
  for (const x of r) if (x.status === "rejected") check(x.reason.message, false);
} finally { await b.close(); safe.kill(); full.kill(); own.kill(); rmSync(tmp, { recursive: true, force: true }); api.close(); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
