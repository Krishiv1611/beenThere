import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it, vi } from "vitest";
import help from "../content/help.json";
import list from "../content/questions.json";
import { addRecorded, approvalHash, canShow, isApproved, toPublic } from "@/lib/approval.ts";
import { isH264, tasksFor } from "@/lib/clips.ts";
import { assertMayCall, cameraOn, CONSENT_VERSION, outputShown, readWay, switches, weMayRead } from "@/lib/gate.ts";
import { followUp, NEEDS, noShow, request, START } from "@/lib/kit.ts";
import { INVENTED, readFileWay } from "@/lib/live.ts";
import { PUBLISHED } from "@/lib/published.ts";
import { checkResults, inDanger, match, matchWords, type Candidate } from "@/lib/match.ts";
import { isJudge, limit, publicLibrary, publicSettings } from "@/lib/server.ts";
import { SignSpeakError, getReading } from "@/lib/signspeak.ts";
import type { Clip, Library, Person, Recorded, Review } from "@/lib/types.ts";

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
    const p = toPublic(lib, {}, {}, () => "live", true);
    expect(p.questions).toHaveLength(1); expect(p.questions[0].answers).toEqual([]); expect(JSON.stringify(p)).not.toMatch(/Ana|raw|SECRET/);
  });
  it("shows approved clips and never the private link", () => {
    const p = toPublic(lib, { c1: ok(a), q1c: ok(q, "Where do I sit?") }, {}, () => "live", true);
    expect(p.questions[1].text).toBe("Where do I sit?"); expect(p.questions[0].answers[0].name).toBe("Ana"); expect(p.people).toBe(1); expect(JSON.stringify(p)).not.toContain("SECRET");
  });
  it("offers unattached signed questions to ask with, only once approved", () => {
    const free = clip({ id: "ask1", kind: "question", consent: "A" }), l = { ...lib, clips: [...lib.clips, free] };
    expect(toPublic(l, { q1c: ok(q) }, {}, () => "live", true).asks).toEqual([]); expect(toPublic(l, { q1c: ok(q), ask1: ok(free, "No interpreter came.") }, {}, () => "live", true).asks.map((c) => c.id)).toEqual(["ask1"]);
  });
  it("hiding a signer removes them everywhere", () => {
    expect(JSON.stringify(toPublic(lib, { c1: ok(a), q1c: ok(q) }, { p1: "now" }, () => "live", true))).not.toContain("Ana");
  });
  it("old drawn samples are never shown", () => {
    const p = toPublic({ ...lib, people: [{ ...person, notAPerson: "placeholder" }] }, { c1: ok(a) }, {}, () => null, true);
    expect(p.people).toBe(0); expect(p.questions[0].answers).toEqual([]);
  });
  it("says paid only when everyone shown was paid", () => { const show = (paid?: boolean) => toPublic({ ...lib, people: [{ ...person, paid }] }, { c1: ok(a) }, {}, () => null, true).allPaid; expect(show(true)).toBe(true); expect(show()).toBe(false); });
  it("help elsewhere is never one of our answers, clips or people", () => {
    const p = toPublic({ people: [], clips: [], answers: [], journey: null, questions: list.map((q) => ({ id: q.id, text: q.text, source: "list" as const })) }, {}, {}, () => null, true);
    expect(p.people).toBe(0); expect(p.questions.every((q) => !q.answers.length)).toBe(true); expect(p.questions.filter((q) => q.published.length).length).toBeGreaterThan(3); expect(p.questions.find((q) => q.id === "lunch")!.published).toEqual([]);
  });
  it("before approval a visitor gets no generated clip and no IRIS words, a judge does", () => {
    const g = clip({ id: "g1", personId: "gen", kind: "question", consent: "A", drafts: [{ text: "Lunch where?", model: "m", at: "t", source: "file" }] }), wait = { hasKey: true, approved: false, off: false };
    const l: Library = { ...lib, people: [...lib.people, { id: "gen", name: "Computer", about: "Not a person", notAPerson: "generated" }], clips: [...lib.clips, g, { ...g, id: "g2" }], questions: [{ ...lib.questions[0], clipId: "g1" }, lib.questions[1]] };
    const get = (judge: boolean, s = wait) => toPublic(l, { c1: ok(a), q1c: ok(q, "Where do I sit?"), g1: ok(g), g2: ok(g) }, {}, () => null, outputShown(s, judge));
    expect(JSON.stringify(get(false))).not.toMatch(/Computer|generated|Lunch where|Where sit|iris/); expect(get(false).questions).toHaveLength(2); expect(get(false).questions[1].clip?.name).toBe("Ana");
    for (const p of [get(true), get(false, { ...wait, approved: true })]) { expect(p.questions[0].clip?.label).toBe("generated"); expect(p.asks.map((c) => c.id)).toEqual(["g2"]); expect(p.questions[1].clip?.iris?.text).toBe("Where sit?"); }
  });
  it("'it helped' never shows without the approved clip, and 'answered' never without an answer", () => {
    const v = clip({ id: "v1", kind: "verdict" }), l: Library = { ...lib, clips: [...lib.clips, v], answers: [{ id: "a2", questionId: "real1", clipId: "c1" }], people: [...lib.people, { id: "p2", name: "Ben", about: "Deaf" }], journey: { questionId: "real1", askedAt: "1", answeredAt: "2", helped: "yes", helpedAt: "3", verdictClipId: "v1" } };
    const get = (r: Record<string, Review>) => toPublic(l, { q1c: ok(q, "Where?"), ...r }, {}, () => null, true).journey;
    expect(get({ c1: ok(a) })).toEqual({ questionId: "real1", askedAt: "1", answeredAt: "2", answer: expect.objectContaining({ id: "c1" }) }); expect(get({ c1: ok(a), v1: ok(v, "Yes!") })).toMatchObject({ helped: "yes", helpedAt: "3", verdict: { id: "v1" } }); expect(get({ v1: ok(v, "Yes!") })).toEqual({ questionId: "real1", askedAt: "1" });
  });
  it("every link card is https, licensed, and says what it leaves out", () => { for (const p of PUBLISHED) { expect(p.url).toMatch(/^https:/); expect(p.licence).toBeTruthy(); for (const f of p.for) { expect(list.some((q) => q.id === f.question)).toBe(true); expect(f.covers && f.not).toBeTruthy(); } } });
});

