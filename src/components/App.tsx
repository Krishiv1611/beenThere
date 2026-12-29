"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { visitor, type Reading } from "@/lib/live.ts";
import { inDanger, matchWords, type MatchResult } from "@/lib/match.ts";
import type { Settings } from "@/lib/server.ts";
import type { PublicLibrary, PublicQuestion } from "@/lib/types.ts";
import { Camera } from "./Camera.tsx";
import { JourneyView } from "./Journey.tsx";
import { AskWithRecorded } from "./Iris.tsx";
import { kindOf, seatsOf, weekOf } from "@/lib/seats.ts";
import { HeroDemo } from "./HeroDemo.tsx";
import { Seat, SeatCard, SeatMap } from "./Seats.tsx";
import { SignedClip } from "./SignedClip.tsx";
import { Danger, Down, EmptySeat, Help, JudgeCode, NotAPerson, media } from "./parts.tsx";

/** receipt = how IRIS read it: live or saved, how long, which model. */
type Asked = { texts: string[]; signed: boolean; receipt?: string };
type View =
  | { at: "home" | "camera" | "howto" } | { at: "recorded"; start?: string } | { at: "type"; text: string } | ({ at: "searching" | "none" | "unsure" | "failed" } & Asked)
  | ({ at: "choose"; result: MatchResult } & Asked) | { at: "answers"; id: string };

/** After this long, people get the list of questions instead of waiting on. */
const GIVE_UP = 20_000;

