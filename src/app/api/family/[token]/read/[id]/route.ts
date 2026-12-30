import { awaited, familyView, mayRead, openFamily, put } from "@/lib/family.ts";
import { handle, json } from "@/lib/server.ts";
import { getReading } from "@/lib/signspeak.ts";

export const dynamic = "force-dynamic";
/** Asks if IRIS is ready, and saves its words as they are. For the person whose film it is, and for the family while her film has no English. */
export const GET = (_: Request, { params }: { params: Promise<{ token: string; id: string }> }) => handle(async () => {
  const { token, id } = await params, w = await openFamily(token), film = w && !w.invited ? awaited(w, id) : undefined, r = w?.f.readings[id];
  if (!w || !film || !r) return json({ error: "That reading is not here." }, 404);
  if (r.text === undefined && !r.failed && r.jobId) {
    // Nobody waits for ever: after a minute, or when IRIS was switched off meanwhile, the page says that it did not work.
    const late = Date.now() - Date.parse(r.at) > 60_000, j = mayRead(w.f, film) ? await getReading(r.jobId).catch((e) => { if (late) return null; throw e; }) : null;
    if (!j || (late && (j.status === "queued" || j.status === "in_progress"))) await put(w.f, `reading:${id}`, { ...r, failed: true });
    else if (j.status === "completed") await put(w.f, `reading:${id}`, { ...r, text: (j.text ?? "").trim(), model: j.model });
    else if (j.status === "failed" || j.status === "canceled") await put(w.f, `reading:${id}`, { ...r, failed: true });
  }
  const n = await openFamily(token); return n ? json({ view: await familyView(n) }) : json({ error: "This page was deleted." }, 404);
});
