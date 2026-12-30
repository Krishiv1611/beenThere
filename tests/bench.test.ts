import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import type { Found } from "../src/lib/search.ts";
import { count, outcome } from "../scripts/bench-count.ts";

const row = (want: string | null, kind: Found["kind"], ...ids: string[]) => ({ mother: "M", q: "?", want, got: { kind, ids } });
describe("the held-out test", () => {
  it("puts every question in exactly one place", () => {
    expect(outcome(row("a", "answered", "a", "b"))).toBe("first"); expect(outcome(row("a", "answered", "b", "a"))).toBe("wrong"); expect(outcome(row("a", "close", "b", "a"))).toBe("close");
    expect(outcome(row("a", "close", "b"))).toBe("missed"); expect(outcome(row("a", "never"))).toBe("missed");
    expect(outcome(row(null, "answered", "a"))).toBe("invented"); expect(outcome(row(null, "close", "a"))).toBe("refused"); expect(outcome(row(null, "never"))).toBe("refused");
  });
  it("counts a wrong film as wrong even when the right one stands below it, and says so", () => {
    expect(count([row("a", "answered", "b", "a"), row("a", "answered", "b"), row(null, "close", "a"), row(null, "never")])).toEqual({ first: 0, wrong: 2, close: 0, missed: 0, refused: 2, invented: 0, told: 2, never: 2, wrongButOffered: 1, refusedWithClose: 1 });
  });
  it("has 60 different questions to three mothers, none used before, and each names a film that is there", () => {
    const { mothers } = JSON.parse(readFileSync("tests/data/bench.json", "utf8")) as { mothers: { answers: { id: string }[]; questions: [string, string | null][] }[] }, { tuned, fresh } = JSON.parse(readFileSync("tests/data/search.json", "utf8")) as Record<string, [string, string | null][]>;
    const all = mothers.flatMap((m) => m.questions), used = new Set([...tuned, ...fresh].map(([q]) => q));
    expect(mothers.length).toBe(3); expect(new Set(all.map(([q]) => q)).size).toBe(60); expect(all.filter(([q]) => used.has(q))).toEqual([]);
    for (const m of mothers) for (const [, want] of m.questions) if (want !== null) expect(m.answers.map((a) => a.id)).toContain(want);
  });
  it("has 80 more questions, half of them never told, none used in another set, and each names a film that is there", () => {
    const read = (f: string) => readFileSync(`tests/data/${f}.json`, "utf8"), { mothers } = JSON.parse(read("bench-80")) as { mothers: { answers: { id: string }[]; questions: [string, string | null][] }[] }, all = mothers.flatMap((m) => m.questions), others = ["bench", "bench-40", "bench-40b", "search"].map(read).join();
    expect(new Set(all.map(([q]) => q)).size).toBe(80); expect(all.filter(([, want]) => want === null)).toHaveLength(40); expect(all.filter(([q]) => others.includes(JSON.stringify(q)))).toEqual([]);
    for (const m of mothers) for (const [, want] of m.questions) if (want !== null) expect(m.answers.map((a) => a.id)).toContain(want);
  });
});
