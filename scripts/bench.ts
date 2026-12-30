/** Four tests with written questions, and every miss. Each was committed before its first run, and only the first one below is newer than the rule. Needs no key, no network and no film.  npm run bench */
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { match, wordRule, type Doc } from "../src/lib/search.ts";
import { count, oldRule, outcome, type Row } from "../src/lib/proof.ts";

type Mothers = { name: string; answers: Omit<Doc, "also">[]; questions: [string, string | null][] }[];
const git = (...a: string[]) => { try { return execFileSync("git", a, { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); } catch { return null; } };
const RULES = [["FIRST RULE (find): offered whatever looked similar", oldRule], ["WORD RULE (wordRule): in the app until December 30", wordRule], ["RULE IN THE APP NOW (match): words and their meaning", match]] as const;

const TESTS = [["tests/data/bench-80.json", "THIRD NEW TEST, written after the rule of today"], ...["tests/data/bench-40b.json", "tests/data/bench-40.json"].map((f, i) => [f, `${["SECOND", "FIRST"][i]} NEW TEST. Its first run is in evidence/. The rule of today was changed after it, so it is no longer new`]), ["tests/data/bench.json", "EARLIER TEST, whose results we had seen before we wrote the rule of today"]];
for (const [file, what] of TESTS) {
  const { mothers } = JSON.parse(readFileSync(file, "utf8")) as { mothers: Mothers }, last = git("log", "-1", "--format=%h, %ad", "--date=iso", "--", file), changed = git("status", "--porcelain", "--", file);
  console.log(`\n===== ${what}: ${mothers.flatMap((m) => m.questions).length} questions to ${mothers.length} Deaf mothers. We wrote all of them, no Deaf family did.`);
  console.log(`Questions last changed in commit: ${last || "unknown (no Git history here)"}${changed ? ". WARNING: changed since then, so this is no longer the held-out test" : ""}`);
  for (const [name, rule] of RULES) {
    const rows: Row[] = mothers.flatMap((m) => { const docs = m.answers.map((a) => ({ ...a, also: [] })); return m.questions.map(([q, want]) => ({ mother: m.name.split(",")[0], q, want, got: rule(q, docs) })); }), n = count(rows);
    console.log(`\n${name}
  She told it (${n.told})
    right film first                ${n.first}
    wrong film first                ${n.wrong}${n.wrongButOffered ? `   (the right one stood below it in ${n.wrongButOffered})` : ""}
    "may have told you", with it    ${rule === oldRule ? "-   (this rule has no close ones)" : n.close}
    right film not shown            ${n.missed}
  She never told it (${n.never})
    no film offered as her answer   ${n.refused}${n.refusedWithClose ? `   (${n.refusedWithClose} of them say "may have told you")` : ""}
    a film offered as her answer    ${n.invented}
  Every miss:`);
    for (const r of rows) { const o = outcome(r); if (o !== "first" && o !== "refused") console.log(`    ${{ wrong: "WRONG FILM", invented: "WRONG FILM", close: "only close", missed: "not shown " }[o]} | ${r.mother}: ${r.q} | want ${r.want ?? "never told"} | got ${r.got.kind}${r.got.ids.length ? `: ${r.got.ids.join(", ")}` : ""}`); }
  }
}
