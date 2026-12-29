// A stand-in for Sign-Speak so the whole flow can be tested without a key, credit or anyone's video.
import { readFileSync } from "node:fs";
import http from "node:http";
export function fakeSignSpeak(port, film) {
  const seen = { secrets: 0, files: [], live: true }; let n = 0;
  const srv = http.createServer((q, r) => {
    const parts = []; q.on("data", (d) => parts.push(d)); q.on("end", () => {
      const send = (s, b) => { r.writeHead(s, { "Content-Type": "application/json" }); r.end(JSON.stringify(b)); };
      if (q.url.endsWith("/realtime/client_secrets")) { seen.secrets++; return seen.live ? send(201, { client_secret: { value: "s8k_cs_test" }, ice_servers: [] }) : send(429, { error: { code: "too_many_waiting" } }); }
      if (q.url.endsWith("/film.mp4")) { r.writeHead(200, { "Content-Type": "video/mp4" }); return r.end(readFileSync(film())); }
      if (q.url.includes("/sign/generations")) return send(200, { id: "slg_t1", status: "completed", model: "slg-test", output: { url: `http://localhost:${port}/film.mp4` } });
      if (q.method === "POST") { const b = JSON.parse(Buffer.concat(parts)); seen.files.push({ mime: b.input.mime_type, bytes: Buffer.from(b.input.data, "base64").length, head: b.input.data.slice(0, 24) }); return send(202, { id: `slrtx_t${++n}`, status: "queued", model: b.model }); }
      send(200, { id: "slrtx_t1", status: "completed", model: "iris.5.glance-test", text: "Where should I sit in class?" });
    });
  });
  return new Promise((ok) => srv.listen(port, () => ok({ seen, close: () => srv.close() })));
}
/** Runs inside the page: answers the live call with a second connection, as Sign-Speak's side would. */
export function fakeLiveLine() {
  const real = window.fetch; window.__live = { events: [], frames: 0, hungUp: false };
  window.fetch = async (u, o) => {
    if (!String(u).includes("api.sign-speak.com")) return real(u, o);
    if (o.method === "DELETE") { window.__live.hungUp = true; return new Response(null, { status: 204 }); }
    window.__live.kinds = [...o.body.matchAll(/^m=(\w+)/gm)].map((m) => m[1]);
    const pc = new RTCPeerConnection(); window.__peer = pc;
    pc.ontrack = (e) => { if (e.track.kind !== "video") return; const v = document.createElement("video"); v.muted = true; v.srcObject = new MediaStream([e.track]); v.play(); const f = () => { window.__live.frames++; window.__live.width = v.videoWidth; v.requestVideoFrameCallback(f); }; v.requestVideoFrameCallback(f); };
    pc.ondatachannel = ({ channel: c }) => {
      const say = (m) => c.send(JSON.stringify(m)); const hi = () => setTimeout(() => say({ type: "session.admitted" }), 200); c.readyState === "open" ? hi() : (c.onopen = hi);
      c.onmessage = ({ data }) => { const m = JSON.parse(data); window.__live.events.push(m.type); if (m.type === "slr.start") setTimeout(() => say({ type: "slr.transcript.delta", text: "Where sit" }), 700); if (m.type === "slr.stop") setTimeout(() => say({ type: "slr.transcript.done", text: "Where should I sit?" }), 300); };
    };
    await pc.setRemoteDescription({ type: "offer", sdp: o.body }); await pc.setLocalDescription(await pc.createAnswer());
    await new Promise((r) => { const f = () => pc.iceGatheringState === "complete" && r(); pc.onicegatheringstatechange = f; f(); });
    return new Response(pc.localDescription.sdp, { status: 201, headers: { Location: "/v1/realtime/calls/call_test" } });
  };
}
