import { afterAll, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
process.env.DATA_DIR = mkdtempSync(path.join(os.tmpdir(), "bt-core-"));
const { claim, createPair, deletePair, invite, keep, loadPair, openPair, put, toShown, viewFor, filmFor } = await import("../src/lib/pairs.ts");
const { mayReadPeople, mayReadSamples, outputShown, switches } = await import("../src/lib/gate.ts");
const { countTries, missesFirst } = await import("../src/lib/proof.ts");
const { inDanger } = await import("../src/lib/danger.ts");
const { limit, LimitError, isJudge } = await import("../src/lib/server.ts");
afterAll(() => rmSync(process.env.DATA_DIR!, { recursive: true, force: true }));
const film = (id: string, at = "2026-12-30T10:00:00Z") => ({ id, src: `${id}.mp4`, poster: `${id}.jpg`, sha: id, seconds: 2, at });
async function full() {
  const { id, token } = await createPair("Ana", "Ravi"), inv = await invite((await loadPair(id))!), learner = (await claim((await loadPair(id))!))!, p = (await loadPair(id))!;
  await put(p, "sentence:s1", { film: film("s1") }); await put(p, "words:s1", { english: "I am proud of you.", meant: "proud", sentAt: "x" }); await put(p, "sentence:s2", { film: film("s2") });
  await put(p, "try:t1", { sentenceId: "s1", film: film("t1", "2026-12-30T11:00:00Z"), n: 1 }); await put(p, "try:t2", { sentenceId: "s1", film: film("t2", "2026-12-30T12:00:00Z"), n: 2 });
  await put(p, "reading:t1", { jobId: "j1", text: "I am bread.", model: "m", at: "x" }); await put(p, "shared:t1", "x");
  return { id, token, inv, learner, get: async () => (await loadPair(id))! };
}
describe("links", () => {
  it("only the first press opens an invitation, even when two come at once", async () => { const { id } = await createPair("A", "B"); await invite((await loadPair(id))!); const p = (await loadPair(id))!; const won = await Promise.all([claim(p), claim(p)]); expect(won.filter(Boolean)).toHaveLength(1); });
  it("a used invitation and a replaced link open nothing", async () => { const f = await full(); expect(await openPair(f.inv)).toBeNull(); expect((await openPair(f.learner))?.role).toBe("learner"); await invite(await f.get()); expect(await openPair(f.learner)).toBeNull(); expect((await openPair(f.token))?.role).toBe("sender"); });
  it("no private address is ever stored", async () => { const f = await full(), raw = readFileSync(path.join(process.env.DATA_DIR!, "state.json"), "utf8"); for (const t of [f.token, f.inv, f.learner]) expect(raw).not.toContain(t); });
  it("a deleted pair is gone, and a film that arrives late is not kept", async () => { const f = await full(), p = await f.get(); await deletePair(p); expect(await openPair(f.token)).toBeNull(); expect(await keep(p, "try:late", { sentenceId: "s1", film: film("late"), n: 9 }, film("late"))).toBe(false); expect(await loadPair(f.id)).toBeNull(); });
});
describe("who sees what", () => {
  it("the learner sees only what was sent", async () => { const v = viewFor(await (await full()).get(), "learner"); expect(v.sentences.map((s) => s.id)).toEqual(["s1"]); expect(v.sentences[0].tries.map((t) => t.id)).toEqual(["t1", "t2"]); });
  it("the sender sees no unsent try and cannot fetch its film", async () => { const p = await (await full()).get(); expect(viewFor(p, "sender").sentences.find((s) => s.id === "s1")!.tries.map((t) => t.id)).toEqual(["t1"]); expect(filmFor(p, "sender", "t2")).toBeUndefined(); expect(filmFor(p, "learner", "s2")).toBeUndefined(); expect(filmFor(p, "learner", "s1")?.id).toBe("s1"); });
  it("the sender sees IRIS's words only after deciding, and a late reading keeps the verdict", async () => {
    process.env.SIGN_SPEAK_APPROVED = "yes"; const f = await full(), at = async () => viewFor(await f.get(), "sender").sentences.find((s) => s.id === "s1")!.tries[0]; expect((await at()).reading).toBeUndefined();
    await put(await f.get(), "verdict:t1", { value: "understood", at: "x" }); await put(await f.get(), "reading:t1", { jobId: "j1", text: "late", at: "x" }); expect(await at()).toMatchObject({ verdict: "understood", reading: { text: "late" } }); process.env.SIGN_SPEAK_APPROVED = "no"; expect((await at()).reading).toBeUndefined();
  });
  it("an exchange is public only with both yeses, and without IRIS's words before approval", async () => {
    const f = await full(); await put(await f.get(), "verdict:t1", { value: "understood", at: "x" }); await put(await f.get(), "show:sender", true); expect(toShown(await f.get(), true)).toBeNull(); await put(await f.get(), "show:learner", true);
    expect(toShown(await f.get(), true)).toMatchObject({ first: { id: "t1", read: "I am bread." }, tries: 1 }); expect(toShown(await f.get(), false)!.first.read).toBeUndefined(); expect(JSON.stringify(toShown(await f.get(), true))).not.toContain("t2");
  });
});
describe("the gate", () => {
  it("is closed unless told otherwise", () => { expect(switches({})).toEqual({ hasKey: false, approved: false, off: false }); expect(switches({ SIGN_SPEAK_APPROVED: "true" }).approved).toBe(false); });
  it("never lets a judges' code send people's own films", () => { const s = { hasKey: true, approved: false, off: false }; expect(mayReadPeople(s)).toBe(false); expect(mayReadSamples(s, true)).toBe(true); expect(mayReadSamples(s, false)).toBe(false); expect(outputShown(s, false)).toBe(false); });
  it("the off switch stops all", () => { const s = { hasKey: true, approved: true, off: true }; expect(mayReadPeople(s) || mayReadSamples(s, true)).toBe(false); });
  it("a short judges' code is no code", () => { process.env.JUDGE_CODE = "short"; expect(isJudge("short")).toBe(false); process.env.JUDGE_CODE = "long-enough-1"; expect(isJudge("long-enough-1")).toBe(true); expect(isJudge("x")).toBe(false); });
  it("the 81st reading of a day is refused, a judge's is not", async () => { const req = (n: number) => new Request("http://x", { headers: { "x-forwarded-for": `10.0.0.${n}` } }); for (let i = 0; i < 80; i++) await limit(req(i), "read"); await expect(limit(req(200), "read")).rejects.toThrow(LimitError); await limit(req(200), "read", true); });
});
describe("numbers and words", () => {
  const r = (who: string, t: number, sameMeaning: boolean | null, understood: boolean | null = null, wrongOnPurpose = false) => ({ who, sentence: "s", try: t, read: "x", sameMeaning, understood, wrongOnPurpose });
  it("counts come from the rows only", () => { const c = countTries([r("a", 1, false, true), r("a", 2, true, true), r("b", 1, false, false), r("b", 4, true), r("c", 1, true, null, true)]); expect(c).toEqual({ firstTry: { n: 0, of: 2 }, withinThree: { n: 1, of: 2 }, understood: { n: 2, of: 3 }, agree: { n: 2, of: 3 }, fooled: { n: 1, of: 1 } }); });
  it("misses come first", () => { expect(missesFirst([r("a", 1, true), r("b", 1, false)])[0].who).toBe("b"); });
  it("danger comes first, but 'my boss hurt me' is not that", () => { expect(inDanger("I want to end my life")).toBe(true); expect(inDanger("My boss hurt me.")).toBe(false); });
  it("every long answer fits the form's 1,000 characters", () => { const a = [...readFileSync("SUBMISSION.md", "utf8").replace(/\r/g, "").matchAll(/<!-- answer -->\n([\s\S]*?)\n<!-- end -->/g)]; expect(a.length).toBeGreaterThan(3); for (const [, t] of a) expect(t.length).toBeLessThanOrEqual(1000); });
});
