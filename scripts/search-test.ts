/** How good is the family search? Prints every miss. Wrong suggestions are counted apart from "not found", because they are worse.  npm run search-test */
import { readFileSync } from "node:fs";
import { find, type Doc } from "../src/lib/search.ts";
const { answers, ...sets } = JSON.parse(readFileSync("tests/data/search.json", "utf8")) as { answers: Omit<Doc, "also">[]; tuned: [string, string | null][]; fresh: [string, string | null][] }, docs = answers.map((a) => ({ ...a, also: [] }));
for (const set of ["tuned", "fresh"] as const) {
  const rows = sets[set].map(([q, want]) => ({ q, want, got: find(q, docs) })), known = rows.filter((r) => r.want), none = rows.filter((r) => !r.want);
  console.log(`${set}: offered first ${known.filter((r) => r.got[0] === r.want).length}/${known.length}, offered ${known.filter((r) => r.got.includes(r.want!)).length}/${known.length}, nothing found ${known.filter((r) => !r.got.length).length}. Not answered yet: said so ${none.filter((r) => !r.got.length).length}/${none.length}`);
  for (const r of rows) if (r.want ? r.got[0] !== r.want : r.got.length) console.log(`  ${r.q} | want ${r.want ?? "nothing"} | got ${r.got.join(", ") || "nothing"}`);
}
