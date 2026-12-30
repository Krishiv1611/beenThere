/** Held-out test: 60 questions to three Deaf mothers, the old search rule against the new one, with every miss. Needs no key, no network and no film.  npm run bench */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { find, match, type Doc, type Found } from "../src/lib/search.ts";
import { count, outcome, type Row } from "./bench-count.ts";

const FILE = "tests/data/bench.json", { mothers } = JSON.parse(readFileSync(FILE, "utf8")) as { mothers: { name: string; answers: Omit<Doc, "also">[]; questions: [string, string | null][] }[] };
/** The old rule had no "close": whatever it offered, it offered as an answer. */
const old = (q: string, docs: Doc[]): Found => { const ids = find(q, docs); return { kind: ids.length ? "answered" : "never", ids }; };
const git = (...a: string[]) => { try { return execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } };

const last = git("log", "-1", "--format=%h, %ad", "--date=iso", "--", FILE), changed = git("status", "--porcelain", "--", FILE);
console.log(`${mothers.flatMap((m) => m.questions).length} questions to ${mothers.length} Deaf mothers. We wrote all of them, no Deaf family did.`);
console.log(`Questions last changed in commit: ${last || "unknown (no Git history here)"}${changed ? ". WARNING: changed since then, so this is no longer the held-out test" : ""}`);

for (const [name, rule] of [["OLD RULE (find)", old], ["NEW RULE (match)", match]] as const) {
  const rows: Row[] = mothers.flatMap((m) => { const docs = m.answers.map((a) => ({ ...a, also: [] })); return m.questions.map(([q, want]) => ({ mother: m.name.split(",")[0], q, want, got: rule(q, docs) })); }), n = count(rows);
  console.log(`\n${name}
  She told it (${n.told})
    right film first                ${n.first}
    wrong film first                ${n.wrong}${n.wrongButOffered ? `   (the right one stood below it in ${n.wrongButOffered})` : ""}
    right film among the close ones ${rule === old ? "-   (this rule has no close ones)" : n.close}
    right film not shown            ${n.missed}
  She never told it (${n.never})
    'never told' refused correctly  ${n.refused}${n.refusedWithClose ? `   (${n.refusedWithClose} of them with a close film below "Ask Mom")` : ""}
    a film offered as her answer    ${n.invented}
  Every miss:`);
  for (const r of rows) { const o = outcome(r); if (o !== "first" && o !== "refused") console.log(`    ${{ wrong: "WRONG FILM", invented: "WRONG FILM", close: "only close", missed: "not shown " }[o]} | ${r.mother}: ${r.q} | want ${r.want ?? "never told"} | got ${r.got.kind}${r.got.ids.length ? `: ${r.got.ids.join(", ")}` : ""}`); }
}
