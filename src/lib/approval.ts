import { createHash } from "node:crypto";
import { publishedFor } from "./published.ts";
import type { Clip, Library, Person, PublicClip, PublicLibrary, Review } from "./types.ts";

export const sha256 = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex");

/** Ties an approval to this exact clip, English and copied words. */
export const approvalHash = (clip: Clip, english: string, words = "") => sha256(JSON.stringify([clip.sha, english, words]));

export function isApproved(clip: Clip, review: Review | undefined): review is Review {
  return !!review && !review.refused && !!review.english.trim() && review.hash === approvalHash(clip, review.english, review.words);
}

export type Reviews = Record<string, Review>;
export type Hidden = Record<string, string>;

/** The one place that decides whether anybody but the signer can see a clip. */
export function canShow(clip: Clip | undefined, person: Person | undefined, reviews: Reviews, hidden: Hidden): boolean {
  return !!clip && !!person && !hidden[person.id] && isApproved(clip, reviews[clip.id]);
}

/** Everything a visitor may see. Anything unapproved or hidden is left out entirely. */
export function toPublic(lib: Library, reviews: Reviews, hidden: Hidden, readWay: (c: Clip, p: Person) => "live" | "file" | null): PublicLibrary {
  const person = new Map(lib.people.filter((p) => p.notAPerson !== "placeholder").map((p) => [p.id, p]));
  const clips = new Map(lib.clips.map((c) => [c.id, c]));
  const pub = (id?: string): PublicClip | undefined => {
    const c = id ? clips.get(id) : undefined;
    const p = c && person.get(c.personId);
    if (!c || !p || !canShow(c, p, reviews, hidden)) return undefined;
    const r = reviews[c.id];
    const d = c.kind === "question" ? c.drafts.at(-1) : undefined;
    const way = c.kind === "question" ? readWay(c, p) : null;
    return {
      id: c.id, name: p.name, about: p.about, english: r.english, words: r.words || undefined, seconds: c.seconds, label: p.notAPerson === "generated" ? "generated" : undefined,
      iris: d && { text: d.text, at: d.at, model: d.model, was: r.irisWas },
      canReadLive: !!way, way: way ?? undefined,
    };
  };
  const questions = lib.questions.flatMap((q) => {
    const clip = pub(q.clipId);
    // A person's own question disappears with their clip. Our twelve stay as text.
    if (q.source === "real" && !clip) return [];
    const answers = lib.answers.filter((a) => a.questionId === q.id).flatMap((a) => pub(a.clipId) ?? []);
    return [{ id: q.id, text: q.source === "real" ? clip!.english : q.text, source: q.source, clip, answers, published: q.source === "list" ? publishedFor(q.id) : [] }];
  });
  const j = lib.journey && questions.some((q) => q.id === lib.journey!.questionId) ? lib.journey : null;
  const shown = new Set(lib.clips.filter((c) => c.kind === "answer" && canShow(c, person.get(c.personId), reviews, hidden)).map((c) => c.personId));
  const real = [...shown].filter((id) => !person.get(id)!.notAPerson);
  const { verdictClipId, ...rest } = j ?? ({} as NonNullable<typeof j>);
  return {
    questions,
    asks: lib.clips.filter((c) => c.kind === "question" && !lib.questions.some((q) => q.clipId === c.id)).flatMap((c) => pub(c.id) ?? []),
    howto: pub(lib.clips.find((c) => c.kind === "howto")?.id),
    journey: j ? { ...rest, verdict: pub(verdictClipId) } : null,
    people: real.length,
    allPaid: real.length > 0 && real.every((id) => person.get(id)!.paid),
  };
}
