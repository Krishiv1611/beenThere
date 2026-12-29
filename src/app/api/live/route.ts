import { assertMayCall, switches } from "@/lib/gate.ts";
import { findShown } from "@/lib/clips.ts";
import { handle, isJudge, json, limit, sameSite } from "@/lib/server.ts";
import { liveSecret } from "@/lib/signspeak.ts";

export const maxDuration = 30;
/** Hands out a one-use pass for a live line. Whoever holds it can send any video, so never before approval. */
export const POST = (req: Request) => handle(async () => {
  sameSite(req);
  const b = (await req.json().catch(() => ({}))) as { clipId?: string }, consent = req.headers.get("x-consent"), judge = isJudge(req.headers.get("x-judge"));
  if (b.clipId) {
    const f = await findShown(b.clipId);
    if (!f) return json({ error: "That clip is not available." }, 404);
    assertMayCall(switches(), { ...f, judge, consent, pass: true });
  } else assertMayCall(switches(), { camera: true, consent });
  await limit(req, "live", judge);
  const s = await liveSecret();
  return json({ secret: s.client_secret.value, iceServers: s.ice_servers });
});
