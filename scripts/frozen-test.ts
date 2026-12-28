/**
 * Search test. `npm run test:frozen -- tune` uses our ten practice questions, as often as you like.
 * `npm run test:frozen -- final` uses content/frozen.json: 30 questions written by somebody other than the builder,
 *   [{ "question": "...", "kind": "answerable" | "near" | "not covered", "want": ["lunch"] }]
 * Commit that file BEFORE running. It runs once and refuses to run again.
 * Pass: every direct result was wanted, and an answerable question got at least one of them.
 */
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import list from "../content/questions.json";
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const { candidates, match } = await import("../src/lib/match.ts");
const { aiMatcher } = await import("../src/lib/match-ai.ts");
const { publicLibrary } = await import("../src/lib/server.ts");
type Row = { question: string; kind?: string; want: string[] };
const final = process.argv[2] === "final", file = final ? "content/frozen.json" : "content/tuning.json", out = "content/results.json";
const results = JSON.parse(readFileSync(out, "utf8"));
if (final) {
  if (results.frozen) throw new Error("The final test has already been run. It runs once.");
  if (!existsSync(file)) throw new Error("content/frozen.json is missing. Somebody other than the builder writes it.");
  if (execFileSync("git", ["status", "--porcelain", file, "src/lib"]).toString().trim() || !execFileSync("git", ["log", "--oneline", "--", file]).toString().trim()) throw new Error("Commit content/frozen.json and src/lib first, so nobody can say they were changed afterwards.");
}
const rows: Row[] = JSON.parse(readFileSync(file, "utf8")), cands = candidates(await publicLibrary(), Object.fromEntries(list.map((q) => [q.id, q.words]))), ai = aiMatcher();
if (!ai) console.log("No ANTHROPIC_API_KEY, so this tests the simple word match only.");
const judge = (r: Row, got: string[]) => got.every((g) => r.want.includes(g)) && (r.want.length === 0 || got.length > 0);
const direct = (m: Awaited<ReturnType<typeof match>>) => m.suggestions.filter((s) => s.fit === "direct").map((s) => s.questionId);
const done = await Promise.all(rows.map(async (r) => { const m = await match([r.question], cands, ai), got = direct(m); return { question: r.question, kind: r.kind ?? "", want: r.want, got, pass: m.status !== "failed" && judge(r, got), base: judge(r, direct(await match([r.question], cands))), near: m.suggestions.map((s) => `${s.questionId}(${s.fit})`).join(" "), by: m.by }; }));
for (const d of done) console.log(d.pass ? "ok  " : "MISS", d.question, "->", d.near || "nothing", `[${d.by}]`);
const n = done.filter((d) => d.pass).length, b = done.filter((d) => d.base).length;
console.log(`${n} of ${done.length} right. Simple word match: ${b} of ${done.length}.`);
if (final) { results.frozen = { date: new Date().toISOString().slice(0, 10), baseline: b, rows: done.map(({ question, kind, want, got, pass }) => ({ question, kind, want, got, pass })) }; writeFileSync(out, JSON.stringify(results, null, 2) + "\n"); }
