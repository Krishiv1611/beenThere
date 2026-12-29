"use client";
import { useEffect, useRef, useState } from "react";
import { inDanger } from "@/lib/danger.ts";
import type { AnswerView } from "@/lib/types.ts";
import { IDEAS } from "@/lib/ideas.ts";
import { type Common, KeepLink, LetRead, LinkOut, Made, Nudge, ReadAgain, Reads, readText, Still, Sure, useReads } from "./FamilyParts.tsx";
import type { Place } from "./FamilyPage.tsx";
import { CantFilm } from "./Film.tsx";
import { Danger } from "./parts.tsx";
import { SignedClip } from "./SignedClip.tsx";

type P = Common & { setPlace: (p: Place) => void; film: boolean };

/** The side of the person who answers. Nothing here has a number to reach or a time to keep. */
export function TellSide({ v, act, src, setPlace, film, error }: P) {
  const [own, setOwn] = useState(""), [name, setName] = useState(""), [link, setLink] = useState<{ name: string; link: string } | null>(null), [busy, setBusy] = useState(false);
  const ideas = IDEAS.filter((i) => !v.answers.some((a) => a.question === i) && !v.asks.some((q) => q.text === i)).slice(0, 4), backs = v.answers.flatMap((a) => a.backs.filter((b) => !b.verdict).map((b) => ({ a, b })));
  const ready = async (id: string, ask: string) => { setBusy(true); const b = await act({ action: "ready", id, value: ask }); setBusy(false); if (b) setPlace({ at: "words", id: String(b.made) }); };
  const invite = async (body: object, who: string) => { const b = await act(body); if (b) { setLink({ name: who, link: `${location.origin}/f/${b.invite}` }); setName(""); } };
  return <><section className="asktop"><h1 tabIndex={-1}>{v.asks.length ? "Your family is asking." : `Hello, ${v.teller}.`}</h1>{error}
      {v.asks.length ? <ul className="inbox">{v.asks.map((q) => <li key={q.id}>{q.film && <div><SignedClip src={src(q.id)} poster={src(q.id) + "?poster"} label={`${q.by} asks: ${q.text}`} /><Made made={q.made} /></div>}<div>{inDanger(q.text) && <Danger />}<p>{q.by} asks</p><h2>“{q.text}”</h2>
        <div className="row">{v.ready.map((r) => <button key={r.id} data-step="ready-answer" className="btn yellow" disabled={busy} onClick={() => ready(r.id, q.id)}>Answer with a ready film</button>)}{film && <button data-step="film-answer" className={v.ready.length ? "btn line" : "btn yellow"} onClick={() => setPlace({ at: "film", to: { kind: "answer", ask: q.id, question: q.text } })}>{v.ready.length ? "Film an answer" : "Answer"}</button>}<button data-step="leave-it" className="btn link" onClick={() => act({ action: "leave-it", id: q.id })}>Leave it</button></div></div></li>)}</ul> : <p className="lead">Nobody is waiting for you. New questions come here.</p>}{!film && <CantFilm />}</section>
    {backs.length > 0 && <section><h2>They signed it back to you</h2><ul className="answers">{backs.map(({ a, b }) => <li key={b.id}><SignedClip src={src(b.id)} poster={src(b.id) + "?poster"} label={`${b.by} signs your words back`} /><p>{b.by}, about “{a.question}”</p><div className="row"><button data-step="understood" className="btn yellow" onClick={() => act({ action: "verdict", id: b.id, value: "understood" })}>I understood you</button><button data-step="not-yet" className="btn line" onClick={() => act({ action: "verdict", id: b.id, value: "not-yet" })}>Not yet</button></div></li>)}</ul></section>}
    <section><h2>Tell them something nobody asked</h2><ul className="ideas">{ideas.map((i) => <li key={i}><button className="btn line" disabled={!film} onClick={() => setPlace({ at: "film", to: { kind: "answer", question: i } })}>{i}</button></li>)}</ul>
      <form className="typeask" onSubmit={(e) => { e.preventDefault(); if (own.trim()) setPlace({ at: "film", to: { kind: "answer", question: own.trim() } }); }}><label htmlFor="own">Or your own. What question does it answer?</label><div className="row"><input id="own" type="text" maxLength={200} autoComplete="off" value={own} onChange={(e) => setOwn(e.target.value)} /><button data-step="film-own" className="btn ink" disabled={!film || !own.trim()}>Film it</button></div></form></section>
    <section><h2>Your answers</h2>{v.answers.length ? <ul className="answers">{v.answers.map((a) => <li key={a.id}><Still src={src(a.id)} /><p><b>{a.question}</b></p><p>{a.shown ? `“${a.english}”` : "Only you can see this one."}</p>{a.backs.filter((b) => b.verdict).map((b) => <div key={b.id}><p>{b.by} signed it back. You said: {b.verdict === "understood" ? "I understood you." : "Not yet."}</p><Reads r={b.reading} /></div>)}<div className="row"><button className="btn line" onClick={() => setPlace({ at: "words", id: a.id })}>{a.shown ? "Watch or change" : "Finish it"}</button>{a.shown && a.askedBy && <Nudge name={a.askedBy} text={`I answered you on our page: “${a.question}”`} />}{a.shown && <button data-step="hide" className="btn link" onClick={() => act({ action: "hide", id: a.id })}>Hide</button>}<a href={src(a.id)} download={`${a.question.replace(/[^\p{L}\p{N} ]/gu, "")}.mp4`}>Save the film</a><Sure label="Delete" sure="Delete this film for everybody?" onYes={() => act({ action: "delete", id: a.id })} /></div></li>)}</ul> : <p>None yet. Short is good: up to 40 seconds.</p>}</section>
    <section className="settings"><h2>Your family</h2>{v.people.length > 0 && <ul className="people">{v.people.map((p) => <li key={p.id}><b>{p.name}</b> {!p.joined && "has not opened the link yet."} <button className="btn link" onClick={() => invite({ action: "reinvite", id: p.id }, p.name)}>New link</button><Sure label="Take off this page" sure={`Take ${p.name} off, and delete their films?`} onYes={() => act({ action: "remove", id: p.id })} /></li>)}</ul>}
      {link ? <LinkOut link={link.link} name={link.name} /> : null}<form className="typeask" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void invite({ action: "invite", name }, name.trim()); }}><label htmlFor="who">Who else may ask you?</label><div className="row"><input id="who" type="text" maxLength={40} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn ink" disabled={!name.trim()}>Get their link</button></div></form>
      <KeepLink /><Sure step="delete-all" label="Delete everything" sure="Every film, question and link of this page will be deleted. It can't be undone." onYes={() => act({ action: "delete-all" })} /></section></>;
}

