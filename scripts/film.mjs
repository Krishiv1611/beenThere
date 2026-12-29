// Films the app for the demo video: one uncut take of asking with a recorded question, then "No answer yet", then the results.
//   npm run film -- http://localhost:3210
// Saves private/film/app.mp4 (1920x1080, no sound). Captions sit in a band under the app, never over the signing. Nothing is sped up.
import { execFileSync } from "node:child_process";
import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
const site = process.argv[2] ?? "http://localhost:3210", dir = path.resolve("private/film"), tmp = path.join(dir, "frames"); rmSync(tmp, { recursive: true, force: true }); mkdirSync(tmp, { recursive: true });
const W = 1280, H = 640, SCALE = 1.5, BAND = 120;
const b = await chromium.launch({ channel: "chrome" }), ctx = await b.newContext({ viewport: { width: W, height: H }, deviceScaleFactor: SCALE });
if (process.env.FILM_INIT) await ctx.addInitScript({ path: process.env.FILM_INIT }); // for our own tests only
const p = await ctx.newPage(); p.setDefaultTimeout(60_000);
await p.goto(site); const lib = await (await p.request.get(new URL("/api/library", site).href)).json();
const cdp = await ctx.newCDPSession(p), frames = [], captions = [];
cdp.on("Page.screencastFrame", ({ data, sessionId, metadata }) => { const f = path.join(tmp, `${String(frames.length).padStart(6, "0")}.jpg`); writeFileSync(f, Buffer.from(data, "base64")); frames.push([f, metadata.timestamp]); cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {}); });
const now = () => Date.now() / 1000, caption = (text) => captions.push([text, now()]), hold = (s) => p.waitForTimeout(s * 1000);
await cdp.send("Page.startScreencast", { format: "jpeg", quality: 92, maxWidth: W * SCALE, maxHeight: H * SCALE });
caption("Most sign language apps put a hearing person on the other side."); await hold(3.5); caption("This one is for Deaf people answering each other."); await hold(3.5);
await p.getByRole("button", { name: "Watch a question find its answer" }).click(); await p.waitForSelector(".recorded"); const made = (await p.locator(".recorded .tag").count()) > 0, box = p.getByRole("checkbox");
caption(made ? "A signed question. This signer is computer-generated, and says so." : "A signed question."); if (await box.count()) { await hold(2); await box.check(); await p.getByRole("button", { name: "Ask this" }).click(); }
await p.waitForSelector(".choose:not(.recorded), .nobody"); const receipt = (await p.locator(".receipt").count()) ? await p.locator(".receipt").innerText() : "";
caption(receipt ? `IRIS 5 read it. ${receipt}.` : "IRIS 5 read it."); await hold(3);
if (await p.locator(".choose:not(.recorded)").count()) {
  caption("“Did you mean this?” You check by watching, not by reading English."); await hold(5);
  await p.locator(".choose li button.yellow").first().click(); await p.waitForSelector(".answers");
  if (await p.locator(".stage").count()) { caption("A whole answer, from someone who’s been there."); await p.waitForSelector(".stage[data-phase=end]", { timeout: 90_000 }); await hold(1); }
  else { caption((await p.locator(".elsewhere").count()) ? "Nobody has answered here yet. This is the nearest help we found in ASL." : "This seat is still empty, and it says so."); await hold(6); }
  await p.getByRole("button", { name: "Ask something else" }).click();
} else { caption("No answer yet."); await hold(4); await p.getByRole("button", { name: "Ask something else" }).click(); }
await p.getByRole("button", { name: "Type your question" }).click(); caption("You can type, too."); await p.keyboard.type("Can I bring my dog to work?", { delay: 60 }); await p.keyboard.press("Enter"); await p.waitForSelector(".nobody, .choose");
if (await p.locator(".nobody").count()) { caption("Nobody has answered this, so it says so. It never pretends."); await hold(5); }
await p.goto(new URL("/proof", site).href); await p.getByRole("heading", { name: /What IRIS read/ }).evaluate((e) => e.scrollIntoView({ block: "start" })); caption("What IRIS read, mistakes included."); await hold(5);
const end = now(); await cdp.send("Page.stopScreencast"); await hold(0.3);
const card = await ctx.newPage(); await card.setViewportSize({ width: W, height: BAND / SCALE }); const font = await p.evaluate(() => getComputedStyle(document.body).fontFamily);
for (const [i, [text]] of captions.entries()) { await card.setContent(`<body style="margin:0;height:${BAND / SCALE}px;display:grid;place-items:center;background:#10242b;color:#fff;font:700 30px ${font.replace(/"/g, "'")}"></body>`); await card.evaluate((t) => { document.body.textContent = t; }, text); await card.screenshot({ path: path.join(tmp, `c${i}.png`) }); }
await b.close();
const t0 = captions[0][1], usable = frames.filter(([, t], i) => t >= t0 || (frames[i + 1]?.[1] ?? Infinity) > t0), q = (f) => `file '${f.replace(/\\/g, "/")}'`;
const start = (i) => Math.max(usable[i][1], t0);
writeFileSync(path.join(tmp, "list.txt"), usable.map(([f], i) => `${q(f)}\nduration ${Math.max(0.001, (i + 1 < usable.length ? start(i + 1) : end) - start(i)).toFixed(4)}`).join("\n") + `\n${q(usable.at(-1)[0])}\n`);
const total = end - t0, chain = captions.map(([, t], i) => `[${i ? `v${i}` : "base"}][${i + 1}]overlay=0:${H * SCALE}:enable='between(t,${(t - t0).toFixed(2)},${((captions[i + 1]?.[1] ?? end + 1) - t0).toFixed(2)})'[v${i + 1}]`).join(";");
execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", path.join(tmp, "list.txt"), ...captions.flatMap((_, i) => ["-i", path.join(tmp, `c${i}.png`)]), "-filter_complex", `[0]scale=${W * SCALE}:${H * SCALE},pad=${W * SCALE}:${H * SCALE + BAND}:0:0:0x10242b,fps=30[base];${chain}`, "-map", `[v${captions.length}]`, "-t", total.toFixed(2), "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.join(dir, "app.mp4")]);
rmSync(tmp, { recursive: true, force: true }); console.log(`saved ${path.join(dir, "app.mp4")}, ${total.toFixed(0)} seconds`);
