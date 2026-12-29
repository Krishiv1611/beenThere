import { randomBytes } from "node:crypto";
import { AGREEMENT, mayReadPeople, switches } from "./gate.ts";
import { dropFilms, newId, sha256 } from "./files.ts";
import { store } from "./store.ts";
import type { Agreement, Attempt, Claim, Film, Link, Meta, Pair, PairView, Reading, ReadView, Role, Sentence, Shown, Verdict, Words } from "./types.ts";

export const MAX_SENTENCES = 10, MAX_TRIES = 30;
const key = (id: string) => `pair:${id}`, gone = (id: string) => `gone:${id}`, linkKey = (hash: string) => `link:${hash}`;
const newToken = () => randomBytes(24).toString("base64url"), now = () => new Date().toISOString();

export async function createPair(senderName: string, learnerName: string) {
  const id = newId(), token = newToken(), hash = sha256(token);
  await store().hset(key(id), "meta", { id, at: now(), senderName, learnerName, senderHash: hash } satisfies Meta);
  await store().hset(key(id), "agreed:sender", { version: AGREEMENT, at: now() } satisfies Agreement);
  await store().set(linkKey(hash), { pairId: id, role: "sender" } satisfies Link);
  return { id, token };
}

export async function loadPair(id: string): Promise<Pair | null> {
  const h = await store().hall<unknown>(key(id)), meta = h.meta as Meta | undefined; if (!meta) return null;
  const all = <T,>(kind: string) => Object.fromEntries(Object.entries(h).filter(([k]) => k.startsWith(kind + ":")).map(([k, v]) => [k.slice(kind.length + 1), v as T]));
  return { meta, claim: h.claim as Claim | undefined, inviteHash: h.invite as string | undefined, agreed: all<Agreement>("agreed"), show: all<true>("show"), sentences: all<Sentence>("sentence"), words: all<Words>("words"), slower: all<Film>("slower"), tries: all<Attempt>("try"), shared: all<string>("shared"), readings: all<Reading>("reading"), verdicts: all<Verdict>("verdict") };
}
/** Looks up a private address. The pair must agree that this address is still good, so an old link can never open it. */
export async function openPair(token: string): Promise<{ pair: Pair; role: Link["role"] } | null> {
  if (token.length < 20 || token.length > 60) return null;
  const hash = sha256(token), link = await store().get<Link>(linkKey(hash)), pair = link && (await loadPair(link.pairId)); if (!link || !pair) return null;
  const good = link.role === "sender" ? pair.meta.senderHash : link.role === "learner" ? pair.claim?.hash : pair.inviteHash;
  return good === hash ? { pair, role: link.role } : null;
}

/** A new invitation. Everything the other person had before stops working at once. */
export async function invite(p: Pair): Promise<string> {
  const token = newToken(), hash = sha256(token), id = p.meta.id, old = [p.inviteHash, p.claim?.hash];
  await store().hdel(key(id), "claim"); await store().hset(key(id), "invite", hash); await store().set(linkKey(hash), { pairId: id, role: "invite" } satisfies Link);
  for (const h of old) if (h) await store().del(linkKey(h));
  return token;
}
/** Chat apps open links to preview them, so opening claims nothing. The button does, and only the first press wins. */
export async function claim(p: Pair): Promise<string | null> {
  const token = newToken(), hash = sha256(token), id = p.meta.id;
  if (!(await store().hsetnx(key(id), "claim", { hash, at: now() } satisfies Claim))) return null;
  await store().set(linkKey(hash), { pairId: id, role: "learner" } satisfies Link); await store().hset(key(id), "agreed:learner", { version: AGREEMENT, at: now() } satisfies Agreement);
  if (p.inviteHash) { await store().hdel(key(id), "invite"); await store().del(linkKey(p.inviteHash)); }
  return token;
}

/** Keeps a film that just arrived, unless the page was deleted meanwhile. */
export async function keep(p: Pair, field: string, value: unknown, film: Film): Promise<boolean> {
  await store().hset(key(p.meta.id), field, value);
  if (!(await store().get(gone(p.meta.id)))) return true;
  await store().del(key(p.meta.id)); await dropFilms([film]); return false;
}
export const put = (p: Pair, field: string, value: unknown) => store().hset(key(p.meta.id), field, value);
export const drop = (p: Pair, field: string) => store().hdel(key(p.meta.id), field);

