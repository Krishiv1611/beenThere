import { serveFilm } from "@/lib/files.ts";
import { filmFor, openPair } from "@/lib/pairs.ts";
import { handle, json } from "@/lib/server.ts";

export const dynamic = "force-dynamic";
/** Only films that this person's own page shows. */
export const GET = (req: Request, { params }: { params: Promise<{ token: string; id: string }> }) => handle(async () => {
  const { token, id } = await params, f = await openPair(token), film = f && f.role !== "invite" ? filmFor(f.pair, f.role, id) : undefined;
  return film ? serveFilm(req, film) : json({ error: "That film is not here." }, 404);
});
