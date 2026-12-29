"use client";
import { useCallback, useEffect, useRef, useState } from "react";

const TYPE = "video/mp4;codecs=avc1.42E01E", TOO_BIG = 3_800_000;
/** Firefox and some others can only film in a format that iPhones can't play. */
export const canFilm = () => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(TYPE) && !!navigator.mediaDevices?.getUserMedia;
export const CantFilm = () => <p className="notice" role="status"><b>This browser can&apos;t film for this page.</b> Copy the address of this page and open it in Safari on an iPhone, or in Chrome on another phone or a computer.</p>;
export type Take = { video: Blob; poster: Blob; seconds: number; url: string };
export const openCamera = () => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: "user" } });

/** Films one take. It stays in this browser until its owner decides. */
export function Film({ title, max, onTake, onClose }: { title: string; max: number; onTake: (t: Take) => void; onClose: () => void }) {
  const [step, setStep] = useState<"opening" | "ready" | "count" | "film" | "trouble">("opening"), [n, setN] = useState(5), [sec, setSec] = useState(0), [msg, setMsg] = useState("");
  const stream = useRef<MediaStream | null>(null), lens = useRef<HTMLVideoElement>(null), rec = useRef<{ r: MediaRecorder; t0: number } | null>(null), stills = useRef<Promise<Blob | null>[]>([]), gone = useRef(false), top = useRef<HTMLHeadingElement>(null);
  const off = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; }, []);
  const open = useCallback(async () => {
    try { const s = await openCamera(); if (gone.current) return s.getTracks().forEach((t) => t.stop()); stream.current = s; setStep("ready"); } catch { if (!gone.current) setStep("trouble"); }
  }, []);
  useEffect(() => { gone.current = false; top.current?.focus(); scrollTo(0, 0); void open(); return () => { gone.current = true; off(); }; }, [open, off]);
  useEffect(() => { if (lens.current && stream.current && lens.current.srcObject !== stream.current) lens.current.srcObject = stream.current; }, [step]);
  /** The still picture comes from the filming itself: an iPhone does not reliably jump inside a fresh recording. */
  const grab = () => { const v = lens.current; if (!v?.videoWidth) return; const c = document.createElement("canvas"), k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height); stills.current.push(new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8))); };
  function film() {
    const parts: Blob[] = [], r = new MediaRecorder(stream.current!, { mimeType: TYPE, videoBitsPerSecond: Math.min(1_300_000, Math.floor((TOO_BIG * 7) / (max + 1))) }), t0 = performance.now(); stills.current = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = async () => {
      const seconds = (performance.now() - t0) / 1000, video = new Blob(parts, { type: "video/mp4" }), pics = (await Promise.all(stills.current)).filter((b): b is Blob => !!b); if (gone.current) return;
      if (!video.size || !pics.length || video.size > TOO_BIG) { setMsg(video.size > TOO_BIG ? "That film came out too big. Please film it again, a little shorter." : "The camera gave us no picture. Please film it again."); return setStep("ready"); }
      off(); onTake({ video, poster: pics[Math.floor(pics.length * 0.5)], seconds: Math.min(seconds, max + 0.9), url: URL.createObjectURL(video) });
    };
    r.start(); rec.current = { r, t0 }; grab(); setSec(0); setStep("film");
  }
  const stop = () => {
    const r = rec.current?.r; if (r?.state !== "recording") return; r.stop();
    setTimeout(() => { if (rec.current?.r === r && !gone.current) setStep((s) => { if (s !== "film" || !stream.current) return s; setMsg("Your browser did not finish the film. Please try again."); return "ready"; }); }, 5000);
  };
  useEffect(() => { if (step !== "count") return; const t = setTimeout(() => (n > 1 ? setN(n - 1) : film()), 1000); return () => clearTimeout(t); });
  useEffect(() => { if (step !== "film") return; if (sec >= max) return stop(); const t = setTimeout(() => { grab(); setSec(sec + 1); }, 1000); return () => clearTimeout(t); }, [step, sec, max]);
  const close = () => { gone.current = true; off(); onClose(); };

  if (step === "trouble") return <section className="panel"><h1 ref={top} tabIndex={-1}>We can&apos;t open your camera</h1><p role="alert">Allow the camera for this page. If your chat app opened this page, open it in Safari or Chrome instead.</p>
    <div className="row"><button className="btn yellow" onClick={open}>Try again</button><button className="btn link" onClick={close}>Back</button></div></section>;
  return <section className="camera" data-step={step}>
    <h1 ref={top} tabIndex={-1}>{title}</h1>
    <button className="lens" data-film="true" onClick={stop} disabled={step !== "film"} aria-label={step === "film" ? "Stop filming" : "Your camera"}><video ref={lens} autoPlay muted playsInline aria-hidden="true" />{step === "count" && <span className="count" aria-hidden="true">{n}</span>}</button>
    {step === "film" && <progress className="bar" max={max} value={sec} aria-label="Time used" />}
    <p className="live" aria-live="polite">{msg || (step === "count" ? `Starting in ${n}…` : step === "film" ? "" : "Stand the phone up, so both hands are free. Head to hips in the picture. Light in front of you.")}</p>
    <div className="row">{step === "ready" && <button className="btn yellow" onClick={() => { setMsg(""); setN(5); setStep("count"); }}>Start filming</button>}{step === "film" && <button className="btn yellow" onClick={stop}>Done</button>}<button className="btn link" onClick={close}>Cancel</button></div>
  </section>;
}
