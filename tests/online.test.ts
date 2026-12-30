import { createServer, type RequestListener } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";

/** One small server that is both the storage and Sign-Speak. `answer` says what happens to the next calls. */
let answer: RequestListener, calls: string[] = []; const keys = new Map<string, Map<string, string>>(), counts = new Map<string, number>();
const srv = createServer((q, r) => { let b = ""; q.on("data", (d) => (b += d)); q.on("end", () => { calls.push(b || q.url!); (q as { body?: string }).body = b; answer(q, r); }); }); await new Promise<void>((ok) => srv.listen(0, "127.0.0.1", ok));
const at = `http://127.0.0.1:${(srv.address() as AddressInfo).port}`; Object.assign(process.env, { UPSTASH_REDIS_REST_URL: at, UPSTASH_REDIS_REST_TOKEN: "t", SIGN_SPEAK_API_BASE: at, SIGN_SPEAK_API_KEY: "k" });
afterAll(() => { srv.close(); srv.closeAllConnections(); });
const { store, StoreError } = await import("../src/lib/store.ts"), { getReading, SignSpeakError, startReading } = await import("../src/lib/signspeak.ts"), { limit, LimitError } = await import("../src/lib/server.ts");
const redis: RequestListener = (q, r) => {
  const [op, k, a, v] = JSON.parse((q as { body?: string }).body!) as string[], h = keys.get(k) ?? new Map<string, string>(); let result: unknown = "OK";
  if (op === "HSETNX") { result = h.has(a) ? 0 : 1; if (!h.has(a)) h.set(a, v); keys.set(k, h); } else if (op === "HGET") result = h.get(a) ?? null; else if (op === "INCRBY") { result = (counts.get(k) ?? 0) + Number(a); counts.set(k, result as number); } else if (op === "GET") result = null;
  r.end(JSON.stringify({ result }));
};
const say = (status: number, body: object, head = {}): RequestListener => (_, r) => { r.writeHead(status, head); r.end(JSON.stringify(body)); };
const first = (one: RequestListener, then: RequestListener) => { let n = 0; answer = (q, r) => (n++ ? then : one)(q, r); };
beforeEach(() => { calls = []; keys.clear(); counts.clear(); answer = redis; });

describe("online storage that stumbles", () => {
  it("one failure is not noticed, two are told", async () => {
    for (const bad of [say(500, { error: "ERR" }), ((q) => void q.socket.destroy()) as RequestListener]) { first(bad, redis); expect(await store().get("x")).toBeNull(); }
    calls = []; answer = say(503, { error: "ERR" }); await expect(store().get("x")).rejects.toThrow(StoreError); expect(calls).toHaveLength(2);
  });
  it("every route knows the failure as its own, although each route has its own copy of this file", async () => {
    store(); vi.resetModules(); const other = await import("../src/lib/store.ts"); expect(other.StoreError).not.toBe(StoreError);
    answer = say(503, { error: "ERR" }); await expect(other.store().get("x")).rejects.toThrow(other.StoreError);
  });
  it("does not ask again when the storage said no", async () => { answer = say(401, { error: "WRONGPASS" }); await expect(store().get("x")).rejects.toThrow("WRONGPASS"); expect(calls).toHaveLength(1); });
  it("whoever was first stays first when only the answer got lost, and nobody else is", async () => {
    first((q, r) => { redis(q, Object.assign(Object.create(r), { end: () => q.socket.destroy() })); }, redis);
    expect(await store().hsetnx("p", "claim", { hash: "a" })).toBe(true); expect(await store().hsetnx("p", "claim", { hash: "b" })).toBe(false); expect(keys.get("bt:p")!.get("claim")).toBe('{"hash":"a"}');
  });
});
describe("Sign-Speak in trouble", () => {
  const read = () => startReading(new Uint8Array([1]), "video/mp4", "key"), fails = async (p: Promise<unknown>) => p.then(() => null, (e) => e);
  it("tries a busy answer once more, but not empty credit or a used-up quota", async () => {
    first(say(429, { error: { code: "rate_limited" } }, { "Retry-After": "0" }), say(202, { id: "j" })); expect(await read()).toEqual({ id: "j" });
    for (const [status, code] of [[402, "insufficient_credits"], [429, "quota_exceeded"]] as const) { calls = []; answer = say(status, { error: { code } }); expect(await fails(read())).toMatchObject({ status, code }); expect(calls).toHaveLength(1); }
  });
  it("a closed line counts as Sign-Speak's failure, not as ours", async () => { answer = (q) => void q.socket.destroy(); expect(await fails(read())).toBeInstanceOf(SignSpeakError); expect(await fails(getReading("j"))).toBeInstanceOf(SignSpeakError); });
});
describe("limits", () => {
  const from = (ip: string) => new Request("http://x", { headers: { "x-forwarded-for": ip } }), many = async (n: number, f: (i: number) => Promise<void>) => { let ok = 0; for (let i = 0; i < n; i++) try { await f(i); ok++; } catch (e) { expect(e).toBeInstanceOf(LimitError); } return ok; };
  it("one office can open the sample family 240 times an hour, and no day closes that door", async () => { expect(await many(245, () => limit(from("1.1.1.1"), "start", true))).toBe(240); expect([...counts.keys()].filter((k) => /:\d+$/.test(k))).toEqual([]); }, 30_000);
  it("readings stop at 120 a day for judges, and visitors can't use them up", async () => { expect(await many(90, (i) => limit(from(`2.2.2.${i}`), "read"))).toBe(80); expect(await many(130, (i) => limit(from(`3.3.3.${i}`), "read", true))).toBe(120); await expect(limit(from("4.4.4.4"), "read")).rejects.toThrow("Please write it instead."); }, 30_000);
});
