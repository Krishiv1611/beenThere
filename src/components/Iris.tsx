"use client";
import { useEffect, useRef, useState } from "react";
import { readClipLive, readFileWay, type Reading } from "@/lib/live.ts";
import type { PublicClip } from "@/lib/types.ts";
import { NotAPerson, Video, when } from "./parts.tsx";

const WAS = { same: "The signer says this is right.", partly: "The signer says this is partly right.", wrong: "The signer says this is wrong." };

/** Live first, then the slower way. Throws if neither works. */
async function readStored(clip: PublicClip, v: HTMLVideoElement, say: (step: string, text?: string) => void, alive = () => true): Promise<Reading & { way: "live" | "file" }> {
  say("Connecting to IRIS…");
  try {
    if (v.readyState < 2) await new Promise((r, no) => { v.addEventListener("loadeddata", r, { once: true }); v.addEventListener("error", no, { once: true }); v.load(); });
    const r = await readClipLive(clip.id, v, (t) => say("IRIS is reading…", t), alive);
    if (!r.final && !r.quick) throw new Error("empty");
    return { ...r, way: "live" };
  } catch (e) {
    if (!alive()) throw e;
    say("The live line is busy. Sending the video the slower way, about 15 to 30 seconds…", "");
    return { ...(await readFileWay({ clipId: clip.id }, alive)), way: "file" };
  }
}

/** The whole path for anyone without a camera: a recorded signed question goes through IRIS and on into the same search. */
export function AskWithRecorded({ clips, onRead, onBack }: { clips: PublicClip[]; onRead: (r: Reading, saved?: string) => void; onBack: () => void }) {
  const videos = useRef(new Map<string, HTMLVideoElement>()), gone = useRef(false), [on, setOn] = useState(""), [step, setStep] = useState(""), [text, setText] = useState(""), [failed, setFailed] = useState("");
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const saved = (c: PublicClip) => c.iris?.text && onRead({ quick: "", final: c.iris.text }, c.iris.at);
  const ask = async (c: PublicClip) => {
    if (!c.canReadLive) return void saved(c);
    setOn(c.id); setText(""); setFailed(""); scrollTo(0, 0);
    try {
      const r = await readStored(c, videos.current.get(c.id)!, (s, t) => { if (gone.current) return; setStep(s); if (t !== undefined) setText(t); }, () => !gone.current);
      if (gone.current) return;
      if (!r.final && !r.quick) throw new Error("empty");
      onRead(r);
    } catch { if (!gone.current) setFailed(c.id); } finally { if (!gone.current) setOn(""); }
  };
  return (
    <section className="choose recorded" data-busy={!!on}><h1 tabIndex={-1}>{on ? "IRIS is reading this question" : "Ask with a recorded question"}</h1>
      {!on && <p className="heard">Pick a signed question. IRIS reads the signing, then we look for someone who has been there. No camera needed.</p>}
      <ul data-n={clips.length}>{clips.map((c) => <li key={c.id} data-on={on === c.id}>
        <Video ref={(v) => { if (v) videos.current.set(c.id, v); else videos.current.delete(c.id); }} clip={c} label={`${c.name} signs: ${c.english}`} controls={!on} /><NotAPerson clip={c} />
        <p>{c.english}</p>
        <div className="says" aria-live="polite">{on === c.id ? <>{step} {text && <b>“{text}”</b>}</> : failed === c.id ? "IRIS is not answering right now." : !c.canReadLive ? `Live reading is off. This uses what IRIS read, saved ${when(c.iris!.at)}.` : ""}</div>
        {failed === c.id && c.iris?.text ? <button className="btn yellow" onClick={() => saved(c)}>Use the reading saved {when(c.iris.at)}</button> : <button className="btn yellow" disabled={!!on} onClick={() => ask(c)}>{on === c.id ? "Reading…" : "Ask this"}</button>}
      </li>)}</ul>
      <button className="btn line" onClick={onBack}>Back</button>
    </section>
  );
}

/** IRIS's reading beside the signer's own words. The saved one is always there; the live one never replaces it. */
export function WhatIrisRead({ clip }: { clip: PublicClip }) {
  const video = useRef<HTMLVideoElement>(null), gone = useRef(false), [busy, setBusy] = useState(""), [live, setLive] = useState(""), [note, setNote] = useState("");
  useEffect(() => { gone.current = false; return () => { gone.current = true; }; }, []);
  const run = async () => {
    setNote(""); setLive(""); const t0 = performance.now();
    try {
      const r = await readStored(clip, video.current!, (s, t) => { setBusy(s); if (t !== undefined) setLive(t); }, () => !gone.current), s = ((performance.now() - t0) / 1000).toFixed(0);
      setLive(r.final || r.quick || "(IRIS read nothing)"); setNote(r.way === "live" ? `Live, ${s} seconds in total, including the signing.` : `Read just now from the video file, ${s} seconds.`);
    } catch (e) { setNote(`Live reading is not available. ${e instanceof Error ? e.message : ""}`); } finally { setBusy(""); }
  };
  return (
    <section className="iris" aria-label={`What IRIS read: ${clip.english}`}>
      <div><Video ref={video} clip={clip} label={`${clip.name} signs: ${clip.english}`} controls /><NotAPerson clip={clip} /></div>
      <dl>
        <dt>{clip.label === "generated" ? "The sentence it was given" : `${clip.name}'s own English`}</dt><dd>{clip.english}</dd>
        {clip.iris && <><dt>IRIS read this, saved {when(clip.iris.at)}</dt><dd>{clip.iris.text || "(nothing)"}{clip.iris.was && <small>{WAS[clip.iris.was]}</small>}</dd></>}
        {(live || note) && <><dt>IRIS read this now</dt><dd aria-live="polite">{live || "…"}{note && <small>{note}</small>}</dd></>}
      </dl>
      {clip.canReadLive ? <button className="btn yellow" onClick={run} disabled={!!busy}>{busy || "Read it live"}</button> : <p className="small">Live reading is off for this clip.</p>}
    </section>
  );
}
