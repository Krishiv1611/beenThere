import { canKeep, dropFilms, isH264, saveFilm } from "@/lib/files.ts";
import { familyView, keepClip, MAX, openFamily } from "@/lib/family.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";
import type { Answer, Ask, SignBack } from "@/lib/types.ts";

export const maxDuration = 30;
const VIDEO = 3_800_000, POSTER = 200_000, ALL = 4_300_000; // The host refuses more than 4.5 MB for everything.

/** Takes one film: a question, an answer, or something signed back. Nothing here goes to Sign-Speak, and nobody else sees it before its owner sends it. */
export const POST = (req: Request, { params }: { params: Promise<{ token: string }> }) => handle(async () => {
  sameSite(req);
  const { token } = await params, w = await openFamily(token), no = (status: number, error: string) => json({ error }, status); if (!w || w.invited) return no(404, "This link does not work any more.");
  const { f, person } = w, teller = person.role === "teller", [kind, of = ""] = (new URL(req.url).searchParams.get("for") ?? "").split(":"), q = Object.hasOwn(f.asks, of) && f.asks[of].sent ? f.asks[of] : undefined;
  if (teller && kind === "answer" && of && !q) return no(404, "This question was taken back. Nobody got your film.");
  if (!(teller ? kind === "answer" && (!of || q) : kind === "ask" || (kind === "back" && Object.hasOwn(f.words, of)))) return no(403, "That film has no place here.");
  if (kind === "answer" && Object.keys(f.answers).length >= MAX.answers) return no(409, `This page holds ${MAX.answers} answers. Delete one first.`);
  if (kind === "ask" && Object.values(f.asks).filter((x) => x.by === w.id).length >= MAX.asks) return no(409, "That is a lot of questions. Delete one first.");
  if (kind === "back" && Object.keys(f.tries).length >= MAX.tries) return no(409, "This page is full of tries. Delete one first.");
  if (!canKeep()) return no(503, "Our video storage is not set up, so your film was not saved.");
  if (Number(req.headers.get("content-length") ?? 0) > ALL) return no(413, "That film is too big. Please film a shorter one.");
  await limit(req, "film");
  const form = await req.formData().catch(() => null), file = async (name: string, max: number) => { const x = form?.get(name); return x instanceof Blob && x.size > 0 && x.size <= max ? new Uint8Array(await x.arrayBuffer()) : null; };
  const video = await file("video", VIDEO), poster = await file("poster", POSTER), seconds = Number(form?.get("seconds"));
  if (!video || !poster) return no(413, "That film is empty or too big. Please film it again, a little shorter.");
  if (!isH264(video) || poster[0] !== 0xff || poster[1] !== 0xd8) return no(415, "We can't use this kind of video. Please film with Safari on an iPhone, or with Chrome.");
  if (!(seconds > 0 && seconds < 46)) return no(400, "That film has no length. Please film it again.");
  const film = await saveFilm(video, poster, seconds), question = String(form?.get("question") ?? "").trim().slice(0, 200);
  const value = kind === "answer" ? ({ film, question: q?.text ?? question, ...(q ? { ask: of, askedBy: f.people[q.by]?.name } : {}) } satisfies Answer) : kind === "ask" ? ({ by: w.id, text: "", at: film.at, film } satisfies Ask) : ({ answer: of, by: w.id, film } satisfies SignBack);
  const kept = await keepClip(f, `${kind === "back" ? "try" : kind}:${film.id}`, value, film).catch(async (e) => { await dropFilms([film]).catch(() => {}); throw e; });
  if (!kept) return no(404, "This page was deleted, so your film was not kept.");
  const n = await openFamily(token); return n ? json({ made: film.id, view: await familyView(n) }) : no(404, "This page was deleted.");
});
