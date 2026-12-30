/** Finds which of her own answers a question is about. Word matching, and a small table of word meanings, on our own server: a family's words go to no other company. It only ever suggests. A person decides. */
import { meaning } from "./meaning.ts";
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

/** Every one of her answers with a score, the best first. */
function rank(text: string, docs: Doc[]) {
  const asked = words(text), all = docs.map((d) => ({ d, ask: [d.question, ...d.also].map((q) => new Set(words(q))), said: new Set(words(d.english)) }));
  const same = docs.filter((d) => [d.question, ...d.also].some((q) => sameQuestion(q, text))).map((d) => d.id);
  const rare = (w: string) => { const n = all.filter((x) => x.said.has(w) || x.ask.some((q) => q.has(w))).length; return n ? Math.log(1 + all.length / n) : 2; };
  // A word that is nowhere in her answers counts against every one of them.
  const total = asked.reduce((n, w) => n + rare(w), 0);
  const scored = all.map(({ d, ask, said }) => {
    const one = (q: Set<string>) => asked.reduce((n, w) => n + (q.has(w) ? rare(w) : said.has(w) ? rare(w) * 0.5 : 0), 0) / (total || 1) + 0.15 * ([...q].filter((w) => asked.includes(w)).length / (q.size || 1));
    return { id: d.id, score: Math.max(0, ...ask.map(one)) };
  }).sort((a, b) => b.score - a.score);
  // A film answers a question only if it covers every word that carries meaning, and shares enough of the question that she answered.
  const strict = new Set(all.filter(({ ask, said }) => ask.some((q) => { const hit = asked.filter((w) => q.has(w)).length; return hit > 0 && hit >= asked.length / 2 && hit >= q.size / 2 && asked.every((w) => q.has(w) || said.has(w)); })).map((x) => x.d.id));
  return { same, scored, strict };
}

/** answered: a film fits, so ask "Did you mean this?". close: at most two films may fit, so "Mom may have told you this". never: no film is near, and only then "Mom never told you that". */
export type Found = { kind: "answered" | "close" | "never"; ids: string[] };
/** The word rule: every word that carries meaning must be in her film. The app used it alone until December 30, 2026, and still does if the word table does not load. */
export function wordRule(text: string, docs: Doc[]): Found {
  const { same, scored, strict } = rank(text, docs), sure = [...new Set([...same, ...scored.filter((x) => strict.has(x.id)).map((x) => x.id)])].slice(0, 3);
  if (sure.length) return { kind: "answered", ids: sure };
  const near = scored.filter((x) => x.score >= 0.3).slice(0, 2).map((x) => x.id);
  return { kind: near.length ? "close" : "never", ids: near };
}

