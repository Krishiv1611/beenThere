"use client";
import { useEffect, useRef, useState } from "react";
import { LIVE_MODEL, readClipLive, readFileWay, visitor, type Reading } from "@/lib/live.ts";
import { CONSENT_VERSION } from "@/lib/gate.ts";
import type { PublicClip } from "@/lib/types.ts";
import { NotAPerson, when } from "./parts.tsx";
import { SignedClip } from "./SignedClip.tsx";

/** Says how a reading was made: live or saved, how long it took, which model. */
export type Receipt = string;
export const savedReceipt = (c: PublicClip): Receipt => `Saved ${when(c.iris!.at)}, by ${c.iris!.model}`;

/** Live if this visitor may, otherwise our server sends the file. Throws if IRIS does not answer. */
async function readNow(clip: PublicClip, v: HTMLVideoElement, say: (step: string, text?: string) => void, alive: () => boolean): Promise<[Reading, Receipt]> {
  const t0 = performance.now(), took = () => `${Math.round((performance.now() - t0) / 1000)} seconds`;
  if (clip.way === "live") try {
    say("Connecting to IRIS…");
    if (v.readyState < 2) await new Promise((r, no) => { v.addEventListener("loadeddata", r, { once: true }); v.addEventListener("error", no, { once: true }); v.load(); });
    const r = await readClipLive(clip.id, v, (t) => say("IRIS is reading…", t), alive);
    if (r.final || r.quick) return [r, `Live, ${took()} with the signing, by ${LIVE_MODEL}`];
  } catch (e) { if (!alive()) throw e; }
  say(clip.way === "live" ? "The live line is busy. IRIS is reading the video file, about 15 to 30 seconds…" : "IRIS is reading the video, about 10 to 30 seconds…", "");
  v.loop = true; void v.play().catch(() => {});
  try {
    const r = await readFileWay({ clipId: clip.id }, alive);
    if (!r.final) throw new Error("empty");
    return [r, `Read just now, ${took()}, by ${r.model ?? "IRIS 5"}`];
  } finally { v.loop = false; v.pause(); }
}

/** The whole path for anyone without a camera: a recorded signed question goes through IRIS and on into the same search. */
export function AskWithRecorded({ clips, start, onRead, onBack }: { clips: PublicClip[]; start?: string; onRead: (r: Reading, receipt: Receipt) => void; onBack: () => void }) {
  const videos = useRef(new Map<string, HTMLVideoElement>()), gone = useRef(false), begun = useRef(false);
  const [on, setOn] = useState(""), [step, setStep] = useState(""), [text, setText] = useState(""), [failed, setFailed] = useState(""), [agreed, setAgreed] = useState(!!visitor.agreed), [all, setAll] = useState(!start), [saved, setSaved] = useState(false);
  const live = clips.some((c) => c.canReadLive), shown = all ? clips : clips.filter((c) => c.id === start);
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const agree = (yes: boolean) => { visitor.agreed = yes ? CONSENT_VERSION : ""; setAgreed(yes); };

  /** Plays the signing once. Only then come the words IRIS read before, long enough to read them. */
  const useSaved = async (c: PublicClip) => {
    if (!c.iris?.text) return setFailed(c.id);
    const v = videos.current.get(c.id)!; setOn(c.id); setFailed(""); setSaved(true); setStep("Watch the signing. Then you see what IRIS read."); setText(""); scrollTo(0, 0);
    v.currentTime = 0; v.loop = false;
    await Promise.race([new Promise<void>((r) => { v.addEventListener("ended", () => r(), { once: true }); v.play().catch(() => setTimeout(r, 1500)); }), new Promise((r) => setTimeout(r, (c.seconds + 4) * 1000))]);
    if (gone.current) return; setStep(savedReceipt(c)); setText(c.iris.text); await new Promise((r) => setTimeout(r, 2200));
    if (!gone.current) onRead({ quick: "", final: c.iris.text }, savedReceipt(c));
  };
  const ask = async (c: PublicClip) => {
    if (!c.canReadLive || !agreed) return useSaved(c);
    setOn(c.id); setSaved(false); setText(""); setFailed(""); scrollTo(0, 0);
    try {
      const [r, receipt] = await readNow(c, videos.current.get(c.id)!, (s, t) => { if (gone.current) return; setStep(s); if (t !== undefined) setText(t); }, () => !gone.current);
      if (!gone.current) onRead(r, receipt);
    } catch { if (!gone.current) { setFailed(c.id); setOn(""); } }
  };
  // One press from the first page is enough, unless there is something to agree to first. Ticking a box must never start anything by itself.
  useEffect(() => { const c = clips.find((x) => x.id === start); if (begun.current) return; begun.current = true; if (c && (!c.canReadLive || agreed)) void ask(c); }, []); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <section className="choose recorded" data-busy={!!on}><h1 tabIndex={-1}>{on ? saved ? "A signed question" : "IRIS is reading this question" : start && !all ? "Watch a question find its answer" : "Pick a signed question"}</h1>
      {!on && <p className="heard">IRIS reads the signing, then we look for someone who has been there. No camera needed.</p>}
      {!on && live && <label className="check on-teal"><input type="checkbox" checked={agreed} onChange={(e) => agree(e.target.checked)} /><span>Let IRIS read it now. I am 18 or over, and I agree to Sign-Speak&apos;s <a href="https://www.sign-speak.com/legal/customer" target="_blank" rel="noreferrer">licence agreement</a> and <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noreferrer">privacy policy</a>. No video of you is sent. Without this, we use what IRIS read before.</span></label>}
      <ul data-n={shown.length}>{shown.map((c) => <li key={c.id} data-on={on === c.id}>
        <SignedClip ref={(v) => { if (v) videos.current.set(c.id, v); else videos.current.delete(c.id); }} clip={c} label={`${c.name} signs: ${c.english}`} busy={!!on} /><NotAPerson clip={c} />
        <p>{c.english}</p>
        <div className="says" aria-live="polite">{on === c.id ? <>{step} {text && <b>IRIS read: “{text}”</b>}</> : failed === c.id ? "IRIS is not answering right now." : ""}</div>
        {failed === c.id && c.iris?.text ? <button className="btn yellow" onClick={() => useSaved(c)}>Use what IRIS read before</button> : <button className="btn yellow" disabled={!!on} onClick={() => ask(c)}>{on === c.id ? "Reading…" : "Ask this"}</button>}
      </li>)}</ul>
      <div className="row">{!on && !all && <button className="btn line" onClick={() => setAll(true)}>Pick another question</button>}<button className="btn line" onClick={onBack}>Back</button></div>
    </section>
  );
}
