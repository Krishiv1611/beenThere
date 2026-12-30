import { randomBytes } from "node:crypto";
import { mayReadPeople, mayReadSamples, outputShown, switches } from "./gate.ts";
import { CHILD, sampleFilms, SCRIPT, TELLER } from "./family-sample.ts";
import { dropFilms, newId, sha256 } from "./files.ts";
import { match, sameQuestion, type Doc } from "./search.ts";
import { store } from "./store.ts";
import type { Answer, AnswerView, Ask, AskView, BackView, Clip, Family, FamilyMeta, FamilyRole, FamilyView, Film, Person, Reading, ReadView, SampleFilm, SignBack, Verdict, Words } from "./types.ts";

/** What everybody on a family's page agrees to. Change this when its words change, and everybody is asked again. */
export const FAMILY_AGREEMENT = "family-2026-12-30";
export const MAX = { people: 12, answers: 60, asks: 40, tries: 60, also: 200 };
const key = (id: string) => `family:${id}`, gone = (id: string) => `gone:${id}`, linkKey = (hash: string) => `flink:${hash}`;
const newToken = () => randomBytes(24).toString("base64url"), now = () => new Date().toISOString();
type Link = { family: string; person: string };

export const put = (f: Family, field: string, value: unknown) => store().hset(key(f.meta.id), field, value);
export const drop = (f: Family, field: string) => store().hdel(key(f.meta.id), field);
/** A computer-generated film belongs to the sample family, and other judges are watching it. */
const dropOwn = (films: (Clip | undefined)[]) => dropFilms(films.filter((x): x is Clip => !!x && !x.made));

export async function loadFamily(id: string): Promise<Family | null> {
  const h = await store().hall<unknown>(key(id)), meta = h.meta as FamilyMeta | undefined; if (!meta) return null;
  const all = <T,>(kind: string) => Object.fromEntries(Object.entries(h).filter(([k]) => k.startsWith(kind + ":")).map(([k, v]) => [k.slice(kind.length + 1), v as T]));
  return { meta, people: all<Person>("person"), asks: all<Ask>("ask"), answers: all<Answer>("answer"), words: all<Words>("words"), also: all<string>("also"), tries: all<SignBack>("try"), shared: all<string>("shared"), verdicts: all<Verdict>("verdict"), readings: all<Reading>("reading") };
}
async function addPerson(family: string, name: string, role: FamilyRole, joined: boolean) {
  const id = newId(), token = newToken(), hash = sha256(token), at = now();
  await store().hset(key(family), `person:${id}`, { name, role, at, ...(joined ? { hash, agreed: FAMILY_AGREEMENT } : { invite: hash }) } satisfies Person);
  await store().set(linkKey(hash), { family, person: id } satisfies Link);
  return { id, token };
}
/** teller: what the family calls the one who answers. If somebody else starts the page, that person is only invited: nobody answers without agreeing. */
export async function createFamily(teller: string, me: string | null, sample = false) {
  const id = newId(); await store().hset(key(id), "meta", { id, at: now(), teller, ...(sample ? { sample: true as const } : {}) } satisfies FamilyMeta);
  const t = await addPerson(id, teller, "teller", !me);
  return { id, teller: me ? undefined : t.token, family: me ? (await addPerson(id, me, "family", true)).token : undefined };
}
/** Everything a judge needs to be both people: her answers, one question she has not answered, and ready signed questions. */
export async function createSample(): Promise<{ teller: string; family: string } | null> {
  const films = await sampleFilms(); if (SCRIPT.some((s) => !films.some((f) => f.kind === s.kind && f.question === s.question))) return null;
  const { id, teller } = await createFamily(TELLER, null, true); await store().hset(COPIES, id, now()); const f = (await loadFamily(id))!;
  await Promise.all(films.filter((x) => x.kind === "answer").flatMap((s) => { const a = newId(); return [put(f, `answer:${a}`, { film: s.film, question: s.question } satisfies Answer), put(f, `words:${a}`, { english: s.english, sentAt: s.film.at } satisfies Words)]; }));
  return { teller: teller!, family: (await addPerson(id, CHILD, "family", true)).token };
}