export function App({ library, settings, judge = "", searched }: { library: PublicLibrary; settings: Settings; judge?: string; searched: boolean }) {
  useEffect(() => { visitor.judge = judge; }, [judge]);
  const [view, setView] = useState<View>({ at: "home" }), main = useRef<HTMLElement>(null), first = useRef(true), run = useRef(0);
  const go = useCallback((v: View) => { if (v.at !== "home" && history.state?.bt !== true) history.pushState({ bt: true }, ""); setView(v); }, []);
  const home = () => (history.state?.bt === true ? history.back() : setView({ at: "home" }));
  useEffect(() => { const f = () => { run.current++; setView({ at: "home" }); }; addEventListener("popstate", f); return () => removeEventListener("popstate", f); }, []);
  // Each new screen starts at its heading, for screen readers and keyboards.
  useEffect(() => { if (first.current) { first.current = false; return; } scrollTo(0, 0); (main.current?.querySelector<HTMLElement>("[data-start]") ?? main.current?.querySelector<HTMLElement>("h1"))?.focus({ preventScroll: true }); }, [view.at]);
  const find = (id: string) => library.questions.find((q) => q.id === id);

  const search = async (asked: Asked) => {
    const { texts } = asked, me = ++run.current, stop = new AbortController(), tooLong = setTimeout(() => stop.abort(), GIVE_UP); go({ at: "searching", ...asked });
    let next: View;
    try {
      const [r] = await Promise.all([fetch("/api/ask", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ texts }), signal: stop.signal }), new Promise((ok) => setTimeout(ok, 600))]);
      if (!r.ok) throw new Error(); const result = (await r.json()) as MatchResult;
      next = result.status === "found" ? { at: "choose", ...asked, result } : { at: result.status, ...asked };
    } catch { next = { at: "failed", ...asked }; }
    clearTimeout(tooLong);
    if (me === run.current) setView(next);
  };
  const read = (r: Reading, receipt = r.model ? `Read just now, by ${r.model}` : undefined) => search({ texts: [...new Set([r.final, r.quick].map((t) => t.trim()).filter(Boolean))], signed: true, receipt });

  const seats = seatsOf(library), real = library.questions.filter((q) => q.source === "real" && q.answers.length), star = [...real, ...seats].find((q) => q.answers.length);
  const signed = [...library.asks, ...library.questions.flatMap((q) => q.clip ?? [])].filter((c) => c.iris?.text || c.canReadLive);
  // The one-button tour starts with a question that has somewhere good to go: a person first, then signed help elsewhere.
  const leadsTo = (text: string) => { const id = matchWords([text], library.questions.map((q) => ({ id: q.id, text: q.text, answers: [] }))).suggestions[0]?.questionId, q = id && find(id); return q ? ["recorded", "online", "empty"].indexOf(kindOf(q)) : 3; };
  const tour = [...signed].sort((a, b) => leadsTo(a.iris?.text || a.english) - leadsTo(b.iris?.text || b.english))[0];
  const forJudges = `/proof${judge ? `?judge=${encodeURIComponent(judge)}` : ""}`, none = (v: Asked) => go({ at: "none", texts: v.texts, signed: v.signed, receipt: v.receipt });
  const heard = (v: Asked) => <div className="heard"><p>{v.signed ? "IRIS read" : "You asked"}: <b>“{v.texts[0]}”</b> <button className="btn link" onClick={() => go({ at: "type", text: v.texts[0] })}>{v.signed ? "Fix the words" : "Change"}</button></p>{v.receipt && <p className="receipt">{v.receipt}</p>}</div>;

  // One question that went all the way: asked in ASL by one person, answered in ASL by another.
  const answeredBy = library.journey?.answer, asked = answeredBy && find(library.journey!.questionId), nobody = library.down ? "" : "No Deaf person has answered or tested it yet. ";
  // A signed question beside the place for a person: two people's own story, or, while nobody has answered, a generated question that IRIS has read.
  const demo = !!asked || (!library.people && !!tour?.iris?.text);
  return (<JudgeCode value={judge}>
    <a className="skip" href="#main">Skip to the main part</a>
    <header className="top"><button className="brand" onClick={home}>Been There</button><nav><a href={forJudges}>For judges</a></nav></header>
    <main id="main" ref={main} data-view={view.at}>
      {"texts" in view && inDanger(view.texts) && <Danger />}
      {library.down && <Down />}
      {view.at === "home" && <>
        <section className="hero" data-demo={demo}><div>
          <h1 tabIndex={-1}>{asked?.clip ? <>{asked.clip.name} asked in ASL. <em>{answeredBy!.name} had been there.</em></>
            : library.people ? <>First-week questions. <em>Answered in ASL by someone who&apos;s been there.</em></>
            : signed.length ? <>IRIS can read your question. <em>Only someone who&apos;s been there can answer it.</em></>
            : <>Twelve questions from a first week. <em>Only someone who&apos;s been there can answer them.</em></>}</h1>
          <p className="lead">For a first week at a college or job where nobody signs.{!library.people && " A place stays empty until a person answers in ASL."}</p>
          <div className="row">
            {settings.camera && <button className="btn yellow big" onClick={() => go({ at: "camera" })}>Sign your question</button>}
            {tour && <button className={`btn big ${settings.camera ? "line" : "yellow"}`} onClick={() => go({ at: "recorded", start: tour.id })}>Watch a question find its answer</button>}
            <button className={`btn big ${settings.camera || tour ? "line" : "yellow"}`} onClick={() => go({ at: "type", text: "" })}>Type your question</button>
            {library.howto && <button className="btn line big" onClick={() => go({ at: "howto" })}>How it works, in ASL</button>}
          </div>
          </div>{demo ? <HeroDemo library={library} clip={tour} onOpen={(id) => go({ at: "answers", id })} /> : star ? <button className="card star" onClick={() => go({ at: "answers", id: star.id })}><img src={media(star.answers[0], true)} alt="" /><span className="card-text"><b>{star.text}</b><span>{star.answers[0].name} answers</span></span></button> : <SeatMap library={library} />}
        </section>
        <JourneyView library={library} onPlay={(id) => go({ at: "answers", id })} />
        <section className="seats"><h2>Pick a question</h2>{(star || demo) && <SeatMap library={library} />}
          {weekOf(library).map((w) => <div className="part" key={w.id}><h3>{w.title}</h3><ul>{w.questions.map((q) => <li key={q.id}><SeatCard q={q} onOpen={() => go({ at: "answers", id: q.id })} /></li>)}</ul></div>)}
          {!library.people && <p>Have you been the only signer at a college or a job? One short answer fills a seat.</p>}</section>
      </>}
      {view.at === "camera" && <Camera onRead={read} onCancel={home} onType={() => go({ at: "type", text: "" })} />}
      {view.at === "recorded" && <AskWithRecorded key={view.start ?? "all"} clips={tour ? [tour, ...signed.filter((c) => c !== tour)] : signed} start={view.start} onRead={read} onBack={home} />}
      {view.at === "howto" && library.howto && <section className="panel"><h1 tabIndex={-1}>How it works</h1><SignedClip clip={library.howto} label={library.howto.english} autoPlay /><p className="english">{library.howto.english}</p><button className="btn yellow" onClick={home}>Back</button></section>}
      {view.at === "type" && <TypeIt start={view.text} onAsk={(t) => search({ texts: [t], signed: false })} onBack={home} />}
      {view.at === "searching" && <section className="searching"><h1 tabIndex={-1}>Looking for someone who&apos;s been there</h1>{heard(view)}<div className="crowd" aria-hidden="true">{[0, 1, 2, 3, 4].map((n) => <EmptySeat key={n} />)}</div><div className="row"><button className="btn line" onClick={home}>Cancel</button></div></section>}
      {view.at === "choose" && <Choose view={view} find={find} heard={heard(view)} onPick={(id) => go({ at: "answers", id })} onNone={() => none(view)} />}
      {view.at === "answers" && find(view.id) && <Seat key={view.id} q={find(view.id)!} searched={searched} onBack={home} />}
      {view.at === "none" && <Nobody texts={view.texts} heard={heard(view)} duty={settings.duty} travelled={!!library.journey?.answeredAt} onBack={home}><JourneyView library={library} onPlay={(id) => go({ at: "answers", id })} /></Nobody>}
      {(view.at === "unsure" || view.at === "failed") && <section className="panel"><h1 tabIndex={-1}>Is it one of these?</h1>{heard(view)}{view.at === "failed" && <p>Our search is not answering.</p>}
        <ul className="pick">{seats.map((q) => <li key={q.id}><button className="btn link" onClick={() => go({ at: "answers", id: q.id })}>{q.text}</button></li>)}</ul>
        <div className="row"><button className="btn yellow" onClick={() => none(view)}>None of these</button>{view.at === "failed" && <button className="btn line" onClick={() => search({ texts: view.texts, signed: view.signed, receipt: view.receipt })}>Try the search again</button>}<button className="btn link" onClick={home}>Back</button></div></section>}
    </main>
    <footer><p>Made by hearing people who don&apos;t sign. {library.people ? `${library.people === 1 ? "One Deaf signer" : `${library.people} Deaf signers`}${library.allPaid ? ", paid for their time," : ""} approved every clip and its English. ` : nobody}{signed.some((c) => c.label) && "Computer-generated signers only ask, never answer. "}{!settings.camera && (settings.approved ? "The camera is off right now." : "The camera stays off until Sign-Speak approves this app.")}</p>
      <p><a href={forJudges}>How it was made and tested</a> <a href="https://www.sign-speak.com/legal/customer" target="_blank" rel="noreferrer">Sign-Speak&apos;s terms</a> <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noreferrer">Privacy</a></p></footer>
  </JudgeCode>);
}

