/** Browser side of a live Sign-Speak session (WebRTC). Two readings come back: a quick one while signing and a final one. */
export type Reading = { quick: string; final: string; model?: string };
/** What this visitor has agreed to, and their judges' code if they came with one. Kept in this tab only. */
export const visitor = { judge: "", agreed: "" };
const who = () => ({ "x-consent": visitor.agreed, "x-judge": visitor.judge });
export const LIVE_MODEL = "iris.5.glance";
type Ev = { type: string; text?: string; error?: { code?: string } };

export type LiveSession = { start(): void; stop(): Promise<Reading>; close(): void; admitted: Promise<void> };

/** Lines IRIS sometimes makes up in a quick reading, before it has seen enough signing. They would mislead the search. */
export const INVENTED = /aslcaptions\.com|^\s*(captions?|captioned|subtitles?) by\b|^\s*thank you for watching/i;

const later = (ms: number, why: string) => new Promise<never>((_, no) => setTimeout(() => no(new Error(why)), ms));

export async function openLive(o: { video: MediaStreamTrack; secret: string; iceServers: RTCIceServer[]; onText?: (t: string) => void }): Promise<LiveSession> {
  const pc = new RTCPeerConnection({ iceServers: o.iceServers });
  const ch = pc.createDataChannel("sign-speak-events");
  let url = "", closed = false, quick = "", ok!: () => void, fail!: (e: Error) => void, done!: (r: Reading) => void, lost!: (e: Error) => void;
  const admitted = new Promise<void>((a, b) => { ok = a; fail = b; });
  const result = new Promise<Reading>((a, b) => { done = a; lost = b; });
  admitted.catch(() => {}); result.catch(() => {});
  const broke = (why: string) => { fail(new Error(why)); lost(new Error(why)); };
  const close = () => {
    if (closed) return; closed = true; broke("closed");
    // Closing first would end the call, and then the hang-up is refused. No more picture goes out in the meantime.
    if (!url) return pc.close();
    o.video.enabled = false;
    void Promise.race([fetch(url, { method: "DELETE", headers: { Authorization: `Bearer ${o.secret}` }, keepalive: true }), later(3000, "slow")]).catch(() => {}).finally(() => pc.close());
  };
  ch.onmessage = (m) => {
    const e = JSON.parse(m.data) as Ev;
    if (e.type === "session.admitted") ok();
    else if (e.type === "slr.transcript.delta") { if (!e.text || INVENTED.test(e.text)) return; quick = e.text; o.onText?.(quick); }
    else if (e.type === "slr.transcript.done") done({ quick, final: e.text ?? "" });
    else if (e.type === "error" || e.type === "session.ended") broke(e.error?.code ?? e.type);
  };
  pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") broke("connection failed"); };
  try {
    // Sign-Speak reads the first section as audio and the second as video. We never send sound.
    pc.addTransceiver("audio", { direction: "inactive" });
    o.video.contentHint = "motion";
    const sender = pc.addTrack(o.video);
    // A call starts slowly, and signing needs every frame. At 1280 px Chrome dropped half of them and IRIS read 0 of 6 test clips right; at 640 px it read 5 of 6.
    const { width = 0, height = 0 } = o.video.getSettings(), shrink = Math.max(1, Math.max(width, height) / 640);
    const p = sender.getParameters(); if (p.encodings?.[0]) Object.assign(p.encodings[0], { scaleResolutionDownBy: shrink, maxBitrate: 2_500_000 }); await sender.setParameters(p).catch(() => {});
    await pc.setLocalDescription(await pc.createOffer());
    await Promise.race([new Promise<void>((r) => { const f = () => pc.iceGatheringState === "complete" && r(); pc.addEventListener("icegatheringstatechange", f); f(); }), new Promise((r) => setTimeout(r, 2500))]);
    const res = await fetch(LIVE_URL, { method: "POST", headers: { Authorization: `Bearer ${o.secret}`, "Content-Type": "application/sdp" }, body: pc.localDescription!.sdp });
    if (res.status !== 201) throw new Error(`live line said ${res.status}`);
    const loc = res.headers.get("Location"); if (loc) url = new URL(loc, LIVE_URL).href;
    await pc.setRemoteDescription({ type: "answer", sdp: await res.text() });
  } catch (e) { close(); throw e; }
  const send = (type: string, extra = {}) => ch.send(JSON.stringify({ type, event_id: crypto.randomUUID(), ...extra }));
  return {
    admitted, close,
    start: () => send("slr.start", { preroll_frames: 30 }), // keeps the first sign from being lost
    stop: () => { send("slr.stop"); return Promise.race([result, later(9000, "no reading in time")]); },
  };
}
export const LIVE_URL = process.env.NEXT_PUBLIC_SIGN_SPEAK_LIVE_URL || "https://api.sign-speak.com/v1/realtime/calls";

