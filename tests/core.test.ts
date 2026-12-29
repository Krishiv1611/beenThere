import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import help from "../content/help.json";
import list from "../content/questions.json";
import { approvalHash, canShow, isApproved, toPublic } from "@/lib/approval.ts";
import { assertMayCall, cameraOn, CONSENT_VERSION, readWay, switches, weMayRead } from "@/lib/gate.ts";
import { INVENTED } from "@/lib/live.ts";
import { PUBLISHED } from "@/lib/published.ts";
import { checkResults, match, matchWords, type Candidate } from "@/lib/match.ts";
import type { Clip, Library, Person, Review } from "@/lib/types.ts";

const clip = (o: Partial<Clip> = {}): Clip => ({ id: "c1", personId: "p1", kind: "answer", src: "a.mp4", poster: "a.jpg", sha: "s1", seconds: 9, consent: "B", drafts: [], ...o });
const person: Person = { id: "p1", name: "Ana", about: "Deaf" };
const ok = (c: Clip, english = "Hello", words?: string): Review => ({ english, words, hash: approvalHash(c, english, words), at: "now" });

describe("approval", () => {
  const c = clip();
  it("needs the signer's yes", () => { expect(isApproved(c, undefined)).toBe(false); expect(isApproved(c, { english: "Hello" })).toBe(false); expect(isApproved(c, ok(c))).toBe(true); });
  it("ends when the English, the copied words or the clip changes", () => {
    expect(isApproved(c, { ...ok(c), english: "Hello!" })).toBe(false);
    expect(isApproved(c, { ...ok(c), words: "Dear office" })).toBe(false);
    expect(isApproved(clip({ sha: "s2" }), ok(c))).toBe(false);
  });
  it("ends when they refuse or are hidden", () => {
    expect(isApproved(c, { ...ok(c), refused: true })).toBe(false);
    expect(canShow(c, person, { c1: ok(c) }, { p1: "now" })).toBe(false);
  });
});

describe("what visitors get", () => {
  const q = clip({ id: "q1c", kind: "question", consent: "A", drafts: [{ text: "Where sit?", model: "m", at: "t", source: "file" }] }), a = clip();
  const lib: Library = { people: [{ ...person, tokenHash: "SECRET" }], clips: [q, a], journey: null,
    questions: [{ id: "lunch", text: "Lunch?", source: "list" }, { id: "real1", text: "raw", source: "real", clipId: "q1c" }], answers: [{ id: "a1", questionId: "lunch", clipId: "c1" }] };
  it("leaves out everything unapproved", () => {
    const p = toPublic(lib, {}, {}, () => "live");
    expect(p.questions).toHaveLength(1); expect(p.questions[0].answers).toEqual([]); expect(JSON.stringify(p)).not.toMatch(/Ana|raw|SECRET/);
  });
  it("shows approved clips and never the private link", () => {
    const p = toPublic(lib, { c1: ok(a), q1c: ok(q, "Where do I sit?") }, {}, () => "live");
    expect(p.questions[1].text).toBe("Where do I sit?"); expect(p.questions[0].answers[0].name).toBe("Ana"); expect(p.people).toBe(1); expect(JSON.stringify(p)).not.toContain("SECRET");
  });
  it("offers unattached signed questions to ask with, only once approved", () => {
    const free = clip({ id: "ask1", kind: "question", consent: "A" }), l = { ...lib, clips: [...lib.clips, free] };
    expect(toPublic(l, { q1c: ok(q) }, {}, () => "live").asks).toEqual([]); expect(toPublic(l, { q1c: ok(q), ask1: ok(free, "No interpreter came.") }, {}, () => "live").asks.map((c) => c.id)).toEqual(["ask1"]);
  });
  it("hiding a signer removes them everywhere", () => {
    expect(JSON.stringify(toPublic(lib, { c1: ok(a), q1c: ok(q) }, { p1: "now" }, () => "live"))).not.toContain("Ana");
  });
  it("old drawn samples are never shown", () => {
    const p = toPublic({ ...lib, people: [{ ...person, notAPerson: "placeholder" }] }, { c1: ok(a) }, {}, () => null);
    expect(p.people).toBe(0); expect(p.questions[0].answers).toEqual([]);
  });
  it("says paid only when everyone shown was paid", () => { const show = (paid?: boolean) => toPublic({ ...lib, people: [{ ...person, paid }] }, { c1: ok(a) }, {}, () => null).allPaid; expect(show(true)).toBe(true); expect(show()).toBe(false); });
  it("help elsewhere is never one of our answers, clips or people", () => {
    const p = toPublic({ people: [], clips: [], answers: [], journey: null, questions: list.map((q) => ({ id: q.id, text: q.text, source: "list" as const })) }, {}, {}, () => null);
    expect(p.people).toBe(0); expect(p.questions.every((q) => !q.answers.length)).toBe(true); expect(p.questions.filter((q) => q.published.length).length).toBeGreaterThan(3); expect(p.questions.find((q) => q.id === "lunch")!.published).toEqual([]);
  });
  it("every link card is https, licensed, and says what it leaves out", () => { for (const p of PUBLISHED) { expect(p.url).toMatch(/^https:/); expect(p.licence).toBeTruthy(); for (const f of p.for) { expect(list.some((q) => q.id === f.question)).toBe(true); expect(f.covers && f.not).toBeTruthy(); } } });
});

