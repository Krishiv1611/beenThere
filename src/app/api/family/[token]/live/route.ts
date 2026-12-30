import { openFamily } from "@/lib/family.ts";
import { GateError, mayReadPeople, READ_CONSENT, switches } from "@/lib/gate.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";
import { liveSecret } from "@/lib/signspeak.ts";

export const maxDuration = 30;
/** A pass for one live line. Whoever holds it can send any video, so nobody gets one before Sign-Speak's approval, not even a judge. */
export const POST = (req: Request, { params }: { params: Promise<{ token: string }> }) => handle(async () => {
  sameSite(req); const w = await openFamily((await params).token); if (!w || w.invited || w.person.role !== "family") return json({ error: "This link does not work any more." }, 404);
  if (!mayReadPeople(switches())) throw new GateError("IRIS is off until Sign-Speak approves this app."); if (req.headers.get("x-consent") !== READ_CONSENT) throw new GateError("Please agree before you sign to IRIS.");
  await limit(req, "read", !!w.f.meta.sample); const s = await liveSecret(); return json({ secret: s.client_secret.value, iceServers: s.ice_servers });
});
