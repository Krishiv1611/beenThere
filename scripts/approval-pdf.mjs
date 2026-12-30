// Every screen, consent and message of the app in one PDF, for Sign-Speak's written approval (API terms 3.4).
//   npm run build, then: npm run approval-pdf        (about a minute and a half; needs Chrome and ffmpeg, no key)
// The app runs as it would after a yes. A stand-in answers for Sign-Speak, the camera shows a card, and nothing leaves this computer.
// The consent texts are read from the running app, so the PDF can't say something else than the screens.
import { execFile, execFileSync, spawn } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { promisify } from "node:util";
import { chromium } from "playwright";
import { fakeSignSpeak, hash } from "../tests/browser/fake-signspeak.mjs";

const OUT = "docs/approval/Been-There-screens-for-approval.pdf", CODE = "approval-pdf";
if (!existsSync(".next/BUILD_ID")) { console.error("Run this first: npm run build"); process.exit(1); }
const dir = mkdtempSync(path.join(os.tmpdir(), "bt-pdf-")), at = (n) => path.join(dir, n), [dirA, dirB] = ["a", "b"].map((n) => { mkdirSync(at(n)); return at(n); });

// Two cards instead of people: one for the camera, one where a computer-generated signer would play.
const font = "node_modules/@fontsource/atkinson-hyperlegible/files/atkinson-hyperlegible-latin-700-normal.woff2";
const card = (color, lines, ...out) => execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "lavfi", "-i", `color=c=${color}:s=1280x720:r=30:d=3`, "-vf", lines.map((t, i) => `drawtext=fontfile=${font}:text='${t}':fontsize=${i ? 54 : 76}:fontcolor=white:x=(w-tw)/2:y=${250 + i * 110}`).join(), ...out]);
card("0x35524a", ["CAMERA PICTURE", "No person is filmed here"], "-q:v", "3", at("camera.mjpeg"));
card("0x24304a", ["COMPUTER-GENERATED SIGNER", "Its film plays here"], "-c:v", "libx264", "-pix_fmt", "yuv420p", at("signer.mp4"));

const api = await fakeSignSpeak(3462, () => at("signer.mp4"), true), servers = [], browsers = [], left = [];
const env = { ...process.env, UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "", BLOB_READ_WRITE_TOKEN: "", VERCEL: "", SHOW_PAIRS: "", SIGN_SPEAK_API_BASE: "http://localhost:3462/v1", SIGN_SPEAK_API_KEY: "stand-in", SIGN_SPEAK_OFF: "no", JUDGE_CODE: CODE };
const serve = (port, more) => new Promise((ok, no) => { const p = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(port)], { env: { ...env, ...more } }); servers.push(p); p.stdout.on("data", (d) => /Ready/.test(d) && ok()); p.on("exit", () => no(new Error(`port ${port}: the app did not start`))); });
const tsx = (...a) => promisify(execFile)(process.execPath, ["node_modules/tsx/dist/cli.mjs", ...a], { env: { ...env, DATA_DIR: dirB } });
const A = "http://localhost:3461", B = "http://localhost:3463";

/** What IRIS will "read" in every film that is stored now. null: it fails. */
const willRead = (d, text) => { for (const f of readdirSync(path.join(d, "media"))) if (f.endsWith(".mp4")) api.words.set(hash(readFileSync(path.join(d, "media", f))), text); };
/** The live line without a network: the browser's own call object is replaced by one that answers like Sign-Speak. */
const liveStandIn = (text) => {
  window.RTCPeerConnection = class {
    iceGatheringState = "complete"; localDescription = { sdp: "" }; ch = { send: (m) => { const type = JSON.parse(m).type, w = text.split(" "); if (type === "slr.start") w.forEach((_, i) => setTimeout(() => this.say("slr.transcript.delta", w.slice(0, i + 1).join(" ")), 300 * i)); if (type === "slr.stop") setTimeout(() => this.say("slr.transcript.done", text), 200); } };
    say(type, text) { this.ch.onmessage?.({ data: JSON.stringify({ type, text }) }); }
    createDataChannel() { return this.ch; } addTransceiver() {} addTrack() { return { getParameters: () => ({}), setParameters: async () => {} }; } addEventListener() {} close() {}
    async createOffer() { return {}; } async setLocalDescription() {} async setRemoteDescription() { setTimeout(() => this.say("session.admitted"), 100); }
  };
};

