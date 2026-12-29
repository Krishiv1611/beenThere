"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { Reading } from "@/lib/live.ts";
import type { MatchResult } from "@/lib/match.ts";
import type { Settings } from "@/lib/server.ts";
import type { PublicLibrary, PublicQuestion } from "@/lib/types.ts";
import { Camera } from "./Camera.tsx";
import { JourneyView } from "./Journey.tsx";
import { Player } from "./Player.tsx";
import { AskWithRecorded, WhatIrisRead } from "./Iris.tsx";
import { EmptySeat, Help, NotAPerson, Video, media, when } from "./parts.tsx";

/** saved = the time of a stored IRIS reading, when it was not read just now. */
type Asked = { texts: string[]; signed: boolean; saved?: string };
type View =
  | { at: "home" | "camera" | "howto" | "recorded" } | { at: "type"; text: string } | ({ at: "searching" | "none" | "failed" } & Asked)
  | ({ at: "choose"; result: MatchResult } & Asked) | { at: "answers"; id: string };

export function App({ library, settings }: { library: PublicLibrary; settings: Settings }) {
  const [view, setView] = useState<View>({ at: "home" }), main = useRef<HTMLElement>(null), first = useRef(true), run = useRef(0);
  const go = useCallback((v: View) => { if (v.at !== "home" && history.state?.bt !== true) history.pushState({ bt: true }, ""); setView(v); }, []);
  const home = () => (history.state?.bt === true ? history.back() : setView({ at: "home" }));
  useEffect(() => { const f = () => { run.current++; setView({ at: "home" }); }; addEventListener("popstate", f); return () => removeEventListener("popstate", f); }, []);
  // Each new screen starts at its heading, for screen readers and keyboards.
  useEffect(() => { if (first.current) { first.current = false; return; } scrollTo(0, 0); (main.current?.querySelector<HTMLElement>("[data-start]") ?? main.current?.querySelector<HTMLElement>("h1"))?.focus({ preventScroll: true }); }, [view.at]);
  const find = (id: string) => library.questions.find((q) => q.id === id);

  const search = async (asked: Asked) => {
    const { texts } = asked, me = ++run.current; go({ at: "searching", ...asked });
    let next: View;
    try {
      const [r] = await Promise.all([fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texts }) }), new Promise((ok) => setTimeout(ok, 600))]);
      if (!r.ok) throw new Error(); const result = (await r.json()) as MatchResult;
      next = result.status === "found" ? { at: "choose", ...asked, result } : { at: result.status, ...asked };
    } catch { next = { at: "failed", ...asked }; }
    if (me === run.current) setView(next);
  };
  const read = (r: Reading, saved?: string) => search({ texts: [...new Set([r.final, r.quick].map((t) => t.trim()).filter(Boolean))], signed: true, saved });

  // Real people first, then computer-generated clips, then empty seats.
  const rank = (q: PublicQuestion) => ["generated", "placeholder"].indexOf(q.clip!.label ?? "") + 1;
  const faces = library.questions.filter((q) => q.clip && q.answers.length).sort((a, b) => rank(a) - rank(b)), star = faces.find((q) => rank(q) === 0 && q.answers.some((a) => !a.label));
  const cards = faces.filter((q) => q !== star).slice(0, 3), listed = library.questions.filter((q) => q.source === "list");
  const irisClips = [...library.asks, ...library.questions.flatMap((q) => q.clip ?? [])].filter((c) => c.iris?.text || c.canReadLive);
  const heard = (v: Asked) => <p className="heard">{v.saved ? `IRIS read this, saved ${when(v.saved)}` : v.signed ? "IRIS read" : "You asked"}: <b>“{v.texts[0]}”</b> <button className="btn link" onClick={() => go({ at: "type", text: v.texts[0] })}>{v.signed ? "Fix the words" : "Change"}</button></p>;

  return (<>
    <a className="skip" href="#main">Skip to the main part</a>
    <header className="top"><button className="brand" onClick={home}>Been There</button><nav><a href="/proof">For judges</a></nav></header>
    <main id="main" ref={main} data-view={view.at}>
      {view.at === "home" && <>
        <section className="hero"><div>
          <h1 tabIndex={-1}>Sign your question. <em>Someone who&apos;s been there signs back.</em></h1>
          <p className="lead">For your first week at a college or job where nobody signs.</p>
          <div className="row">
            {settings.camera && <button className="btn yellow big" onClick={() => go({ at: "camera" })}>Sign your question</button>}
            {irisClips.length > 0 && <button className={`btn big ${settings.camera ? "line" : "yellow"}`} onClick={() => go({ at: "recorded" })}>Ask with a recorded question</button>}
            <button className={`btn big ${settings.camera || irisClips.length ? "line" : "yellow"}`} onClick={() => go({ at: "type", text: "" })}>Type your question</button>
            {library.howto && <button className="btn line big" onClick={() => go({ at: "howto" })}>How it works, in ASL</button>}
          </div>
          {!settings.camera && <p className="small">Signing to the camera is off for now. We are waiting for Sign-Speak to approve this app in writing.</p>}
          </div>{star ? <button className="card star" onClick={() => go({ at: "answers", id: star.id })}><img src={media(star.clip!, true)} alt="" /><span className="card-text"><b>{star.text}</b><span>Asked by {star.clip!.name}</span></span></button> : <EmptySeat>This seat is for someone who&apos;s been there.</EmptySeat>}
        </section>
        {library.samplesOnly && <p className="notice"><b>These seats are empty.</b> No Deaf signer has answered yet. The clips below are samples that show how it works.</p>}
        {cards.length > 0 && <section aria-label="Questions" className={`cards ${library.samplesOnly ? "low" : ""}`} data-n={cards.length}>{cards.map((q) => (
          <button key={q.id} className="card" onClick={() => go({ at: "answers", id: q.id })}><img src={media(q.clip!, true)} alt="" /><span className="card-text"><b>{q.text}</b><span>{q.clip!.label ? <NotAPerson clip={q.clip} /> : `Asked by ${q.clip!.name}`}</span></span></button>))}
        </section>}
        <section className="list"><h2>Questions people ask in a first week</h2><ul>{listed.map((q) => (
          <li key={q.id}><button onClick={() => (q.answers.length ? go({ at: "answers", id: q.id }) : go({ at: "none", texts: [q.text], signed: false }))}><span>{q.text}</span><span className="count">{q.answers.length === 0 ? "No answer yet" : q.answers.every((x) => x.label) ? "Sample only" : q.answers.length === 1 ? "1 answer" : `${q.answers.length} answers`}</span></button></li>))}</ul></section>
        <JourneyView library={library} onPlay={(id) => go({ at: "answers", id })} />
        {irisClips.length > 0 && <section className="iris-wrap"><h2>IRIS drafts. The signer decides.</h2><p>Sign-Speak&apos;s IRIS turns a signed question into words, so it can find a signed answer. It makes mistakes, so we show them.</p>{irisClips.slice(0, 3).map((c) => <WhatIrisRead key={c.id} clip={c} />)}</section>}
      </>}
      {view.at === "camera" && <Camera onRead={read} onCancel={home} onType={() => go({ at: "type", text: "" })} />}
      {view.at === "recorded" && <AskWithRecorded clips={irisClips.slice(0, 6)} onRead={read} onBack={home} />}
      {view.at === "howto" && library.howto && <section className="panel"><h1 tabIndex={-1}>How it works</h1><Video clip={library.howto} label={library.howto.english} controls autoPlay /><p className="english">{library.howto.english}</p><button className="btn yellow" onClick={home}>Back</button></section>}
      {view.at === "type" && <TypeIt start={view.text} onAsk={(t) => search({ texts: [t], signed: false })} onBack={home} />}
      {view.at === "searching" && <section className="searching"><h1 tabIndex={-1}>Looking for someone who&apos;s been there</h1>{heard(view)}<div className="crowd" aria-hidden="true">{[0, 1, 2, 3, 4].map((n) => <EmptySeat key={n} />)}</div></section>}
      {view.at === "choose" && <Choose view={view} find={find} heard={heard(view)} onPick={(id) => go({ at: "answers", id })} onNone={() => go({ at: "none", texts: view.texts, signed: view.signed, saved: view.saved })} />}
      {view.at === "answers" && find(view.id) && <section className="answers"><h1 tabIndex={-1} className="sr">Answers</h1><Player key={view.id} question={find(view.id)!} /><div className="row"><button className="btn line" onClick={home}>Ask something else</button></div></section>}
      {view.at === "none" && <Nobody texts={view.texts} heard={heard(view)} duty={settings.duty} travelled={!!library.journey?.answeredAt} onBack={home}><JourneyView library={library} onPlay={(id) => go({ at: "answers", id })} /></Nobody>}
      {view.at === "failed" && <section className="panel"><h1 tabIndex={-1}>Search failed</h1>{heard(view)}<p>This is a problem on our side. It does not mean nobody has answered.</p><div className="row"><button className="btn yellow" onClick={() => search({ texts: view.texts, signed: view.signed, saved: view.saved })}>Try again</button><button className="btn line" onClick={home}>See all questions</button></div></section>}
    </main>
    <footer><p>Built by hearing people who don&apos;t sign. {library.people ? `${library.people === 1 ? "One paid Deaf signer" : `${library.people} paid Deaf signers`} approved each of their own clips and its English. Computer-generated clips are labelled.` : "No Deaf person has tested this yet."}</p>
      <p><a href="/proof">How it was made and tested</a> <a href="https://www.sign-speak.com/legal/customer" target="_blank" rel="noreferrer">Sign-Speak&apos;s terms</a> <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noreferrer">Privacy</a></p></footer>
  </>);
}

