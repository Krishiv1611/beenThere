import { mayReadPeople, switches } from "@/lib/gate.ts";
import { openPair, put, viewFor } from "@/lib/pairs.ts";
import { handle, json } from "@/lib/server.ts";
import { getReading } from "@/lib/signspeak.ts";

export const dynamic = "force-dynamic";
/** Asks if IRIS is ready, and saves its words as they are. Only for the person in the film. */
export const GET = (_: Request, { params }: { params: Promise<{ token: string; id: string }> }) => handle(async () => {
  const { token, id } = await params, f = await openPair(token), mine = f && (f.role === "sender" ? f.pair.sentences : f.role === "learner" ? f.pair.tries : {}), r = f?.pair.readings[id];
  if (!f || f.role === "invite" || !mine || !Object.hasOwn(mine, id) || !r) return json({ error: "That reading is not here." }, 404);
  if (r.text === undefined && !r.failed && mayReadPeople(switches())) {
    const j = await getReading(r.jobId);
    if (j.status === "completed") await put(f.pair, `reading:${id}`, { ...r, text: (j.text ?? "").trim(), model: j.model });
    else if (j.status === "failed" || j.status === "canceled") await put(f.pair, `reading:${id}`, { ...r, failed: true });
  }
  const n = await openPair(token); return n && n.role !== "invite" ? json(viewFor(n.pair, n.role)) : json({ error: "This page was deleted." }, 404);
});
