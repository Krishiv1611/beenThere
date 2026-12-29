// Can IRIS 5 read people who have only just learned a sentence?
// Run it inside the been-there folder (it needs .env.local with SIGN_SPEAK_API_KEY, and ffmpeg):
//   npm run try-test -- clips
// Name each clip  sentence-name-try.mp4 , for example  1-krishiv-1.mp4 , 1-krishiv-2.mp4 , 3-tushar-1.mov
// Clips that are wrong on purpose start with x:  x1-amogh-1.mp4  = sentence 1 was meant to be read, something else was signed.
// sentences.txt in the same folder holds one line for each sentence:  1 = I am proud of you.
// IRIS never gets the sentence or any hint. Every reading is kept, also the bad ones. A clip that was read before is not paid for again.
import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const key = process.env.SIGN_SPEAK_API_KEY?.trim(), api = process.env.SIGN_SPEAK_API_BASE || "https://api.sign-speak.com/v1", dir = process.argv[2] ?? "clips", model = process.argv[3] ?? "iris.5.glance";
if (!key) throw new Error("SIGN_SPEAK_API_KEY is not in .env.local here.");
if (!existsSync(dir)) throw new Error(`No folder called ${dir}`);
const lines = Object.fromEntries(readFileSync(path.join(dir, "sentences.txt"), "utf8").split(/\r?\n/).map((l) => l.split("=").map((x) => x.trim())).filter((x) => x.length === 2 && x[0]));
const out = path.join(dir, "results.json"), rows = existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : [], tmp = mkdtempSync(path.join(os.tmpdir(), "bt-")), skipped = [];
const call = async (p, o = {}) => { const r = await fetch(api + p, { ...o, headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" }, signal: AbortSignal.timeout(30_000) }), b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(`Sign-Speak said ${r.status} ${b.error?.code ?? ""}`); return b; };
const read = async (file) => {
  const small = path.join(tmp, path.parse(file).name + ".mp4");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", path.join(dir, file), "-an", "-map_metadata", "-1", "-vf", "scale='if(gt(iw,ih),-2,720)':'if(gt(iw,ih),720,-2)',fps=30", "-c:v", "libx264", "-crf", "23", "-pix_fmt", "yuv420p", small]);
  const t0 = Date.now(); let j = await call("/sign/translations", { method: "POST", body: JSON.stringify({ model, input: { data: readFileSync(small).toString("base64"), mime_type: "video/mp4" } }) });
  for (let i = 0; i < 120 && (j.status === "queued" || j.status === "in_progress"); i++) { await new Promise((r) => setTimeout(r, 1500)); j = await call(`/sign/translations/${encodeURIComponent(j.id)}`); }
  if (j.status !== "completed") throw new Error(`the reading ended as ${j.status}`);
  return { read: j.text ?? "", confidence: j.confidence ?? null, model: j.model, waited: Math.round((Date.now() - t0) / 1000) };
};
try {
  const files = readdirSync(dir).filter((f) => /\.(mp4|mov|m4v|webm)$/i.test(f)).sort();
  for (const file of files) {
    const m = /^(x?)(\d+)-([a-z]+)-(\d+)$/i.exec(path.parse(file).name); if (!m || !lines[m[2]]) { skipped.push(file); continue; }
    if (rows.some((r) => r.file === file && r.model.startsWith(model))) continue;
    try { const r = { file, who: m[3].toLowerCase(), try: Number(m[4]), wrongOnPurpose: !!m[1], sentence: lines[m[2]], ...(await read(file)), sameMeaning: null }; rows.push(r); writeFileSync(out, JSON.stringify(rows, null, 2) + "\n"); console.log(`${file.padEnd(22)} meant "${r.sentence}"  IRIS read "${r.read}"  (${r.waited}s)`); }
    catch (e) { console.log(`${file.padEnd(22)} NOT READ: ${e.message}`); }
  }
} finally { rmSync(tmp, { recursive: true, force: true }); }
if (skipped.length) console.log("Not used, check the names:", skipped.join(", "));
console.log(`\n${rows.length} readings in ${out}. Now somebody who did not sign the clip opens that file and writes true or false for "sameMeaning" in every row.`);
const done = rows.filter((r) => typeof r.sameMeaning === "boolean");
if (done.length) {
  const real = done.filter((r) => !r.wrongOnPurpose), wrong = done.filter((r) => r.wrongOnPurpose), pairs = [...new Set(real.map((r) => `${r.who}|${r.sentence}`))], got = pairs.filter((p) => real.some((r) => `${r.who}|${r.sentence}` === p && r.try <= 3 && r.sameMeaning));
  console.log(`Read right within three tries: ${got.length} of ${pairs.length}. On the first try: ${real.filter((r) => r.try === 1 && r.sameMeaning).length} of ${real.filter((r) => r.try === 1).length}. Wrong on purpose but looked right: ${wrong.filter((r) => r.sameMeaning).length} of ${wrong.length}.`);
}
