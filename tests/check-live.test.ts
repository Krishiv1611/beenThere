import { afterAll, beforeAll, expect, it } from "vitest";
import { spawn } from "node:child_process";
import { createServer, type Server } from "node:http";
import type { AddressInfo } from "node:net";

/** A stand-in for the app online: its pages open, and a page for two people can be made and deleted. `broken` takes the pages away. */
let server: Server, at = "", broken = false, gone = false;
beforeAll(async () => {
  server = createServer((q, r) => { let b = ""; q.on("data", (d) => (b += d)).on("end", () => {
    const send = (status: number, body: unknown) => { r.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body)); }, action = b ? JSON.parse(b).action : "";
    if (!q.url!.startsWith("/api/pair")) return send(broken ? 500 : 200, "a page");
    if (q.url === "/api/pair") { gone = false; return send(200, { token: "t" }); }
    if (action === "invite") return send(200, { invite: "i" });
    if (action === "delete-all") { gone = true; return send(200, { deleted: true }); }
    send(gone ? 404 : 200, { role: "invite" });
  }); });
  await new Promise<void>((ok) => server.listen(0, "127.0.0.1", ok)); at = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
});
afterAll(() => { server.close(); server.closeAllConnections(); });
const run = () => new Promise<{ code: number | null; text: string }>((ok) => { let text = ""; const p = spawn(process.execPath, ["scripts/check-live.mjs", at]); for (const s of [p.stdout, p.stderr]) s.on("data", (d) => (text += d)); p.on("close", (code) => ok({ code, text })); });

it("npm run check:live ends with 0 when nothing is broken, and with 1 when something is", async () => {
  broken = false; const good = await run(); expect(good.text).toContain("Nothing broken"); expect(good.code).toBe(0);
  broken = true; const bad = await run(); expect(bad.text).toContain("6 BROKEN"); expect(bad.code).toBe(1);
}, 30_000);
