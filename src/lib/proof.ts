import { find, match, wordRule, type Doc, type Found } from "./search.ts";

/** One try by one of us. understood: what the Deaf signer said, without being told the words. */
export type TryRow = { who: string; sentence: string; try: number; wrongOnPurpose?: boolean; read: string; model?: string; sameMeaning: boolean | null; understood: boolean | null };
/** Every number on the judges' page comes from here, and only from the rows. */
export function countTries(rows: TryRow[]) {
  const real = rows.filter((r) => !r.wrongOnPurpose), wrong = rows.filter((r) => r.wrongOnPurpose), judged = real.filter((r) => r.sameMeaning !== null), key = (r: TryRow) => `${r.who}|${r.sentence}`, groups = [...new Set(judged.map(key))], first = judged.filter((r) => r.try === 1), both = judged.filter((r) => r.understood !== null), said = real.filter((r) => r.understood !== null), bad = wrong.filter((r) => r.sameMeaning !== null);
  const share = (n: number, of: number) => ({ n, of });
  return { firstTry: share(first.filter((r) => r.sameMeaning).length, first.length), withinThree: share(groups.filter((g) => judged.some((r) => key(r) === g && r.try <= 3 && r.sameMeaning)).length, groups.length), understood: share(said.filter((r) => r.understood).length, said.length), agree: share(both.filter((r) => r.sameMeaning === r.understood).length, both.length), fooled: share(bad.filter((r) => r.sameMeaning).length, bad.length) };
}
/** Misses first: nobody should have to look for them. */
export const missesFirst = (rows: TryRow[]) => [...rows].sort((a, b) => Number(a.sameMeaning ?? false) - Number(b.sameMeaning ?? false));

/** want: the film that answers the question, or null when she never told it. */
export type Row = { mother: string; q: string; want: string | null; got: Found };
/** A told question ends in exactly one of first, wrong, close and missed. A question she never told ends in refused or invented. */
export function outcome({ want, got }: Pick<Row, "want" | "got">) {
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

/** One saved question. read is what IRIS read, or the question itself when it was only written. error: Sign-Speak refused or failed. seconds: from sending the film to the final words. */
export type Asked = { mother: string; asked: string; want: string | null; signer?: string; read: string; seconds?: number; error?: string };
/** The first rule had no "close": whatever it offered, it offered as an answer. */
export const oldRule = (q: string, docs: Doc[]): Found => { const ids = find(q, docs); return { kind: ids.length ? "answered" : "never", ids }; };
/** Nothing read is a miss of its own. Otherwise silence would count as a correct "she never told you that". */
export type Verdict = ReturnType<typeof outcome> | "unread";
export type Scored = Asked & { old: Verdict; word: Verdict; now: Verdict; oldIds: string[]; nowIds: string[] };
const BAD: Verdict[] = ["wrong", "invented", "unread", "missed", "close", "first", "refused"];
/** All three rules on the same saved words. The worst for the family comes first, and the rule that the app uses decides before the first one. */
export function score(rows: Asked[], films: Record<string, Omit<Doc, "also">[]>) {
  const scored: Scored[] = rows.map((r) => {
    const docs = films[r.mother].map((d) => ({ ...d, also: [] })), [old, word, now] = [oldRule, wordRule, (q: string, d: Doc[]) => match(q, d)].map((rule) => rule(r.read, docs)), verdict = (got: Found): Verdict => (r.read.trim() ? outcome({ want: r.want, got }) : "unread");
    return { ...r, old: verdict(old), word: verdict(word), now: verdict(now), oldIds: old.ids, nowIds: now.ids };
  });
  const tally = (key: "old" | "word" | "now") => { const n = (v: Verdict) => scored.filter((r) => r[key] === v).length; return { first: n("first"), wrong: n("wrong"), invented: n("invented"), close: n("close"), missed: n("missed"), refused: n("refused"), unread: n("unread") }; };
  const times = rows.flatMap((r) => (r.seconds === undefined ? [] : [r.seconds])).sort((a, b) => a - b), half = times.length >> 1;
  return {
    told: rows.filter((r) => r.want !== null).length, never: rows.filter((r) => r.want === null).length, old: tally("old"), word: tally("word"), now: tally("now"),
    time: times.length ? { n: times.length, fastest: times[0], middle: times.length % 2 ? times[half] : (times[half - 1] + times[half]) / 2, slowest: times[times.length - 1] } : null,
    rows: scored.sort((a, b) => BAD.indexOf(a.now) - BAD.indexOf(b.now) || BAD.indexOf(a.old) - BAD.indexOf(b.old)),
  };
}
