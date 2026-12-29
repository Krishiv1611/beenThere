"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import fixDuration from "fix-webm-duration";
import { getSecret, LIVE_MODEL, openLive, readFileWay, visitor, type LiveSession, type Reading } from "@/lib/live.ts";
import { CONSENT_VERSION } from "@/lib/gate.ts";

const MAX = 20, IDLE = 25_000;
type Step = "agree" | "opening" | "ready" | "count" | "signing" | "reading" | "trouble";

export function Camera({ onRead, onCancel, onType }: { onRead: (r: Reading) => void; onCancel: () => void; onType: () => void }) {
  const [step, setStep] = useState<Step>("agree"), [yes, setYes] = useState(false), [n, setN] = useState(3), [left, setLeft] = useState(MAX), [text, setText] = useState(""), [msg, setMsg] = useState("");
  const view = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), live = useRef<LiveSession | null>(null), liveOk = useRef(false), started = useRef(false), rec = useRef<{ r: MediaRecorder; parts: Blob[]; t0: number } | null>(null), gone = useRef(false), stopping = useRef(false);

  const closeAll = useCallback(() => { live.current?.close(); live.current = null; stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; }, []);
  useEffect(() => { gone.current = false; return () => { gone.current = true; closeAll(); }; }, [closeAll]);
  useEffect(() => { if (view.current && stream.current) view.current.srcObject = stream.current; }, [step]);

  const connect = async () => {
    liveOk.current = false; live.current?.close(); live.current = null;
    try {
      const { secret, iceServers } = await getSecret({});
      if (gone.current || !stream.current) return;
      const s = await openLive({ video: stream.current.getVideoTracks()[0], secret, iceServers, onText: setText });
      if (gone.current) return s.close();
      live.current = s; await s.admitted; if (live.current === s) liveOk.current = true;
    } catch { liveOk.current = false; /* the recording goes the slower way */ }
  };
  // Only two lines may be open at once, so someone who is not ready yet gives theirs back.
  useEffect(() => { if (step !== "ready") return; const t = setTimeout(() => { live.current?.close(); live.current = null; liveOk.current = false; }, IDLE); return () => clearTimeout(t); }, [step]);
  const open = async () => {
    visitor.agreed = CONSENT_VERSION; setStep("opening");
    try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: "user" } }); }
    catch { setMsg("We can't use your camera. Allow it in your browser, or type your question."); return setStep("trouble"); }
    if (gone.current) return closeAll();
    setStep("ready"); void connect();
  };
  useEffect(() => { if (step !== "count") return; if (n === 0) return begin(); const t = setTimeout(() => setN(n - 1), 800); return () => clearTimeout(t); });
  useEffect(() => { if (step !== "signing") return; if (left <= 0) return void finish(); const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); });

  function begin() {
    stopping.current = false; setText("");
    const type = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream.current!, { mimeType: type, videoBitsPerSecond: 1_300_000 }), parts: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; r.start(); rec.current = { r, parts, t0: performance.now() };
    // A line that opens after this moment has missed the first signs, so it is not used.
    started.current = false; if (liveOk.current) try { live.current!.start(); started.current = true; } catch { /* slower way */ }
    setLeft(MAX); setStep("signing");
  }
  /** Nothing is sent. The recording is thrown away. */
  function cancel() { gone.current = true; stopping.current = true; rec.current = null; closeAll(); onCancel(); }
  async function finish() {
    if (stopping.current || !rec.current) return; stopping.current = true; setStep("reading"); setMsg("IRIS is reading your signing…");
    const { r, parts, t0 } = rec.current, ms = performance.now() - t0;
    const file = new Promise<Blob>((ok) => { r.onstop = () => ok(new Blob(parts, { type: r.mimeType })); }); r.stop();
    const video = await file;
    try {
      let got: Reading | undefined;
      if (started.current && live.current) try { got = { ...(await live.current.stop()), model: LIVE_MODEL }; } catch { /* slower way below */ }
      closeAll();
      if (!got?.final && !got?.quick) {
        setMsg("The live line is busy, so your video is going the slower way. About 15 to 30 seconds. You don't need to sign again.");
        // Browsers leave the length out of WebM recordings, and Sign-Speak refuses those.
        const fixed = video.type.includes("webm") ? await fixDuration(video, ms, { logger: false }) : video;
        got = await readFileWay({ video: fixed }, () => !gone.current);
      }
      if (gone.current) return;
      if (!got.final && !got.quick) { setMsg("IRIS could not read that. Try more light, and keep your hands in the picture."); return setStep("trouble"); }
      onRead(got);
    } catch (e) { if (!gone.current) { setMsg(e instanceof Error ? e.message : "Something went wrong."); setStep("trouble"); } }
  }
  useEffect(() => {
    if (step !== "signing") return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); return cancel(); }
      if ((e.target as HTMLElement).closest?.("button, a")) return; // the button in focus does its own job: Cancel must cancel
      if (e.key === " " || e.key === "Enter") { e.preventDefault(); void finish(); }
    };
    addEventListener("keydown", key); return () => removeEventListener("keydown", key);
  });

  if (step === "agree") return (
    <section className="panel" aria-labelledby="agree-h"><h1 id="agree-h" tabIndex={-1}>Before you sign</h1>
      <ul className="facts">
        <li><b>Your video goes to Sign-Speak</b>, a US company. It gets a permanent licence to use, publish and share it, and to train AI. <b>This cannot be undone.</b></li>
        <li><b>We don&apos;t keep your video.</b> Other visitors never see it.</li>
        <li>If we send it as a file, Sign-Speak can keep results for 30 days. The licence stays after that.</li>
        <li>Your question, as text, goes to another AI service to find answers.</li>
        <li>This is optional, and for people aged 18 or over.</li>
      </ul>
      <label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>I am 18 or over, and I agree, including Sign-Speak&apos;s <a href="https://www.sign-speak.com/legal/customer" target="_blank" rel="noreferrer">licence agreement</a> and <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noreferrer">privacy policy</a>.</span></label>
      <div className="row"><button className="btn yellow" disabled={!yes} onClick={open}>Open camera</button><button className="btn line" onClick={onType}>Type instead</button><button className="btn link" onClick={onCancel}>Back</button></div>
    </section>
  );
  if (step === "trouble") return (
    <section className="panel"><h1 tabIndex={-1}>That didn&apos;t work</h1><p role="alert">{msg}</p>
      <div className="row"><button className="btn yellow" onClick={open}>Try again</button><button className="btn line" onClick={onType}>Type instead</button><button className="btn link" onClick={onCancel}>Back</button></div></section>
  );
  return (
    <section className="camera" data-step={step}>
      <h1 tabIndex={-1}>{step === "signing" ? "Sign your question" : step === "reading" ? "Reading" : "Get ready"}</h1>
      <button className="lens" onClick={() => step === "signing" && finish()} aria-label={step === "signing" ? "Stop" : "Your camera"} disabled={step !== "signing"}>
        <video ref={view} autoPlay muted playsInline aria-hidden="true" />
      </button>
      <p className="live" aria-live="polite">{step === "opening" ? "Opening your camera…" : step === "reading" ? msg : step === "count" ? `Starting in ${n}…` : step === "signing" ? text || `${left} seconds left` : "Head to hips in the picture, elbows too. Light in front of you."}</p>
      <div className="row">
        {step === "ready" && <button className="btn yellow" onClick={() => { if (!live.current) void connect(); setN(3); setStep("count"); }}>Start signing</button>}
        {step === "signing" && <button className="btn yellow" onClick={finish}>Done</button>}
        <button className="btn link" onClick={cancel}>Cancel</button>
      </div>
      {step === "signing" && <p className="small">Click anywhere on the picture, or press space, when you finish. Escape cancels, and nothing is sent.</p>}
    </section>
  );
}