describe("filmed in the app", () => {
  const film = (id: string, personId: string, kind: Clip["kind"], at: string, o: Omit<Recorded, "clip"> = {}): Recorded => ({ clip: clip({ id, personId, kind, at, sha: id }), ...o });
  const saved: Library = { people: [{ ...person, invited: { answer: ["lunch", "q1", "w-9", "gone"] } }, { id: "p2", name: "Ben", about: "New at work", invited: { answer: [], ask: 2, verdict: true } }], clips: [], questions: [{ id: "lunch", text: "Lunch?", source: "list" }], answers: [], journey: null };
  const all = [film("v1", "p2", "verdict", "5", { questionId: "q1", helped: "partly" }), film("q1", "p2", "question", "1"), film("a1", "p1", "answer", "2", { questionId: "q1" }), film("a2", "p1", "answer", "4", { questionId: "lunch" }), film("a0", "p1", "answer", "3", { questionId: "lunch" }), film("aw", "p1", "answer", "6", { questionId: "w-9" }), film("x", "nobody", "answer", "7", { questionId: "lunch" })];
  const lib = addRecorded(saved, all), yes = Object.fromEntries(all.map((r) => [r.clip.id, ok(r.clip, `English of ${r.clip.id}`)])), show = (r: Record<string, Review>) => toPublic(lib, r, {}, () => null, false);
  it("a question, its answer and whether it helped become one story, each step only when its clip is approved", () => {
    expect(show(yes).journey).toMatchObject({ questionId: "q1", askedAt: "1", answeredAt: "2", answer: { id: "a1" }, helped: "partly", helpedAt: "5", verdict: { id: "v1" } });
    expect(show({ q1: yes.q1, v1: yes.v1 }).journey).toEqual({ questionId: "q1", askedAt: "1" }); expect(show({ a1: yes.a1 }).journey).toBe(null); expect(show(yes).questions.find((q) => q.id === "q1")?.text).toBe("English of q1");
  });
  it("one person is shown once for a question, with the newest approved take", () => { const at = (r: Record<string, Review>) => show(r).questions[0].answers.map((c) => c.id); expect(at(yes)).toEqual(["a2"]); expect(at({ a0: yes.a0 })).toEqual(["a0"]); });
  it("an answer to a passed-on question is not public, and its signer is not counted for it", () => { expect(JSON.stringify(show(yes))).not.toContain("English of aw"); expect(show({ aw: yes.aw }).people).toBe(0); expect(show({ a2: yes.a2 }).people).toBe(1); });
  it("a signer may film what they were asked for, and nothing else", () => {
    const does = (id: string, r: Record<string, Review>) => tasksFor(lib.people.find((p) => p.id === id)!, lib, r, {}, { 9: { id: "9", text: "Where can I park?", at: "0" } }).map((t) => `${t.for}:${t.text}`);
    expect(does("p1", yes)).toEqual(["lunch:Lunch?", "q1:English of q1", "w-9:Where can I park?"]); expect(does("p1", {})).toEqual(["lunch:Lunch?", "w-9:Where can I park?"]);
    expect(does("p2", yes)).toEqual(["ask:", "verdict:English of q1"]); expect(does("p2", { q1: yes.q1 })).toEqual(["ask:"]);
  });
  it("only H.264 in an MP4 is taken, whatever the file says it is", () => {
    const f = (...s: string[]) => new Uint8Array(Buffer.from(s.join("....")));
    expect(isH264(f("", "ftypisomavc1", "moov avc1 avcC", "data"))).toBe(true); expect(isH264(f("", "ftypisomavc1", "moov vp09 vpcC", "data"))).toBe(false); expect(isH264(f("", "webm", "avc1 avcC"))).toBe(false); expect(isH264(new Uint8Array())).toBe(false);
  });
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

describe("when something is down", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.useRealTimers(); });
  const from = (ip: string) => new Request("http://x/api/read", { headers: { "x-forwarded-for": ip } });
  it("the 81st reading of a day is refused, a judge's is not", async () => {
    for (let i = 1; i <= 80; i++) await limit(from(`10.0.0.${i}`), "file");
    await expect(limit(from("10.0.0.81"), "live")).resolves.toBeUndefined(); // each thing has its own count
    await expect(limit(from("10.0.0.82"), "file")).rejects.toThrow(/limit/); await expect(limit(from("10.0.0.83"), "file", true)).resolves.toBeUndefined();
  });
  it("nobody is on duty when nobody has recorded", () => {
    vi.stubEnv("SIGNER_ON_DUTY", "yes"); expect(publicSettings(0).duty).toBe(null); expect(publicSettings(1).duty).toBe("January 5"); vi.stubEnv("SIGNER_ON_DUTY", "no"); expect(publicSettings(1).duty).toBe(null);
  });
  const answers = (...list: [number, unknown, string?][]) => { const f = vi.fn(async () => { const [status, body, wait] = list.shift()!; return new Response(JSON.stringify(body), { status, headers: wait ? { "Retry-After": wait } : {} }); }); vi.stubGlobal("fetch", f); return f; };
  it("Sign-Speak gets one more try when it is busy, and waits as long as it asks", async () => {
    vi.useFakeTimers(); const f = answers([429, { error: { code: "busy" } }, "2"], [200, { id: "x", status: "completed" }]), got = getReading("x");
    await vi.advanceTimersByTimeAsync(1900); expect(f).toHaveBeenCalledTimes(1); await vi.advanceTimersByTimeAsync(200); expect((await got).status).toBe("completed"); expect(f).toHaveBeenCalledTimes(2);
  });
  it("but never a third, never after a plain no, and never a long wait", async () => {
    vi.useFakeTimers(); const no = async (...list: [number, unknown, string?][]) => { const f = answers(...list), got = expect(getReading("x")).rejects.toThrow(SignSpeakError); await vi.advanceTimersByTimeAsync(3100); await got; return f.mock.calls.length; };
    expect(await no([503, {}], [503, {}])).toBe(2); expect(await no([402, {}])).toBe(1); expect(await no([429, {}, "60"])).toBe(1);
  });
  it("five missed answers in a row do not lose a reading, six do", async () => {
    vi.useFakeTimers(); const run = async (misses: number) => { let n = 0; vi.stubGlobal("fetch", vi.fn(async (u: string) => { if (u.includes("?clip=")) return Response.json({ id: "slrtx_1" }); if (n++ < misses) throw new TypeError("network"); return Response.json({ status: "done", text: "Hi", model: "m" }); })); const got = readFileWay({ clipId: "c" }).then((r) => r.final, () => "lost"); await vi.advanceTimersByTimeAsync(30_000); return got; };
    expect(await run(5)).toBe("Hi"); expect(await run(6)).toBe("lost");
  });
});