describe("gate", () => {
  const on = { hasKey: true, approved: true, off: false }, wait = { ...on, approved: false };
  it("is closed unless told otherwise", () => { expect(switches({})).toEqual({ hasKey: false, approved: false, off: false }); expect(switches({ SIGN_SPEAK_APPROVED: "true" }).approved).toBe(false); });
  it("keeps cameras off without approval, a key or consent", () => {
    expect(cameraOn(wait)).toBe(false); expect(cameraOn({ ...on, hasKey: false })).toBe(false); expect(cameraOn({ ...on, off: true })).toBe(false);
    expect(() => assertMayCall(on, { camera: true })).toThrow(/agree/); expect(() => assertMayCall(wait, { camera: true, consent: CONSENT_VERSION })).toThrow(/approves/);
    expect(() => assertMayCall(on, { camera: true, consent: CONSENT_VERSION })).not.toThrow();
  });
  it("never sends a B clip, and no person's clip before approval", () => {
    expect(weMayRead(on, clip({ consent: "B" }), person)).toBe(false); expect(weMayRead(on, clip({ consent: "A" }), person)).toBe(true); expect(weMayRead(wait, clip({ consent: "A" }), person)).toBe(false);
  });
  it("allows generated clips while waiting, but the off switch stops all", () => {
    const g: Person = { ...person, notAPerson: "generated" };
    expect(weMayRead(wait, clip(), g)).toBe(true); expect(weMayRead({ ...on, off: true }, clip(), g)).toBe(false); expect(weMayRead(on, clip(), { ...person, notAPerson: "placeholder" })).toBe(false);
  });
});

describe("reading a stored clip", () => {
  const s = { hasKey: true, approved: false, off: false }, g: Person = { ...person, notAPerson: "generated" }, c = clip({ consent: "A" }), yes = { consent: CONSENT_VERSION };
  it("gives nobody a live pass before approval, not even judges", () => { expect(readWay(s, c, g)).toBe(null); expect(readWay(s, c, g, true)).toBe("file"); expect(() => assertMayCall(s, { clip: c, person: g, judge: true, pass: true, ...yes })).toThrow(); expect(() => assertMayCall(s, { clip: c, person: g, judge: true, ...yes })).not.toThrow(); });
  it("never reads a real person's clip before approval", () => { expect(readWay(s, c, person, true)).toBe(null); });
  it("needs agreement every time", () => { expect(() => assertMayCall({ ...s, approved: true }, { clip: c, person: g })).toThrow(/agree/); });
  it("goes live after approval, unless switched off", () => { expect(readWay({ ...s, approved: true }, c, person)).toBe("live"); expect(readWay({ ...s, approved: true, off: true }, c, g, true)).toBe(null); });
});

