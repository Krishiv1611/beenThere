import { AGREEMENT } from "@/lib/gate.ts";
import { createPair } from "@/lib/pairs.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";

const name = (x: unknown) => (typeof x === "string" ? x.trim().replace(/\s+/g, " ").slice(0, 40) : "");
/** Starts a private page for two people. Only the person who started it gets this address. */
export const POST = (req: Request) => handle(async () => {
  sameSite(req);
  const b = (await req.json().catch(() => ({}))) as { me?: string; other?: string; agreed?: string }, me = name(b.me), other = name(b.other);
  if (!me || !other) return json({ error: "Please write both names." }, 400);
  if (b.agreed !== AGREEMENT) return json({ error: "Please read and agree first." }, 403);
  await limit(req, "start");
  return json({ token: (await createPair(me, other)).token });
});
