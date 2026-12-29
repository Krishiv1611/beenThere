import { approvalHash } from "@/lib/approval.ts";
import { dropRecorded, findByToken, usedFor } from "@/lib/clips.ts";
import { SIGNER_AGREEMENT } from "@/lib/gate.ts";
import { signerView } from "@/lib/review.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";
import { getReviews, store } from "@/lib/store.ts";
import type { Agreement, Review } from "@/lib/types.ts";

type Ctx = { params: Promise<{ token: string }> };
export const dynamic = "force-dynamic";
const GONE = "This link does not work. Please ask us for a new one.";

export const GET = (_: Request, { params }: Ctx) => handle(async () => {
  const v = await signerView((await params).token);
  return v ? json(v) : json({ error: GONE }, 404);
});

export const POST = (req: Request, { params }: Ctx) => handle(async () => {
  sameSite(req); await limit(req, "review");
  const { token } = await params, f = await findByToken(token), who = f?.person.id;
  if (!f || !who) return json({ error: GONE }, 404);
  const b = (await req.json().catch(() => ({}))) as { action?: string; clipId?: string; sha?: string; english?: string; words?: string; irisWas?: Review["irisWas"]; demoVideo?: boolean };
  const done = async () => json(await signerView(token)), now = new Date().toISOString();
  if (b.action === "agree") { await store().hset("agreed", who, { version: SIGNER_AGREEMENT, at: now, demoVideo: b.demoVideo === true } satisfies Agreement); return done(); }
  if (b.action === "hide" || b.action === "show") { if (b.action === "hide") await store().hset("hidden", who, now); else await store().hdel("hidden", who); return done(); }
  const clip = f.clips.find((c) => c.id === b.clipId);
  if (!clip) return json({ error: "That clip is not yours to change, or it is gone. Please reload this page." }, 404);
  if (b.action === "delete") { if (!clip.at) return json({ error: "We loaded this clip for you. Ask us, and we will delete it." }, 400); await dropRecorded(clip); return done(); }
  const reviews = await getReviews(), old = reviews[clip.id];
  const english = typeof b.english === "string" ? b.english.trim().slice(0, 1500) : old?.english ?? "";
  const words = clip.kind === "answer" && typeof b.words === "string" ? b.words.trim().slice(0, 3000) : old?.words;
  const irisWas = b.irisWas && ["same", "partly", "wrong"].includes(b.irisWas) ? b.irisWas : old?.irisWas;
  const next: Review = { english, words: words || undefined, irisWas };
  if (b.action === "approve") {
    if (!english) return json({ error: "Please write the English first." }, 400);
    // They may only approve the clip that was in front of them.
    if (b.sha !== clip.sha) return json({ error: "This clip has changed since you opened this page. Please reload it and look again." }, 409);
    next.hash = approvalHash(clip, english, words || undefined); next.at = now;
  } else if (b.action === "refuse") next.refused = true;
  else if (b.action !== "save") return json({ error: "Unknown action." }, 400);
  await store().hset("reviews", clip.id, next);
  // The new take is public now, so the ones before it go.
  if (b.action === "approve" && clip.at && clip.kind !== "question") for (const c of f.clips) if (c.at && c.at < clip.at && c.kind === clip.kind && usedFor(f.lib, c.id) === usedFor(f.lib, clip.id)) await dropRecorded(c);
  return done();
});
