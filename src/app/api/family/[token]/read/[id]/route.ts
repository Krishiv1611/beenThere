import { familyView, mayRead, openFamily, ownFilm, put } from "@/lib/family.ts";
import { handle, json } from "@/lib/server.ts";
import { getReading } from "@/lib/signspeak.ts";

export const dynamic = "force-dynamic";
/** Asks if IRIS is ready, and saves its words as they are. Only for the person whose film it is. */
export const GET = (_: Request, { params }: { params: Promise<{ token: string; id: string }> }) => handle(async () => {
  const { token, id } = await params, w = await openFamily(token), film = w && !w.invited ? ownFilm(w, id) : undefined, r = w?.f.readings[id];
  if (!w || !film || !r) return json({ error: "That reading is not here." }, 404);
  if (r.text === undefined && !r.failed && mayRead(w.f, film)) {
    const j = await getReading(r.jobId);
    if (j.status === "completed") await put(w.f, `reading:${id}`, { ...r, text: (j.text ?? "").trim(), model: j.model });
    else if (j.status === "failed" || j.status === "canceled") await put(w.f, `reading:${id}`, { ...r, failed: true });
  }
  const n = await openFamily(token); return n ? json({ view: await familyView(n) }) : json({ error: "This page was deleted." }, 404);
});
