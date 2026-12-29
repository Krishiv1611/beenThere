import { familyFilm, openFamily } from "@/lib/family.ts";
import { serveFilm } from "@/lib/files.ts";
import { handle, json } from "@/lib/server.ts";

export const dynamic = "force-dynamic";
/** Only films that this person's own page shows. */
export const GET = (req: Request, { params }: { params: Promise<{ token: string; id: string }> }) => handle(async () => {
  const { token, id } = await params, w = await openFamily(token), film = w && !w.invited ? await familyFilm(w, id) : undefined;
  return film ? serveFilm(req, film) : json({ error: "That film is not here." }, 404);
});