function TypeIt({ start, onAsk, onBack }: { start: string; onAsk: (t: string) => void; onBack: () => void }) {
  const [t, set] = useState(start);
  return <form className="panel" onSubmit={(e) => { e.preventDefault(); if (t.trim()) onAsk(t.trim()); }}><h1><label htmlFor="q">What do you want to ask?</label></h1><textarea id="q" data-start rows={3} maxLength={300} value={t} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form!.requestSubmit(); } }} /><p className="small">About your first week. Short is fine: “lunch alone”.</p><div className="row"><button className="btn yellow" disabled={!t.trim()}>Ask</button><button type="button" className="btn link" onClick={onBack}>Back</button></div></form>;
}

/** You confirm by watching real signed questions, not by checking English. */
function Choose({ view, find, heard, onPick, onNone }: { view: { result: MatchResult }; find: (id: string) => PublicQuestion | undefined; heard: React.ReactNode; onPick: (id: string) => void; onNone: () => void }) {
  const byWords = view.result.by === "words", near = !byWords && view.result.suggestions.every((s) => s.fit === "related"), qs = view.result.suggestions.flatMap((s) => find(s.questionId) ?? []);
  return <section className="choose"><h1 tabIndex={-1}>{near ? "Nobody answered exactly that. Closest:" : byWords && view.result.suggestions.length > 1 ? "Did you mean one of these?" : "Did you mean this?"}</h1>{heard}
    <ul data-n={qs.length}>{qs.map((q) => <li key={q.id}>{q.clip ? <><Video clip={q.clip} label={`${q.clip.name} signs: ${q.text}`} controls loop /><NotAPerson clip={q.clip} /></> : <EmptySeat>Not signed yet</EmptySeat>}<p>{q.text}</p><button className="btn yellow" onClick={() => onPick(q.id)}>{near ? "Show me" : "Yes, this"}</button></li>)}</ul>
    <button className="btn line" onClick={onNone}>None of these</button></section>;
}

