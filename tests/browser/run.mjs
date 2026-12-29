// Real Chrome, a fake camera, a stand-in Sign-Speak. Needs `npm run build` first. Saves pictures in ./shots.
import { spawn } from "node:child_process";
import { execFile, execFileSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import { fakeLiveLine, fakeSignSpeak } from "./fake-signspeak.mjs";
mkdirSync("shots", { recursive: true });
let film; const api = await fakeSignSpeak(3299, () => film);
const base = { ...process.env, ANTHROPIC_API_KEY: "", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", SIGN_SPEAK_API_BASE: "http://localhost:3299/v1", SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_OFF: "no" };
const serve = (port, env) => new Promise((ok, no) => { const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: { ...base, ...env } }); p.stdout.on("data", (d) => /Ready/.test(d) && ok(p)); p.stderr.on("data", (d) => process.env.LOUD && console.error(String(d))); setTimeout(() => no(new Error("server did not start")), 20000).unref(); });
const execFileP = (args, env) => promisify(execFile)(process.execPath, args, { env: { ...base, ...env } });
// A separate, throwaway library with one made-up signer, to test approval without touching real data.
const tmp = mkdtempSync(path.join(os.tmpdir(), "been-there-")), lib = async (...a) => (await promisify(execFile)(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { env: { ...base, DATA_DIR: tmp, SIGN_SPEAK_APPROVED: "yes" } })).stdout;
film = path.join(tmp, "film.mp4"); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=2", film]);
const token = /review\/(\S+)/.exec(await lib("person", "test", "Test Person", "Test only", "2026-12-28"))[1];
await lib("answer", "test", "lunch", film); await lib("question", "test", "test-q", film, "A"); await lib("sign-list", "test", "lunch", film, "A"); await lib("read"); await lib("journey", "asked", "test-q");
// What a judge gets if Sign-Speak never replies: empty seats plus computer-generated questions. Camera off.
const tmp2 = mkdtempSync(path.join(os.tmpdir(), "been-there-")), lib2 = (...a) => execFileP(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { DATA_DIR: tmp2, SIGN_SPEAK_APPROVED: "no" });
await execFileP(["scripts/make-samples.mjs"], { DATA_DIR: tmp2 }); await lib2("samples"); await lib2("generated-set"); await lib2("read");
await lib2("ask", "Made by mistake"); const listed = (await lib2("status")).stdout, wrong = /(ask-\w+)  question  Made by mistake/.exec(listed)[1]; await lib2("remove", wrong); const removed = !(await lib2("status")).stdout.includes("Made by mistake");
const [waiting, off, safe, full, own] = await Promise.all([serve(3304, { DATA_DIR: tmp2, SIGN_SPEAK_APPROVED: "no" }), serve(3305, { DATA_DIR: tmp2, SIGN_SPEAK_APPROVED: "no", SIGN_SPEAK_OFF: "yes" }), serve(3301, { SIGN_SPEAK_APPROVED: "no", SIGNER_ON_DUTY: "no" }), serve(3302, { SIGN_SPEAK_APPROVED: "yes", SIGNER_ON_DUTY: "yes" }), serve(3303, { DATA_DIR: tmp, SIGN_SPEAK_APPROVED: "yes" })]);
const b = await chromium.launch({ channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"] });
let bad = 0; const check = (n, ok, more = "") => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", n, more); };
const open = async (port, o = {}, live = false) => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["camera"], ...o }); if (live) await c.addInitScript(fakeLiveLine); const p = await c.newPage(); p.setDefaultTimeout(9000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); p.on("console", (m) => m.type() === "error" && p.errors.push(m.text())); await p.goto(`http://localhost:${port}/`); return p; };
const shot = (p, n, full = false) => p.screenshot({ path: `shots/${n}.png`, fullPage: full });
// Automated accessibility rules (WCAG 2.2 A and AA). They catch only part of what matters; a Deaf tester catches the rest.
const audit = async (p, name) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze(); check(`accessibility: ${name}`, !r.violations.length, r.violations.map((v) => `${v.id} (${v.nodes.length}: ${v.nodes[0].target})`).join("; ")); };
const h1 = (p) => p.locator("h1").first().innerText();
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
try {
  check("a bad clip can be taken out", removed);
  const box = path.join(tmp2, "from-bo"); mkdirSync(box); for (const f of ["8q.mp4", "8a.mp4", "9 A.mp4", "howto.mp4", "holiday.mp4", "13a.mp4"]) copyFileSync(film, path.join(box, f));
  const tmp3 = path.join(tmp2, "import"), lib3 = async (...a) => (await execFileP(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { DATA_DIR: tmp3 })).stdout; await lib3("person", "bo", "Bo", "Test only", "2026-12-29"); const got = await lib3("import", "bo", box, "B"), after = await lib3("status");
  check("a folder of clips loads at once", /bo-lunch  answer/.test(after) && /bo-where-to-sit  answer/.test(after) && /list-bo-lunch  question/.test(after) && /howto  howto/.test(after)); check("clips it can't place are named, not guessed", /NOT LOADED.*13a\.mp4.*holiday\.mp4/.test(got));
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
      await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("Do you like to cook?"); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody"); await p.getByRole("button", { name: "Pass it on" }).click(); await p.locator(".nobody p a").waitFor(); await shot(p, "14-phone-passed-on");
      await p.goto(await p.locator(".nobody p a").getAttribute("href")); check("waiting link works", /Still waiting/.test(await h1(p)));
    },
    async signerApproves() {
      const p = await open(3303), u = "http://localhost:3303", pub = async () => JSON.stringify(await (await p.request.get(u + "/api/library")).json());
      check("nothing shows before approval", !(await pub()).includes("Test Person") && (await p.request.get(u + "/api/media/test-lunch")).status() === 404);
      await p.goto(`${u}/review/${token}`); const a = p.locator(".review").nth(0), q = p.locator(".review").nth(1); await a.waitFor();
      check("signer can watch their own clip", (await p.request.get(`${u}/api/media/test-lunch?t=${token}`)).status() === 200); check("IRIS's reading is held back at first", !/IRIS read: /.test(await q.innerText()));
      await a.locator("textarea").first().fill("I bring a book and sit near the window."); await a.locator("textarea").nth(1).fill("Hello, I am Deaf and I use ASL."); await a.getByRole("button", { name: "Approve this clip" }).click(); await a.getByText("Approved. People can see this clip.").waitFor();
      check("approved clip shows", (await pub()).includes("near the window")); check("private link stays private", !(await pub()).includes(token) && !(await pub()).includes("tokenHash"));
      await q.locator("textarea").first().fill("Where do people sit?"); await q.getByRole("button", { name: "Save my English" }).click(); await q.getByText("IRIS read:").waitFor(); check("reading appears after they write theirs", true); await q.getByRole("button", { name: "Approve this clip" }).click(); await q.getByText("Approved. People can see this clip.").waitFor(); await shot(p, "16-signer-approves", true);
      const l = p.locator(".review").nth(2); check("signer sees which question they signed", /You signed the question: What do I do at lunch/.test(await l.innerText())); await l.locator("textarea").first().fill("Half written"); await p.reload(); await l.waitFor(); check("typing survives a closed page", (await l.locator("textarea").first().inputValue()) === "Half written"); await l.locator("textarea").first().fill(""); await l.getByRole("button", { name: /I signed this/ }).click(); await l.getByRole("button", { name: "Save my English" }).click(); await l.getByText("IRIS read:").waitFor(); await l.getByRole("button", { name: "Approve this clip" }).click(); await l.getByText("Approved. People can see this clip.").waitFor();
      const first = await p.context().newPage(); await first.goto(u); await shot(first, "23-first-screen-with-a-signer", true); check("a real face comes first", /Asked by Test Person/.test(await first.locator(".star").innerText())); check("nothing overlaps the first screen", await first.evaluate(() => document.querySelector(".list").getBoundingClientRect().top >= document.querySelector(".hero").getBoundingClientRect().bottom - 1)); await first.close();
      await a.locator("textarea").first().fill("Something else"); await a.getByText("Changed. Approve again to show it.").waitFor();
      const home = await p.context().newPage(); await home.goto(u); await home.locator(".list button", { hasText: "lunch" }).click(); await home.getByText("See the words Test Person used").click(); check("copied words show", await home.getByText("Hello, I am Deaf and I use ASL.").isVisible()); check("one real signer is counted", /One paid Deaf signer approved/.test(await home.locator("footer").innerText()));
      await p.getByRole("button", { name: "Hide all my clips now" }).click(); await p.getByText("You are hidden.").waitFor(); check("hiding works at once", !(await pub()).includes("Test Person") && (await p.request.get(u + "/api/media/test-lunch")).status() === 404);
    },
    async recordedQuestion() {
      const p = await open(3304, {}, true); await shot(p, "17-first-screen-waiting-for-approval", true);
      check("waiting: camera stays off", (await p.getByRole("button", { name: "Sign your question" }).count()) === 0); check("generated clips are labelled", (await p.locator(".cards .tag", { hasText: "Computer-generated signer" }).count()) === 3);
      await p.getByRole("button", { name: "Ask with a recorded question" }).click(); await p.waitForSelector(".recorded"); await shot(p, "18-recorded-question", true);
      const sent = []; p.on("request", (r) => /\/api\/read/.test(r.url()) && sent.push(r.url())); await p.getByRole("button", { name: "Ask this" }).first().click(); await p.locator(".says b").waitFor(); check("recorded: the signing fills the screen while IRIS reads", (await p.locator(".recorded li:visible").count()) === 1 && await p.locator(".recorded li:visible video").evaluate((v) => { const r = v.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 700; })); await shot(p, "19-recorded-being-read"); await p.setViewportSize({ width: 1280, height: 640 }); check("recorded: IRIS's words stay on a short screen", await p.locator(".says b").evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight)); await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForSelector(".choose:not(.recorded)", { timeout: 20000 });
      check("recorded: read live, no file sent", !sent.length, sent.join()); check("recorded: live line is hung up", await p.evaluate(() => window.__live.hungUp)); check("recorded: signing leads to the right question", /sit/i.test(await p.locator(".choose li").first().innerText())); await shot(p, "20-recorded-did-you-mean");
      await p.locator(".choose li button.yellow").first().click(); await p.waitForSelector(".stage[data-phase=play]"); check("recorded: ends at an answer", true); check("recorded: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async leavingHangsUp() {
      const p = await open(3304, {}, true), sent = []; p.on("request", (r) => /\/api\/read/.test(r.url()) && sent.push(1)); await p.getByRole("button", { name: "Ask with a recorded question" }).click(); await p.getByRole("button", { name: "Ask this" }).first().click(); await p.locator(".says b").waitFor();
      await p.goBack(); await p.waitForFunction(() => window.__live.hungUp, null, { timeout: 6000 }).catch(() => {}); check("leaving while IRIS reads hangs up, and sends nothing more", (await p.evaluate(() => window.__live.hungUp)) && !sent.length);
    },
    async recordedSlowerWay() {
      const p = await open(3304); await p.route("**/api/live", (r) => r.fulfill({ status: 502, json: { error: "busy" } })); await p.getByRole("button", { name: "Ask with a recorded question" }).click();
      const files = api.seen.files.length; await p.getByRole("button", { name: "Ask this" }).first().click(); await p.waitForSelector(".choose:not(.recorded)", { timeout: 20000 }); check("recorded, busy line: goes as a file", api.seen.files.length > files);
    },
    async recordedIrisDown() {
      const p = await open(3304); for (const u of ["**/api/live", "**/api/read?*"]) await p.route(u, (r) => r.fulfill({ status: 502, json: { error: "down" } })); await p.getByRole("button", { name: "Ask with a recorded question" }).click();
      await p.getByRole("button", { name: "Ask this" }).first().click(); await p.getByRole("button", { name: /Use the reading saved/ }).click(); await p.waitForSelector(".choose:not(.recorded)"); check("recorded, IRIS down: saved reading, and it says so", /IRIS read this, saved/.test(await p.locator(".heard").innerText()));
    },
    async irisSwitchedOff() {
      const p = await open(3305); const calls = []; p.on("request", (r) => /\/api\/(live|read)/.test(r.url()) && calls.push(r.url())); await p.getByRole("button", { name: "Ask with a recorded question" }).click(); check("off: says it uses a saved reading", /Live reading is off/.test(await p.locator(".recorded").innerText()));
      await p.getByRole("button", { name: "Ask this" }).first().click(); await p.waitForSelector(".choose:not(.recorded)"); check("off: labelled as saved, and nothing was called", /saved/.test(await p.locator(".heard").innerText()) && !calls.length);
    },
    async replayAndHelp() {
      const p = await open(3301); await p.locator(".card").first().click(); await p.waitForSelector(".stage[data-phase=play]"); const v = p.locator(".stage video");
      await p.getByRole("button", { name: "Slower" }).click(); check("player: slower", (await v.evaluate((x) => x.playbackRate)) === 0.6); await p.waitForTimeout(700); await p.getByRole("button", { name: "Back 5 seconds" }).click(); check("player: back 5 seconds", (await v.evaluate((x) => x.currentTime)) < 0.5);
      check("answers come with written help", (await p.locator(".help a").count()) >= 1); await p.goBack(); await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("Can I bring my dog to work?"); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody"); check("no answer: still somewhere to go", (await p.locator(".nobody .help a").count()) === 3);
    },
    async recordedOnPhone() {
      const p = await open(3304, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }); check("phone: first screen fits", (await wide(p)) <= 0); await shot(p, "21-phone-waiting"); await p.getByRole("button", { name: "Ask with a recorded question" }).click(); await p.waitForSelector(".recorded"); check("phone: recorded questions fit", (await wide(p)) <= 0); await shot(p, "22-phone-recorded");
    },
    async accessibility() {
      const p = await open(3304, {}, true); await audit(p, "first screen"); await p.getByRole("button", { name: "Ask with a recorded question" }).click(); await p.waitForSelector(".recorded"); await audit(p, "recorded question"); await p.goBack();
      await p.getByRole("button", { name: "Type your question" }).click(); await audit(p, "type"); await p.keyboard.type("alone at lunch"); await p.keyboard.press("Enter"); await p.waitForSelector(".choose"); await audit(p, "did you mean");
      await p.locator(".choose li button.yellow").first().click(); await p.waitForSelector(".stage[data-phase=play]"); await audit(p, "answer"); await p.goBack(); await p.locator(".list button").first().waitFor();
      await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("Can I bring my dog to work?"); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody"); await audit(p, "no answer"); await p.goto("http://localhost:3304/proof"); await p.locator("summary").click(); await audit(p, "for judges");
      const c = await open(3302, {}, true); await c.getByRole("button", { name: "Sign your question" }).click(); await audit(c, "agreement"); await c.getByRole("checkbox").check(); await c.getByRole("button", { name: "Open camera" }).click(); await c.getByRole("button", { name: "Start signing" }).waitFor(); await audit(c, "camera");
      const s = await open(3303); await s.goto(`http://localhost:3303/review/${token}`); await s.locator(".review").first().waitFor(); await audit(s, "signer's page");
    },
    async proofAndLimits() {
      const p = await open(3301); await p.goto("http://localhost:3301/proof"); await shot(p, "15-for-judges", true); check("proof: says not tested", /no Deaf person has tested/i.test(await p.locator("main").innerText()));
      check("unknown clip is refused", (await p.request.get("http://localhost:3301/api/media/nope")).status() === 404); check("bad private link is refused", (await p.request.get("http://localhost:3301/api/review/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).status() === 404);
      check("other sites cannot post", (await p.request.post("http://localhost:3301/api/ask", { headers: { origin: "https://evil.example" }, data: { texts: ["lunch"] } })).status() === 403);
    },
  };
  // Five at a time: all at once is too much for a small laptop, and pages then time out for no real reason.
  let free = 5; const line = [], turn = () => (free > 0 ? (free--, Promise.resolve()) : new Promise((ok) => line.push(ok))), done = () => { const next = line.shift(); if (next) next(); else free++; };
  const r = await Promise.allSettled(Object.entries(jobs).map(([n, f]) => turn().then(f).finally(done).catch((e) => { throw new Error(`${n}: ${e.message.split("\n")[0]}`); })));
  for (const x of r) if (x.status === "rejected") check(x.reason.message, false);
} finally { await b.close(); for (const s of [waiting, off, safe, full, own]) s.kill(); for (const d of [tmp, tmp2]) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); api.close(); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
