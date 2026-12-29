/** Browser side of a live Sign-Speak session (WebRTC). Two readings come back: a quick one while signing and a final one. */
export type Reading = { quick: string; final: string };
type Ev = { type: string; text?: string; error?: { code?: string } };

export type LiveSession = { start(): void; stop(): Promise<Reading>; close(): void; admitted: Promise<void> };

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
    if (url) fetch(url, { method: "DELETE", headers: { Authorization: `Bearer ${o.secret}` }, keepalive: true }).catch(() => {});
    pc.close();
  };
  ch.onmessage = (m) => {
    const e = JSON.parse(m.data) as Ev;
    if (e.type === "session.admitted") ok();
    else if (e.type === "slr.transcript.delta") { quick = e.text ?? quick; o.onText?.(quick); }
    else if (e.type === "slr.transcript.done") done({ quick, final: e.text ?? "" });
    else if (e.type === "error" || e.type === "session.ended") broke(e.error?.code ?? e.type);
  };
  pc.onconnectionstatechange = () => { if (pc.connectionState === "failed") broke("connection failed"); };
  try {
    // Sign-Speak reads the first section as audio and the second as video. We never send sound.
    pc.addTransceiver("audio", { direction: "inactive" });
    const sender = pc.addTrack(o.video);
    const p = sender.getParameters(); p.degradationPreference = "maintain-resolution"; await sender.setParameters(p).catch(() => {});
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
export const getSecret = (body: { clipId: string } | { consent: string }) =>
  post<{ secret: string; iceServers: RTCIceServer[] }>("/api/live", { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });

/** The slower way: hand over a file, then ask until it is ready. */
export async function readFileWay(from: { clipId: string } | { video: Blob; consent: string }, alive = () => true): Promise<Reading> {
  const { id } = "clipId" in from ? await post<{ id: string }>(`/api/read?clip=${encodeURIComponent(from.clipId)}`, {})
    : await post<{ id: string }>("/api/read", { headers: { "Content-Type": from.video.type.split(";")[0], "x-consent": from.consent }, body: from.video });
  for (let i = 0; i < 60 && alive(); i++) {
    await new Promise((r) => setTimeout(r, 1500));
    const j = await fetch(`/api/read/${id}`).then((r) => r.json());
    if (j.status === "done") return { quick: "", final: j.text };
    if (j.status !== "working") throw new Error(j.error || "IRIS could not read this video.");
  }
  throw new Error("This is taking too long.");
}

/** Plays a stored clip into a live session, so a reading arrives about as fast as the signing itself. */
export async function readClipLive(clipId: string, video: HTMLVideoElement, onText: (t: string) => void): Promise<Reading> {
  const c = document.createElement("canvas"); c.width = 1280; c.height = Math.round((1280 * video.videoHeight) / video.videoWidth / 2) * 2;
  const g = c.getContext("2d")!; let on = true, s: LiveSession | undefined;
  const draw = () => { if (!on) return; g.drawImage(video, 0, 0, c.width, c.height); requestAnimationFrame(draw); };
  const hidden = () => { if (document.hidden) s?.close(); };
  document.addEventListener("visibilitychange", hidden);
  try {
    video.pause(); video.currentTime = 0; draw();
    const { secret, iceServers } = await getSecret({ clipId });
    s = await openLive({ video: c.captureStream(30).getVideoTracks()[0], secret, iceServers, onText });
    await Promise.race([s.admitted, later(8000, "live line busy")]);
    await new Promise((r) => setTimeout(r, 1200)); // let the picture settle before the first sign
    s.start();
    // Leaving the page pauses the video, so "ended" would never come and the paid line would stay open.
    const ended = new Promise<void>((r, no) => { video.addEventListener("ended", () => r(), { once: true }); video.addEventListener("pause", () => { if (!video.ended) no(new Error("stopped")); }, { once: true }); });
    ended.catch(() => {});
    await video.play(); await Promise.race([ended, later((video.duration || 20) * 1000 + 8000, "clip did not finish")]); await new Promise((r) => setTimeout(r, 400));
    return await s.stop();
  } finally { on = false; document.removeEventListener("visibilitychange", hidden); s?.close(); }
}