/** Every judge's copy, with the time it was opened. */
const COPIES = "sample-copies", KEEP = 2 * 24 * 3.6e6;
/** Deletes copies that are two days old, ten at a time, with any film a judge made there. The sample films are shared, and stay. A copy that can't be deleted now stays on the list. */
export async function dropOldCopies() {
  const old = Object.entries(await store().hall<string>(COPIES)).filter(([, at]) => Date.now() - Date.parse(at) > KEEP).slice(0, 10);
  for (const [id] of old) try { const f = await loadFamily(id); if (f?.meta.sample) await deleteFamily(f); await store().hdel(COPIES, id); } catch (e) { console.error("old copy not deleted:", e instanceof Error ? e.message : "unknown error"); }
}

export type Who = { f: Family; id: string; person: Person; invited: boolean };
/** Looks up a private address. The page must agree that this address is still good, so an old link opens nothing. */
export async function openFamily(token: string): Promise<Who | null> {
  if (token.length < 20 || token.length > 60) return null;
  const hash = sha256(token), link = await store().get<Link>(linkKey(hash)), f = link && (await loadFamily(link.family)), person = f?.people[link!.person];
  if (!f || !person || (person.hash !== hash && person.invite !== hash)) return null;
  return { f, id: link!.person, person, invited: person.hash !== hash };
}
/** A chat app opens links to preview them, so opening joins nobody. The button does, and only the first press wins. */
export async function join(w: Who): Promise<string | null> {
  if (!w.invited || !(await store().hsetnx(key(w.f.meta.id), `joined:${w.person.invite}`, `${now()} ${newId()}`))) return null;
  const token = newToken(), hash = sha256(token);
  await put(w.f, `person:${w.id}`, { name: w.person.name, role: w.person.role, at: w.person.at, hash, agreed: FAMILY_AGREEMENT } satisfies Person);
  await store().set(linkKey(hash), { family: w.f.meta.id, person: w.id } satisfies Link); await store().del(linkKey(w.person.invite!));
  return token;
}
export const invitePerson = async (f: Family, name: string) => (await addPerson(f.meta.id, name, "family", false)).token;
/** A new link for somebody. Their old one stops at once. */
export async function reinvite(f: Family, id: string) {
  const p = f.people[id], token = newToken(), hash = sha256(token); await put(f, `person:${id}`, { name: p.name, role: p.role, at: p.at, invite: hash } satisfies Person);
  await store().set(linkKey(hash), { family: f.meta.id, person: id } satisfies Link); for (const h of [p.hash, p.invite]) if (h) await store().del(linkKey(h));
  return token;
}

