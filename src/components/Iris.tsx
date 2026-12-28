"use client";
import { useRef, useState } from "react";
import { readClipLive, readFileWay } from "@/lib/live.ts";
import type { PublicClip } from "@/lib/types.ts";
import { NotAPerson, Video, when } from "./parts.tsx";

const WAS = { same: "The signer says this is right.", partly: "The signer says this is partly right.", wrong: "The signer says this is wrong." };

/** IRIS's reading beside the signer's own words. The saved one is always there; the live one never replaces it. */
export function WhatIrisRead({ clip }: { clip: PublicClip }) {
  const video = useRef<HTMLVideoElement>(null), [busy, setBusy] = useState(""), [live, setLive] = useState(""), [note, setNote] = useState("");
  const run = async () => {
    setNote(""); setLive(""); setBusy("Connecting to IRIS…"); const t0 = performance.now();
    try {
      const v = video.current!; if (v.readyState < 2) await new Promise((r, no) => { v.addEventListener("loadeddata", r, { once: true }); v.addEventListener("error", no, { once: true }); v.load(); });
      const r = await readClipLive(clip.id, v, (t) => { setBusy("IRIS is reading…"); setLive(t); });
      setLive(r.final || r.quick || "(IRIS read nothing)"); setNote(`Live, ${((performance.now() - t0) / 1000).toFixed(0)} seconds in total, including the signing.`);
    } catch {
      setBusy("The live line is busy. Sending the video the slower way, about 15 to 30 seconds…"); setLive("");
      try { const r = await readFileWay({ clipId: clip.id }); setLive(r.final || "(IRIS read nothing)"); setNote(`Read just now from the video file, ${((performance.now() - t0) / 1000).toFixed(0)} seconds.`); }
      catch (e) { setNote(`Live reading is not available. ${e instanceof Error ? e.message : ""}`); }
    } finally { setBusy(""); }
  };
  return (
    <section className="iris" aria-label="What IRIS read">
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
