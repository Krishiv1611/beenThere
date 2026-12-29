import { randomBytes } from "node:crypto";
import { handle, json, limit, publicLibrary, publicSettings, sameSite } from "@/lib/server.ts";
import { store, StoreError } from "@/lib/store.ts";
import type { Waiting } from "@/lib/types.ts";

/** Saves a question only while a signer really is on duty. Otherwise nothing is kept. */
export const POST = (req: Request) => handle(async () => {
  sameSite(req);
  const lib = await publicLibrary(); if (lib.down) throw new StoreError("storage: down while passing a question on");
  if (!publicSettings(lib.people).duty) return json({ error: "Nobody is on duty, so this was not sent." }, 409);
  const b = (await req.json().catch(() => ({}))) as { text?: unknown };
  const text = typeof b.text === "string" ? b.text.trim().slice(0, 300) : "";
  if (text.length < 4) return json({ error: "Please write your question first." }, 400);
  await limit(req, "wait");
  const w: Waiting = { id: randomBytes(9).toString("base64url"), text, at: new Date().toISOString() };
  await store().hset("waiting", w.id, w);
  return json({ id: w.id });
});
