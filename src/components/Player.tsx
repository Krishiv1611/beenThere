"use client";
import { useEffect, useRef, useState } from "react";
import type { PublicQuestion } from "@/lib/types.ts";
import { CopyWords, NotAPerson, Video, media } from "./parts.tsx";

/** Whole answers, one person after another. Nothing is ever drawn over the signing. */
export function Player({ question }: { question: PublicQuestion }) {
  const list = question.answers, [i, setI] = useState(0), [phase, setPhase] = useState<"name" | "play" | "paused" | "end">("name");
  const v = useRef<HTMLVideoElement>(null), c = list[i], calm = useRef(false);
  useEffect(() => { calm.current = matchMedia("(prefers-reduced-motion: reduce)").matches; }, []);
  useEffect(() => { if (phase !== "name") return; const t = setTimeout(() => setPhase("play"), i === 0 ? 700 : 2000); return () => clearTimeout(t); }, [phase, i]);
  useEffect(() => { if (phase === "play") v.current?.play().catch(() => setPhase("paused")); }, [phase, i]);
  const go = (n: number) => { setI(n); setPhase("name"); };
  return (
    <section className="player" aria-label={`Answers to: ${question.text}`}>
      <p className="asked">They were asked: <b>{question.text}</b></p>
      <div className="stage" data-phase={phase}>
        <Video key={c.id} ref={v} clip={c} label={`${c.name} answers: ${c.english}`} preload="auto" onEnded={() => (i + 1 < list.length ? go(i + 1) : setPhase("end"))}
          onClick={() => { if (phase === "play") { v.current?.pause(); setPhase("paused"); } else setPhase("play"); }} />
      </div>
      <div className="caption"><p className="who"><b>{c.name}</b> <span>{c.about}</span> <NotAPerson clip={c} /></p><p className="english">{c.english}</p></div>
      <div className="row">
        <button className="btn yellow" onClick={() => { if (phase === "play" || phase === "name") { v.current?.pause(); setPhase("paused"); } else { if (phase === "end") v.current!.currentTime = 0; setPhase("play"); } }}>{phase === "play" || phase === "name" ? "Pause" : phase === "end" ? "Play again" : "Play"}</button>
        {list.length > 1 && <ul className="faces" aria-label="Who answers">{list.map((a, n) => (
          <li key={a.id}><button aria-current={n === i} onClick={() => go(n)}><img src={media(a, true)} alt="" /><span>{a.name}</span></button></li>))}</ul>}
      </div>
      <CopyWords key={c.id} clip={c} />
      <p className="small">People&apos;s own experiences, not advice for everyone. Every answer plays whole.</p>
    </section>
  );
}