const post = async <T,>(url: string, init: RequestInit): Promise<T> => {
  const r = await fetch(url, { method: "POST", ...init }), b = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(b.error || "Something went wrong."); return b as T;
};
export const getSecret = (body: { clipId?: string }) =>
  post<{ secret: string; iceServers: RTCIceServer[] }>("/api/live", { headers: { "Content-Type": "application/json", ...who() }, body: JSON.stringify(body) });

/** The slower way: hand over a file, then ask until it is ready. */
export async function readFileWay(from: { clipId: string } | { video: Blob }, alive = () => true): Promise<Reading> {
  const { id } = "clipId" in from ? await post<{ id: string }>(`/api/read?clip=${encodeURIComponent(from.clipId)}`, { headers: who() })
    : await post<{ id: string }>("/api/read", { headers: { "Content-Type": from.video.type.split(";")[0], ...who() }, body: from.video });
  for (let i = 0, missed = 0; i < 60 && alive(); i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const r = await fetch(`/api/read/${id}`, { headers: who() }).catch(() => null), j = await r?.json().catch(() => null);
    if (j?.status === "done") return { quick: "", final: j.text, model: j.model };
    if (j?.status === "working") { missed = 0; continue; }
    // A lost answer is not the end: a phone may just have changed networks. A plain no is.
    if ((j && r!.status < 500) || ++missed > 5) throw new Error(j?.error || (j ? "IRIS could not read this video." : "The connection was lost. Please try again."));
  }
  throw new Error("This is taking too long.");
}

/** Plays a stored clip into a live session, so a reading arrives about as fast as the signing itself. */
export async function readClipLive(clipId: string, video: HTMLVideoElement, onText: (t: string) => void, alive = () => true): Promise<Reading> {
  const c = document.createElement("canvas"); c.width = 640; c.height = Math.round((640 * video.videoHeight) / video.videoWidth / 2) * 2;
  const g = c.getContext("2d")!; let on = true, s: LiveSession | undefined;
  const draw = () => { if (!on) return; g.drawImage(video, 0, 0, c.width, c.height); requestAnimationFrame(draw); };
  const hidden = () => { if (document.hidden) s?.close(); };
  document.addEventListener("visibilitychange", hidden);
  try {
    // The signing plays while the call connects, so nobody waits at a still picture. It is read from the start afterwards.
    video.loop = true; video.currentTime = 0; void video.play().catch(() => {}); draw();
    const { secret, iceServers } = await getSecret({ clipId });
    s = await openLive({ video: c.captureStream(30).getVideoTracks()[0], secret, iceServers, onText });
    await Promise.race([s.admitted, later(8000, "live line busy")]);
    if (!alive()) throw new Error("stopped");
    video.pause(); video.loop = false; video.currentTime = 0;
    await new Promise((r) => setTimeout(r, 1200)); // let the picture settle before the first sign
    s.start(); onText("");
    // Leaving the page pauses the video, so "ended" would never come and the paid line would stay open.
    const ended = new Promise<void>((r, no) => { video.addEventListener("ended", () => r(), { once: true }); video.addEventListener("pause", () => { if (!video.ended) no(new Error("stopped")); }, { once: true }); });
    ended.catch(() => {});
    await video.play(); await Promise.race([ended, later((video.duration || 20) * 1000 + 8000, "clip did not finish")]); await new Promise((r) => setTimeout(r, 400));
    return await s.stop();
  } finally { on = false; video.loop = false; document.removeEventListener("visibilitychange", hidden); s?.close(); }
}