/** Keeps a film that just arrived, unless the page was deleted meanwhile. */
export async function keepClip(f: Family, field: string, value: unknown, film: Film): Promise<boolean> {
  await put(f, field, value); if (!(await store().get(gone(f.meta.id)))) return true;
  await store().del(key(f.meta.id)); await dropOwn([film]); return false;
}
/** Out of sight first, then the files. If a file can't be deleted, the entry stays with us, so it can be run again. */
export async function dropBack(f: Family, id: string) { await drop(f, `shared:${id}`); await dropOwn([f.tries[id].film]); for (const k of ["verdict", "reading", "try"]) await drop(f, `${k}:${id}`); }
export async function dropAsk(f: Family, id: string) { await dropOwn([f.asks[id].film]); await drop(f, `reading:${id}`); await drop(f, `ask:${id}`); }
export async function dropAnswer(f: Family, id: string) {
  await drop(f, `words:${id}`); for (const [t, x] of Object.entries(f.tries)) if (x.answer === id) await dropBack(f, t);
  await dropOwn([f.answers[id].film]); for (const k of Object.keys(f.also)) if (k.startsWith(id + ":")) await drop(f, `also:${k}`);
  for (const [q, x] of Object.entries(f.asks)) if (x.answer === id) await dropAsk(f, q);
  for (const k of ["reading", "answer"]) await drop(f, `${k}:${id}`);
}
/** Her film goes to the family, with or without English. The question keeps its own film until the person who asked has watched, so she can still take the answer back. */
export async function sendAnswer(f: Family, id: string, english = "") {
  await put(f, `words:${id}`, { english, sentAt: f.words[id]?.sentAt ?? now() } satisfies Words);
  const ask = f.answers[id].ask, q = ask ? f.asks[ask] : undefined; if (!q || q.answer) return;
  const { left: _, ...rest } = q; await put(f, `ask:${ask}`, { ...rest, answer: id } satisfies Ask);
}
/** Out of sight first. Then the question waits for her again, and her film stays with her alone. */
export async function takeBack(f: Family, id: string) {
  await drop(f, `words:${id}`);
  for (const [q, x] of Object.entries(f.asks)) if (x.answer === id) { const { answer: _, ...rest } = x; await put(f, `ask:${q}`, rest satisfies Ask); }
}
/** Not this one, and the way back from it. She never has to say why. */
export async function leaveAsk(f: Family, id: string, leave: boolean) { const { left: _, ...rest } = f.asks[id]; await put(f, `ask:${id}`, { ...rest, ...(leave ? { left: true as const } : {}) } satisfies Ask); }
/** Somebody leaves, or she takes them off the page. Their films go with them. */
export async function dropPerson(f: Family, id: string) {
  const p = f.people[id]; for (const h of [p.hash, p.invite]) if (h) await store().del(linkKey(h));
  for (const [t, x] of Object.entries(f.tries)) if (x.by === id) await dropBack(f, t); for (const [q, x] of Object.entries(f.asks)) if (x.by === id) await dropAsk(f, q);
  await drop(f, `person:${id}`);
}
/** Links first, so nobody sees anything from this moment. Can be run again. */
export async function deleteFamily(f: Family) {
  await store().set(gone(f.meta.id), now()); const people = Object.values(f.people), teller = people.find((p) => p.role === "teller");
  for (const p of people) if (p !== teller) for (const h of [p.hash, p.invite]) if (h) await store().del(linkKey(h));
  await dropOwn([...Object.values(f.answers), ...Object.values(f.asks), ...Object.values(f.tries)].map((x) => x.film));
  await store().del(key(f.meta.id)); for (const h of [teller?.hash, teller?.invite]) if (h) await store().del(linkKey(h));
}

/** A computer-generated film may be read for judges. A person's film only after Sign-Speak's written approval. */
export const mayRead = (f: Family, film?: Clip, s = switches()) => !!film && (film.made ? mayReadSamples(s, !!f.meta.sample) : mayReadPeople(s));
/** The film somebody made, if it is theirs to send to IRIS. */
export const ownFilm = (w: Who, id: string): Clip | undefined => w.person.role === "teller" ? w.f.answers[id]?.film : w.f.asks[id]?.by === w.id ? w.f.asks[id].film : w.f.tries[id]?.by === w.id ? w.f.tries[id].film : undefined;

/** Whose page may ask if IRIS is ready. Only she can send her film, but the family waits for the draft of a film that has no English yet. */
export const awaited = (w: Who, id: string): Clip | undefined => ownFilm(w, id) ?? (w.f.words[id]?.english === "" ? w.f.answers[id]?.film : undefined);

const shownIds = (f: Family) => Object.keys(f.answers).filter((id) => f.words[id]);
const docs = (f: Family): Doc[] => shownIds(f).map((id) => ({ id, question: f.answers[id].question, also: Object.entries(f.also).filter(([k]) => k.startsWith(id + ":")).map(([, t]) => t), english: f.words[id].english })).sort((a, b) => f.words[b.id].sentAt.localeCompare(f.words[a.id].sentAt));
/** Only answers she has shown can be found. The newest comes first when two fit equally well. */
export const search = (f: Family, text: string) => match(text, docs(f));
/** "Yes, that's what I meant": next time these words find her answer too. */
export async function learn(f: Family, id: string, text: string) {
  const d = docs(f).find((x) => x.id === id); if (!d || !text || Object.keys(f.also).length >= MAX.also || [d.question, ...d.also].some((q) => sameQuestion(q, text))) return;
  await put(f, `also:${id}:${newId()}`, text);
}

