import type { Found } from "../src/lib/search.ts";

/** want: the film that answers the question, or null when she never told it. */
export type Row = { mother: string; q: string; want: string | null; got: Found };
/** A told question ends in exactly one of first, wrong, close and missed. A question she never told ends in refused or invented. */
export function outcome({ want, got }: Row) {
  const answered = got.kind === "answered";
  if (want === null) return answered ? "invented" : "refused";
  if (answered) return got.ids[0] === want ? "first" : "wrong";
  return got.ids.includes(want) ? "close" : "missed";
}
export function count(rows: Row[]) {
  const n = { first: 0, wrong: 0, close: 0, missed: 0, refused: 0, invented: 0 };
  for (const r of rows) n[outcome(r)]++;
  return { ...n, told: rows.filter((r) => r.want !== null).length, never: rows.filter((r) => r.want === null).length, wrongButOffered: rows.filter((r) => outcome(r) === "wrong" && r.got.ids.includes(r.want!)).length, refusedWithClose: rows.filter((r) => outcome(r) === "refused" && r.got.ids.length).length };
}
