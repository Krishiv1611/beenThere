import { canKeep, dropFilms, isH264, saveFilm } from "@/lib/files.ts";
import { AGREEMENT } from "@/lib/gate.ts";
import { keep, MAX_SENTENCES, MAX_TRIES, openPair, triesOf, viewFor } from "@/lib/pairs.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";

export const maxDuration = 30;
const VIDEO = 3_800_000, POSTER = 200_000, ALL = 4_300_000; // The host refuses more than 4.5 MB for everything.

/** Takes one film. Nothing here goes to Sign-Speak, and nobody else sees it before its owner sends it. */
export const POST = (req: Request, { params }: { params: Promise<{ token: string }> }) => handle(async () => {
  sameSite(req);
  const f = await openPair((await params).token), no = (status: number, error: string) => json({ error }, status);
  if (!f || f.role === "invite") return no(404, "This link does not work any more.");
  const { pair: p, role } = f, [kind, of = ""] = (new URL(req.url).searchParams.get("for") ?? "").split(":"), sender = role === "sender";
  if (p.agreed[role]?.version !== AGREEMENT) return no(403, "Please read and agree first.");
  if (!(sender ? kind === "sentence" || (kind === "slower" && Object.hasOwn(p.words, of)) : kind === "try" && Object.hasOwn(p.words, of))) return no(403, "That film has no place here.");
  if (kind === "sentence" && Object.keys(p.sentences).length >= MAX_SENTENCES) return no(409, `This page holds ${MAX_SENTENCES} sentences. Delete one first.`);
  if (kind === "try" && Object.keys(p.tries).length >= MAX_TRIES) return no(409, `This page holds ${MAX_TRIES} tries. Delete one first.`);
  if (!canKeep()) return no(503, "Our video storage is not set up, so your film was not saved.");
  if (Number(req.headers.get("content-length") ?? 0) > ALL) return no(413, "That film is too big. Please film a shorter one.");
  await limit(req, "film");
  const form = await req.formData().catch(() => null), file = async (name: string, max: number) => { const x = form?.get(name); return x instanceof Blob && x.size > 0 && x.size <= max ? new Uint8Array(await x.arrayBuffer()) : null; };
  const video = await file("video", VIDEO), poster = await file("poster", POSTER), seconds = Number(form?.get("seconds"));
  if (!video || !poster) return no(413, "That film is empty or too big. Please film it again, a little shorter.");
  if (!isH264(video) || poster[0] !== 0xff || poster[1] !== 0xd8) return no(415, "We can't use this kind of video. Please film with Safari on an iPhone, or with Chrome.");
  if (!(seconds > 0 && seconds < 20)) return no(400, "That film has no length. Please film it again.");
  const film = await saveFilm(video, poster, seconds), old = kind === "slower" ? p.slower[of] : undefined;
  const kept = await (kind === "sentence" ? keep(p, `sentence:${film.id}`, { film }, film) : kind === "slower" ? keep(p, `slower:${of}`, film, film) : keep(p, `try:${film.id}`, { sentenceId: of, film, n: Math.max(0, ...triesOf(p, of).map(([, t]) => t.n)) + 1 }, film)).catch(async (e) => { await dropFilms([film]).catch(() => {}); throw e; });
  if (!kept) return no(404, "This page was deleted, so your film was not kept.");
  if (old) await dropFilms([old]);
  const n = await openPair((await params).token); return n && n.role !== "invite" ? json({ made: film.id, view: viewFor(n.pair, role) }) : no(404, "This page was deleted.");
});
