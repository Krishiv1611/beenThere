import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";
import os from "node:os";
import path from "node:path";
import { score, type Asked } from "../src/lib/proof.ts";

const films = { M: [{ id: "pie", question: "How do you make your apple pie?", english: "Cold butter." }, { id: "sew", question: "Who taught you to sew?", english: "Mrs. Bell." }] };
const row = (asked: string, want: string | null, read: string, more: Partial<Asked> = {}): Asked => ({ mother: "M", asked, want, read, ...more });
describe("scoring saved questions", () => {
  it("scores what IRIS read, not what was asked", () => { const s = score([row("How do you make your apple pie?", "pie", "Who taught you to sew?")], films); expect(s.now.wrong).toBe(1); expect(s.old.wrong).toBe(1); });
  it("never counts silence or a refusal as a correct 'she never told you'", () => { const s = score([row("Did you swim?", null, ""), row("Can you ski?", null, "", { error: "refused: 422 x" }), row("Who taught you to sew?", "sew", " ")], films); expect(s.now).toMatchObject({ unread: 3, refused: 0, missed: 0 }); expect(s.old.unread).toBe(3); expect([s.told, s.never]).toEqual([1, 2]); });
  it("puts the misses first, and drops none", () => { const s = score([row("a", null, "Did you swim?"), row("b", "sew", "Who taught you to sew?"), row("c", null, "Who taught you to sew?"), row("d", "pie", "")], films); expect(s.rows.map((r) => r.asked)).toEqual(["c", "d", "b", "a"]); });
  it("takes the times from the rows only", () => { expect(score([row("a", null, "x")], films).time).toBeNull(); expect(score([4, 1, 9, 2].map((seconds, i) => row(`${i}`, null, "x", { seconds })), films).time).toEqual({ n: 4, fastest: 1, middle: 3, slowest: 9 }); });
});

describe("npm run iris-test, with a stand-in for Sign-Speak", () => {
  let server: Server, api = "", calls: string[] = [], mode: "ok" | "refuse" | "quota" = "ok";
  const dir = mkdtempSync(path.join(os.tmpdir(), "bt-iris-")), out = path.join(dir, "rows.json");
  beforeAll(async () => {
    server = createServer((q, r) => { q.resume().on("end", () => {
      calls.push(`${q.method} ${q.url}`); const send = (status: number, body: unknown) => { r.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body)); };
      if (q.url === "/film.mp4") return r.end("film");
      if (q.url === "/sign/generations") return send(200, { id: "g", status: "completed", output: { url: `${api}/film.mp4` } });
      if (mode === "quota") return send(429, { error: { code: "quota_exceeded" } });
      if (mode === "refuse") return send(422, { error: { code: "no_signer" } });
      send(200, { id: "r", status: "completed", text: "What was life on the farm like?" });
    }); });
    await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok)); api = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });
  afterAll(() => { server.close(); rmSync(dir, { recursive: true, force: true }); });
  const run = (args: string[], env: Record<string, string> = {}) => new Promise<{ code: number | null; text: string }>((ok) => { calls = []; let text = ""; const p = spawn(process.execPath, ["--import", "tsx", "scripts/iris-test.ts", "--out", out, ...args], { env: { ...process.env, SIGN_SPEAK_API_KEY: "test", SIGN_SPEAK_OFF: "", SIGN_SPEAK_API_BASE: api, DATA_DIR: dir, ...env } }); for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (text += d)); p.on("close", (code) => ok({ code, text })); });
  const rows = () => JSON.parse(readFileSync(out, "utf8")).rows as Asked[], asked = (s: string) => calls.filter((c) => c === `POST /sign/${s}`).length;

  it("asks nothing without a key, or with a wrong number", async () => { const [a, b, c] = [await run([], { SIGN_SPEAK_OFF: "yes" }), await run(["--first", "x"]), await run(["--score"])]; expect(a.code).toBe(1); expect(a.text).toContain("SIGN_SPEAK_API_KEY is missing"); expect(b.code).toBe(1); expect(c.text).toContain("NOT signed to IRIS yet"); expect(calls).toEqual([]); expect(existsSync(out)).toBe(false); }, 30_000);
  it("an empty account stops the run and is not published as IRIS's mistake", async () => { mode = "quota"; const r = await run(["--first", "2"]); expect(r.code).toBe(1); expect(r.text).toContain("quota_exceeded"); expect(existsSync(out)).toBe(false); }, 30_000);
  it("publishes a refusal, keeps the films, and pays for no question twice", async () => {
    mode = "refuse"; expect((await run(["--first", "1"])).code).toBe(0); expect(asked("generations")).toBe(0); expect(rows()).toMatchObject([{ read: "", error: "refused: 422 no_signer" }]);
    mode = "ok"; expect((await run(["--first", "3"])).code).toBe(0); expect(asked("translations")).toBe(2); expect(rows().map((r) => r.error ?? r.read)).toEqual(["refused: 422 no_signer", ...Array(2).fill("What was life on the farm like?")]); expect(rows()[1].seconds).toBeGreaterThanOrEqual(0);
    const again = await run(["--first", "3"]); expect(again.code).toBe(0); expect(calls).toEqual([]); expect(rows()).toHaveLength(3); expect(again.text).toContain("3 OF 60 HELD-OUT QUESTIONS");
  }, 30_000);
});