/** The English is theirs. IRIS may write a first draft, and the person corrects it before anybody can find it. */
export function WordsStep({ v, act, src, url, onView, error, back, a }: P & { a: AnswerView }) {
  const [english, setE] = useState(a.english), [question, setQ] = useState(a.question), [busy, setBusy] = useState(false), used = useRef(!!a.english), draft = a.shown ? "" : readText(a.draft); useReads(a.id, a.draft, url, onView);
  useEffect(() => { if (draft && !used.current) { used.current = true; setE(draft); } }, [draft]);
  const show = async () => { setBusy(true); const b = await act({ action: "words", id: a.id, text: english, value: question }); setBusy(false); if (b) back(); };
  return <>{inDanger(english) && <Danger />}<section className="panel"><h1 tabIndex={-1}>{a.shown ? "Your answer" : "What did you say, in English?"}</h1><SignedClip src={src(a.id)} poster={src(a.id) + "?poster"} label="Your film" autoPlay /><Made made={a.made} />{!a.shown && <Reads r={a.draft} />}{draft && <p>IRIS makes mistakes, more with stories. Please correct it: your family sees your words, not IRIS&apos;s.</p>}
    {!a.shown && <ReadAgain id={a.id} r={a.draft} canRead={a.canRead} act={async (b) => { used.current = false; return act(b); }} />}
    {a.canRead && !a.draft && !a.shown && <details open={a.made}><summary>Let IRIS write a first draft</summary><LetRead id={a.id} label="Write a draft" act={act} made={a.made} /></details>}
    <label htmlFor="aq">The question it answers</label><input id="aq" type="text" maxLength={200} value={question} onChange={(e) => setQ(e.target.value)} />
    <label htmlFor="en">Your words</label><textarea id="en" rows={3} maxLength={400} value={english} onChange={(e) => setE(e.target.value)} />{error}
    <div className="row"><button data-step="show" className="btn yellow" disabled={busy || !english.trim() || !question.trim()} onClick={show}>{a.shown ? "Save" : "Show it to my family"}</button><button className="btn link" onClick={back}>{a.shown ? "Back" : "Not now"}</button></div>{!a.shown && <p className="small">Nobody but you can see it until you press the button. You can hide or delete it at any time.</p>}</section></>;
}
