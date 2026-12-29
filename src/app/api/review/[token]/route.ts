import { approvalHash, isApproved } from "@/lib/approval.ts";
import { findByToken } from "@/lib/clips.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";
import { getHidden, getReviews, store } from "@/lib/store.ts";
import type { Review } from "@/lib/types.ts";

type Ctx = { params: Promise<{ token: string }> };
export const dynamic = "force-dynamic";

async function view(token: string) {
  const f = await findByToken(token); if (!f) return null;
  const [reviews, hidden] = await Promise.all([getReviews(), getHidden()]);
  const asked = (clipId: string) => {
    const a = f.lib.answers.find((x) => x.clipId === clipId);
    return f.lib.questions.find((q) => q.id === a?.questionId)?.text ?? null;
  };
  // Which of our twelve a signed question is, so nobody has to guess from the picture.
  const listed = (clipId: string) => f.lib.questions.find((q) => q.source === "list" && [`list-${q.id}`, `list-${f.person.id}-${q.id}`].includes(clipId))?.text ?? null;
  return { name: f.person.name, about: f.person.about, hidden: !!hidden[f.person.id], clips: f.clips.map((c) => {
    const r = reviews[c.id], d = c.drafts.at(-1);
    return { id: c.id, kind: c.kind, asked: asked(c.id), listed: listed(c.id), consent: c.consent, review: r ?? null, approved: isApproved(c, r),
      // Their own English comes first. IRIS's reading is only shown after that, so it cannot lead them.
      draft: d && r?.english ? { text: d.text, at: d.at } : null, draftWaiting: !!d && !r?.english };
  }) };
}
export type ReviewView = NonNullable<Awaited<ReturnType<typeof view>>>;

export const GET = (_: Request, { params }: Ctx) => handle(async () => {
  const v = await view((await params).token);
  return v ? json(v) : json({ error: "This link does not work. Please ask us for a new one." }, 404);
});

export const POST = (req: Request, { params }: Ctx) => handle(async () => {
  sameSite(req); await limit(req, "review");
  const { token } = await params, f = await findByToken(token);
  if (!f) return json({ error: "This link does not work. Please ask us for a new one." }, 404);
  const b = (await req.json().catch(() => ({}))) as { action?: string; clipId?: string; english?: string; words?: string; irisWas?: Review["irisWas"] };
  if (b.action === "hide" || b.action === "show") {
    if (b.action === "hide") await store().hset("hidden", f.person.id, new Date().toISOString()); else await store().hdel("hidden", f.person.id);
    return json(await view(token));
  }
  const clip = f.clips.find((c) => c.id === b.clipId);
  if (!clip) return json({ error: "That clip is not yours to change." }, 404);
  const old = (await getReviews())[clip.id];
  const english = typeof b.english === "string" ? b.english.trim().slice(0, 1500) : old?.english ?? "";
  const words = clip.kind === "answer" && typeof b.words === "string" ? b.words.trim().slice(0, 3000) : old?.words;
  const irisWas = b.irisWas && ["same", "partly", "wrong"].includes(b.irisWas) ? b.irisWas : old?.irisWas;
  const next: Review = { english, words: words || undefined, irisWas };
  if (b.action === "approve") {
    if (!english) return json({ error: "Please write the English first." }, 400);
    next.hash = approvalHash(clip, english, words || undefined); next.at = new Date().toISOString();
  } else if (b.action === "refuse") next.refused = true;
  else if (b.action !== "save") return json({ error: "Unknown action." }, 400);
  await store().hset("reviews", clip.id, next);
  return json(await view(token));
});
