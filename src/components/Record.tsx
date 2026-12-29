"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { ReviewView } from "@/lib/review.ts";
import type { Task } from "@/lib/clips.ts";
import { SignedClip } from "./SignedClip.tsx";

const TYPE = "video/mp4;codecs=avc1.42E01E", AIM = 15, MAX = 20, TOO_BIG = 3_800_000;
/** Firefox and some others can only film in a format that iPhones can't play. */
export const canFilm = () => typeof MediaRecorder !== "undefined" && MediaRecorder.isTypeSupported(TYPE) && !!navigator.mediaDevices?.getUserMedia;
export const CantFilm = () => <p className="notice" role="status"><b>This browser can&apos;t film for this page.</b> Open your link in Safari on an iPhone, or in Chrome on another phone or a computer. Or send us the video in our chat instead.</p>;

type Step = "question" | "agree" | "camera" | "count" | "film" | "watch" | "english" | "done" | "trouble";
type Take = { video: Blob; poster: Blob; seconds: number; url: string };
type Act = (body: object) => Promise<boolean>;

/** One clip, one step at a time, on the signer's own page. Nothing leaves this browser before "Use this". */
export function Record({ task, view, token, act, onView, onClose }: { task: Task; view: ReviewView; token: string; act: Act; onView: (v: ReviewView) => void; onClose: () => void }) {
  const [step, setStep] = useState<Step>("question"), [n, setN] = useState(3), [sec, setSec] = useState(0), [take, setTake] = useState<Take | null>(null), [made, setMade] = useState(""), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const [yes, setYes] = useState(false), [demo, setDemo] = useState(false), [consent, setConsent] = useState(""), [helped, setHelped] = useState(""), [english, setEnglish] = useState("");
  const stream = useRef<MediaStream | null>(null), lens = useRef<HTMLVideoElement>(null), rec = useRef<{ r: MediaRecorder; t0: number } | null>(null), frames = useRef<Promise<Blob | null>[]>([]), gone = useRef(false), top = useRef<HTMLElement>(null), first = useRef(true);
  const clip = view.clips.find((c) => c.id === made), isQuestion = task.kind === "question", isVerdict = task.kind === "verdict";

  const off = useCallback(() => { stream.current?.getTracks().forEach((t) => t.stop()); stream.current = null; }, []);
  useEffect(() => { gone.current = false; return () => { gone.current = true; off(); }; }, [off]);
  useEffect(() => { if (lens.current && stream.current && lens.current.srcObject !== stream.current) lens.current.srcObject = stream.current; }, [step]);
  const place = step === "count" || step === "film" ? "camera" : step; // the count and the filming are one screen
  useEffect(() => { if (first.current) { first.current = false; return; } scrollTo(0, 0); top.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); }, [place]);

  const openCamera = async () => {
    setMsg("");
    if (!stream.current?.active) try { stream.current = await navigator.mediaDevices.getUserMedia({ audio: false, video: { width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }, facingMode: "user" } }); } catch { return setStep("trouble"); }
    if (gone.current) return off();
    setStep("camera");
  };
  /** The still picture comes from the filming itself: an iPhone does not reliably jump inside a fresh recording. */
  const grab = () => { const v = lens.current; if (!v?.videoWidth) return; const c = document.createElement("canvas"), k = Math.min(1, 640 / Math.max(v.videoWidth, v.videoHeight)); c.width = Math.round(v.videoWidth * k); c.height = Math.round(v.videoHeight * k); c.getContext("2d")!.drawImage(v, 0, 0, c.width, c.height); frames.current.push(new Promise((ok) => c.toBlob(ok, "image/jpeg", 0.8))); };
  function film() {
    const parts: Blob[] = [], r = new MediaRecorder(stream.current!, { mimeType: TYPE, videoBitsPerSecond: 1_300_000 }); frames.current = [];
    r.ondataavailable = (e) => { if (e.data.size) parts.push(e.data); };
    r.onstop = async () => {
      const seconds = (performance.now() - rec.current!.t0) / 1000, video = new Blob(parts, { type: "video/mp4" }), stills = (await Promise.all(frames.current)).filter((b): b is Blob => !!b); if (gone.current) return;
      if (!video.size || !stills.length) { setMsg("The camera gave us no picture. Please film it again."); return setStep("camera"); }
      if (video.size > TOO_BIG) { setMsg("That clip came out too big. Please film it again, a little shorter."); return setStep("camera"); }
      setTake({ video, poster: stills[Math.floor(stills.length * 0.4)], seconds, url: URL.createObjectURL(video) }); setStep("watch");
    };
    r.start(); rec.current = { r, t0: performance.now() }; grab(); setSec(0); setStep("film");
  }
  const stop = () => {
    const r = rec.current?.r; if (r?.state !== "recording") return; r.stop();
    // Some browsers never finish a recording. Then they hear about it and don't wait forever.
    setTimeout(() => { if (rec.current?.r === r && !gone.current) setStep((s) => { if (s !== "film") return s; setMsg("Your browser did not finish the clip. Please film it again."); return "camera"; }); }, 5000);
  };
  useEffect(() => { if (step !== "count") return; const t = setTimeout(() => (n > 1 ? setN(n - 1) : film()), 1000); return () => clearTimeout(t); });
  useEffect(() => { if (step !== "film") return; if (sec >= MAX) return stop(); const t = setTimeout(() => { grab(); setSec(sec + 1); }, 1000); return () => clearTimeout(t); }, [step, sec]);
  useEffect(() => () => { if (take) URL.revokeObjectURL(take.url); }, [take]);

  const send = async () => {
    setBusy(true); setMsg("Sending your clip. Please keep this page open.");
    const f = new FormData(); f.set("video", take!.video, "clip.mp4"); f.set("poster", take!.poster, "clip.jpg"); f.set("seconds", take!.seconds.toFixed(1)); if (isQuestion) f.set("consent", consent); if (isVerdict) f.set("helped", helped);
    const r = await fetch(`/api/record/${encodeURIComponent(token)}?for=${encodeURIComponent(task.for)}`, { method: "POST", body: f }).catch(() => null), b = await r?.json().catch(() => null);
    setBusy(false); if (gone.current) return;
    if (!r?.ok) return setMsg(b?.error ?? "That did not arrive. Your clip is still here. Please try again.");
    off(); setMsg(""); onView(b.view); setMade(b.made); setStep("english");
  };
  const finish = async (body: object, next: () => void) => { setBusy(true); setMsg(""); const ok = await act(body); setBusy(false); if (gone.current) return; if (ok) next(); else setMsg("That was not saved. Please try again."); };
  const close = () => { off(); onClose(); }, note = <p className="note" role={msg && !busy ? "alert" : "status"}>{msg}</p>;

  if (step === "camera" || step === "count" || step === "film") return <main ref={top}><section className="camera" data-step={step}>
    <h1 tabIndex={-1}>{step === "film" ? "Filming" : "Get ready"}</h1>
    <button className="lens" data-film="true" onClick={stop} disabled={step !== "film"} aria-label={step === "film" ? "Stop filming" : "Your camera"}><video ref={lens} autoPlay muted playsInline aria-hidden="true" />{step === "count" && <span className="count" aria-hidden="true">{n}</span>}</button>
    {step === "film" && <progress className="bar" max={AIM} value={Math.min(sec, AIM)} aria-label={`About ${AIM} seconds`} />}
    <p className="live" aria-live="polite">{step === "count" ? `Starting in ${n}…` : step === "film" ? (sec < AIM ? "" : `Finish your sentence. It stops at ${MAX} seconds.`) : "Stand the phone up so both hands are free. Head to hips in the picture. Light in front of you."}</p>
    <div className="row">{step === "camera" && <button className="btn yellow" onClick={() => { setMsg(""); setN(3); setStep("count"); }}>Start filming</button>}{step === "film" && <button className="btn yellow" onClick={stop}>Done</button>}<button className="btn link" onClick={close}>Cancel</button></div>{step === "camera" && note}
  </section></main>;

  return <main ref={top}><section className="panel" data-step={step}>
    {step === "question" && <><h1 tabIndex={-1}>{isQuestion ? "Your own question, in ASL" : isVerdict ? "Did the answer help you?" : task.text}</h1>
      {task.watch && <SignedClip src={`/api/media/${task.watch}`} poster={`/api/media/${task.watch}?poster`} label={isVerdict ? "The answer" : "The question"} />}
      <p>{isQuestion ? "Something you really want to know about your first week. Your own words, about 15 seconds." : isVerdict ? `You asked: “${task.text}” Say if this answer helped, in your own words. No is a good answer too.` : "One answer in ASL, about 15 seconds. What you did, or what you wish you had done."}</p>
      <div className="row"><button className="btn yellow" onClick={() => (view.agreed ? openCamera() : setStep("agree"))}>Film it</button><button className="btn link" onClick={close}>Back</button></div></>}
    {step === "agree" && <><h1 tabIndex={-1}>Before you film</h1>
      <label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>I am 18 or over. The Been There team may store my video, name, description and English, and show them in Been There to visitors and contest judges after I approve them. The team can see what I send. We never put my answers through Sign-Speak&apos;s API or any video AI. My English goes to an AI service (Claude, by Anthropic) to find answers. The file sits at a web address that is hard to guess. I can hide it in the app or have it deleted at any time.</span></label>
      <label className="check"><input type="checkbox" checked={demo} onChange={(e) => setDemo(e.target.checked)} /><span>You may also show it in the demo video. That video goes to Sign-Speak as our contest entry and is public. <b>This one is up to you.</b></span></label>
      {note}<div className="row"><button className="btn yellow" disabled={!yes || busy} onClick={() => finish({ action: "agree", demoVideo: demo }, openCamera)}>Agree and open the camera</button><button className="btn link" onClick={close}>Back</button></div></>}
    {step === "trouble" && <><h1 tabIndex={-1}>We can&apos;t open your camera</h1><p role="alert">Allow the camera for this page in your browser. If your chat app opened this page, open it in Safari or Chrome instead. If it still does not work, send us the video in our chat instead.</p>
      <div className="row"><button className="btn yellow" onClick={openCamera}>Try again</button><button className="btn link" onClick={close}>Back</button></div></>}
    {step === "watch" && take && <><h1 tabIndex={-1}>Watch it first</h1><SignedClip src={take.url} label="Your clip" autoPlay loop />
      {isQuestion && <fieldset><legend>Who may read your question?</legend>{[["A", "A: IRIS may read it, once Sign-Speak approves this app. Sign-Speak then keeps a permanent licence to use the video."], ["B", "B: never send it to Sign-Speak."]].map(([k, t]) => <label key={k}><input type="radio" name="consent" checked={consent === k} onChange={() => setConsent(k)} /><span>{t}</span></label>)}</fieldset>}
      {isVerdict && <fieldset><legend>Did the answer help?</legend>{[["yes", "Yes"], ["partly", "A little"], ["no", "No"]].map(([k, t]) => <label key={k}><input type="radio" name="helped" checked={helped === k} onChange={() => setHelped(k)} /><span>{t}</span></label>)}</fieldset>}
      {note}<div className="row"><button className="btn yellow" disabled={busy || (isQuestion && !consent) || (isVerdict && !helped)} onClick={send}>Use this</button><button className="btn line" disabled={busy} onClick={openCamera}>Film it again</button><button className="btn link" disabled={busy} onClick={close}>Cancel</button></div></>}
    {step === "english" && <><h1 tabIndex={-1}><label htmlFor="what">What did you sign?</label></h1><p>One or two sentences, your own way. People who watch can read it under your clip.</p><textarea id="what" rows={3} maxLength={1500} value={english} onChange={(e) => setEnglish(e.target.value)} />
      {note}<div className="row"><button className="btn yellow" disabled={busy || !english.trim() || !clip} onClick={() => finish({ action: "approve", clipId: made, sha: clip!.sha, english }, () => setStep("done"))}>Approve and show it</button><button className="btn line" disabled={busy} onClick={() => finish({ action: "delete", clipId: made }, close)}>Don&apos;t use it</button></div>
      <p className="small">Visitors can&apos;t see your clip until you press Approve. “Don&apos;t use it” deletes it.</p></>}
    {step === "done" && <><h1 tabIndex={-1}>{view.hidden ? "Thank you. Your clip is approved." : "Thank you. Your clip is in Been There now."}</h1>{view.hidden && <p>You are hidden right now, so visitors can&apos;t see it. On your page you can show your clips again.</p>}<p><b>Keep this link</b> to change, hide or delete it.</p><div className="row"><button className="btn yellow" onClick={close}>Back to your page</button></div></>}
  </section></main>;
}
