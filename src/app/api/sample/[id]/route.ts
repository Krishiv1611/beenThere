import { fileBytes, serveFilm } from "@/lib/files.ts";
import { GateError, mayReadSamples, outputShown, READ_CONSENT, switches } from "@/lib/gate.ts";
import { getSamples } from "@/lib/samples.ts";
import { handle, isJudge, json, limit, sameSite } from "@/lib/server.ts";
import { getReading, startReading } from "@/lib/signspeak.ts";
import { randomUUID } from "node:crypto";

export const dynamic = "force-dynamic";
export const maxDuration = 30;
type Ctx = { params: Promise<{ id: string }> };
const judge = (req: Request) => isJudge(new URL(req.url).searchParams.get("judge")), find = async (ctx: Ctx) => { const { id } = await ctx.params; return (await getSamples()).find((s) => s.id === id); };

export const GET = (req: Request, ctx: Ctx) => handle(async () => {
  const s = outputShown(switches(), judge(req)) ? await find(ctx) : undefined, job = new URL(req.url).searchParams.get("job");
  if (!s) return json({ error: "That film is not here." }, 404);
  if (!job) return serveFilm(req, s.film);
  if (!/^\w+$/.test(job)) return json({ error: "Unknown reading." }, 404);
  const j = await getReading(job); return json({ state: j.status === "completed" ? "done" : j.status === "failed" || j.status === "canceled" ? "failed" : "working", text: (j.text ?? "").trim(), model: j.model });
});
/** A fresh reading, so a judge can see that nothing is made up. Our server sends the film; the browser never gets a pass. */
export const POST = (req: Request, ctx: Ctx) => handle(async () => {
  sameSite(req); const j = judge(req); if (!mayReadSamples(switches(), j)) throw new GateError("IRIS is off here until Sign-Speak approves this app.");
  if (req.headers.get("x-consent") !== READ_CONSENT) throw new GateError("Please agree to Sign-Speak's terms first.");
  const s = await find(ctx); if (!s) return json({ error: "That film is not here." }, 404);
  await limit(req, "read", j); return json({ job: (await startReading(await fileBytes(s.film.src), "video/mp4", randomUUID())).id });
});
