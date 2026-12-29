/**
 * The sample family for judges: computer-generated signers, words written by us, always labelled.
 *   npm run family -- sample        makes the films that are missing, lets IRIS read each one, and prints what it read
 *   npm run family -- status
 *   npm run family -- drop-sample   deletes them
 * Works on ./data, or online when the storage keys are in .env.local.
 */
import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { sampleFilms, SCRIPT } from "../src/lib/family-sample.ts";
import { dropFilms, fileBytes, saveFilm } from "../src/lib/files.ts";
import { switches } from "../src/lib/gate.ts";
import { getGeneration, getReading, startGeneration, startReading, type Job } from "../src/lib/signspeak.ts";
import { store } from "../src/lib/store.ts";
import type { SampleFilm } from "../src/lib/types.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const cmd = process.argv[2], ready = () => { if (!switches().hasKey || switches().off) throw new Error("Needs SIGN_SPEAK_API_KEY, and SIGN_SPEAK_OFF not set to yes"); };
const wait = async <T extends Job>(j: T, get: (id: string) => Promise<T>) => { for (let i = 0; i < 90 && (j.status === "queued" || j.status === "in_progress"); i++) { await new Promise((r) => setTimeout(r, 2000)); j = await get(j.id); } if (j.status !== "completed") throw new Error(`job ${j.status} ${j.error?.code ?? ""}`); return j; };

async function make(s: (typeof SCRIPT)[number]) {
  const j = await wait(await startGeneration(s.kind === "ask" ? s.question : s.english, s.kind === "ask" ? "v2-subject-1" : "default-female", randomUUID()), getGeneration); if (!j.output?.url) throw new Error("no video from Sign-Speak");
  const dir = mkdtempSync(path.join(os.tmpdir(), "bt-")), raw = path.join(dir, "raw.mp4"), mp4 = path.join(dir, "a.mp4"), jpg = path.join(dir, "a.jpg");
  try {
    writeFileSync(raw, Buffer.from(await (await fetch(j.output.url)).arrayBuffer()));
    execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", raw, "-an", "-map_metadata", "-1", "-vf", "scale=-2:720,fps=30", "-c:v", "libx264", "-crf", "23", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
    const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString()); execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(seconds * 0.4), "-i", mp4, "-frames:v", "1", "-q:v", "4", jpg]);
    const film = { ...(await saveFilm(readFileSync(mp4), readFileSync(jpg), seconds)), made: true as const }, r = await wait(await startReading(readFileSync(mp4), "video/mp4", randomUUID()), getReading), text = (r.text ?? "").trim();
    await store().hset("family-sample", film.id, { film, ...s, reading: { jobId: r.id, text, model: r.model, at: new Date().toISOString() } } satisfies SampleFilm);
    console.log(`${s.kind}: ${s.kind === "ask" ? s.question : s.english}\n  IRIS: ${text}`);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
if (cmd === "sample") {
  ready(); const have = await sampleFilms(), todo = SCRIPT.filter((s) => !have.some((h) => h.kind === s.kind && h.question === s.question && h.english === s.english));
  const done = await Promise.allSettled(todo.map(make)); for (const [i, d] of done.entries()) if (d.status === "rejected") { console.log("not made:", todo[i].question, d.reason instanceof Error ? d.reason.message : ""); process.exitCode = 1; }
} else if (cmd === "status") for (const s of await sampleFilms()) console.log(s.id, s.kind, s.question, `${s.film.seconds}s`, "| IRIS:", s.reading?.text ?? "not read");
else if (cmd === "drop-sample") { const all = await sampleFilms(); for (const s of all) { await store().hdel("family-sample", s.id); await dropFilms([s.film]); } console.log("deleted", all.length); }
else console.log("npm run family -- sample | status | drop-sample");