export const triesOf = (p: Pair, sentenceId: string) => Object.entries(p.tries).filter(([, t]) => t.sentenceId === sentenceId).sort(([, a], [, b]) => a.film.at.localeCompare(b.film.at));
/** Out of sight first, then the files. If a file can't be deleted, the entry stays with us, so it can be run again. */
export async function dropTry(p: Pair, id: string) { await drop(p, `shared:${id}`); await dropFilms([p.tries[id].film]); for (const f of ["verdict", "reading", "try"]) await drop(p, `${f}:${id}`); }
export async function dropSentence(p: Pair, id: string) {
  await drop(p, `words:${id}`); for (const [t] of triesOf(p, id)) await dropTry(p, t);
  await dropFilms([p.sentences[id].film, ...(p.slower[id] ? [p.slower[id]] : [])]); for (const f of ["slower", "reading", "sentence"]) await drop(p, `${f}:${id}`);
}
/** Links first, so nobody sees anything from this moment. Can be run again. */
export async function deletePair(p: Pair) {
  const id = p.meta.id; await store().set(gone(id), now());
  for (const h of [p.inviteHash, p.claim?.hash]) if (h) await store().del(linkKey(h));
  await dropFilms([...Object.values(p.sentences).map((s) => s.film), ...Object.values(p.slower), ...Object.values(p.tries).map((t) => t.film)]);
  await store().del(key(id)); await store().del(linkKey(p.meta.senderHash));
}

const readView = (r?: Reading): ReadView | undefined => r && { at: r.at, text: r.text, model: r.model, state: r.failed ? "failed" : r.text === undefined ? "working" : "done" };
/** What this person may see. The learner sees only what was sent. The sender sees only tries that were sent, and IRIS's words only after deciding. */
export function viewFor(p: Pair, role: Role): PairView {
  const sender = role === "sender", s = switches();
  return {
    role, me: sender ? p.meta.senderName : p.meta.learnerName, other: sender ? p.meta.learnerName : p.meta.senderName, joined: !!p.claim, agreed: p.agreed[role]?.version === AGREEMENT, canRead: mayReadPeople(s),
    show: { me: !!p.show[role], other: !!p.show[sender ? "learner" : "sender"] },
    sentences: Object.entries(p.sentences).filter(([id]) => sender || p.words[id]).sort(([, a], [, b]) => a.film.at.localeCompare(b.film.at)).map(([id, x]) => ({
      id, at: x.film.at, seconds: x.film.seconds, english: p.words[id]?.english ?? "", meant: p.words[id]?.meant, sent: !!p.words[id], draft: sender ? readView(p.readings[id]) : undefined, slower: p.slower[id] && { id: p.slower[id].id, seconds: p.slower[id].seconds },
      tries: triesOf(p, id).filter(([t]) => !sender || p.shared[t]).map(([t, a]) => ({ id: t, n: a.n, at: a.film.at, seconds: a.film.seconds, sent: !!p.shared[t], verdict: p.verdicts[t]?.value, reading: s.approved && (!sender || p.verdicts[t]) ? readView(p.readings[t]) : undefined })),
    })),
  };
}
/** The film behind an id, only if this person's page shows it. */
export function filmFor(p: Pair, role: Role, id: string): Film | undefined {
  const v = viewFor(p, role).sentences;
  if (v.some((s) => s.id === id)) return p.sentences[id].film;
  if (v.some((s) => s.tries.some((t) => t.id === id))) return p.tries[id].film;
  return Object.entries(p.slower).find(([s, f]) => f.id === id && v.some((x) => x.id === s))?.[1];
}

/** The latest understood sentence of a pair, if both people said it may be public. */
export function toShown(p: Pair | null, showOutput: boolean): Shown | null {
  if (!p || !p.show.sender || !p.show.learner) return null;
  const done = Object.entries(p.verdicts).filter(([t, v]) => v.value === "understood" && p.shared[t] && p.tries[t] && p.words[p.tries[t].sentenceId]).sort(([, a], [, b]) => b.at.localeCompare(a.at))[0]; if (!done) return null;
  const last = p.tries[done[0]], id = last.sentenceId, sent = triesOf(p, id).filter(([t, a]) => p.shared[t] && a.film.at <= last.film.at), one = (t: string) => ({ id: t, read: showOutput ? p.readings[t]?.text : undefined });
  return { pairId: p.meta.id, sender: p.meta.senderName, learner: p.meta.learnerName, sentence: { id, english: p.words[id].english, meant: p.words[id].meant }, first: one(sent[0][0]), last: one(done[0]), tries: sent.length };
}
/** SHOW_PAIRS names the pairs. Both people's own yes is still needed, and either can take it back at any moment. */
export async function shownPairs(showOutput: boolean): Promise<Shown[]> {
  const ids = (process.env.SHOW_PAIRS ?? "").split(",").map((x) => x.trim()).filter(Boolean);
  return (await Promise.all(ids.map((id) => loadPair(id)))).flatMap((p) => toShown(p, showOutput) ?? []);
}
