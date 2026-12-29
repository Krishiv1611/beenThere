import { serveFilm } from "@/lib/files.ts";
import { loadPair, shownPairs } from "@/lib/pairs.ts";
import { handle, json } from "@/lib/server.ts";

export const dynamic = "force-dynamic";
/** The three films of an exchange that both people allowed us to show, and no other film of theirs. */
export const GET = (req: Request, { params }: { params: Promise<{ pair: string; id: string }> }) => handle(async () => {
  const { pair, id } = await params, s = (await shownPairs(false)).find((x) => x.pairId === pair), p = s && [s.sentence.id, s.first.id, s.last.id].includes(id) ? await loadPair(pair) : null, film = p && (p.sentences[id]?.film ?? p.tries[id]?.film);
  return film ? serveFilm(req, film) : json({ error: "That film is not here." }, 404);
});