const cands: Candidate[] = list.map((q) => ({ id: q.id, text: q.text, words: q.words, answers: ["I wrote to the office two weeks early."] }));
describe("live reading", () => {
  it("ignores lines IRIS makes up before it has seen enough", () => { for (const t of ["Captioned by aslcaptions.com", "Thank you for watching this video."]) expect(INVENTED.test(t)).toBe(true); for (const t of ["Who do I email to get captions?", "How do I ask for an interpreter or captions?", "Thank you for helping me."]) expect(INVENTED.test(t)).toBe(false); });
});
describe("somebody in danger", () => {
  it("is offered a person first, whatever the search finds", () => {
    for (const t of ["I want to end my life", "I am thinking about suicide", "I feel suicidal", "I will hurt myself", "I don\u2019t want to live", "I dont want to live anymore", "want to die"]) expect(inDanger([t]), t).toBe(true);
    expect(inDanger(["Where do I sit?", "I want to die"])).toBe(true);
    for (const t of ["my boss hurt me", "This class is killing me", "What do I do at lunch?", "Where do Deaf people live?"]) expect(inDanger([t]), t).toBe(false);
  });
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
    expect((await match(["They keep ignoring my captions request"], cands, async () => { throw new Error("down"); }))).toMatchObject({ status: "found", by: "words", fallback: true });
  });
  it("everyday questions reach the right place without AI", () => {
    const top = (t: string) => matchWords([t], cands).suggestions[0]?.questionId;
    expect(top("Meetings are hard")).toBe("group-talk");
    expect(top("ME DEAF WORK MEETING PEOPLE TALK LOST")).toBe("group-talk");
    expect(top("my boss talks too fast in meetings")).toBe("group-talk");
    expect(top("my boss refuses captions")).toBe("they-say-no");
    expect(top("Good at chess")).toBeUndefined();
    expect(top("What if there is an emergency at work?")).toBeUndefined();
  });
  it("no AI and no match is 'unsure', never 'none'", async () => { expect((await match(["zebra crossing"], cands)).status).toBe("unsure"); });
  it("an exact question never waits for the AI", async () => { let n = 0; const r = await match(["Where should I sit?"], cands, async () => { n++; return { results: [] }; }); expect([n, r.by]).toEqual([0, "exact"]); });
  it("only made-up results is a failure, not 'no answer'", async () => { expect((await match(["zebra"], cands, async () => ({ results: [{ question_id: "x", fit: "direct", quote: "a b" }] }))).status).toBe("failed"); });
  it("says why: the person's own words, or the words Claude found", async () => {
    expect(matchWords(["I eat lunch alone every day"], cands).suggestions[0].why).toBe("eat, lunch, alone");
    expect((await match(["eating by myself"], cands, async () => ({ results: [{ question_id: "lunch", fit: "direct", quote: "At  LUNCH" }] }))).suggestions).toEqual([{ questionId: "lunch", fit: "direct", why: "At LUNCH" }]);
  });
  it("writes why the AI failed to the log, never what the person asked", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    await match(["my secret zebra"], cands, async () => { throw new Error("overloaded"); });
    await match(["my secret zebra"], cands, async () => { throw new Error('Failed to parse structured output: SyntaxError: "my secret zebra" is not valid JSON'); });
    expect(log.mock.calls.flat()).toEqual(["matcher: overloaded", "matcher: unreadable answer"]); log.mockRestore();
  });
  it("always finds one of our own questions, word for word", async () => {
    for (const q of list) expect((await match([q.text], cands)).suggestions[0]).toEqual({ questionId: q.id, fit: "direct" });
  });
  it("uses both readings, so one bad reading can still be saved", () => {
    expect(matchWords(["Where is the zoo?", "Where should I sit in class?"], cands).suggestions.map((s) => s.questionId)).toContain("where-to-sit");
  });
  it("trusts the final reading over a half-finished one", () => { expect(matchWords(["My interpreter didn't come to class. What do I do?", "I am an interpreter."], cands).suggestions[0].questionId).toBe("no-show"); });
  it("puts the question that is mostly there first", () => { expect(matchWords(["Where should I sit in class?"], cands).suggestions[0].questionId).toBe("where-to-sit"); });
  it("finds nothing for things nobody covered", () => { for (const t of ["Do you like to cook?", "What is your favorite movie?", "Did you serve in the army?"]) expect(matchWords([t], cands).status).toBe("unsure"); });
});

