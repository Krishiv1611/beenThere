/**
 * Looks after what the app stores. Works on ./data, or online when the storage keys are in .env.local.
 *   npm run pairs -- sample "I am proud of you."     makes one labelled computer-generated clip for the judges' page
 *   npm run pairs -- sample-set                      makes the four clips we use, and reads them
 *   npm run pairs -- read                            saves IRIS's reading of every computer-generated clip
 *   npm run pairs -- drop-samples
 *   npm run pairs -- status                          every pair: names, sentences, tries, who said yes to showing it
 *   npm run pairs -- delete <pair id>                deletes a pair and its films. Cannot be undone
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { dropFilms, fileBytes, saveFilm } from "../src/lib/files.ts";
import { switches } from "../src/lib/gate.ts";
import { deletePair, loadPair } from "../src/lib/pairs.ts";
import { getSamples } from "../src/lib/samples.ts";
import { getGeneration, getReading, startGeneration, startReading, type Job } from "../src/lib/signspeak.ts";
import { DATA, store } from "../src/lib/store.ts";
import type { Sample } from "../src/lib/types.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const [cmd, arg] = process.argv.slice(2), SET = ["I am proud of you.", "Tell me now, not later.", "I miss him too.", "Your cooking is terrible, but I love you."];
const ready = () => { if (!switches().hasKey || switches().off) throw new Error("Needs SIGN_SPEAK_API_KEY, and SIGN_SPEAK_OFF not set to yes"); };
const wait = async <T extends Job>(j: T, get: (id: string) => Promise<T>) => { for (let i = 0; i < 90 && (j.status === "queued" || j.status === "in_progress"); i++) { await new Promise((r) => setTimeout(r, 2000)); j = await get(j.id); } if (j.status !== "completed") throw new Error(`job ${j.status} ${j.error?.code ?? ""}`); return j; };

async function sample(text: string) {
  ready(); if ((await getSamples()).some((s) => s.text === text)) return console.log("already there:", text);
  const j = await wait(await startGeneration(text, "v2-subject-2", randomUUID()), getGeneration); if (!j.output?.url) throw new Error("no video from Sign-Speak");
  const dir = mkdtempSync(path.join(os.tmpdir(), "bt-")), raw = path.join(dir, "raw.mp4"), mp4 = path.join(dir, "a.mp4"), jpg = path.join(dir, "a.jpg");
  try {
    writeFileSync(raw, Buffer.from(await (await fetch(j.output.url)).arrayBuffer()));
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-an", "-map_metadata", "-1", "-vf", "scale=-2:720,fps=30", "-c:v", "libx264", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString()); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(seconds * 0.4), "-i", mp4, "-frames:v", "1", "-q:v", "4", jpg]);
    const film = await saveFilm(readFileSync(mp4), readFileSync(jpg), seconds); await store().hset("samples", film.id, { film, text } satisfies Sample); console.log("made", text);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
async function read() {
  ready(); let failed = 0;
  for (const { id, ...s } of (await getSamples()).filter((s) => s.reading?.text === undefined)) try { const j = await wait(await startReading(await fileBytes(s.film.src), "video/mp4", randomUUID()), getReading); await store().hset("samples", id, { ...s, reading: { jobId: j.id, text: (j.text ?? "").trim(), model: j.model, at: new Date().toISOString() } }); console.log(`"${s.text}" -> "${j.text}"`); } catch (e) { failed++; console.log("NOT READ:", s.text, (e as Error).message); }
  if (failed) { console.log(`${failed} failed. Run it again.`); process.exitCode = 1; }
}
switch (cmd) {
  case "sample": if (!arg) throw new Error("Say the sentence"); await sample(arg); break;
  case "sample-set": for (const t of SET) await sample(t); await read(); break;
  case "read": await read(); break;
  case "drop-samples": for (const s of await getSamples()) { await dropFilms([s.film]); await store().hdel("samples", s.id); } break;
  case "status": {
    const ids = process.env.UPSTASH_REDIS_REST_URL || process.env.KV_REST_API_URL ? (process.env.SHOW_PAIRS ?? "").split(",").filter(Boolean) : Object.keys(existsSync(path.join(DATA, "state.json")) ? JSON.parse(readFileSync(path.join(DATA, "state.json"), "utf8")) : {}).filter((k) => k.startsWith("pair:")).map((k) => k.slice(5));
    for (const id of ids) { const p = await loadPair(id.trim()); if (p) console.log(`${id}  ${p.meta.senderName} and ${p.meta.learnerName}  ${Object.keys(p.words).length} sentences, ${Object.keys(p.tries).length} tries, may show: ${Object.keys(p.show).join(" and ") || "no"}`); }
    console.log(`${(await getSamples()).length} computer-generated clips`); break;
  }
  case "delete": { const p = await loadPair(arg ?? ""); if (!p) throw new Error("Unknown pair"); await deletePair(p); console.log("deleted"); break; }
  default: console.log("Commands: sample, sample-set, read, drop-samples, status, delete"); process.exit(1);
}