function TypeIt({ start, onAsk, onBack }: { start: string; onAsk: (t: string) => void; onBack: () => void }) {
  const [t, set] = useState(start);
  return <form className="panel" onSubmit={(e) => { e.preventDefault(); if (t.trim()) onAsk(t.trim()); }}><h1><label htmlFor="q">What do you want to ask?</label></h1><textarea id="q" data-start rows={3} maxLength={300} value={t} onChange={(e) => set(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form!.requestSubmit(); } }} /><p className="small">About your first week. Short is fine: “lunch alone”.</p><div className="row"><button className="btn yellow" disabled={!t.trim()}>Ask</button><button type="button" className="btn link" onClick={onBack}>Back</button></div></form>;
}

/** You confirm by watching real signed questions, not by checking English. */
function Choose({ view, find, heard, onPick, onNone }: { view: { result: MatchResult }; find: (id: string) => PublicQuestion | undefined; heard: React.ReactNode; onPick: (id: string) => void; onNone: () => void }) {
  const near = view.result.by === "ai" && view.result.suggestions.every((s) => s.fit === "related"), qs = view.result.suggestions.flatMap(({ questionId, why }) => { const q = find(questionId); return q ? [{ q, why }] : []; });
  return <section className="choose"><h1 tabIndex={-1}>{near ? "Not quite the same, but close:" : qs.length > 1 ? "Did you mean one of these?" : "Did you mean this?"}</h1>{heard}{view.result.fallback && <p className="small">Our main search is not answering, so a simpler one chose these.</p>}
    <ul data-n={qs.length}>{qs.map(({ q, why }) => <li key={q.id}>{q.clip ? <><SignedClip clip={q.clip} label={`${q.clip.name} signs: ${q.text}`} loop /><NotAPerson clip={q.clip} /></> : <EmptySeat>Not signed yet</EmptySeat>}<p>{q.text}</p>{why && <p className="why">Matched on “{why}”</p>}<button className="btn yellow" onClick={() => onPick(q.id)}>{near ? "Show me" : "Yes, this"}</button></li>)}</ul>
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
