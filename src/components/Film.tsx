"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { LiveSession } from "@/lib/live.ts";
import { Guide, Icon, Steps } from "./RosaParts.tsx";
import s from "./rosa.module.css";

const TYPE = "video/mp4;codecs=avc1.42E01E", TOO_BIG = 3_800_000;
/** Firefox and some others can only film in a format that iPhones can't play. */
export const canFilm = () => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(TYPE) && !!navigator.mediaDevices?.getUserMedia;
export const CantFilm = () => <p className="notice" role="status"><b>This browser can&apos;t film for this page.</b> Copy the address of this page and open it in Safari on an iPhone, or in Chrome on another phone or a computer.</p>;
export type Take = { video: Blob; poster: Blob; seconds: number; url: string; /** What IRIS read while it was filmed. */ heard?: string };
export type Listen = (track: MediaStreamTrack, onText: (t: string) => void) => Promise<LiveSession>;
export const openCamera = () => navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: "user" } });

/** Films one take. It stays in this browser until its owner decides. */
export function Film({ title, max, listen, onTake, onClose, calm, remind }: { title: string; max: number; /** Rosa's camera: pictures instead of sentences, and big buttons. */ calm?: boolean; /** What she answers, until the filming starts. */ remind?: React.ReactNode; /** Lets IRIS read during the filming. If the line is not ready in time, the film is read later. */ listen?: Listen; onTake: (t: Take) => void; onClose: () => void }) {
  const [step, setStep] = useState<"opening" | "ready" | "count" | "film" | "last" | "trouble">("opening"), [n, setN] = useState(5), [sec, setSec] = useState(0), [msg, setMsg] = useState(""), [words, setWords] = useState("");
  const stream = useRef<MediaStream | null>(null), lens = useRef<HTMLVideoElement>(null), rec = useRef<{ r: MediaRecorder; t0: number } | null>(null), stills = useRef<Promise<Blob | null>[]>([]), gone = useRef(false), line = useRef<LiveSession | null>(null), coming = useRef<Promise<unknown>>(Promise.resolve()), top = useRef<HTMLHeadingElement>(null);
  const hangUp = useCallback(() => { line.current?.close(); line.current = null; }, []);
  const off = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; }, []);
  const open = useCallback(async () => {
    // A camera that just stopped, or that another app still holds, often comes back a second later. A refusal does not.
    for (let n = 1; ; n++) try { const s = await openCamera(); if (gone.current) return s.getTracks().forEach((t) => t.stop()); stream.current = s; return setStep("ready"); } catch (e) { if (gone.current) return; if (n === 2 || (e as Error).name === "NotAllowedError") return setStep("trouble"); await new Promise((r) => setTimeout(r, 1000)); if (gone.current) return; }
  }, []);
  useEffect(() => { gone.current = false; top.current?.focus(); scrollTo(0, 0); void open(); return () => { gone.current = true; hangUp(); off(); }; }, [open, off, hangUp]);
  const call = () => { const t = listen && stream.current?.getVideoTracks()[0]; if (!t) return; hangUp(); coming.current = listen(t.clone(), (w) => !gone.current && setWords(w)).then((s) => { if (gone.current || rec.current?.r.state === "recording") s.close(); else line.current = s; }).catch(() => {}); };
  useEffect(() => { if (lens.current && stream.current && lens.current.srcObject !== stream.current) lens.current.srcObject = stream.current; }, [step]);
  /** The still picture comes from the filming itself: an iPhone does not reliably jump inside a fresh recording. */
  const grab = () => { const v = lens.current; if (!v?.videoWidth) return; const c = document.createElement("canvas"), k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height); stills.current.push(new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8))); };
  function film() {
    const parts: Blob[] = [], r = new MediaRecorder(stream.current!, { mimeType: TYPE, videoBitsPerSecond: Math.min(1_300_000, Math.floor((TOO_BIG * 7) / (max + 1))) }), t0 = performance.now(); let ear = line.current; stills.current = []; setWords("");
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = async () => {
      const seconds = (performance.now() - t0) / 1000;
      // The last sign is still on its way to IRIS.
      if (ear) setStep("last"); const heard = ear ? await ear.stop().then((h) => h.final.trim(), () => "") : ""; if (ear) { ear.close(); if (line.current === ear) line.current = null; }
      const video = new Blob(parts, { type: "video/mp4" }), pics = (await Promise.all(stills.current)).filter((b): b is Blob => !!b); if (gone.current) return;
      if (!video.size || !pics.length || video.size > TOO_BIG) { setMsg(video.size > TOO_BIG ? "That film came out too big. Please film it again, a little shorter." : "The camera gave us no picture. Please film it again."); return setStep("ready"); }
      off(); onTake({ video, poster: pics[Math.floor(pics.length * 0.5)], seconds: Math.min(seconds, max + 0.9), url: URL.createObjectURL(video), heard: heard || undefined });
    };
    try { ear?.start(); } catch { ear = null; }
    // The camera can go away during the countdown. Then it is opened again, and the page says so.
    try { r.start(); } catch { hangUp(); off(); setMsg("The camera stopped. Please start again."); setStep("opening"); return void open(); }
    rec.current = { r, t0 }; grab(); setSec(0); setStep("film");
  }
  const stop = () => {
    const r = rec.current?.r; if (r?.state !== "recording") return; r.stop();
    setTimeout(() => { if (rec.current?.r === r && !gone.current) setStep((s) => { if (s !== "film" || !stream.current) return s; setMsg("Your browser did not finish the film. Please try again."); return "ready"; }); }, 5000);
  };
  useEffect(() => { if (step !== "count") return; const t = setTimeout(() => (n > 0 ? setN(n - 1) : void 0), 1000); return () => clearTimeout(t); });
  // A slow line gets three seconds more. After that the film is read later, as a file.
  useEffect(() => { if (step !== "count" || n > 0) return; let on = true; void Promise.race([coming.current, new Promise((r) => setTimeout(r, 3000))]).then(() => { if (on && !gone.current) film(); }); return () => { on = false; }; }, [step, n]);
  useEffect(() => { if (step !== "film") return; if (sec >= max) return stop(); const t = setTimeout(() => { grab(); setSec(sec + 1); }, 1000); return () => clearTimeout(t); }, [step, sec, max]);
  const close = () => { gone.current = true; hangUp(); off(); onClose(); };

  const start = () => { setMsg(""); setN(5); setStep("count"); call(); };
  if (calm) return <section className={`camera ${s.stage} ${s.booth}`} data-step={step}>
    {step !== "trouble" && <div className={s.film}><button className="lens" data-film="true" onClick={stop} disabled={step !== "film"} aria-label={step === "film" ? "Stop filming" : "Your camera"}><video ref={lens} autoPlay muted playsInline aria-hidden="true" />{step === "ready" && <Guide />}{step === "count" && n > 0 && <span className="count" aria-hidden="true">{n}</span>}</button>{step === "film" && <progress className="bar" max={max} value={sec} aria-label="Time used" />}</div>}
    <div className={s.side}><Steps at="film" /><h1 ref={top} tabIndex={-1}>{step === "trouble" ? "The camera is off" : title}</h1>
      {step === "trouble" ? <p role="alert" className={s.asked}>Allow the camera for this page. Or ask somebody to help you.</p> : <p className="live" aria-live="polite">{msg || (step === "count" && n > 0 ? `Starting in ${n}…` : step === "ready" ? "Head to hips. Both hands free." : "")}</p>}
      <div className={s.buttons}>{step === "ready" && <button className={s.big} onClick={start}><Icon of="film" />Start filming</button>}{step === "film" && <button autoFocus className={s.big} onClick={stop}><Icon of="stop" />Done</button>}{step === "trouble" && <button className={s.big} onClick={open}><Icon of="film" />Try again</button>}</div>{step === "ready" && remind}
      <button data-step="cancel" className={s.quiet} onClick={close}><Icon of="no" />Cancel</button></div></section>;
  if (step === "trouble") return <section className="panel"><h1 ref={top} tabIndex={-1}>We can&apos;t open your camera</h1><p role="alert">Allow the camera for this page. If your chat app opened this page, open it in Safari or Chrome instead.</p>
    <div className="row"><button className="btn yellow" onClick={open}>Try again</button><button className="btn link" onClick={close}>Back</button></div></section>;
  return <section className="camera" data-step={step}>
    <h1 ref={top} tabIndex={-1}>{title}</h1>
    <button className="lens" data-film="true" onClick={stop} disabled={step !== "film"} aria-label={step === "film" ? "Stop filming" : "Your camera"}><video ref={lens} autoPlay muted playsInline aria-hidden="true" />{step === "count" && n > 0 && <span className="count" aria-hidden="true">{n}</span>}</button>
    {step === "film" && <progress className="bar" max={max} value={sec} aria-label="Time used" />}
    <p className="live" aria-live="polite">{msg || (step === "count" ? (n > 0 ? `Starting in ${n}…` : "Connecting…") : step === "film" || step === "last" ? words && `“${words}”` || (step === "last" ? "IRIS is reading the last sign…" : "") : "Stand the phone up, so both hands are free. Head to hips in the picture. Light in front of you.")}</p>
    <div className="row">{step === "ready" && <button className="btn yellow" onClick={start}>Start filming</button>}{step === "film" && <button className="btn yellow" onClick={stop}>Done</button>}<button className="btn link" onClick={close}>Cancel</button></div>
  </section>;
}
