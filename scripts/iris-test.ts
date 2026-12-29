/**
 * From a signed question to her film: computer-generated signers ask, IRIS 5 reads, our search looks. Every row is published on the judges' page, misses first.
 *   npm run iris-test       uses Sign-Speak credit. The questions are the "fresh" set of tests/data/search.json
 */
import { randomUUID } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { find, type Doc } from "../src/lib/search.ts";
import { getGeneration, getReading, startGeneration, startReading, type Job } from "../src/lib/signspeak.ts";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { answers, fresh } = JSON.parse(readFileSync("tests/data/search.json", "utf8")) as { answers: Omit<Doc, "also">[]; fresh: [string, string | null][] }, docs = answers.map((a) => ({ ...a, also: [] })), SIGNERS = ["v2-subject-1", "v2-subject-2", "v2-subject-3", "default-male"];
const wait = async <T extends Job>(j: T, get: (id: string) => Promise<T>) => { for (let i = 0; i < 90 && (j.status === "queued" || j.status === "in_progress"); i++) { await new Promise((r) => setTimeout(r, 2000)); j = await get(j.id); } if (j.status !== "completed") throw new Error(`job ${j.status}`); return j; };
const rows: { asked: string; signer: string; read: string; want: string | null; got: string[] }[] = [], todo = fresh.map(([asked, want], i) => ({ asked, want, signer: SIGNERS[i % SIGNERS.length] }));
await Promise.all(Array.from({ length: 4 }, async () => { for (let t = todo.shift(); t; t = todo.shift()) {
  const g = await wait(await startGeneration(t.asked, t.signer, randomUUID()), getGeneration), film = new Uint8Array(await (await fetch(g.output!.url!)).arrayBuffer()), r = await wait(await startReading(film, "video/mp4", randomUUID()), getReading), read = (r.text ?? "").trim();
  rows.push({ ...t, read, got: find(read, docs) }); console.log(`${t.asked} | ${read} | want ${t.want ?? "nothing"}, got ${rows.at(-1)!.got.join(", ") || "nothing"}`);
} }));
rows.sort((a, b) => fresh.findIndex(([q]) => q === a.asked) - fresh.findIndex(([q]) => q === b.asked));
writeFileSync("content/iris-questions.json", JSON.stringify({ date: new Date().toISOString().slice(0, 10), model: "iris.5.glance", rows }, null, 1) + "\n");
const known = rows.filter((r) => r.want), none = rows.filter((r) => !r.want); console.log(`right answer first ${known.filter((r) => r.got[0] === r.want).length}/${known.length}, nothing found ${known.filter((r) => !r.got.length).length}, not answered: said so ${none.filter((r) => !r.got.length).length}/${none.length}`);
