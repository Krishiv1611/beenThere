import { randomUUID } from "node:crypto";
import { clipBytes, findShown } from "@/lib/clips.ts";
import { assertMayCall, switches } from "@/lib/gate.ts";
import { handle, isJudge, json, limit, sameSite } from "@/lib/server.ts";
import { startReading } from "@/lib/signspeak.ts";

export const maxDuration = 30;
const MAX = 4_200_000; // The host refuses bigger requests.

/** The slower way, used when the live line is busy. The visitor's video passes through and is never written down. */
export const POST = (req: Request) => handle(async () => {
  sameSite(req);
  const id = new URL(req.url).searchParams.get("clip"), judge = isJudge(req.headers.get("x-judge"));
  if (id) {
    const f = await findShown(id);
    if (!f) return json({ error: "That clip is not available." }, 404);
    assertMayCall(switches(), { ...f, judge, consent: req.headers.get("x-consent") }); await limit(req, "file", judge);
    return json({ id: (await startReading(await clipBytes(f.clip), "video/mp4", randomUUID())).id });
  }
  assertMayCall(switches(), { camera: true, consent: req.headers.get("x-consent") });
  const mime = (req.headers.get("content-type") ?? "").split(";")[0];
  if (mime !== "video/webm" && mime !== "video/mp4") return json({ error: "That is not a video we can read." }, 415);
  if (Number(req.headers.get("content-length") ?? 0) > MAX) return json({ error: "That video is too long. Try a shorter question." }, 413);
  await limit(req, "file", judge);
  const video = new Uint8Array(await req.arrayBuffer());
  if (!video.length || video.length > MAX) return json({ error: "That video is empty or too long." }, 413);
  return json({ id: (await startReading(video, mime, randomUUID())).id });
});