function Nobody({ texts, heard, duty, travelled, onBack, children }: { texts: string[]; heard: React.ReactNode; duty: string | null; travelled: boolean; onBack: () => void; children: React.ReactNode }) {
  const [text, setText] = useState(texts[0]), [link, setLink] = useState(""), [msg, setMsg] = useState("");
  const send = async () => {
    setMsg("Sending…"); const r = await fetch("/api/waiting", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ text }) }).catch(() => null), b = await r?.json().catch(() => null);
    if (r?.ok) { setLink(`${location.origin}/waiting/${b.id}`); setMsg(""); } else setMsg(b?.error ?? "That did not send. Please try again.");
  };
  return <><section className="nobody"><EmptySeat /><div><h1 tabIndex={-1}>No answer yet.</h1>{heard}
    {link ? <><p>Passed on. A Deaf signer checks questions once a day until {duty}. Keep this link to see your answer:</p><p><a href={link}>{link}</a></p></>
      : duty ? <><p>Pass it on to someone who&apos;s been there? A Deaf signer checks questions once a day until {duty}.</p><label htmlFor="w">Your question</label><textarea id="w" rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} /><p className="small">We keep only these words. Our team and the signer can read them, so leave out names.</p><button className="btn yellow" onClick={send}>Pass it on</button></>
      : <p>Nobody is on duty right now, so this was not sent and we did not keep it.{travelled ? " Below is a question that did get passed on, and answered." : ""}</p>}
    <p role="status">{msg}</p><button className="btn line" onClick={onBack}>Ask something else</button><Help /></div></section>{children}</>;
}