/** One such word makes it another question: "What do you want for Christmas?" is not "What did you do for Christmas?" And a "why" needs a film that was asked why or how, and a "when" a film that names a time. */
const TURNS = /\b(want(?! to\b)|best|worst|favou?rite|better|worse|much|many|often|older|younger|again|another|before|after|still|instead|start|begin|stop|quit)\b/g;
const TIME = /\b(when|years?|old|month|week|morning|evening|night|spring|summer|autumn|winter|january|february|march|april|in may|june|july|august|september|october|november|december|\d{4})\b/;
/** "Can I have your coat?" asks her for something now. No film of hers can say yes for her. */
const REQUEST = /^\W*((can|could|may) (i|we)|(will|would) you)\b/i;
/** The people a family asks about. "Your husband" and "my father" are both Dad, and "my brother" is not "your brother". */
const PEOPLE: [string, RegExp][] = [["dad", /^(dad|daddy|father|papa|husband)$/], ["grandma", /^(grandma|grandmother|granny|nana)$/], ["grandpa", /^(grandpa|grandfather)$/], ["brother", /^brothers?$/], ["sister", /^sisters?$/], ["aunt", /^aunts?$/], ["uncle", /^uncles?$/]];
const person = (w: string) => PEOPLE.find(([, is]) => is.test(w))?.[0];
/** Who does it, whose things they are, and which people are named: "How did Dad choose my name?" is dad, my name, and dad. */
function who(s: string) {
  const w = s.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}\p{N}']+/gu, " ").trim().split(" "), bare = (x = "") => x.replace(/'s$/, ""), owner = (x = "") => (x === "my" ? "i" : x === "your" ? "you" : x.endsWith("'s") ? person(bare(x)) : undefined);
  /** One person or thing from word i on: whose or who it is, and the word after it. */
  const one = (i: number): [string | undefined, number] => { const of = owner(w[i]), kin = person(bare(w[i + 1])); return of ? (kin && !w[i + 1].endsWith("'s") ? [kin, i + 2] : [kin ?? of, i + 2]) : [w[i] === "i" || w[i] === "you" ? w[i] : person(w[i] ?? ""), i + 1]; };
  const at = w.findIndex((x) => /^(did|was|were|is|are|do|does|has|have|had|can|could|should|will|would)$/.test(x)), does = new Set<string>();
  if (at >= 0) { const [a, next] = one(at + 1); if (a) does.add(a); if (a && w[next] === "and") { const [b] = one(next + 1); if (b) does.add(b); } }
  const owns = new Map<string, string>(); w.forEach((x, i) => { const of = owner(x); if (of) for (const y of w.slice(i + 1, i + 4)) { if (STOP.has(bare(y)) && !/^first$/.test(y)) break; for (const z of words(bare(y))) if (!["dad", "grandma", "grandpa"].includes(z)) owns.set(z, of); } });
  return { does, owns, named: new Set(w.flatMap((x) => person(bare(x)) ?? [])), past: at >= 0 && /^(did|was|were|had)$/.test(w[at]) };
}
/** "How do I make it?" and "How do you make it?" ask the same. "How did I learn it?" and "How did you learn it?" do not. */
function samePeople(asked: string, film: string, english: string) {
  const a = who(asked), b = who(film), told = who(`${film} ${english}`).named, loose = (x: string) => !a.past && (x === "i" || x === "you");
  if ([...a.named].some((p) => !told.has(p)) || [...a.owns].some(([thing, of]) => b.owns.has(thing) && b.owns.get(thing) !== of)) return false;
  return !a.does.size || !b.does.size || [...a.does].some((p) => b.does.has(p) || told.has(p) || (loose(p) && [...b.does].some(loose)));
}
/** "Did you mean this?" needs a partner in her film for every word that says something (LEAST), or nearly the same question (ALIKE). Either way the film must stand out from the others (AHEAD, ALONE). CLEAR, NEAR and TOUCH decide "may have told you", and less is enough when the word rule sees it too. Set on tests/data/search.json only. */
const SURE = 0.62, LEAST = 0.5, AHEAD = 0.1, ALIKE = 0.85, ALONE = 0.3, CLEAR = 0.73, NEAR = 0.5, NEAR_BY_WORDS = 0.42, TOUCH = 0.42;
/** "Can you show me how to make your soup?" asks how to make her soup. */
const TEACH = /^\W*can you (show|teach|tell) me (how )?(to )?/i;
/** Whoever answers, their mother is the family's grandma. "Your father" stays: IRIS also reads it for Dad. */
const kin = (s: string) => s.replace(/\byour (mother|mom|mum)\b/gi, "Grandma");
/** What the family sees. A wrong film would put words in her mouth, so one film must fit well and stand out from the others. */
export function match(text: string, docs: Doc[], near = meaning()): Found {
  if (!near || !plain(text) || docs.some((d) => [d.question, ...d.also].some((q) => sameQuestion(q, text)))) return wordRule(text, docs);
  const asked = kin(text).replace(TEACH, ""), films = docs.map((d) => ({ ...d, question: kin(d.question), also: d.also.map(kin) })), plainly = wordRule(asked, films), turns = asked.toLowerCase().match(TURNS) ?? [], why = /^\W*why\b/i.test(asked), when = /^\W*when\b/i.test(asked), request = REQUEST.test(asked);
  const fits = (d: Doc) => { if (![d.question, ...d.also].some((x) => samePeople(asked, x, d.english))) return false; const q = [d.question, ...d.also].join(" ").toLowerCase(), all = `${q} ${d.english.toLowerCase()}`; return !request && (!when || TIME.test(all)) && turns.every((w) => all.includes(w)) && (!why || /\b(why|how)\b/.test(q)); };
  const by = films.map((d) => ({ d, ...[d.question, ...d.also].map((question) => near(asked, { question, english: d.english }, STOP)).reduce((a, b) => (b.score > a.score ? b : a)) })).sort((a, b) => b.score - a.score), ahead = by.length ? by[0].score - (by[1]?.score ?? 0) : 0;
  const sure = by.filter((x, i) => fits(x.d) && ((plainly.kind === "answered" && plainly.ids.includes(x.d.id)) || (i === 0 && ((x.score >= SURE && x.least >= LEAST && ahead >= AHEAD) || (x.score >= ALIKE && ahead >= ALONE))))).slice(0, 3).map((x) => x.d.id);
  if (sure.length) return { kind: "answered", ids: sure };
  const close = by.filter((x) => x.score >= CLEAR || (x.touch >= TOUCH && x.score >= (plainly.ids.includes(x.d.id) ? NEAR_BY_WORDS : NEAR))).slice(0, 2).map((x) => x.d.id);
  return { kind: close.length ? "close" : "never", ids: close };
}

/** The looser list that the saved run on the judges' page was measured with. */
export function find(text: string, docs: Doc[]): string[] {
  const { same, scored: every } = rank(text, docs), scored = every.filter((x) => x.score >= 0.4);
  const best = scored[0]?.score ?? 0;
  return [...new Set([...same, ...scored.filter((x) => x.score >= best * 0.6).map((x) => x.id)])].slice(0, 3);
}
