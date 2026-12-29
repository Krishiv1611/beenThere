import { sampleFilms } from "@/lib/family-sample.ts";
import { serveFilm } from "@/lib/files.ts";
import { outputShown, switches } from "@/lib/gate.ts";
import { handle, isJudge, json } from "@/lib/server.ts";

export const dynamic = "force-dynamic";
/** The computer-generated film on the first page. Before Sign-Speak's approval only a judge sees it. */
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await params, s = outputShown(switches(), isJudge(new URL(req.url).searchParams.get("judge"))) ? (await sampleFilms()).find((x) => x.id === id) : undefined;
  return s ? serveFilm(req, s.film) : json({ error: "That film is not here." }, 404);
});
