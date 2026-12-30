/**
 * The 60 held-out questions of tests/data/bench.json, signed by computer-generated signers and read by IRIS 5. Then both search rules look for her film. Every row is published on the judges' page, misses first.
 *   npm run iris-test -- --first 3    a small try. Look at the price in the API portal before the rest
 *   npm run iris-test                 the rest. Uses Sign-Speak credit. Start it again after a stop: saved rows and films are not paid for twice
 *   npm run iris-test -- --score      no key, no network: every number and every miss, from the saved rows
 */
import { createHash, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import path from "node:path";
import { mayReadSamples, switches } from "../src/lib/gate.ts";
import { score, type Asked, type Verdict } from "../src/lib/proof.ts";
import { type Doc } from "../src/lib/search.ts";
import { getGeneration, getReading, SignSpeakError, startGeneration, startReading, type Job } from "../src/lib/signspeak.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const arg = (name: string) => { const i = process.argv.indexOf(name); return i < 0 ? undefined : process.argv[i + 1] ?? ""; }, json = (f: string) => JSON.parse(readFileSync(f, "utf8"));
const OUT = arg("--out") || "content/iris-heldout.json", FILMS = path.join(process.env.DATA_DIR || "data", "iris-films"), SIGNERS = ["v2-subject-1", "v2-subject-2", "v2-subject-3", "default-male"];
type Films = Omit<Doc, "also">[];
type Saved = { date: string | null; model: string; signers: string; rows: Asked[] };
const { mothers } = json("tests/data/bench.json") as { mothers: { name: string; answers: Films; questions: [string, string | null][] }[] };
const films = Object.fromEntries(mothers.map((m) => [m.name, m.answers])), all = mothers.flatMap((m) => m.questions.map(([asked, want]) => ({ mother: m.name, asked, want }))).map((q, i) => ({ ...q, signer: SIGNERS[i % SIGNERS.length] }));

/** Ends the run with these words and the exit code 1. Never process.exit(): right after a fetch it crashes Node 24 on Windows, and the code is lost (3221226505). */
class Stop extends Error {}
if (process.argv.includes("--score")) report(); else await run().catch((e) => { if (!(e instanceof Stop)) throw e; console.error(e.message); process.exitCode = 1; });

async function run() {
  if (!mayReadSamples(switches(), true)) stop("SIGN_SPEAK_API_KEY is missing in .env.local, or SIGN_SPEAK_OFF is yes. Nothing was asked and nothing was saved.");
  const first = arg("--first"), n = first === undefined ? all.length : Number(first);
  if (!Number.isInteger(n) || n < 1) stop("--first needs a whole number, such as --first 3");
  const saved: Saved = existsSync(OUT) ? json(OUT) : { date: null, model: "iris.5.glance", signers: "slg.3.md", rows: [] }, has = new Set(saved.rows.map((r) => r.asked)), todo = all.slice(0, n).filter((q) => !has.has(q.asked));
  mkdirSync(FILMS, { recursive: true });
  let broken: Error | null = null;
  await Promise.all(Array.from({ length: 4 }, async () => {
    for (let q = todo.shift(); q && !broken; q = todo.shift()) try {
      const row = { ...q, ...(await ask(q.asked, q.signer)) };
      saved.rows.push(row); saved.rows.sort((a, b) => all.findIndex((x) => x.asked === a.asked) - all.findIndex((x) => x.asked === b.asked)); saved.date = new Date().toISOString().slice(0, 10);
      writeFileSync(`${OUT}.new`, JSON.stringify(saved, null, 1) + "\n"); renameSync(`${OUT}.new`, OUT);
      console.log(`${row.asked} | ${row.error ? `NO READING: ${row.error}` : row.read || "NOTHING READ"} | ${row.seconds ?? "-"} s`);
    } catch (e) { broken ??= e as Error; }
  }));
  if (broken) stop(`Stopped: ${(broken as Error).message}. ${saved.rows.length} of ${all.length} rows are saved. Start it again to go on.`);
  report();
}

/** A film or a reading that Sign-Speak turns down is a result, and is published. A wrong key, an empty account or a lost connection is not: that stops the run. */
async function ask(text: string, signer: string): Promise<Pick<Asked, "read" | "seconds" | "error">> {
  const file = path.join(FILMS, `${createHash("sha256").update(`${signer}|${text}`).digest("hex").slice(0, 16)}.mp4`);
  try {
    if (!existsSync(file)) {
      const g = await wait(await startGeneration(text, signer, randomUUID()), getGeneration);
      if (g.status !== "completed" || !g.output?.url) return { read: "", error: `the signer was not made: ${g.error?.code ?? g.status}` };
      const r = await fetch(g.output.url, { signal: AbortSignal.timeout(60_000) });
      if (!r.ok) throw new Error(`the generated film did not download (${r.status})`);
      writeFileSync(`${file}.new`, new Uint8Array(await r.arrayBuffer())); renameSync(`${file}.new`, file);
    }
    const start = Date.now(), r = await wait(await startReading(new Uint8Array(readFileSync(file)), "video/mp4", randomUUID()), getReading), seconds = Math.round((Date.now() - start) / 100) / 10;
    return r.status === "completed" ? { read: (r.text ?? "").trim(), seconds } : { read: "", seconds, error: `IRIS gave no reading: ${r.error?.code ?? r.status}` };
  } catch (e) {
    if (e instanceof SignSpeakError && [400, 413, 415, 422].includes(e.status)) return { read: "", error: `refused: ${e.status} ${e.code}` };
    throw e;
  }
}
async function wait<T extends Job>(j: T, get: (id: string) => Promise<T>) {
  for (let i = 0; i < 180 && (j.status === "queued" || j.status === "in_progress"); i++) { await new Promise((r) => setTimeout(r, 1000)); j = await get(j.id); }
  if (j.status === "queued" || j.status === "in_progress") throw new Error(`job ${j.id} was still ${j.status} after 3 minutes`);
  return j;
}
function stop(why: string): never { throw new Stop(why); }

function report() {
  const heldout: Asked[] = existsSync(OUT) ? json(OUT).rows : [], early = json("content/iris-questions.json"), mom = { mom: json("tests/data/search.json").answers as Films };
  const a = heldout.length ? show(`${heldout.length} OF ${all.length} HELD-OUT QUESTIONS, SIGNED BY COMPUTER-GENERATED SIGNERS, READ BY IRIS 5`, heldout, films) : null;
  if (!a) console.log(`The ${all.length} held-out questions were NOT signed to IRIS yet: ${OUT} has no rows.`);
  const b = show(`${early.rows.length} EARLIER QUESTIONS (${early.date}), SIGNED BY COMPUTER-GENERATED SIGNERS, READ BY IRIS 5`, (early.rows as Asked[]).map((r) => ({ ...r, mother: "mom" })), mom);
  const c = show(`THE ${all.length} HELD-OUT QUESTIONS AS WRITTEN WORDS, WITHOUT IRIS`, all.map(({ mother, asked, want }) => ({ mother, asked, want, read: asked })), films);
  console.log(`\nWe wrote all questions and answers. No real person signed.\n${[a && `signed held-out: ${a}`, `signed earlier: ${b}`, `written held-out: ${c}`].filter(Boolean).join(". ")}`);
}
function show(title: string, rows: Asked[], docs: Record<string, Films>) {
  const s = score(rows, docs), line = (name: string, k: Verdict, of: number) => console.log(`  ${name.padEnd(46)}${`${s.old[k]} of ${of}`.padEnd(12)}${s.now[k]} of ${of}`);
  console.log(`\n${title}\n  ${"".padEnd(46)}${"old rule".padEnd(12)}new rule`);
  line("right film first", "first", s.told); line("wrong film first", "wrong", s.told); line("right film only among the close ones", "close", s.told); line("right film not shown", "missed", s.told);
  line("never told, and the app said so", "refused", s.never); line("never told, but a film offered as her answer", "invented", s.never); line("no words from IRIS", "unread", rows.length);
  console.log(s.time ? `  IRIS took ${s.time.fastest} to ${s.time.slowest} s, the middle one ${s.time.middle.toFixed(1)} s (${s.time.n} films)` : "  IRIS's time was not saved with these rows");
  for (const r of s.rows) if (![r.old, r.now].every((v) => v === "first" || v === "refused")) console.log(`    old ${r.old.padEnd(8)} new ${r.now.padEnd(8)} | ${r.asked}${r.read === r.asked ? "" : ` | read: ${r.read || r.error || "nothing"}`} | want ${r.want ?? "never told"} | old got ${r.oldIds.join(", ") || "nothing"} | new got ${r.nowIds.join(", ") || "nothing"}`);
  return `right film first ${s.now.first} of ${s.told} (old rule ${s.old.first}), a wrong film as her answer ${s.now.wrong + s.now.invented} of ${rows.length} (old rule ${s.old.wrong + s.old.invented}), correct refusals ${s.now.refused} of ${s.never} (old rule ${s.old.refused})`;
}
