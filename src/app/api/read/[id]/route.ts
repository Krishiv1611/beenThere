import { GateError, switches } from "@/lib/gate.ts";
import { handle, json } from "@/lib/server.ts";
import { getReading } from "@/lib/signspeak.ts";

export const GET = (_: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await params, s = switches();
  if (s.off || !s.hasKey) throw new GateError("Reading by IRIS is switched off right now.");
  if (!/^slrtx_\w+$/.test(id)) return json({ error: "Unknown reading." }, 404);
  const j = await getReading(id);
  return json({ status: j.status === "completed" ? "done" : j.status === "failed" || j.status === "canceled" ? "failed" : "working", text: j.text ?? "", model: j.model });
});
