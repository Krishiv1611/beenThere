"use client";
import { useEffect, useRef, useState } from "react";
import type { Shown } from "@/lib/types.ts";
import { Outline } from "./parts.tsx";

/** One true exchange, playing by itself: the sentence, the first try, the last try, and what the Deaf person said. */
export function Exchange({ x }: { x: Shown }) {
  const same = x.first.id === x.last.id, steps = same ? [x.sentence.id, x.last.id] : [x.sentence.id, x.first.id, x.last.id], [i, setI] = useState(-1), v = useRef<HTMLVideoElement>(null), over = i >= steps.length, id = steps[Math.min(Math.max(i, 0), steps.length - 1)], isTry = id !== x.sentence.id, shown = isTry && (id === x.last.id ? x.last : x.first);
  const src = `/api/shown/${x.pairId}/${id}`;
  useEffect(() => { if (matchMedia("(prefers-reduced-motion: reduce)").matches) return; const t = setTimeout(() => setI(0), 500); return () => clearTimeout(t); }, []);
  useEffect(() => { if (i >= 0 && !over) void v.current?.play().catch(() => {}); }, [i, over]);
  return <div className="exchange"><video ref={v} key={id} src={src} poster={`${src}?poster`} muted playsInline preload="auto" onEnded={() => setTimeout(() => setI((n) => n + 1), 900)} aria-label={isTry ? `${x.learner} signs it back` : `${x.sender} signs: ${x.sentence.english}`} />
    <div aria-live="polite">{over ? <p className="verdict">{x.sender}: “I understood you.”</p> : isTry ? <><p><b>{x.learner}</b>, {id === x.last.id ? (same ? "the first try" : `try ${x.tries}`) : "the first try"}</p>{shown && shown.read !== undefined && <p className="irisread">IRIS read: <b>{shown.read ? `“${shown.read}”` : "nothing"}</b></p>}</> : <><p><b>{x.sender}</b> signs: “{x.sentence.english}”</p>{x.sentence.meant && <p>Meant: <b>{x.sentence.meant}</b></p>}</>}</div>
    <div className="row"><button className="btn line" onClick={() => { if (over || i < 0) setI(0); else if (v.current?.paused) void v.current.play(); else v.current?.pause(); }}>{over ? "Play again" : i < 0 ? "Play" : "Pause or play"}</button></div></div>;
}
export const NoExchange = () => <div className="noexchange"><Outline>A Deaf person signs it</Outline><Outline>You sign it back</Outline></div>;
