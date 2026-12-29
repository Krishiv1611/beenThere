import { randomBytes } from "node:crypto";
import { sha256 } from "@/lib/approval.ts";
import { canKeep, deleteFiles, dropRecorded, findByToken, isH264, saveFile, tasksFor, usedFor } from "@/lib/clips.ts";
import { SIGNER_AGREEMENT } from "@/lib/gate.ts";
import { signerView } from "@/lib/review.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";
import { getAgreed, getHidden, getReviews, getWaiting, store } from "@/lib/store.ts";
import type { Clip, Recorded } from "@/lib/types.ts";

export const maxDuration = 30;
const VIDEO = 3_800_000, POSTER = 200_000, ALL = 4_300_000; // The host refuses more than 4.5 MB for everything.

/** Takes a clip that a signer filmed on their own private page. Nothing here ever goes to Sign-Speak. */
export const POST = (req: Request, { params }: { params: Promise<{ token: string }> }) => handle(async () => {
  sameSite(req);
  const { token } = await params, f = await findByToken(token), no = (status: number, error: string) => json({ error }, status);
  if (!f) return no(404, "This link does not work. Please ask us for a new one.");
  const [reviews, hidden, agreed, waiting] = await Promise.all([getReviews(), getHidden(), getAgreed(), getWaiting()]);
  if (agreed[f.person.id]?.version !== SIGNER_AGREEMENT) return no(403, "Please read and agree first.");
  const task = tasksFor(f.person, f.lib, reviews, hidden, waiting).find((t) => t.for === new URL(req.url).searchParams.get("for"));
  if (!task) return no(403, "We have not asked you for this clip.");
  if (!canKeep()) return no(503, "Our video storage is not set up, so your clip was not saved.");
  if (Number(req.headers.get("content-length") ?? 0) > ALL) return no(413, "That clip is too big. Please film a shorter one.");
  await limit(req, "record");
  const form = await req.formData().catch(() => null), file = async (name: string, max: number) => { const x = form?.get(name); return x instanceof Blob && x.size > 0 && x.size <= max ? new Uint8Array(await x.arrayBuffer()) : null; };
  const video = await file("video", VIDEO), poster = await file("poster", POSTER), seconds = Number(form?.get("seconds")), helped = String(form?.get("helped")), consent = String(form?.get("consent"));
  if (!video || !poster) return no(413, "That clip is empty or too big. Please film it again, a little shorter.");
  if (!isH264(video) || poster[0] !== 0xff || poster[1] !== 0xd8) return no(415, "We can't use this kind of video. Please film with Safari on an iPhone, or with Chrome.");
  if (!(seconds > 0 && seconds < 30)) return no(400, "That clip has no length. Please film it again.");
  if (task.kind === "question" && consent !== "A" && consent !== "B") return no(400, "Please choose A or B first.");
  if (task.kind === "verdict" && !["yes", "partly", "no"].includes(helped)) return no(400, "Please say if it helped first.");
  // Always a new name, so an old tab can never approve a clip it has not shown.
  const id = `film-${randomBytes(6).toString("hex")}`, src = await saveFile(video, id + ".mp4", "video/mp4"), files = [src];
  try {
    files.push(await saveFile(poster, id + ".jpg", "image/jpeg"));
    const clip: Clip = { id, personId: f.person.id, kind: task.kind, src, poster: files[1], sha: sha256(video), seconds: Math.round(seconds * 10) / 10, consent: task.kind === "question" && consent === "A" ? "A" : "B", drafts: [], at: new Date().toISOString() };
    await store().hset("recorded", id, { clip, questionId: task.questionId, helped: task.kind === "verdict" ? (helped as "yes") : undefined } satisfies Recorded);
  } catch (e) { await deleteFiles(files).catch(() => {}); throw e; }
  // An earlier take nobody approved is replaced. An approved one stays until this one is approved.
  const old = task.kind === "question" ? [] : f.clips.filter((c) => c.at && c.kind === task.kind && !reviews[c.id]?.hash && usedFor(f.lib, c.id) === task.questionId);
  for (const c of old) await dropRecorded(c);
  return json({ made: id, view: await signerView(token) });
});
