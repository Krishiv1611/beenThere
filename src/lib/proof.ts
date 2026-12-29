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
