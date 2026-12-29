import { createHash } from "node:crypto";
import { publishedFor } from "./published.ts";
import type { Clip, Library, Person, PublicClip, PublicLibrary, Recorded, Review } from "./types.ts";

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

/** The saved library with everything filmed in the app, oldest first. */
export function addRecorded(lib: Library, recorded: Recorded[]): Library {
  const all = recorded.filter((r) => lib.people.some((p) => p.id === r.clip.personId)).sort((a, b) => (a.clip.at ?? "").localeCompare(b.clip.at ?? "")), of = (kind: Clip["kind"]) => all.filter((r) => r.clip.kind === kind);
  return { ...lib, clips: [...lib.clips, ...all.map((r) => r.clip)],
    questions: [...lib.questions, ...of("question").map((r) => ({ id: r.clip.id, text: "", source: "real" as const, clipId: r.clip.id }))],
    answers: [...lib.answers, ...of("answer").flatMap((r) => (r.questionId ? { id: r.clip.id, questionId: r.questionId, clipId: r.clip.id } : []))],
    verdicts: of("verdict").flatMap((r) => (r.questionId && r.helped ? { clipId: r.clip.id, questionId: r.questionId, helped: r.helped } : [])) };
}

/** Everything a visitor may see. Anything unapproved or hidden is left out entirely. showOutput: may they see what Sign-Speak made? */
export function toPublic(lib: Library, reviews: Reviews, hidden: Hidden, readWay: (c: Clip, p: Person) => "live" | "file" | null, showOutput: boolean): PublicLibrary {
  const person = new Map(lib.people.filter((p) => p.notAPerson !== "placeholder" && (showOutput || p.notAPerson !== "generated")).map((p) => [p.id, p]));
  const clips = new Map(lib.clips.map((c) => [c.id, c]));
  const pub = (id?: string): PublicClip | undefined => {
    const c = id ? clips.get(id) : undefined;
    const p = c && person.get(c.personId);
    if (!c || !p || !canShow(c, p, reviews, hidden)) return undefined;
    const r = reviews[c.id];
    const d = c.kind === "question" && showOutput ? c.drafts.at(-1) : undefined;
    const way = c.kind === "question" ? readWay(c, p) : null;
    return {
      id: c.id, name: p.name, about: p.about, english: r.english, words: r.words || undefined, seconds: c.seconds, label: p.notAPerson === "generated" ? "generated" : undefined,
      iris: d && { text: d.text, at: d.at, model: d.model, was: r.irisWas },
      canReadLive: !!way, way: way ?? undefined,
    };
  };
  const by = (id: string) => clips.get(id)?.personId;
  const questions = lib.questions.flatMap((q) => {
    const clip = pub(q.clipId);
    // A person's own question disappears with their clip. Our twelve stay as text.
    if (q.source === "real" && !clip) return [];
    const given = lib.answers.filter((a) => a.questionId === q.id).flatMap((a) => pub(a.clipId) ?? []);
    const answers = given.filter((a, n) => !given.slice(n + 1).some((b) => by(b.id) === by(a.id))); // somebody who filmed it again is shown once, with the newest
    return [{ id: q.id, text: q.source === "real" ? clip!.english : q.text, source: q.source, clip, answers, published: q.source === "list" ? publishedFor(q.id) : [] }];
  });
  const real = [...new Set(questions.flatMap((q) => q.answers.map((a) => by(a.id)!)))].filter((id) => !person.get(id)!.notAPerson);
  // A real question from one person, answered by another. Each step is told only while its clip can be seen.
  const stories = questions.flatMap((q): NonNullable<PublicLibrary["journey"]>[] => {
    const hand = lib.journey?.questionId === q.id ? lib.journey : undefined, askedAt = hand?.askedAt || (q.clip && clips.get(q.clip.id)?.at); if (q.source !== "real" || !askedAt) return [];
    const answer = hand?.answeredAt ? q.answers[0] : q.answers.find((a) => clips.get(a.id)?.at && by(a.id) !== by(q.clip!.id));
    const said = lib.verdicts?.filter((v) => v.questionId === q.id && pub(v.clipId)).at(-1), verdict = answer && (pub(hand?.verdictClipId) ?? pub(said?.clipId)), own = verdict && verdict.id === hand?.verdictClipId;
    return [{ questionId: q.id, askedAt, sentAt: hand?.sentAt, ...(answer && { answer, answeredAt: hand?.answeredAt ?? clips.get(answer.id)!.at }), ...(verdict && { verdict, helped: own ? hand!.helped : said!.helped, helpedAt: own ? hand!.helpedAt : clips.get(verdict.id)!.at }) }];
  });
  const steps = (j: (typeof stories)[number]) => (j.questionId === lib.journey?.questionId ? 4 : 0) + (j.verdict ? 2 : j.answer ? 1 : 0); // ours by hand first, then the one that got furthest
  return {
    questions,
    asks: lib.clips.filter((c) => c.kind === "question" && !lib.questions.some((q) => q.clipId === c.id)).flatMap((c) => pub(c.id) ?? []),
    howto: pub(lib.clips.find((c) => c.kind === "howto")?.id),
    journey: stories.sort((a, b) => steps(b) - steps(a))[0] ?? null,
    people: real.length,
    allPaid: real.length > 0 && real.every((id) => person.get(id)!.paid),
  };
}