/** What IRIS read when a sample film was made. It is there at once, and also when IRIS is not. */
export const savedReading = (s: SampleFilm): Reading | undefined => (s.film.made && s.reading?.text ? { jobId: "", at: s.reading.at, model: s.reading.model, saved: { text: s.reading.text, at: s.reading.at } } : undefined);
const read = (f: Family, id: string, film?: Clip): ReadView | undefined => { const r = f.readings[id]; return r && outputShown(switches(), !!film?.made && !!f.meta.sample) ? { at: r.at, text: r.text, model: r.model, state: r.failed ? "failed" : r.text !== undefined ? "done" : r.jobId ? "working" : "saved", ...(r.failed && r.limit ? { limit: true as const } : {}), ...(film?.made && f.meta.sample && r.saved ? { saved: r.saved } : {}) } : undefined; };
const byTime = (a: { at: string }, b: { at: string }) => b.at.localeCompare(a.at);
/** What this person may see. The family sees only what she has shown. She sees only what was sent to her, and IRIS's words about a try only after deciding. */
export async function familyView(w: Who): Promise<FamilyView> {
  const { f, id: me, person } = w, teller = person.role === "teller", name = (id: string) => f.people[id]?.name ?? "Somebody";
  const answers = Object.entries(f.answers).filter(([id]) => teller || f.words[id]).map(([id, a]): AnswerView => ({
    id, question: a.question, askedBy: a.askedBy, english: f.words[id]?.english ?? "", englishBy: f.words[id]?.by, at: a.film.at, seconds: a.film.seconds, made: a.film.made, shown: !!f.words[id], canRead: teller && mayRead(f, a.film), /* The family gets IRIS's draft only while there is no English, and the page says that nobody checked it. */ draft: teller || !f.words[id]?.english ? read(f, id, a.film) : undefined,
    backs: Object.entries(f.tries).filter(([t, x]) => x.answer === id && (teller ? f.shared[t] : x.by === me)).map(([t, x]): BackView => ({ id: t, by: name(x.by), mine: x.by === me, at: x.film.at, made: x.film.made, sent: !!f.shared[t], canRead: !teller && mayRead(f, x.film), verdict: f.verdicts[t]?.value, reading: !teller || f.verdicts[t] ? read(f, t, x.film) : undefined })).sort(byTime),
  })).sort(byTime);
  const asks = Object.entries(f.asks).filter(([, q]) => (teller ? q.sent && !q.left && !q.answer : q.by === me)).map(([id, q]): AskView => ({ id, text: q.text, by: name(q.by), at: q.sent ?? q.at, film: !!q.film, made: q.film?.made, canRead: !teller && mayRead(f, q.film), draft: teller ? undefined : read(f, id, q.film), state: q.answer ? "answered" : q.left ? "left" : q.sent ? "waiting" : "draft", answer: q.answer })).sort(byTime);
  const ready = f.meta.sample ? (await sampleFilms()).filter((s) => s.kind === (teller ? "later" : "ask")).map((s) => ({ id: s.id, text: s.question })) : [];
  return { role: person.role, me: person.name, teller: f.meta.teller, tellerJoined: Object.values(f.people).some((p) => p.role === "teller" && p.hash), sample: !!f.meta.sample, canLive: mayReadPeople(switches()), answers, asks, ready,
    people: teller ? Object.entries(f.people).filter(([, p]) => p.role !== "teller").map(([id, p]) => ({ id, name: p.name, joined: !!p.hash })) : [] };
}
/** The film behind an id, only if this person's own page shows it. */
export async function familyFilm(w: Who, id: string): Promise<Clip | undefined> {
  const v = await familyView(w);
  if (v.answers.some((a) => a.id === id)) return w.f.answers[id].film;
  if (v.asks.some((q) => q.id === id)) return w.f.asks[id].film;
  if (v.answers.some((a) => a.backs.some((b) => b.id === id))) return w.f.tries[id].film;
  return v.ready.some((r) => r.id === id) ? (await sampleFilms()).find((s) => s.id === id)?.film : undefined;
}
