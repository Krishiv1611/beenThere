import { open } from "node:fs/promises";
import { findByToken, findShown, isUrl, mediaPath } from "@/lib/clips.ts";
import { outputShown, switches } from "@/lib/gate.ts";
import { handle, isJudge, json } from "@/lib/server.ts";

export const dynamic = "force-dynamic";
/** Serves a clip only while it is approved and not hidden, or to its own signer through their private link. */
export const GET = (req: Request, { params }: { params: Promise<{ id: string }> }) => handle(async () => {
  const { id } = await params, q = new URL(req.url).searchParams, token = q.get("t");
  const shown = token ? undefined : await findShown(id), clip = token ? (await findByToken(token))?.clips.find((c) => c.id === id) : shown?.clip;
  if (!clip || (shown?.person.notAPerson && !outputShown(switches(), isJudge(q.get("judge"))))) return json({ error: "That clip is not available." }, 404);
  const poster = q.has("poster"), src = poster ? clip.poster : clip.src;
  if (isUrl(src)) return new Response(null, { status: 302, headers: { Location: src, "Cache-Control": "no-store" } });
  const file = await open(mediaPath(src)).catch(() => null);
  if (!file) return json({ error: "That clip is not available." }, 404);
  try {
    const { size } = await file.stat();
    const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? "");
    let start = 0, end = size - 1;
    if (m && (m[1] || m[2])) {
      start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2])); if (m[1] && m[2]) end = Math.min(end, Number(m[2]));
      if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
    }
    const buf = Buffer.alloc(end - start + 1); await file.read(buf, 0, buf.length, start);
    return new Response(buf, { status: m ? 206 : 200, headers: {
      "Content-Type": poster ? "image/jpeg" : "video/mp4", "Content-Length": String(buf.length), "Accept-Ranges": "bytes", "Cache-Control": "no-store",
      ...(m ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}),
    } });
  } finally { await file.close(); }
});
