import { GateError, outputShown, switches } from "@/lib/gate.ts";
import { handle, isJudge, json } from "@/lib/server.ts";
import { getReading } from "@/lib/signspeak.ts";

export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await params, s = switches();
  if (s.off || !s.hasKey) throw new GateError("Reading by IRIS is switched off right now.");
  if (!outputShown(s, isJudge(req.headers.get("x-judge")))) throw new GateError("Readings are not shown until Sign-Speak approves this app.");
  if (!/^slrtx_\w+$/.test(id)) return json({ error: "Unknown reading." }, 404);
  const j = await getReading(id);
  return json({ status: j.status === "completed" ? "done" : j.status === "failed" || j.status === "canceled" ? "failed" : "working", text: j.text ?? "", model: j.model });
});