describe("a request to fill in", () => {
  const sam = { ...START, what: "Biology 101", when: "Monday, January 11, 9 AM", where: "Room 204", long: "1 hour", by: "January 5", office: "Disability Services", askedOn: "December 29", name: "Sam" };
  it("asks for an interpreter", () => { expect(request(sam)).toEqual({ subject: "ASL interpreter for Biology 101", body: "Hello,\n\nI'm Deaf and use ASL. I need a qualified ASL interpreter for Biology 101.\n\nWhen: Monday, January 11, 9 AM\nWhere: Room 204\nHow long: 1 hour\n\nPlease confirm by January 5, and tell me who to contact if the interpreter doesn't arrive.\nPlease reply by email, not phone.\n\nThank you,\nSam" }); });
  it("asks again when nobody replied", () => { expect(followUp(sam).body).toBe("Hello,\n\nOn December 29 I asked for a qualified ASL interpreter for Biology 101 (Monday, January 11, 9 AM). I haven't had a reply.\n\nPlease confirm by January 5, so there is time to book.\n\nThank you,\nSam"); });
  it("has a card and an email for when nobody comes", () => {
    expect(noShow(sam)).toMatchObject({ card: "I'm Deaf. My ASL interpreter isn't here.\nPlease wait, and contact Disability Services.\nUntil they come, please type or turn on live captions.", body: "Hello,\n\nMy ASL interpreter hasn't arrived for Biology 101 (Monday, January 11, 9 AM, Room 204). Please send a replacement now. If you can't, tell me how I'll get everything I miss.\n\nThank you,\nSam" });
  });
  it("an empty field takes its whole line with it", () => {
    expect(request({ ...START, emailOnly: false }).body).toBe("Hello,\n\nI'm Deaf and use ASL. I need a qualified ASL interpreter.\n\nPlease confirm, and tell me who to contact if the interpreter doesn't arrive.\n\nThank you,");
    expect(request({ ...sam, where: "  " }).body).not.toMatch(/Where|\n\n\n/); expect(followUp(START).body).toMatch(/^Hello,\n\nI asked for a qualified ASL interpreter\. I haven't/); expect(noShow(START).card).toContain("\nPlease wait.\n"); expect(request({ ...sam, me: "" }).body).toMatch(/^Hello,\n\nI need a/);
  });
  it("captions are never called an interpreter", () => { const r = request({ ...sam, need: NEEDS[1] }); expect(r.subject).toBe("Live captions (CART) for Biology 101"); expect(r.body).not.toMatch(/interpreter/); });
});
