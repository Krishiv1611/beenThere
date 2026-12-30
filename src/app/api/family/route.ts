import { after } from "next/server";
import { createFamily, createSample, dropOldCopies, FAMILY_AGREEMENT } from "@/lib/family.ts";
import { outputShown, switches } from "@/lib/gate.ts";
import { handle, isJudge, json, limit, sameSite } from "@/lib/server.ts";

export const maxDuration = 30;
const name = (x: unknown) => (typeof x === "string" ? x.trim().replace(/\s+/g, " ").slice(0, 40) : "");
/** Starts a family's private page, or a judge's own copy of the sample family. */
export const POST = (req: Request) => handle(async () => {
  sameSite(req);
  const b = (await req.json().catch(() => ({}))) as { teller?: string; me?: string; iAnswer?: boolean; agreed?: string; sample?: boolean; judge?: string };
  if (b.sample) {
    const judge = isJudge(b.judge); if (!outputShown(switches(), judge)) return json({ error: "The sample family opens with the judges' link." }, 403);
    await limit(req, "start", true); const s = await createSample();
    // Tidying up comes after the answer, and never stops a judge.
    after(() => dropOldCopies().catch((e: Error) => console.error("old copies:", e.message))); return s ? json(s) : json({ error: "The sample family is not here yet." }, 503);
  }
  const teller = name(b.teller), me = name(b.me);
  if (!teller || (!b.iAnswer && !me)) return json({ error: "Please write the names first." }, 400);
  if (b.agreed !== FAMILY_AGREEMENT) return json({ error: "Please read and agree first." }, 403);
  await limit(req, "start");
  const f = await createFamily(teller, b.iAnswer ? null : me); return json({ token: f.teller ?? f.family });
});