const PHONE = { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true }, TABLET = { viewport: { width: 1180, height: 820 }, hasTouch: true }, DESK = { viewport: { width: 1000, height: 760 } };
const parts = {}, consents = new Map(); let ip = 0;
/** Every window has an address of its own, or the app's limit of three new pages an hour would stop us. */
const address = () => ({ "x-forwarded-for": `10.4.0.${ip++}` });
/** One browser for each part: pages of one browser share its camera. */
async function part(name, run) {
  const list = (parts[name] = []), b = await chromium.launch({ channel: "chrome", args: ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream", `--use-file-for-fake-video-capture=${at("camera.mjpeg")}`, "--disable-accelerated-video-encode"] }); browsers.push(b);
  const open = async (url, o = PHONE, init, arg) => {
    const c = await b.newContext({ permissions: ["camera", "clipboard-read", "clipboard-write"], extraHTTPHeaders: address(), ...o }); if (init) await c.addInitScript(init, arg);
    await c.route((u) => u.hostname !== "localhost", (r) => { left.push(r.request().url()); return r.abort(); });
    // Only the two calls of the live line are answered here.
    await c.route("https://api.sign-speak.com/v1/realtime/calls", (r) => r.fulfill({ status: 201, headers: { "Access-Control-Allow-Origin": "*" }, body: "v=0" })); await c.route("**/api/family/*/live", (r) => r.fulfill({ json: { secret: "stand-in", iceServers: [] } }));
    const p = await c.newPage(); p.setDefaultTimeout(20_000); await p.goto(url); return p;
  };
  const snap = async (p, title, note, full = true) => {
    await p.waitForTimeout(500); const { width, height } = p.viewportSize(), kind = width < 500 ? "phone" : "wide";
    // The browser loads pictures further down only when somebody scrolls there.
    if (full) await p.evaluate(async () => { const y = scrollY; for (let i = 0; i < document.documentElement.scrollHeight; i += 600) { scrollTo(0, i); await new Promise((r) => setTimeout(r, 40)); } scrollTo(0, y); });
    const h = full ? await p.evaluate(() => document.documentElement.scrollHeight) : height, step = kind === "phone" ? 900 : 1150, n = Math.max(1, Math.ceil((h - 60) / step)), pics = [];
    // A long page is cut into columns, with a little overlap, or nobody could read it.
    for (let i = 0; i < n; i++) pics.push((await p.screenshot({ type: "jpeg", quality: 60, ...(full ? { fullPage: true, clip: { x: 0, y: i * step, width, height: Math.min(step + 40, h - i * step) } } : {}) })).toString("base64"));
    list.push({ title, note, kind, pics }); const s = `${name[0]}${list.length}`; for (const t of await p.locator("label.check:visible").allInnerTexts()) { const k = t.replace(/\s+/g, " ").trim(); consents.set(k, [...(consents.get(k) ?? []), s]); }
    console.log("screen", s, title, `${Math.round(performance.now() / 1000)} s`);
  };
  await run(open, snap);
}
const tap = (p, step) => p.locator(`[data-step="${step}"]`).first().click(), press = (p, name) => p.getByRole("button", { name, exact: true }).first().click(), see = (p, t) => p.getByText(t).first().waitFor(), tick = (p) => p.locator("label.check input:visible").last().check(), unfold = (p, t) => p.locator("summary", { hasText: t }).first().click();
/** Now and then Chrome's recorder breaks with a camera from a file. Then it films again, as a person would. */
async function film(p, open, during) {
  for (let n = 1; ; n++) try {
    await open(); await press(p, "Start filming"); const done = p.getByRole("button", { name: "Done", exact: true }); await done.waitFor({ timeout: 12_000 }); await p.waitForTimeout(1500); if (during) { await during(); during = undefined; } await done.click({ timeout: 4000 }); return await done.waitFor({ state: "detached", timeout: 8000 });
  } catch (e) { if (n === 3) throw e; console.log("note: filming again"); await p.getByRole("button", { name: /^(Cancel|Back)$/ }).first().click(); }
}

async function family(open, snap) {
  const sam = await open(A, PHONE, liveStandIn, "How do I cook your soup?"); await snap(sam, "First page", "No login, and no camera.");
  await sam.goto(`${A}/start`); await sam.getByLabel("Somebody I love. I want to ask them.").check(); await sam.locator("#teller").fill("Mom"); await sam.locator("#me").fill("Sam"); await tick(sam); await snap(sam, "Start a family's page", "The box starts empty. Without it there is no page. Here Sam has just ticked it.");
  await press(sam, "Make our page"); await tap(sam, "teller-link"); await see(sam, "Send this to Mom."); await snap(sam, "The family's page, before Mom has joined", "The box for live reading starts empty.");
  const mom = await open(await sam.locator("p.link").innerText()); await see(mom, "your family wants to ask you things"); await snap(mom, "Mom's invitation", "The link works once. Nobody answers without agreeing first."); await tick(mom); await tap(mom, "join"); await see(mom, "Hello, Mom."); await snap(mom, "Mom's page when nobody is waiting", "");
  const ask = async (q, shot) => { await sam.locator("#ask").fill(q); await tap(sam, "write-ask"); await see(sam, "Mom never told you that."); await shot?.(); await tap(sam, "ask-her"); await see(sam, "Mom has your question."); await mom.reload(); await see(mom, "Sam asks"); };
  await ask("How do I make your soup?", () => snap(sam, "A question that Mom never answered", "The app says so. One press asks her.")); await snap(mom, "Mom gets the question", "She can answer, or leave it without a reason.");
  await film(mom, () => tap(mom, "film-answer"), () => snap(mom, "Mom films her answer", "Up to 40 seconds. Nothing goes to Sign-Speak here.", false)); await see(mom, "Watch it first"); await snap(mom, "Mom watches it first", "Until she sends it, the film stays in her browser."); await tap(mom, "use-film"); await see(mom, "Sam has your film"); await snap(mom, "Sent to her family", "She can take it back. She needs no English.");
  await tap(mom, "english"); await unfold(mom, "first draft"); await snap(mom, "CONSENT, one stored film: a first draft of the English", "The box starts empty, and the button works only after it. Mom ticks it herself, for this one film."); willRead(dirA, "Cook the onion slow. Add water."); await tick(mom); await tap(mom, "read"); await see(mom, "IRIS is reading"); await snap(mom, "IRIS is reading", "Our server has sent this film to POST /sign/translations."); await see(mom, "IRIS read:"); await snap(mom, "Mom corrects IRIS's draft", "The page says that IRIS makes mistakes."); await mom.locator("#en").fill("Cook the onions slowly. Then add the water."); await tap(mom, "show"); await see(mom, "Nobody is waiting for you.");
  await sam.reload(); await tap(sam, "watch-answer"); await see(sam, "Mom's own film, and own words."); await snap(sam, "Sam watches her answer", "Always the person's own film. No avatar answers for anybody."); await tap(sam, "ask-more");
  // Read live.
  await tick(sam); await snap(sam, "CONSENT, live reading: the family's page", "Sam ticks the box above the camera button. It holds in this browser tab only, and he can untick it."); await film(sam, () => tap(sam, "sign-ask"), () => snap(sam, "Sam signs, and IRIS reads live", "WebRTC, up to 15 seconds. IRIS's quick words appear. The line opens after “Start filming” and closes when he is done. Without the tick, this screen has no IRIS.", false)); await see(sam, "Did you mean this?"); await snap(sam, "What IRIS read, and “Did you mean this?”", "He can change the words. Our own search finds her film. Nothing plays before his yes.");
  // Sign it back.
  await tap(sam, "yes-play"); await tap(sam, "sign-back"); await see(sam, "I'm ready to film"); await snap(sam, "Sign it back: learn from her film", "His camera is only a mirror here. Nothing is filmed or sent."); await film(sam, () => tap(sam, "film-back")); await see(sam, "Watch it first"); await snap(sam, "Sam watches his own film first", ""); await tap(sam, "use-film"); await see(sam, "Mom has it."); await unfold(sam, "See what IRIS reads"); await snap(sam, "CONSENT, one stored film: his own try", "He may let IRIS read it. Mom sees those words only after she has decided.");
  await mom.reload(); await see(mom, "Sam signed it back to you"); await snap(mom, "Only Mom decides", "IRIS gives no score, and nobody is graded."); await tap(mom, "understood"); await see(mom, "Nobody is waiting for you."); await tap(sam, "ask-more");
  // Read as a stored film, and what happens when it fails.
  await sam.locator("label.check input").uncheck(); await film(sam, () => tap(sam, "sign-ask")); await tap(sam, "use-film"); await see(sam, "Read my question"); await snap(sam, "CONSENT, one stored film: his question", "The way without live reading. Asked again for every film."); willRead(dirA, null); await tick(sam); await tap(sam, "read"); await see(sam, "IRIS did not answer this time."); await snap(sam, "IRIS did not answer", "He can write his question."); await sam.locator("#q").fill("Who taught you to sign?"); await tap(sam, "find"); await see(sam, "Mom never told you that."); await tap(sam, "ask-her"); await see(sam, "Mom has your question.");
  await mom.setViewportSize(TABLET.viewport); await mom.reload(); await see(mom, "Sam asks"); await snap(mom, "A signed question, on Mom's tablet", ""); await mom.setViewportSize(PHONE.viewport);
  await film(mom, () => tap(mom, "film-answer")); await tap(mom, "use-film"); await see(mom, "Sam has your film"); await tap(mom, "english"); await unfold(mom, "first draft"); willRead(dirA, "My aunt. She strict."); await tick(mom); await tap(mom, "read"); await see(mom, "IRIS read:"); await press(mom, "Back");
  await sam.reload(); await tap(sam, "watch-answer"); await see(sam, "Nobody has checked these words."); await snap(sam, "Her film without her English", "If Mom let IRIS read it, the family sees the draft with this warning, and can correct it."); await tap(sam, "ask-more");
  await sam.locator("#ask").fill("I want to die"); await tap(sam, "write-ask"); await see(sam, "988 has help in ASL"); await snap(sam, "Words about danger", "Shown above everything else. The app is not an emergency service."); await tap(sam, "back"); await tap(sam, "keep-link"); await snap(sam, "The family's page, later", "");
  await tap(mom, "more"); await mom.locator("#who").fill("Ana"); await press(mom, "Get their link"); await see(mom, "Send this to Ana."); const ana = await open(await mom.locator("p.link").innerText()); await see(ana, "Ana, ask Mom anything."); await snap(ana, "The invitation for another person in the family", "");
  await tap(mom, "delete-all"); await snap(mom, "“More”: Mom's films, her family, and deleting", "She can hide or delete each film, take people off, or delete everything. We say that it can't be undone."); await tap(mom, "yes-delete"); await see(mom, "Done. It is deleted."); await snap(mom, "Deleted", "Films, names and words are gone from our storage. What went to Sign-Speak before stays there, as each consent says.");
  await sam.reload(); await see(sam, "We can't open this page"); await snap(sam, "A link that does not work any more", "");
}
async function trouble(open, snap) {
  const page = async (init) => { const b = await (await fetch(`${A}/api/family`, { method: "POST", headers: { "Content-Type": "application/json", ...address() }, body: JSON.stringify({ teller: "Mom", me: "Sam", agreed: /FAMILY_AGREEMENT = "([^"]+)"/.exec(readFileSync("src/lib/family.ts", "utf8"))[1] }) })).json(); return open(`${A}/f/${b.token}`, PHONE, init); };
  const no = await page(() => { navigator.mediaDevices.getUserMedia = async () => { throw new DOMException("no", "NotAllowedError"); }; }); await tap(no, "sign-ask"); await see(no, "We can't open your camera"); await snap(no, "The camera is not allowed", "");
  const old = await page(() => { MediaRecorder.isTypeSupported = () => false; }); await see(old, "This browser can't film for this page."); await snap(old, "A browser that can't film", "People can still write a question.");
}
async function pair(open, snap) {
  const s = await open(`${A}/one`); await snap(s, "The first page of the smaller version", ""); await s.goto(`${A}/say`); await s.locator("#other").fill("Ravi"); await s.locator("#me").fill("Ana"); await tick(s); await snap(s, "Two names and one agreement", ""); await press(s, "Make our page"); await film(s, () => s.getByRole("button", { name: "Start filming" }).waitFor()); await see(s, "Watch it first"); await snap(s, "She watches her film first", ""); await press(s, "Use this"); await see(s, "What does it mean in English?"); await unfold(s, "first draft"); await snap(s, "CONSENT, one stored film: a first draft of the English", "Empty until she ticks it. She can write the English herself.");
  await s.locator("#en").fill("I am proud of you."); await s.locator("#mean").fill("proud"); await press(s, "Save it"); await press(s, "Get the link for Ravi"); await snap(s, "Her page, with a link for one person", ""); const l = await open(await s.locator(".link a").getAttribute("href")); await see(l, "signed something for you."); await snap(l, "His invitation", "It does not show the sentence."); await tick(l); await press(l, "Open it"); await see(l, "Learn it"); await snap(l, "His page", "");
  await press(l, "Learn it"); await see(l, "I'm ready to film"); await snap(l, "He learns it from her film", "His camera is only a mirror."); await film(l, () => press(l, "I'm ready to film")); await see(l, "Ana and you"); await snap(l, "Both films, before anything is sent", ""); await press(l, "Keep it, and see what IRIS reads"); await unfold(l, "See what IRIS reads"); await snap(l, "CONSENT, one stored film: his try", "Empty until he ticks it."); willRead(dirA, "I am bread of you."); await tick(l); await press(l, "Read this try"); await see(l, "I am bread of you."); await snap(l, "What IRIS read", "Shown as it is, also when it is wrong."); await press(l, "Send it to Ana"); await see(l, "Ana decides.");
  await s.reload(); await see(s, "Ravi signed it back."); await snap(s, "Only she decides", "She does not see IRIS's words before that."); await press(s, "I understood you"); await see(s, "You understood Ravi."); await press(s, "Delete everything"); await snap(s, "CONSENT, showing an exchange in public. And deleting", "The box starts empty. Both people must tick it, and each can take it back. This is our own consent, and not about Sign-Speak.");
}
async function judges(open, snap) {
  const v = await open(B); await snap(v, "The first page before your approval", "Without the judges' link: no Output of yours is shown, and the page says that IRIS is off."); const j = await open(`${B}/?judge=${CODE}`); await snap(j, "The first page on the judges' link", "The signer is generated with your API, and labelled. After your yes, everybody sees the first page, the sample family and “Watch IRIS read signing” like this."); await tap(j, "open-sample"); await see(j, "Pick a signed question"); await snap(j, "The sample family", "Emma, and Rosa, her Mom. We wrote the words."); await tap(j, "ready-ask"); await see(j, "Mom never told you that."); await tap(j, "open-read-again"); await snap(j, "CONSENT, sample films", "IRIS's saved words, with their date. A judge can let IRIS read the generated film again.");
  await j.locator("#q").fill("Did Grandma like how you and Dad danced?"); await tap(j, "find"); await see(j, "Mom may have told you this."); await snap(j, "A film that may fit", "At most two, and “Ask Mom” right below."); await tap(j, "ask-her"); await see(j, "Mom has your question."); await tap(j, "be-teller"); await see(j, "Emma asks"); await snap(j, "The parent's side of the sample", "A judge can answer with a ready film."); await tap(j, "be-family"); await film(j, () => tap(j, "sign-ask")); await tap(j, "use-film"); await see(j, "IRIS stays off for people's own films"); await snap(j, "A judge's own film, before your approval", "It is not sent to Sign-Speak. Our server refuses, whatever the browser asks.");
  const d = await open(`${B}/proof?judge=${CODE}`, DESK); await snap(d, "The page for judges", "How we tested, with the mistakes."); await d.goto(`${B}/try?judge=${CODE}`); await see(d, "It was given:"); await snap(d, "CONSENT, sample films: watch IRIS read", "Computer-generated signing only.");
}

const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;"), walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : /\.tsx?$/.test(f.name) ? [path.join(d, f.name)] : []));
/** Sentences in the code that a person can meet: errors, limits, notices. Text that stands in the pages themselves is in the pictures. */
const messages = () => [...new Set([...walk("src/app/api"), ...walk("src/components"), "src/lib/server.ts"].flatMap((f) => [...readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/ .*$/gm, "").matchAll(/(?:"([A-Z][^"\n]{7,}[.?!…])")|(?:`([A-Z][^`\n]{7,}[.?!…])`)/g)].map((m) => (m[1] ?? m[2]).replace(/\$\{[^}]*\}/g, "…"))))].sort();

async function pdf() {
  const list = Object.entries(parts), agreed = [...consents], theirs = agreed.filter(([t]) => /Sign-Speak|IRIS/.test(t)), ours = agreed.filter((x) => !theirs.includes(x)), li = (x) => `<li>“${esc(x[0])}” <span class="at">Screen ${[...new Set(x[1])].join(", ")}</span></li>`, count = list.reduce((n, [, l]) => n + l.length, 0);
  // If a tick loses its warning, no PDF is made that hides it.
  if (theirs.length < 5 || theirs.filter(([t]) => t.includes("permanent licence")).length < 3) throw new Error("the consent texts were not found on the screens");
  const version = execFileSync("git", ["log", "-1", "--format=%h"]).toString().trim();
  const css = `body{font:10.5pt/1.45 Arial;color:#10242b;margin:0}h1{font-size:23pt;margin:0 0 2mm}h2{font-size:15pt;margin:7mm 0 2mm;color:#0f4c5c}h3{font-size:11pt;margin:0 0 .5mm}p,ul,ol{margin:0 0 2.5mm}li{margin:0 0 1.6mm}.at{color:#0f4c5c;font-size:9pt;white-space:nowrap}.part{break-before:page}figure{margin:0 0 6mm;break-inside:avoid}figure p{font-size:9.5pt;margin:0 0 1.5mm}.pics{display:flex;flex-wrap:wrap;gap:4mm;align-items:flex-start}.pics img{box-sizing:border-box;border:.3mm solid #0f4c5c}.phone img{width:43mm}.wide img{width:90mm}.phones{display:grid;grid-template-columns:repeat(4,43mm);gap:0 4mm;align-items:start}.small{font-size:9pt;columns:2;gap:6mm}.small li{break-inside:avoid}table{border-collapse:collapse;margin:0 0 3mm}td,th{border:.2mm solid #0f4c5c;padding:1.2mm 2mm;text-align:left;vertical-align:top}`;
  const html = `<!doctype html><html lang="en"><meta charset="utf-8"><title>Been There: screens for approval</title><style>${css}</style>
<h1>Been There: every screen for your approval</h1><p><b>For written approval under clause 3.4 of the Sign-Speak API terms.</b> An entry for the IRIS 5 Hackathon. Made on ${new Date().toLocaleDateString("en-US", { dateStyle: "long" })} from version ${version} of our code.</p>
<h2>The app in five sentences</h2><p>A Deaf parent signs short answers in their own words, and the family keeps them. Somebody in the family signs a question. IRIS 5 reads it, and the person can correct the words. Our own search then offers the parent's own film, or says that they never told it. One press sends that question to the parent.</p>
<h2>How to read this document</h2><p>All ${count} pictures come from the real app, as it works <b>after</b> a yes from you. Part J shows it <b>before</b> a yes. No person appears: the camera shows a card. No call was made to Sign-Speak: we wrote the words that “IRIS read” here. The names are made up. Titles with CONSENT show a box that decides if something goes to you, or is shown in public.</p>
<h2>What people agree to before anything goes to Sign-Speak</h2><ol>${theirs.map(li).join("")}</ol><p>Each box starts empty, and the button behind it is off until then. “Licence agreement” links to sign-speak.com/legal/customer, and “privacy policy” to sign-speak.com/legal/privacy. A person's stored film is asked about every time. The live box holds in one browser tab, and the box for generated sample films too. Our server also refuses a request without the current consent.</p>
<h2>What people agree to with us</h2><ol>${ours.map(li).join("")}</ol>
<h2>What goes where</h2><table><tr><th>What</th><th>Where</th></tr><tr><td>One stored film, after its box</td><td>From our server to POST /sign/translations, model iris.5.glance. No name, question or hint goes with it.</td></tr><tr><td>The live camera picture, after its box</td><td>From the browser to your WebRTC line, from “Start filming” until the question ends. No sound. Our server gives the browser a one-use pass, never our key.</td></tr><tr><td>Generated signers</td><td>Made with POST /sign/generations for the sample family and the page “Watch IRIS read signing”. Always labelled “Computer-generated signer”. They never answer for a real person.</td></tr><tr><td>Films, names and words</td><td>In our own private storage, and served only through our server to the people of that page. People can delete them at any time.</td></tr><tr><td>The search</td><td>On our own server. No other AI gets anything.</td></tr></table>
<h2>Accessibility</h2><p>Our browser tests check the family's, the parent's and the two-person screens with the axe rules for WCAG 2.2 AA. They walk the parent's side by keyboard and at 200% zoom. Nothing in the app needs sound. The parent needs no English to answer. Buttons lie under a film, never over the hands. No Deaf person has tried it yet, so we don't know what they will find.</p>
<h2>What stays off until you say yes</h2><p>A switch on our server (SIGN_SPEAK_APPROVED) is “no”. Then no person's film is sent, nobody gets a live pass, and generated signers and IRIS's words show on the judges' link only. If a screen or text about Sign-Speak changes after your yes, we send you the new one first.</p>
${list.map(([name, l]) => { const id = name[0], fig = (x, i) => `<figure class="${x.kind}" style="grid-column:span ${Math.min(4, x.pics.length * (x.kind === "phone" ? 1 : 2))}"><h3>${id}${i + 1}. ${esc(x.title)}</h3>${x.note ? `<p>${esc(x.note)}</p>` : ""}<div class="pics">${x.pics.map((s) => `<img src="data:image/jpeg;base64,${s}" alt="">`).join("")}</div></figure>`; return `<section class="part"><h2>${id}. ${esc(name.slice(2))}</h2><div class="phones">${l.map(fig).join("")}</div></section>`; }).join("")}
<section class="part"><h2>All short messages</h2><p>Errors, limits and small notices that the pictures don't all show. “…” stands for a name, a number or a question.</p><ul class="small">${messages().map((m) => `<li>${esc(m)}</li>`).join("")}</ul></section></html>`;
  const p = await browsers[0].newPage(); await p.setContent(html, { waitUntil: "load" }); mkdirSync(path.dirname(OUT), { recursive: true }); if (process.env.KEEP_HTML) writeFileSync(process.env.KEEP_HTML, html);
  const foot = `<div style="font:8px Arial;width:100%;padding:0 13mm;display:flex;justify-content:space-between"><span>Been There, screens for approval, version ${version}</span><span><span class="pageNumber"></span> of <span class="totalPages"></span></span></div>`;
  await p.pdf({ path: OUT, format: "A4", printBackground: true, margin: { top: "13mm", bottom: "15mm", left: "13mm", right: "13mm" }, displayHeaderFooter: true, headerTemplate: "<span></span>", footerTemplate: foot, tagged: true });
  console.log(`saved ${OUT}: ${count} screens, ${agreed.length} consent texts, ${(statSync(OUT).size / 1e6).toFixed(1)} MB, after ${Math.round(performance.now() / 1000)} s`);
}

/** The sample family takes the longest to make, so only the judges' part waits for it. */
const sample = async () => {
  await tsx("scripts/family.ts", "sample"); await tsx("scripts/pairs.ts", "sample-set");
  // The stand-in can't read. The sample films get the words that IRIS would have left there.
  const file = path.join(dirB, "state.json"), s = JSON.parse(readFileSync(file, "utf8")); for (const x of Object.values(s["family-sample"])) x.reading.text = x.kind === "ask" ? x.question : x.english; for (const x of Object.values(s.samples)) x.reading.text = x.text; writeFileSync(file, JSON.stringify(s));
  return serve(3463, { DATA_DIR: dirB, SIGN_SPEAK_APPROVED: "no" });
};
let bad = 0;
try {
  // In the order of the PDF. To look at one part, without a PDF: npm run approval-pdf -- F
  const only = process.argv[2], all = { "F A family's page": family, "T When the camera does not work": trouble, "J For judges, and before your approval": judges, "P The smaller version, for two people (at its own address, /one)": pair };
  const todo = Object.entries(all).filter(([name]) => !only || name[0] === only); for (const [name] of todo) parts[name] = [];
  const app = serve(3461, { DATA_DIR: dirA, SIGN_SPEAK_APPROVED: "yes" }), broke = (await Promise.allSettled(todo.map(async ([name, run]) => { await (run === judges ? sample() : app); await part(name, run); }))).filter((d) => d.status === "rejected");
  if (left.length) throw new Error(`something tried to leave this computer: ${[...new Set(left)].join(", ")}`);
  // Half a pack must not look like a whole one.
  if (broke.length) throw new Error(broke.map((d) => d.reason.message).join("\n"));
  if (only) console.log("One part only, so no PDF was made."); else await pdf();
} catch (e) { bad = 1; console.error("NO NEW PDF WAS MADE.", e.message); for (const [i, b] of browsers.entries()) for (const c of b.contexts()) for (const p of c.pages()) await p.screenshot({ path: `shots/approval-stuck-${i}-${c.pages().indexOf(p)}.png` }).catch(() => {}); }
finally { for (const b of browsers) await b.close().catch(() => {}); for (const s of servers) { s.removeAllListeners("exit"); s.kill(); } api.close(); await new Promise((r) => setTimeout(r, 500)); try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { console.error(`Please delete ${dir}`); } }
process.exit(bad);
