"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import fixDuration from "fix-webm-duration";
import { getSecret, LIVE_MODEL, openLive, readFileWay, visitor, type LiveSession, type Reading } from "@/lib/live.ts";
import { CONSENT_VERSION } from "@/lib/gate.ts";

const MAX = 20, IDLE = 25_000, LINE_WAIT = 6000;
type Step = "agree" | "opening" | "ready" | "line" | "count" | "signing" | "reading" | "trouble";

export function Camera({ onRead, onCancel, onType }: { onRead: (r: Reading) => void; onCancel: () => void; onType: () => void }) {
  const [step, setStep] = useState<Step>("agree"), [yes, setYes] = useState(false), [n, setN] = useState(3), [left, setLeft] = useState(MAX), [text, setText] = useState(""), [msg, setMsg] = useState("");
  const view = useRef<HTMLVideoElement>(null), stream = useRef<MediaStream | null>(null), live = useRef<LiveSession | null>(null), liveOk = useRef(false), started = useRef(false), rec = useRef<{ r: MediaRecorder; parts: Blob[]; t0: number } | null>(null), gone = useRef(false), stopping = useRef(false);
  // Sign-Speak gets a copy of the camera, and the copy stays black until somebody presses Start.
  const out = useRef<MediaStreamTrack | null>(null), startPressed = useRef(false), line = useRef<Promise<boolean> | null>(null), turn = useRef(0);

  const hangUp = useCallback(() => { turn.current++; live.current?.close(); live.current = null; liveOk.current = false; line.current = null; out.current?.stop(); out.current = null; }, []);
  const closeAll = useCallback(() => { hangUp(); stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; }, [hangUp]);
  useEffect(() => { gone.current = false; return () => { gone.current = true; closeAll(); }; }, [closeAll]);
  // Giving it the same picture again would turn the preview black for a moment.
  useEffect(() => { if (view.current && stream.current && view.current.srcObject !== stream.current) view.current.srcObject = stream.current; }, [step]);

  /** Opens a line. True once Sign-Speak has let us in. False means the recording goes the slower way. */
  const connect = () => {
    hangUp(); const me = turn.current, stillMine = () => !gone.current && turn.current === me;
    line.current = (async () => {
      try {
        const { secret, iceServers } = await getSecret({}); if (!stillMine()) return false;
        const copy = stream.current!.getVideoTracks()[0].clone(); copy.enabled = startPressed.current; out.current = copy;
        const s = await openLive({ video: copy, secret, iceServers, onText: setText });
        if (!stillMine()) { s.close(); copy.stop(); return false; }
        live.current = s; await s.admitted; return stillMine();
      } catch { if (stillMine()) line.current = null; return false; } // Start tries once more
    })();
  };
  // Only two lines may be open at once, so someone who is not ready yet gives theirs back.
  useEffect(() => { if (step !== "ready") return; const t = setTimeout(hangUp, IDLE); return () => clearTimeout(t); }, [step, hangUp]);
  const open = async () => {
    visitor.agreed = CONSENT_VERSION; setStep("opening");
    try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: "user" } }); }
    catch { setMsg("We can't use your camera. Allow it in your browser, or type your question."); return setStep("trouble"); }
    if (gone.current) return closeAll();
    startPressed.current = false; setStep("ready"); connect();
  };
  /** Only now does a real picture go out. We wait for the line, so IRIS sees the first sign, and the count gives the picture time to get sharp. */
  const press = async () => {
    startPressed.current = true; if (out.current) out.current.enabled = true;
    setStep("line"); if (!line.current) connect();
    const ok = await Promise.race([line.current!, new Promise<boolean>((r) => setTimeout(() => r(false), LINE_WAIT))]);
    if (gone.current) return;
    if (!ok) hangUp(); // a line that opens after this has missed the first signs
    liveOk.current = ok; setN(3); setStep("count");
  };
  useEffect(() => { if (step !== "count") return; if (n === 0) return begin(); const t = setTimeout(() => setN(n - 1), 800); return () => clearTimeout(t); });
  useEffect(() => { if (step !== "signing") return; if (left <= 0) return void finish(); const t = setTimeout(() => setLeft(left - 1), 1000); return () => clearTimeout(t); });

  function begin() {
    stopping.current = false; setText("");
    const type = ["video/mp4;codecs=avc1.42E01E", "video/webm;codecs=vp9", "video/webm"].find((t) => MediaRecorder.isTypeSupported(t));
    const r = new MediaRecorder(stream.current!, { mimeType: type, videoBitsPerSecond: 1_300_000 }), parts: Blob[] = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); }; r.start(); rec.current = { r, parts, t0: performance.now() };
    started.current = false; if (liveOk.current) try { live.current!.start(); started.current = true; } catch { /* slower way */ }
    setLeft(MAX); setStep("signing");
  }
  /** Nothing more is sent, and the recording is thrown away. What was already on its way can't be called back, and the screen says so. */
  function cancel() { gone.current = true; stopping.current = true; rec.current = null; closeAll(); onCancel(); }
  async function finish() {
    if (stopping.current || !rec.current) return; stopping.current = true; setStep("reading"); setMsg("IRIS is reading your signing…");
    const { r, parts, t0 } = rec.current, ms = performance.now() - t0;
    // Some browsers never finish a recording, so nobody waits for it longer than this.
    const file = new Promise<Blob | null>((ok) => { r.onstop = () => ok(new Blob(parts, { type: r.mimeType })); setTimeout(() => ok(null), 4000); }); r.stop();
    try {
      let got: Reading | undefined;
      if (started.current && live.current) try { got = { ...(await live.current.stop()), model: LIVE_MODEL }; } catch { /* slower way below */ }
      const video = got?.final || got?.quick ? null : await file; closeAll();
      if (!got?.final && !got?.quick) {
        if (!video?.size) throw new Error("Your browser did not finish the video. Please sign it once more.");
        setMsg("Your video is going the slower way now, as a file. About 15 to 30 seconds. You don't need to sign again.");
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
        <video ref={view} autoPlay muted playsInline aria-hidden="true" />{step === "count" && <span className="count" aria-hidden="true">{n}</span>}
      </button>
      <p className="live" aria-live="polite">{step === "opening" ? "Opening your camera…" : step === "reading" ? msg : step === "line" ? "Connecting to IRIS…" : step === "count" ? `Starting in ${n}…` : step === "signing" ? text || `${left} seconds left` : "Head to hips in the picture, elbows too. Light in front of you."}</p>
      <div className="row">
        {step === "ready" && <button className="btn yellow" onClick={press}>Start signing</button>}
        {step === "signing" && <button className="btn yellow" onClick={finish}>Done</button>}
        <button className="btn link" onClick={cancel}>Cancel</button>
      </div>
      {step === "ready" && <p className="small">Your camera starts sending when you press Start.</p>}
      {step === "signing" && <p className="small">Press space when you finish. Escape stops. What you signed may already have reached Sign-Speak.</p>}
    </section>
  );
}
