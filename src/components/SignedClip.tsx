"use client";
import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from "react";
import type { PublicClip } from "@/lib/types.ts";
import { Video } from "./parts.tsx";

type Props = { clip?: PublicClip; /** Instead of a clip: a file only its signer can see. */ src?: string; poster?: string; label: string; loop?: boolean; /** Plays by itself once it can be seen, unless somebody asked their device for less motion. */ autoPlay?: boolean; /** The app is playing it, so the buttons step back. */ busy?: boolean; /** It was seen to the end, or it stands still. */ onOver?: () => void };
/** Signing with its buttons under the picture. A browser's own buttons lie over the hands. */
export const SignedClip = forwardRef<HTMLVideoElement, Props>(({ clip, label, loop, autoPlay, busy, onOver, ...file }, ref) => {
  const v = useRef<HTMLVideoElement>(null), over = useRef(onOver), [state, setState] = useState<"still" | "on" | "end">("still"), [slow, setSlow] = useState(false); over.current = onOver;
  useImperativeHandle(ref, () => v.current!);
  useEffect(() => { if (!autoPlay) return; if (matchMedia("(prefers-reduced-motion: reduce)").matches) return over.current?.();
    const seen = new IntersectionObserver(([e]) => { if (!e.isIntersecting) return; seen.disconnect(); v.current?.play().catch(() => over.current?.()); }, { threshold: 0.6 }); seen.observe(v.current!); return () => seen.disconnect(); }, [autoPlay]);
  useEffect(() => { if (v.current) v.current.playbackRate = slow && !busy ? 0.6 : 1; }, [slow, busy]);
  const press = () => { if (busy) return; if (state === "on") v.current!.pause(); else void v.current!.play().catch(() => {}); };
  return <div className="signed">
    <Video ref={v} clip={clip} {...file} label={label} loop={loop} preload={autoPlay ? "auto" : "metadata"} onClick={press} onPlay={() => setState("on")} onPause={(e) => setState(e.currentTarget.ended ? "end" : "still")} onEnded={() => { setState("end"); over.current?.(); }} onError={() => over.current?.()} />
    {!busy && <div className="row"><button className="btn line" onClick={press}>{state === "on" ? "Pause" : state === "end" ? "Play again" : "Play"}</button><button className="btn link" aria-pressed={slow} onClick={() => setSlow(!slow)}>{slow ? "Normal speed" : "Slower"}</button></div>}
  </div>;
});
SignedClip.displayName = "SignedClip";
