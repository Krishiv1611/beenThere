// Real Chrome, a fake camera, a stand-in Sign-Speak. Needs `npm run build` first. Saves pictures in ./shots.
import { spawn } from "node:child_process";
import { execFile, execFileSync } from "node:child_process";
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import AxeBuilder from "@axe-core/playwright";
import { chromium } from "playwright";
import { fakeLiveLine, fakeSignSpeak } from "./fake-signspeak.mjs";
import { approveAll } from "./helpers.mjs";
mkdirSync("shots", { recursive: true });
let film; const api = await fakeSignSpeak(3299, () => film);
const base = { ...process.env, ANTHROPIC_API_KEY: "test", ANTHROPIC_BASE_URL: "http://localhost:3299", UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", SIGN_SPEAK_API_BASE: "http://localhost:3299/v1", SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_OFF: "no" };
const serve = (port, env) => new Promise((ok, no) => { const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: { ...base, ...env } }); p.stdout.on("data", (d) => /Ready/.test(d) && ok(p)); p.stderr.on("data", (d) => process.env.LOUD && console.error(String(d))); setTimeout(() => no(new Error("server did not start")), 20000).unref(); });
const execFileP = (args, env) => promisify(execFile)(process.execPath, args, { env: { ...base, ...env } });
// A separate, throwaway library with one made-up signer, to test approval without touching real data.
const tmp = mkdtempSync(path.join(os.tmpdir(), "been-there-")), lib = async (...a) => (await promisify(execFile)(process.execPath, ["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { env: { ...base, DATA_DIR: tmp, SIGN_SPEAK_APPROVED: "yes" } })).stdout;
film = path.join(tmp, "film.mp4"); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", "testsrc=s=640x360:d=2", film]);
const token = /review\/(\S+)/.exec(await lib("person", "test", "Test Person", "Test only", "2026-12-28"))[1];
await lib("answer", "test", "lunch", film); await lib("question", "test", "test-q", film, "A"); await lib("sign-list", "test", "lunch", film, "A"); await lib("read"); await lib("journey", "asked", "test-q");
// One made-up signer with two answers, for the everyday paths.
const tmpA = mkdtempSync(path.join(os.tmpdir(), "been-there-")), libA = async (...a) => (await execFileP(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { DATA_DIR: tmpA, SIGN_SPEAK_APPROVED: "yes" })).stdout;
const tokenA = /review\/(\S+)/.exec(await libA("person", "ana", "Ana Test", "Test only", "2026-12-28", "paid"))[1]; await libA("answer", "ana", "lunch", film); await libA("answer", "ana", "where-to-sit", film); await libA("sign-list", "ana", "lunch", film, "A");
// What people get if Sign-Speak never replies: computer-generated questions, nobody's answers yet. Camera off.
const tmp2 = mkdtempSync(path.join(os.tmpdir(), "been-there-")), lib2 = (...a) => execFileP(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { DATA_DIR: tmp2, SIGN_SPEAK_APPROVED: "no" });
await lib2("generated-set");
// Signed questions that IRIS has not read yet, and one answer, to the last of the twelve.
const tmp5 = mkdtempSync(path.join(os.tmpdir(), "been-there-")), lib5 = async (...a) => (await execFileP(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { DATA_DIR: tmp5 })).stdout; cpSync(tmp2, tmp5, { recursive: true });
const token5 = /review\/(\S+)/.exec(await lib5("person", "zoe", "Zoe Test", "Test only", "2026-12-29"))[1]; await lib5("answer", "zoe", "phone-calls", film);
await lib2("read");
await lib2("ask", "Made by mistake"); const listed = (await lib2("status")).stdout, wrong = /(ask-\w+)  question  Made by mistake/.exec(listed)[1]; await lib2("remove", wrong); const removed = !(await lib2("status")).stdout.includes("Made by mistake");
const tmp4 = mkdtempSync(path.join(os.tmpdir(), "been-there-")), CODE = "judges-code-1";
const servers = await Promise.all([serve(3304, { DATA_DIR: tmp2, SIGN_SPEAK_APPROVED: "no", JUDGE_CODE: CODE }), serve(3305, { DATA_DIR: tmp2, SIGN_SPEAK_APPROVED: "no", SIGN_SPEAK_OFF: "yes", JUDGE_CODE: CODE }), serve(3301, { DATA_DIR: tmpA, SIGN_SPEAK_APPROVED: "no", SIGNER_ON_DUTY: "no" }), serve(3302, { DATA_DIR: tmpA, SIGN_SPEAK_APPROVED: "yes", SIGNER_ON_DUTY: "yes" }), serve(3303, { DATA_DIR: tmp, SIGN_SPEAK_APPROVED: "yes" }), serve(3311, { DATA_DIR: tmp4, SIGN_SPEAK_APPROVED: "no", SIGN_SPEAK_API_KEY: "", ANTHROPIC_API_KEY: "" }), serve(3312, { DATA_DIR: tmp5, SIGN_SPEAK_APPROVED: "no", JUDGE_CODE: CODE })]);
await approveAll("http://localhost:3302", tokenA); await approveAll("http://localhost:3312", token5);
const b = await chromium.launch({ channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", "--disable-accelerated-video-encode"] }); // a graphics card films only a few videos at once, and these jobs run side by side
let bad = 0; const check = (n, ok, more = "") => { if (!ok) bad++; console.log(ok ? "ok  " : "FAIL", n, more); };
const open = async (port, o = {}, live = false, at = "/") => { const c = await b.newContext({ viewport: { width: 1280, height: 900 }, permissions: ["camera"], ...o }); if (live) await c.addInitScript(fakeLiveLine); const p = await c.newPage(); p.setDefaultTimeout(9000); p.errors = []; p.on("pageerror", (e) => p.errors.push(e.message)); p.on("console", (m) => m.type() === "error" && p.errors.push(m.text())); await p.goto(`http://localhost:${port}${at}`); return p; };
const shot = (p, n, full = false) => p.screenshot({ path: `shots/${n}.png`, fullPage: full });
// Automated accessibility rules (WCAG 2.2 A and AA). They catch only part of what matters; a Deaf tester catches the rest.
const audit = async (p, name) => { const r = await new AxeBuilder({ page: p }).withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa", "best-practice"]).analyze(); check(`accessibility: ${name}`, !r.violations.length, r.violations.map((v) => `${v.id} (${v.nodes.length}: ${v.nodes[0].target})`).join("; ")); };
// Margins on both sides, and nothing sitting beside its own heading.
const tidy = (p) => p.evaluate(() => [...document.querySelectorAll("main > section > *, main > form > *")].filter((e) => { const r = e.getBoundingClientRect(); return r.width && !e.matches(".sr") && (r.left < 12 || r.right > innerWidth - 12); }).length === 0 && [...document.querySelectorAll("main > section > h1, main > section > h2")].every((h) => { const n = h.nextElementSibling; return !n || !h.getBoundingClientRect().height || h.matches(".sr") || n.getBoundingClientRect().top >= h.getBoundingClientRect().bottom - 2; }));
const h1 = (p) => p.locator("h1").first().innerText();
const toCamera = async (p) => { await p.getByRole("button", { name: "Sign your question" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Open camera" }).click(); await p.getByRole("button", { name: "Start signing" }).waitFor(); };
const ask = async (p, text) => { await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type(text); await p.keyboard.press("Enter"); };
const wide = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth);
try {
  check("a bad clip can be taken out", removed);
  const box = path.join(tmp2, "from-bo"); mkdirSync(box); for (const f of ["8q.mp4", "8a.mp4", "9 A.mp4", "howto.mp4", "holiday.mp4", "13a.mp4"]) copyFileSync(film, path.join(box, f));
  const tmp3 = path.join(tmp2, "import"), lib3 = async (...a) => (await execFileP(["node_modules/tsx/dist/cli.mjs", "scripts/library.ts", ...a], { DATA_DIR: tmp3 })).stdout; await lib3("person", "bo", "Bo", "Test only", "2026-12-29"); const got = await lib3("import", "bo", box, "B"), after = await lib3("status");
  check("a folder of clips loads at once", /bo-lunch  answer/.test(after) && /bo-where-to-sit  answer/.test(after) && /list-bo-lunch  question/.test(after) && /howto  howto/.test(after)); check("clips it can't place are named, not guessed", /NOT LOADED.*13a\.mp4.*holiday\.mp4/.test(got));
  const week = JSON.parse(readFileSync("content/questions.json", "utf8")), bare = (p) => p.locator("video[controls]").count().then((n) => n === 0), over = (p) => p.evaluate(() => [...document.querySelectorAll(".signed")].every((s) => { const v = s.querySelector("video").getBoundingClientRect(); return [...s.querySelectorAll("button")].every((x) => x.getBoundingClientRect().top >= v.bottom - 1); }));
  const jobs = {
    async judgesFirstPage() {
      const t0 = Date.now(), p = await open(3305, {}, false, `/?judge=${CODE}`), v = p.locator(".demo video"), read = p.locator(".demo .read"); const early = await read.innerText();
      await p.waitForFunction(() => { const x = document.querySelector(".demo video"); return x && x.currentTime > 0.05; }); check("judges' first page: a signed question plays within 3 seconds", Date.now() - t0 < 3000, `${Date.now() - t0} ms`);
      check("and stands as computer-generated by Sign-Speak", /Computer-generated by Sign-Speak\. We don't sign, so we can't check it\./.test(await p.locator(".demo .asks").innerText())); await p.locator(".demo[data-over=true]").waitFor(); check("then what IRIS read, marked Saved with date and model", early === "" && /IRIS read: “.+”\s+Saved .* ET, by iris\.5/.test(await read.innerText()), await read.innerText()); check("beside it: this has to be a person", /This has to be a person\./.test(await p.locator(".demo .person").innerText()) && !(await p.locator(".demo .person img, .demo button.person").count())); await shot(p, "30-judges-first-page");
      await p.waitForTimeout(700); check("it plays once", await v.evaluate((x) => x.paused && x.ended)); await p.locator(".demo").getByRole("button", { name: "Play again" }).click(); await p.waitForFunction(() => !document.querySelector(".demo video").paused); check("and can be played again", true); check("the tour button is still there", await p.getByRole("button", { name: "Watch a question find its answer" }).isVisible()); check("no browser controls, and no button over the hands", (await bare(p)) && (await over(p)));
      const q = await open(3305, { reducedMotion: "reduce" }, false, `/?judge=${CODE}`); await q.locator(".demo .read b").waitFor(); check("less motion: it stands still, and the words are there", await q.locator(".demo video").evaluate((x) => x.paused && x.currentTime === 0)); check("first page: no errors", !p.errors.length && !q.errors.length, [...p.errors, ...q.errors].join(" | "));
      for (const [w, h] of [[1440, 900], [1280, 800], [390, 844], [360, 740]]) { await p.setViewportSize({ width: w, height: h }); await shot(p, `31-judges-${w}`, true); check(`first page fits ${w}`, (await wide(p)) <= 0 && (await tidy(p))); }
    },
    async safeMode() {
      const p = await open(3301), u = "http://localhost:3301"; await shot(p, "01-first-screen-with-a-signer", true); const yes = { "x-consent": "2026-12-28", "x-judge": "guess-the-code" };
      check("safe: no camera button", (await p.getByRole("button", { name: "Sign your question" }).count()) === 0); check("a person here: the first line says so", /Answered in ASL by someone who's been there/.test(await h1(p)));
      check("safe: server refuses a visitor's video", (await p.request.post(u + "/api/read", { headers: { "content-type": "video/webm", ...yes }, data: Buffer.from("x") })).status() === 403);
      check("safe: no pass for the camera", (await p.request.post(u + "/api/live", { headers: yes, data: {} })).status() === 403); check("safe: a signer's clip is not read either", (await p.request.post(u + "/api/read?clip=list-lunch", { headers: yes })).status() === 403);
      await p.locator(".seat-card[data-kind=recorded]").first().click(); await p.waitForSelector(".stage[data-phase=play]"); await p.waitForTimeout(400);
      check("one tap plays an answer", await p.locator(".stage video").evaluate((v) => !v.paused && v.muted)); await shot(p, "02-answer");
      await p.goBack(); check("browser Back returns home", /First-week questions/.test(await h1(p)));
      await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("alone at lunch"); await shot(p, "03-type"); await p.keyboard.press("Enter");
      await p.waitForSelector(".choose"); check("typed question finds lunch", /lunch/i.test(await p.locator(".choose li").first().innerText())); await shot(p, "04-did-you-mean");
      await p.getByRole("button", { name: "None of these" }).click(); check("says no answer", (await h1(p)) === "No answer yet."); check("does not pretend to send", /Nobody is on duty/.test(await p.locator(".nobody").innerText())); await shot(p, "05-no-answer-nobody-on-duty");
      check("safe: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async emptyStore() {
      const p = await open(3311); await shot(p, "24-first-screen-nobody-yet", true); const kinds = await p.locator(".seat-card").evaluateAll((x) => x.map((e) => e.dataset.kind));
      check("layout: first screen", await tidy(p)); check("a brand new store still shows twelve seats", kinds.length === 12, kinds.join()); check("nobody here: the page does not promise a person", !/answered in ASL by/i.test(await p.locator("main").innerText()) && /Only someone who's been there can answer them/.test(await h1(p))); check("nobody here: nothing says paid or Deaf signers", !/paid|Deaf signers? approved/i.test(await p.locator("body").innerText()));
      const order = ["before", "day-one", "class", "between", "wrong"].map((w) => week.filter((q) => q.when === w).map((q) => q.text)); check("questions are in the order of a week", (await p.locator(".part").evaluateAll((x) => x.map((e) => [e.querySelector("h3").innerText, ...[...e.querySelectorAll(".seat-card b")].map((b) => b.innerText)].join("|")))).join() === ["Before you start", "Day one", "Class and meetings", "In between", "When it goes wrong"].map((t, n) => [t, ...order[n]].join("|")).join()); await p.locator(".seat-card[data-kind=online]").first().click(); const e = p.locator(".elsewhere"); await e.waitFor(); await shot(p, "25-seat-help-elsewhere", true); check("layout: help elsewhere", await tidy(p));
      check("a link card has no picture, player or frame", (await e.locator("img, video, iframe").count()) === 0 && /Doesn't cover/.test(await e.innerText()) && /Not made by us/.test(await e.innerText()) && /No answer yet\. ASL help:/.test(await p.locator("main").innerText())); check("it opens their own site", (await e.locator("a").evaluateAll((x) => x.every((a) => a.href.startsWith("https://nationaldeafcenter.org/") && a.target === "_blank"))));
      await p.goBack(); await p.locator(".seat-card[data-kind=empty]", { hasText: "lunch" }).click(); await p.waitForSelector(".answers"); check("an empty seat is honest, with written help", /haven.t found a signed answer/.test(await p.locator(".answers").innerText()) && (await p.locator(".help a").count()) > 0); await shot(p, "26-seat-empty");
      check("empty store: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async escapeCancels() {
      const p = await open(3302, {}, true), sent = []; p.on("request", (r) => /\/api\/(read|ask)/.test(r.url()) && sent.push(r.url())); const start = async () => { await p.getByRole("button", { name: "Sign your question" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Open camera" }).click(); await p.getByRole("button", { name: "Start signing" }).click(); await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(700); };
      await start(); await p.keyboard.press("Escape"); await p.waitForSelector(".hero"); await start(); await p.getByRole("button", { name: "Cancel" }).focus(); await p.keyboard.press("Enter"); await p.waitForSelector(".hero"); await p.waitForTimeout(1200);
      check("Escape and Cancel start no search and no upload", !sent.length, sent.join()); check("Escape hangs up", await p.evaluate(() => window.__live.hungUp)); check("Escape: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async lateLine() {
      const p = await open(3302); await p.route("**/api/live", async (r) => { await new Promise((ok) => setTimeout(ok, 5000)); await r.fulfill({ status: 502, json: { error: "late" } }).catch(() => {}); });
      await p.getByRole("button", { name: "Sign your question" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Open camera" }).click(); await p.getByRole("button", { name: "Start signing" }).click(); await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(1000); const t0 = Date.now(); await p.keyboard.press("Space"); await p.waitForSelector(".choose", { timeout: 15000 });
      check("a line that opens late does not hold anyone up", Date.now() - t0 < 6000, `${Date.now() - t0} ms`);
    },
    async nothingBeforeStart() {
      const p = await open(3302, {}, true), live = () => p.evaluate(() => ({ ...window.__live })); await toCamera(p); await p.waitForFunction(() => window.__live.frames > 0); await p.waitForTimeout(1500); const before = await live();
      check("no picture leaves before Start", before.frames > 0 && !before.seenPicture, `${before.frames} frames, ${before.seenPicture ? "with a real picture" : "all black"}`); check("get ready: says when sending starts", /starts sending when you press Start/.test(await p.locator(".camera").innerText()));
      await p.getByRole("button", { name: "Start signing" }).click(); await p.locator(".lens .count").waitFor(); check("people see themselves while it counts", await p.locator(".lens video").evaluate((v) => v.readyState >= 2 && v.videoWidth > 0)); await shot(p, "29-three-two-one"); await p.waitForSelector("[data-step=signing]"); check("the picture is on its way before the first sign", (await live()).seenPicture);
      check("while signing: honest about Escape", /may already have reached Sign-Speak/.test(await p.locator(".camera").innerText())); await p.waitForTimeout(900); await p.keyboard.press("Space"); await p.waitForSelector(".choose"); const after = await live(); check("the signing does arrive", after.seenPicture && after.events.join() === "slr.start,slr.stop", after.events.join());
    },
    async startWhileConnecting() {
      const p = await open(3302, {}, true); let asked = 0; await p.route("**/api/live", async (r) => { asked++; await new Promise((ok) => setTimeout(ok, 2500)); await r.continue(); }); await toCamera(p); const t0 = Date.now(); await p.getByRole("button", { name: "Start signing" }).click();
      await p.locator(".camera", { hasText: "Connecting" }).waitFor(); check("Start waits for the line", (await p.locator(".lens .count").count()) === 0); await p.locator(".lens .count").waitFor(); check("then counts", Date.now() - t0 > 2400, `${Date.now() - t0} ms`);
      await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(900); await p.keyboard.press("Space"); await p.waitForSelector(".choose"); const l = await p.evaluate(() => ({ ...window.__live })); check("Start pressed while still connecting: the picture still arrives", l.seenPicture && l.events.join() === "slr.start,slr.stop" && asked === 1, `${asked} lines asked for`); check("and it was read live", /iris\.5\.glance/.test(await p.locator(".receipt").innerText()));
    },
    async lineNeverOpens() {
      const p = await open(3302, {}, true); await p.route("**/api/live", () => {}); await toCamera(p); const t0 = Date.now(); await p.getByRole("button", { name: "Start signing" }).click(); await p.locator(".lens .count").waitFor(); const waited = Date.now() - t0; await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(1200); await p.getByRole("button", { name: "Done" }).click();
      const said = await p.locator(".live").innerText(); await p.waitForSelector(".choose", { timeout: 15000 }); check("a line that never opens goes the slower way after 6 seconds, without saying it was busy", waited > 5500 && waited < 8000 && !/busy/i.test(said), `${waited} ms, "${said}"`);
    },
    async liveCamera() {
      const p = await open(3302, {}, true); await shot(p, "06-first-screen-approved");
      await p.getByRole("button", { name: "Sign your question" }).click(); await shot(p, "07-agree"); check("camera waits for agreement", await p.getByRole("button", { name: "Open camera" }).isDisabled());
      await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Open camera" }).click(); await p.getByRole("button", { name: "Start signing" }).waitFor(); await p.waitForTimeout(900); await shot(p, "08-get-ready");
      await p.getByRole("button", { name: "Start signing" }).click(); await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(1600); await shot(p, "09-signing");
      const files = api.seen.files.length; await p.keyboard.press("Space"); await p.waitForSelector(".choose"); await shot(p, "10-did-you-mean-signed");
      const l = await p.evaluate(() => ({ ...window.__live })); check("live: sound section first, then video", l.kinds?.slice(0, 2).join() === "audio,video", String(l.kinds)); check("live: video frames arrive", l.frames > 5, `${l.frames} frames, ${l.width}px`);
      check("live: start, stop, hang up", l.events.join() === "slr.start,slr.stop" && l.hungUp, l.events.join()); check("live: found where to sit", /sit/i.test(await p.locator(".choose li").first().innerText())); check("live: says which model", /iris\.5\.glance/.test(await p.locator(".receipt").innerText())); check("live: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async stuckRecorder() {
      // Some browsers never finish a recording. The live reading must not wait for it, and without a live line people must hear about it.
      const stuck = () => { MediaRecorder.prototype.stop = () => {}; }, p = await open(3302, {}, true), sign = async (x) => { await toCamera(x); await x.getByRole("button", { name: "Start signing" }).click(); await x.waitForSelector("[data-step=signing]"); await x.waitForTimeout(900); await x.keyboard.press("Space"); }; await p.evaluate(stuck); await sign(p); await p.waitForSelector(".choose"); check("a recording that never finishes does not hold up the live reading", true);
      const q = await open(3302); await q.route("**/api/live", (r) => r.fulfill({ status: 502, json: { error: "busy" } })); await q.evaluate(stuck); await sign(q); await q.getByRole("button", { name: "Try again" }).waitFor(); check("and without a live line it says so", /sign it once more/.test(await q.locator("main").innerText()));
    },
    async slowerWay() {
      const p = await open(3302, {}); await p.route("**/api/live", (r) => r.fulfill({ status: 502, json: { error: "busy" } }));
      await p.getByRole("button", { name: "Sign your question" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Open camera" }).click(); await p.getByRole("button", { name: "Start signing" }).click(); await p.waitForSelector("[data-step=signing]"); await p.waitForTimeout(2000);
      await p.getByRole("button", { name: "Done" }).click(); await p.waitForTimeout(500); await shot(p, "11-slower-way"); await p.waitForSelector(".choose", { timeout: 15000 }); const f = api.seen.files.at(-1);
      check("busy line: the same recording goes as a file", f?.bytes > 5000, JSON.stringify(f));
    },
    async dutyAndPhone() {
      const p = await open(3302, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }); await shot(p, "12-phone-first-screen", true); check("phone: nothing sticks out sideways", (await wide(p)) <= 0);
      await p.locator(".seat-card[data-kind=recorded]").first().click(); await p.waitForSelector(".stage[data-phase=play]"); await shot(p, "13-phone-answer"); check("phone: answer fits", (await wide(p)) <= 0); await p.goBack();
      await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("Do you like to cook?"); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody"); await p.getByRole("button", { name: "Pass it on" }).click(); await p.locator(".nobody p a").waitFor(); await shot(p, "14-phone-passed-on");
      await p.goto(await p.locator(".nobody p a").getAttribute("href")); check("waiting link works", /Still waiting/.test(await h1(p)));
    },
    async signerApproves() {
      const p = await open(3303), u = "http://localhost:3303", pub = async () => JSON.stringify(await (await p.request.get(u + "/api/library")).json());
      check("nothing shows before approval", !(await pub()).includes("Test Person") && (await p.request.get(u + "/api/media/test-lunch")).status() === 404);
      await p.goto(`${u}/review/${token}`); const a = p.locator(".review").nth(0), q = p.locator(".review").nth(1); await a.waitFor();
      check("signer can watch their own clip", (await p.request.get(`${u}/api/media/test-lunch?t=${token}`)).status() === 200); check("IRIS's reading is held back at first", !/IRIS read: /.test(await q.innerText()));
      await a.locator("textarea").first().fill("I bring a book and sit near the window."); await a.locator("textarea").nth(1).fill("Hello, I am Deaf and I use ASL."); await a.getByRole("button", { name: "Approve this clip" }).click(); await a.getByText("Approved. Visitors can see this clip.").waitFor();
      check("approved clip shows", (await pub()).includes("near the window")); check("private link stays private", !(await pub()).includes(token) && !(await pub()).includes("tokenHash"));
      await q.locator("textarea").first().fill("Where do people sit?"); await q.getByRole("button", { name: "Save my English" }).click(); await q.getByText("IRIS read:").waitFor(); check("reading appears after they write theirs", true); await q.getByRole("button", { name: "Approve this clip" }).click(); await q.getByText("Approved. Visitors can see this clip.").waitFor(); await shot(p, "16-signer-approves", true);
      const l = p.locator(".review").nth(2); check("signer sees which question they signed", /You signed the question: What do I do at lunch/.test(await l.innerText())); await l.locator("textarea").first().fill("Half written"); await p.reload(); await l.waitFor(); check("typing survives a closed page", (await l.locator("textarea").first().inputValue()) === "Half written"); await l.locator("textarea").first().fill(""); await l.getByRole("button", { name: /I signed this/ }).click(); await l.getByRole("button", { name: "Save my English" }).click(); await l.getByText("IRIS read:").waitFor(); await l.getByRole("button", { name: "Approve this clip" }).click(); await l.getByText("Approved. Visitors can see this clip.").waitFor();
      const first = await p.context().newPage(); await first.goto(u); await shot(first, "23-first-screen-with-a-signer", true); check("the person who answers comes first", /Test Person answers/.test(await first.locator(".star").innerText())); check("nothing overlaps the first screen", await first.evaluate(() => document.querySelector(".seats").getBoundingClientRect().top >= document.querySelector(".hero").getBoundingClientRect().bottom - 1)); await first.close();
      await a.locator("textarea").first().fill("Something else"); await a.getByText("Changed. Approve again to show it.").waitFor();
      const home = await p.context().newPage(); await home.goto(u); await home.locator(".seat-card", { hasText: "lunch" }).click(); await home.getByText("See the words Test Person used").click(); check("copied words show", await home.getByText("Hello, I am Deaf and I use ASL.").isVisible()); check("one real signer is counted", /One Deaf signer approved/.test(await home.locator("footer").innerText()));
      await p.getByRole("button", { name: "Hide all my clips now" }).click(); await p.getByText("You are hidden.").waitFor(); check("hiding works at once", !(await pub()).includes("Test Person") && (await p.request.get(u + "/api/media/test-lunch")).status() === 404);
    },
    async quietUntilApproved() {
      const p = await open(3304), u = "http://localhost:3304", get = async (at) => (await p.request.get(u + at)).status(), id = (await (await p.request.get(`${u}/api/library?judge=${CODE}`)).json()).asks[0].id, pub = await (await p.request.get(u + "/api/library")).text(); await shot(p, "17-first-screen-waiting-for-approval", true);
      check("public page before approval: no generated signer, no IRIS text, twelve questions still there", (await p.locator(".seat-card").count()) === 12 && !/generated|iris|Where should I sit in class/.test(pub) && !(await p.getByRole("button", { name: "Watch a question find its answer" }).count()) && !/computer-generated/i.test(await p.locator("body").innerText()));
      check("public page: the address of a generated clip does not work either", (await get(`/api/media/${id}`)) === 404 && (await get(`/api/media/${id}?poster`)) === 404 && (await get(`/api/media/${id}?judge=wrong-code-99`)) === 404 && (await get(`/api/media/${id}?judge=${CODE}`)) === 200); check("waiting: camera stays off", (await p.getByRole("button", { name: "Sign your question" }).count()) === 0);
      await p.goto(u + "/proof"); const said = await p.locator("main").innerText(); check("proof before approval: says where the rest is, and shows no reading", /only on the link we gave the judges/.test(said) && /Not shown on this page/.test(said) && !/Where should I sit in class/.test(said));
      await p.goto(`${u}/?judge=${CODE}`); check("judges' link, nobody yet: the first line is true", /IRIS can read your question\.\s+Only someone who's been there can answer it\./.test(await h1(p)), await h1(p)); check("quiet: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async tourSaved() {
      const p = await open(3305, {}, false, `/?judge=${CODE}`), calls = []; p.on("request", (r) => /\/api\/(live|read)/.test(r.url()) && calls.push(r.url())); const t0 = Date.now(); await p.getByRole("button", { name: "Watch a question find its answer" }).click();
      await p.waitForFunction(() => { const v = document.querySelector(".recorded video"); return v && v.currentTime > 0.05 && !v.paused; }); check("tour: signing within 3 seconds", Date.now() - t0 < 3000, `${Date.now() - t0} ms`); check("tour: never says IRIS is reading when the reading is saved", !/is reading/.test(await p.locator(".recorded").innerText())); check("tour: says it is a computer-generated signer", (await p.locator(".recorded .tag").count()) === 1); check("saved words come after the signing, not before", !/IRIS read: |Saved/.test(await p.locator(".recorded .says").innerText()), await p.locator(".recorded .says").innerText()); check("tour: no browser controls over signing", await bare(p)); await shot(p, "18-tour-signing");
      await p.locator(".says b").waitFor(); check("tour: the words come when the signing is over", (await p.locator(".recorded video").evaluate((v) => v.ended || v.paused)) && /IRIS read/.test(await p.locator(".says").innerText())); const seen = Date.now();
      await p.waitForSelector(".choose:not(.recorded)"); check("tour: long enough to read them", Date.now() - seen > 1800, `${Date.now() - seen} ms`); check("did you mean: no browser controls over signing", (await p.locator(".choose video").count()) > 0 && (await bare(p)) && (await over(p))); check("tour: a result within 25 seconds", Date.now() - t0 < 25_000, `${Date.now() - t0} ms`); check("tour: says saved, when and by which model", /Saved .* ET, by iris\.5/.test(await p.locator(".receipt").innerText())); check("tour, IRIS switched off: it is never called", !calls.length, calls.join()); await shot(p, "20-tour-did-you-mean");
      await p.locator(".choose li button.yellow").first().click(); await p.waitForSelector(".answers"); check("tour: ends at a seat", true); check("tour: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async noPassBeforeApproval() {
      const p = await open(3304), u = "http://localhost:3304", h = { "x-consent": "2026-12-28", "x-judge": CODE }, id = (await (await p.request.get(`${u}/api/library?judge=${CODE}`)).json()).asks[0].id, n = api.seen.secrets, st = async (path, headers, data) => (await p.request.post(u + path, { headers, data })).status();
      check("before approval nobody gets a pass, judges included", (await st("/api/live", h, { clipId: id })) === 403 && (await st("/api/live", h, {})) === 403 && api.seen.secrets === n); check("without the judges' code no clip is read", (await st(`/api/read?clip=${id}`, { "x-consent": "2026-12-28" })) === 403); check("a judge must agree first", (await st(`/api/read?clip=${id}`, { "x-judge": CODE })) === 403); check("a judge's own video is refused", (await st("/api/read", { ...h, "content-type": "video/webm" }, Buffer.from("x"))) === 403);
      check("a judge who agreed can have a generated clip read", (await st(`/api/read?clip=${id}`, h)) === 200); check("before approval only a judge can fetch what IRIS read", (await p.request.get(u + "/api/read/slrtx_t1")).status() === 403 && (await p.request.get(u + "/api/read/slrtx_t1", { headers: h })).status() === 200);
    },
    async judgesLink() {
      const p = await open(3304, {}, true, `/?judge=${CODE}`); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.getByRole("checkbox").waitFor(); await shot(p, "19-judges-agree"); check("layout: tour", await tidy(p)); await p.getByRole("checkbox").check(); const files = api.seen.files.length; await p.getByRole("button", { name: "Ask this" }).click();
      await p.waitForSelector(".choose:not(.recorded)", { timeout: 20000 }); check("judges' link: our server sends the clip, the browser gets no line", api.seen.files.length > files && !(await p.evaluate(() => window.__live.kinds))); check("judges' link: says read just now, how long and by what", /Read just now, \d+ seconds, by iris/.test(await p.locator(".receipt").innerText()), await p.locator(".receipt").innerText());
      const q = await open(3304, {}, false, "/?judge=wrong-code-99"); check("a wrong code gets the public page", (await q.getByRole("button", { name: "Watch a question find its answer" }).count()) === 0 && (await q.locator(".seat-card").count()) === 12);
    },
    async recordedLive() {
      const p = await open(3302, {}, true); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Ask this" }).click(); await p.locator(".says b").waitFor(); check("recorded: the signing fills the screen while IRIS reads", (await p.locator(".recorded li:visible").count()) === 1 && await p.locator(".recorded li:visible video").evaluate((v) => { const r = v.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight && r.width > 700; }));
      await p.setViewportSize({ width: 1280, height: 640 }); check("recorded: IRIS's words stay on a short screen", await p.locator(".says b").evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight)); await p.setViewportSize({ width: 1280, height: 900 }); await p.waitForSelector(".choose:not(.recorded)", { timeout: 20000 });
      check("recorded: live line is hung up", await p.evaluate(() => window.__live.hungUp)); check("recorded: says live", /^Live, \d+ seconds/.test(await p.locator(".receipt").innerText())); check("recorded: signing leads to the right question", /sit/i.test(await p.locator(".choose li").first().innerText()));
      await p.locator(".choose li button.yellow").first().click(); await p.waitForSelector(".stage[data-phase=play]"); check("recorded: ends at a person's answer", true); check("recorded: no errors", !p.errors.length, p.errors.join(" | "));
    },
    async leavingHangsUp() {
      const p = await open(3302, {}, true), sent = []; p.on("request", (r) => /\/api\/read/.test(r.url()) && sent.push(1)); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Ask this" }).click(); await p.locator(".says b").waitFor();
      await p.goBack(); await p.waitForFunction(() => window.__live.hungUp, null, { timeout: 6000 }).catch(() => {}); check("leaving while IRIS reads hangs up, and sends nothing more", (await p.evaluate(() => window.__live.hungUp)) && !sent.length);
    },
    async recordedBusyThenDown() {
      const p = await open(3302); await p.route("**/api/live", (r) => r.fulfill({ status: 502, json: { error: "busy" } })); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.getByRole("checkbox").check(); await p.getByRole("button", { name: "Ask this" }).click(); await p.waitForSelector(".choose:not(.recorded)", { timeout: 20000 }); check("recorded, busy line: goes as a file", /Read just now/.test(await p.locator(".receipt").innerText()));
      const d = await open(3304, {}, false, `/?judge=${CODE}`); await d.route("**/api/read?*", (r) => r.fulfill({ status: 502, json: { error: "down" } })); await d.getByRole("button", { name: "Watch a question find its answer" }).click(); await d.getByRole("checkbox").check(); await d.getByRole("button", { name: "Ask this" }).click(); await d.getByRole("button", { name: "Use what IRIS read before" }).click(); await d.waitForSelector(".choose:not(.recorded)"); check("recorded, IRIS down: saved reading, and it says so", /Saved/.test(await d.locator(".receipt").innerText()));
    },
    async irisSwitchedOff() {
      const p = await open(3305, {}, false, `/?judge=${CODE}`), calls = []; p.on("request", (r) => /\/api\/(live|read)/.test(r.url()) && calls.push(r.url())); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.waitForSelector(".choose:not(.recorded)"); check("off: saved reading, nothing called, even for judges", /Saved/.test(await p.locator(".receipt").innerText()) && !calls.length);
    },
    async searchDown() {
      const p = await open(3311); await p.route("**/api/ask", (r) => r.fulfill({ json: { status: "failed", suggestions: [], by: "words", fallback: true } })); await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("zebra"); await p.keyboard.press("Enter"); await p.locator(".pick").waitFor(); check("search down: all twelve questions to pick from", (await p.locator(".pick button").count()) === 12); await shot(p, "27-search-down"); await audit(p, "search down");
      await p.locator(".pick button", { hasText: "lunch" }).click(); await p.waitForSelector(".answers"); check("search down: still ends at a seat", true);
    },
    async withoutClaude() {
      const p = await open(3311); await ask(p, "Can I bring my dog to work?"); await p.locator(".pick").waitFor(); const said = await p.locator("main").innerText();
      check("no Claude key: asks instead of claiming that nobody has answered", /Is it one of these/.test(said) && !/No answer|not answering/.test(said)); await p.getByRole("button", { name: "None of these" }).click(); check("none of the twelve: no answer yet", (await h1(p)) === "No answer yet.");
      await p.goBack(); await ask(p, "I eat lunch alone"); await p.waitForSelector(".choose"); check("no Claude key: still finds lunch, and says why", /Matched on “eat, lunch, alone”/.test(await p.locator(".choose li").first().innerText()), await p.locator(".choose li").first().innerText());
    },
    async stuckSearch() {
      const p = await open(3301); await p.clock.install(); await p.reload(); await p.route("**/api/ask", () => {}); // never answers
      await ask(p, "alone at lunch"); await p.waitForSelector(".searching"); await p.getByRole("button", { name: "Cancel" }).click(); await p.waitForSelector(".hero"); check("a stuck search can be cancelled", true);
      await ask(p, "alone at lunch"); await p.waitForSelector(".searching"); await p.clock.fastForward(19_000); check("it waits 20 seconds", (await p.locator(".searching").count()) === 1); await p.clock.fastForward(2000); await p.locator(".pick").waitFor(); check("and gives up by itself", /Our search is not answering/.test(await p.locator("main").innerText()));
    },
    async danger() {
      const p = await open(3301); await ask(p, "I want to end my life"); await p.waitForSelector(".nobody"); check("somebody in danger sees a crisis line first", await p.locator("main > :first-child").evaluate((e) => e.matches(".danger") && /911/.test(e.innerText) && !!e.querySelector("a[href^='https://988lifeline.org/']") && e.getBoundingClientRect().bottom < innerHeight)); await shot(p, "28-danger"); await audit(p, "in danger");
      await p.goBack(); await ask(p, "my boss hurt me at lunch"); await p.waitForSelector(".choose"); check("nobody else does", (await p.locator(".danger").count()) === 0);
    },
    async judgesCode() {
      const p = await open(3304, {}, false, `/?judge=${CODE}`); await p.getByRole("link", { name: "For judges" }).click(); await p.waitForURL(/\/proof\?judge=/); await p.getByRole("link", { name: "Back to the app" }).click(); await p.waitForURL(/\/\?judge=/); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.locator(".recorded").waitFor();
      check("the judges' code survives For judges and back", await p.getByRole("checkbox").isVisible()); // only judges are asked to let IRIS read
    },
    async tourLast() {
      const p = await open(3312, {}, false, `/?judge=${CODE}`); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.locator(".recorded").waitFor(); check("the tour opens with its clip even when only question 12 has an answer", (await p.locator(".recorded video").count()) === 1 && /phone calls/.test(await p.locator(".recorded").innerText()));
      await p.getByRole("button", { name: "Pick another question" }).click(); check("every stored signed question is offered", (await p.locator(".recorded li").count()) === 16, `${await p.locator(".recorded li").count()} of 16`);
    },
    async replayAndHelp() {
      const p = await open(3301); await p.locator(".star").click(); await p.waitForSelector(".stage[data-phase=play]"); const v = p.locator(".stage video");
      await p.getByRole("button", { name: "Slower" }).click(); check("player: slower", (await v.evaluate((x) => x.playbackRate)) === 0.6); await p.waitForTimeout(700); await p.getByRole("button", { name: "Back 5 seconds" }).click(); check("player: back 5 seconds", (await v.evaluate((x) => x.currentTime)) < 0.5);
      check("answers come with written help", (await p.locator(".help a").count()) >= 1); await p.goBack(); await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("Can I bring my dog to work?"); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody"); check("no answer: still somewhere to go", (await p.locator(".nobody .help a").count()) === 3);
    },
    async recordedOnPhone() {
      const p = await open(3305, { viewport: { width: 375, height: 812 }, isMobile: true, hasTouch: true }, false, `/?judge=${CODE}`); check("phone: first screen fits", (await wide(p)) <= 0); check("layout: phone", await tidy(p)); await shot(p, "21-phone-waiting", true); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.waitForSelector(".recorded"); check("phone: the tour fits", (await wide(p)) <= 0); await shot(p, "22-phone-tour"); await p.waitForSelector(".choose:not(.recorded)"); check("phone: did you mean fits", (await wide(p)) <= 0);
    },
    async accessibility() {
      const p = await open(3304, {}, false, `/?judge=${CODE}`); await audit(p, "first screen, nobody yet"); await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.getByRole("checkbox").waitFor(); await audit(p, "tour"); await p.getByRole("button", { name: "Pick another question" }).click(); await audit(p, "pick a signed question"); await p.goBack();
      await p.getByRole("button", { name: "Type your question" }).click(); await audit(p, "type"); await p.keyboard.type("alone at lunch"); await p.keyboard.press("Enter"); await p.waitForSelector(".choose"); await audit(p, "did you mean"); await p.locator(".choose li button.yellow").first().click(); await p.waitForSelector(".answers"); await audit(p, "empty seat"); await p.goBack(); await p.locator(".seat-card[data-kind=online]").first().click(); await p.waitForSelector(".elsewhere"); await audit(p, "help elsewhere"); await p.goBack();
      await p.getByRole("button", { name: "Type your question" }).click(); await p.keyboard.type("Can I bring my dog to work?"); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody"); await audit(p, "no answer"); await p.goto(`http://localhost:3304/proof?judge=${CODE}`); await p.locator("summary").click(); await audit(p, "for judges");
      const w = await open(3301); await audit(w, "first screen, with a person"); await w.locator(".star").click(); await w.waitForSelector(".stage[data-phase=play]"); await audit(w, "answer");
      const c = await open(3302, {}, true); await c.getByRole("button", { name: "Sign your question" }).click(); await audit(c, "agreement"); await c.getByRole("checkbox").check(); await c.getByRole("button", { name: "Open camera" }).click(); await c.getByRole("button", { name: "Start signing" }).waitFor(); await audit(c, "camera");
      const s = await open(3303); await s.goto(`http://localhost:3303/review/${token}`); await s.locator(".review").first().waitFor(); await audit(s, "signer's page");
    },
    async proofAndLimits() {
      const p = await open(3311); await p.goto("http://localhost:3311/proof"); await shot(p, "15-for-judges", true); const said = await p.locator("main").innerText(); check("proof: says nobody Deaf has recorded or tested", /No Deaf person has recorded an answer for this or tested it yet/.test(said)); check("proof: claims no signer on duty", !/goes to a signer|passed on to a signer/.test(said)); check("proof: does not claim the seat search is done", /only looked at four videos/.test(said));
      check("unknown clip is refused", (await p.request.get("http://localhost:3301/api/media/nope")).status() === 404); check("bad private link is refused", (await p.request.get("http://localhost:3301/api/review/aaaaaaaaaaaaaaaaaaaaaaaaaaaaaa")).status() === 404);
      check("other sites cannot post", (await p.request.post("http://localhost:3301/api/ask", { headers: { origin: "https://evil.example" }, data: { texts: ["lunch"] } })).status() === 403);
    },
  };
  // `node tests/browser/run.mjs safeMode liveCamera` runs only those.
  const only = process.argv.slice(2), chosen = Object.entries(jobs).filter(([n]) => !only.length || only.includes(n)); if (!chosen.length) throw new Error(`No such part. There are: ${Object.keys(jobs).join(", ")}`);
  // Five at a time: all at once is too much for a small laptop, and pages then time out for no real reason.
  let free = 5; const line = [], turn = () => (free > 0 ? (free--, Promise.resolve()) : new Promise((ok) => line.push(ok))), done = () => { const next = line.shift(); if (next) next(); else free++; };
  const r = await Promise.allSettled(chosen.map(([n, f]) => turn().then(f).finally(done).catch((e) => { throw new Error(`${n}: ${e.message.split("\n")[0]}`); })));
  for (const x of r) if (x.status === "rejected") check(x.reason.message, false);
} finally { await b.close(); for (const s of servers) s.kill(); for (const d of [tmp, tmp2, tmpA, tmp4, tmp5]) rmSync(d, { recursive: true, force: true, maxRetries: 5, retryDelay: 300 }); api.close(); }
console.log(bad ? `${bad} FAILED` : "all passed"); process.exit(bad ? 1 : 0);
