import { assertMayCall, switches } from "@/lib/gate.ts";
import { findShown } from "@/lib/clips.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";
import { liveSecret } from "@/lib/signspeak.ts";

export const POST = (req: Request) => handle(async () => {
  sameSite(req);
  const b = (await req.json().catch(() => ({}))) as { clipId?: string; consent?: string };
  if (b.clipId) {
    const f = await findShown(b.clipId);
    if (!f) return json({ error: "That clip is not available." }, 404);
    assertMayCall(switches(), f);
  } else assertMayCall(switches(), { camera: true, consent: b.consent });
  await limit(req, "live");
  const s = await liveSecret();
  return json({ secret: s.client_secret.value, iceServers: s.ice_servers });
});