const cands: Candidate[] = list.map((q) => ({ id: q.id, text: q.text, words: q.words, answers: ["I wrote to the office two weeks early."] }));
describe("live reading", () => {
  it("ignores lines IRIS makes up before it has seen enough", () => { for (const t of ["Captioned by aslcaptions.com", "Thank you for watching this video."]) expect(INVENTED.test(t)).toBe(true); for (const t of ["Who do I email to get captions?", "How do I ask for an interpreter or captions?", "Thank you for helping me."]) expect(INVENTED.test(t)).toBe(false); });
});
describe("submission form", () => {
  it("keeps every long answer within the form's 1,000 characters", () => { const a = [...readFileSync("SUBMISSION.md", "utf8").replace(/\r/g, "").matchAll(/<!-- answer -->\n([\s\S]*?)\n<!-- end -->/g)].map((m) => m[1].length); expect(a).toHaveLength(4); for (const n of a) expect(n).toBeLessThanOrEqual(1000); });
});
describe("written help", () => {
  it("covers every question, over https only", () => { for (const id of [...list.map((q) => q.id), "anything"]) { const l = (help as Record<string, { url: string }[]>)[id]; expect(l?.length, id).toBeGreaterThan(0); for (const x of l) expect(x.url).toMatch(/^https:/); } });
});
describe("matching", () => {
  it("rejects made-up questions, quotes and fits", () => {
    const r = (question_id: string, fit: string, quote: string) => ({ results: [{ question_id, fit, quote }] });
    expect(checkResults(r("lunch", "direct", "at lunch"), cands)).toHaveLength(1);
    expect(checkResults(r("lunch", "direct", "eat with your boss"), cands)).toEqual([]); expect(checkResults(r("nope", "direct", "at lunch"), cands)).toEqual([]);
    expect(checkResults(r("lunch", "certain", "at lunch"), cands)).toEqual([]); expect(() => checkResults({}, cands)).toThrow();
    for (const q of ["lunch", "at", "do i"]) expect(checkResults(r("lunch", "direct", q), cands), q).toEqual([]);
  });
  it("says 'none' only when the search worked", async () => {
    expect((await match(["Do you like to cook?"], cands, async () => ({ results: [] }))).status).toBe("none");
    expect((await match(["zebra umbrella"], cands, async () => { throw new Error("down"); })).status).toBe("failed");
    expect((await match(["Where should I sit?"], cands, async () => { throw new Error("down"); }))).toMatchObject({ status: "found", by: "words", fallback: true });
  });
  it("always finds one of our own questions, word for word", async () => {
    for (const q of list) expect((await match([q.text], cands)).suggestions[0]).toEqual({ questionId: q.id, fit: "direct" });
  });
  it("uses both readings, so one bad reading can still be saved", () => {
    expect(matchWords(["Where is the zoo?", "Where should I sit in class?"], cands).suggestions.map((s) => s.questionId)).toContain("where-to-sit");
  });
  it("trusts the final reading over a half-finished one", () => { expect(matchWords(["My interpreter didn't come to class. What do I do?", "I am an interpreter."], cands).suggestions[0].questionId).toBe("no-show"); });
  it("puts the question that is mostly there first", () => { expect(matchWords(["Where should I sit in class?"], cands).suggestions[0].questionId).toBe("where-to-sit"); });
  it("finds nothing for things nobody covered", () => { for (const t of ["Do you like to cook?", "What is your favorite movie?", "Did you serve in the army?"]) expect(matchWords([t], cands).status).toBe("none"); });
});
