/** Finds which of her own answers a question is about. Plain word matching on our own server: a family's words go to no other company. It only ever suggests. A person decides. */
export type Doc = { id: string; question: string; /** Other ways the family asked, each confirmed by the person who asked. */ also: string[]; /** Her own checked English. */ english: string };

const STOP = new Set("a an and any are as ask at be been but by can could did do does for from get give go going had has have her him his how i if im in is it its just know like made make me first mom mum mommy mama mother my now of off ok on or our please really say should so some something tell than that the their them then there they thing think this to too us was we were what whats when where which who why will with would you your youre about am not dont doesnt didnt want need ever always hi hello hey".split(" "));
/** Everyday words for the same thing. The first one stands for the group. */
const SAME = ["dad daddy father papa husband", "meet met", "scared afraid fear frightened nervous worried", "cook recipe", "school class classroom teacher", "job work worked career", "child little kid young small childhood", "born birth", "marry married wedding marriage", "grandma grandmother granny nana", "grandpa grandfather", "sad cry cried unhappy", "happy glad joy", "name named", "picked pick choose chose chosen", "home house", "love loved", "sister sisters", "brother brothers", "money paid pay", "friend buddy", "sick ill hospital", "funny laugh joke", "saw see seen look looked"];
const stem = (w: string) => (w.length > 4 ? w.replace(/ies$/, "y").replace(/(ing|ers|er|ed|es|s)$/, "") : w.replace(/s$/, ""));
const GROUP = new Map(SAME.flatMap((line) => { const all = line.split(" "); return all.flatMap((w) => [[w, all[0]], [stem(w), all[0]]] as [string, string][]); }));
export const words = (s: string) => [...new Set(s.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").split(" ").filter((w) => w && !STOP.has(w)).map((w) => GROUP.get(w) ?? GROUP.get(stem(w)) ?? stem(w)))];

const plain = (s: string) => s.toLowerCase().replace(/['’]/g, "").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
/** The same question again, whatever the capitals and the full stop. */
export const sameQuestion = (a: string, b: string) => plain(a) === plain(b) && !!plain(a);

/** At most three of her answers, the best first. Empty means "not answered yet", and that is a good answer: a wrong film would put words in her mouth. */
export function find(text: string, docs: Doc[]): string[] {
  const asked = words(text), all = docs.map((d) => ({ d, ask: [d.question, ...d.also].map((q) => new Set(words(q))), said: new Set(words(d.english)) }));
  const same = docs.filter((d) => [d.question, ...d.also].some((q) => sameQuestion(q, text))).map((d) => d.id);
  const rare = (w: string) => { const n = all.filter((x) => x.said.has(w) || x.ask.some((q) => q.has(w))).length; return n ? Math.log(1 + all.length / n) : 2; };
  // A word that is nowhere in her answers counts against every one of them.
  const total = asked.reduce((n, w) => n + rare(w), 0);
  const scored = all.map(({ d, ask, said }) => {
    const one = (q: Set<string>) => asked.reduce((n, w) => n + (q.has(w) ? rare(w) : said.has(w) ? rare(w) * 0.5 : 0), 0) / (total || 1) + 0.15 * ([...q].filter((w) => asked.includes(w)).length / (q.size || 1));
    return { id: d.id, score: Math.max(0, ...ask.map(one)) };
  }).filter((x) => x.score >= 0.4).sort((a, b) => b.score - a.score);
  const best = scored[0]?.score ?? 0;
  return [...new Set([...same, ...scored.filter((x) => x.score >= best * 0.6).map((x) => x.id)])].slice(0, 3);
}
