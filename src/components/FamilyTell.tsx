"use client";
import { useEffect, useRef, useState } from "react";
import { inDanger } from "@/lib/danger.ts";
import type { AnswerView, AskView } from "@/lib/types.ts";
import { IDEAS } from "@/lib/ideas.ts";
import { type Common, KeepLink, LetRead, LinkOut, Made, Nudge, ReadAgain, Reads, readText, Still, Sure, upload, useReads } from "./FamilyParts.tsx";
import type { Place } from "./FamilyPage.tsx";
import { CantFilm, Film, type Take } from "./Film.tsx";
import { Danger } from "./parts.tsx";
import { Icon, Steps } from "./RosaParts.tsx";
import s from "./rosa.module.css";
import { SignedClip } from "./SignedClip.tsx";

type P = Common & { setPlace: (p: Place) => void; film: boolean };
/** What her film answers: somebody's question, or one that nobody asked. */
type To = { ask?: string; by?: string; text: string; signed?: boolean };
type At = { at: "now" } | { at: "film"; to: To } | { at: "check"; to: To; take?: Take; /** A ready film of the sample family. */ ready?: string } | { at: "sent"; to: To; id: string } | { at: "more" };
/** What just happened, and the way back from it. */
type Just = { say: string; ask?: string; bad?: true };

/** The side of the person who answers. One film and one big button. Nothing here needs English, has a number to reach or a time to keep. */
export function TellSide(p: P) {
  const { v, act, src, url, onView, setPlace, film, error } = p, [at, setAt] = useState<At>({ at: "now" }), [just, setJust] = useState<Just | null>(null), [busy, setBusy] = useState(false), first = useRef(true);
  const go = (to: At, say: Just | null = null) => { setJust(say); setAt(to); }, now = () => go({ at: "now" });
  // The oldest question first: a new one never pushes away the one she is watching.
  const q = v.asks.at(-1), back = q ? undefined : v.answers.flatMap((a) => a.backs.filter((b) => !b.verdict).map((b) => ({ a, b }))).at(-1), key = at.at === "now" ? q?.id ?? back?.b.id ?? "" : at.at;
  useEffect(() => { if (first.current) { first.current = false; return; } const h = document.querySelector<HTMLElement>("#main h1"); h?.focus({ preventScroll: true }); h?.closest("section")?.scrollIntoView({ block: "start" }); }, [at.at]);
  // The tablet stays in her room. If nobody touches it for five minutes, it is back on the screen where new questions arrive.
  useEffect(() => { if (at.at !== "sent" && at.at !== "more") return; let t: ReturnType<typeof setTimeout>; const again = () => { clearTimeout(t); t = setTimeout(() => { setJust(null); setAt({ at: "now" }); }, 300_000); }, on = ["pointerdown", "keydown", "scroll"]; again(); on.forEach((e) => addEventListener(e, again)); return () => { clearTimeout(t); on.forEach((e) => removeEventListener(e, again)); }; }, [at.at]);
  const take = at.at === "check" ? at.take?.url : undefined; useEffect(() => () => { if (take) URL.revokeObjectURL(take); }, [take]);
  // The page looks for new questions every few seconds, and that wipes its own error. This one stays until she presses again.
  const once = async (body: object) => { setBusy(true); const b = await act(body); setBusy(false); setJust(b ? null : { say: "That did not work. Please try again.", bad: true }); return b; };
  const leave = async (x: AskView) => { if (await once({ action: "leave-it", id: x.id })) setJust({ say: "You left it.", ask: x.id }); };
  const takeBack = async (id: string) => { if (await once({ action: "hide", id })) go({ at: "now" }, { say: "Nobody can see it now." }); };
  const more = <button data-step="more" className={s.quiet} onClick={() => go({ at: "more" })}><Icon of="more" />More</button>;
  const strip = <div role="status">{just && !(just.bad && error) && <p className={s.strip}><span>{just.say}</span>{just.ask && <button data-step="unleave" className={s.quiet} disabled={busy} onClick={() => once({ action: "unleave", id: just.ask })}><Icon of="back" />Take it back</button>}</p>}</div>;

  return <>
    {at.at === "now" && (q ? <>{inDanger(q.text) && <Danger />}<section className={s.stage} key={key}>
      {q.film && <div className={s.film}><SignedClip src={src(q.id)} poster={src(q.id) + "?poster"} label={`${q.by} asks: ${q.text}`} autoPlay /></div>}
      <div className={s.side}>{strip}{error}<Steps at="watch" /><h1 tabIndex={-1}>{q.by} asks</h1><p className={q.film ? s.asked : s.written}>“{q.text}”</p><Made made={q.made} />
        <div className={s.buttons}>{v.ready.map((r) => <button key={r.id} data-step="ready-answer" className={s.big} disabled={busy} onClick={() => go({ at: "check", to: { ask: q.id, by: q.by, text: q.text }, ready: r.id })}><Icon of="film" />Answer with a ready film</button>)}
          {film && <button data-step="film-answer" className={v.ready.length ? s.calm : s.big} onClick={() => go({ at: "film", to: { ask: q.id, by: q.by, text: q.text, signed: q.film } })}><Icon of="film" />{v.ready.length ? "Film an answer" : "Answer"}</button>}
          <button data-step="leave-it" className={s.calm} disabled={busy} onClick={() => leave(q)}><Icon of="no" />Not this one</button></div>{!film && <CantFilm />}{more}</div></section></>
      : back ? <section className={s.stage} key={key}><div className={s.film}><SignedClip src={src(back.b.id)} poster={src(back.b.id) + "?poster"} label={`${back.b.by} signs your words back`} autoPlay /></div>
        <div className={s.side}>{strip}{error}<h1 tabIndex={-1}>{back.b.by} signed it back to you</h1><p className={s.asked}>“{back.a.question}”</p><div className={s.buttons}><button data-step="understood" className={s.big} disabled={busy} onClick={() => once({ action: "verdict", id: back.b.id, value: "understood" })}><Icon of="done" />I understood you</button><button data-step="not-yet" className={s.calm} disabled={busy} onClick={() => once({ action: "verdict", id: back.b.id, value: "not-yet" })}><Icon of="back" />Not yet</button></div>{more}</div></section>
      : <section className={s.stage}><div className={s.side}>{strip}{error}<svg className={s.rest} viewBox="0 0 200 130" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round"><rect x="30" y="10" width="140" height="92" rx="10" /><path d="M75 122h50M100 102v20" /><circle cx="100" cy="42" r="13" /><path d="M72 86c0-18 11-27 28-27s28 9 28 27" /></svg><h1 tabIndex={-1}>Hello, {v.teller}.</h1><p className={s.asked}>Nobody is waiting for you. New questions come here.</p>{!film && <CantFilm />}{more}</div></section>)}
    {at.at === "film" && <Film calm title={at.to.by ? `Answer ${at.to.by}` : at.to.text} max={40} onClose={now} onTake={(t) => go({ at: "check", to: at.to, take: t })}
      remind={at.to.signed ? <div className={s.again}><SignedClip src={src(at.to.ask!)} poster={src(at.to.ask!) + "?poster"} label={`${at.to.by} asks: ${at.to.text}`} /></div> : at.to.by && <p className={s.asked}>“{at.to.text}”</p>} />}
    {at.at === "check" && <Check {...p} to={at.to} take={at.take} ready={at.ready} again={() => go({ at: "film", to: at.to })} cancel={now} sent={(id) => go({ at: "sent", to: at.to, id })} />}
    {at.at === "sent" && <section className={s.stage}><div className={s.film}><SignedClip src={src(at.id)} poster={src(at.id) + "?poster"} label="Your film" /></div>
      <div className={s.side}><Icon of="done" className={s.done} />{strip}{error}<h1 tabIndex={-1}>{at.to.by ?? "Your family"} has your film</h1>
        <div className={s.buttons}><button data-step="next" className={s.big} onClick={now}><Icon of="done" />OK</button><button data-step="take-it-back" className={s.calm} disabled={busy} onClick={() => takeBack(at.id)}><Icon of="back" />Take it back</button></div>
        <button data-step="english" className={s.quiet} onClick={() => setPlace({ at: "words", id: at.id })}>Add English</button></div></section>}
    {at.at === "more" && <More {...p} takeBack={takeBack} close={now} start={(text) => go({ at: "film", to: { text } })} />}
  </>;
}

/** She watches her film before anybody else can. One press sends it, without a word of English. */
function Check({ to, take, ready, v, src, url, act, onView, film, again, cancel, sent }: P & { to: To; take?: Take; ready?: string; again: () => void; cancel: () => void; sent: (id: string) => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), stop = useRef<AbortController | null>(null), made = useRef("");
  useEffect(() => () => stop.current?.abort(), []);
  const send = async () => {
    setBusy(true); setMsg("Sending…"); const mine = (stop.current = new AbortController()), fail = (m = "Not sent. Your film is still here. Please try again.") => { setBusy(false); setMsg(m); };
    // If only the last part fails, the next press does not store the film a second time.
    if (!made.current && take) { const b = await upload(url, `answer${to.ask ? `:${to.ask}` : ""}`, take, to.text, mine.signal); if (mine.signal.aborted) return; if ("error" in b) return fail(b.error); made.current = b.made; onView(b.view); }
    if (!made.current) { const b = await act({ action: "ready", id: ready, value: to.ask }); if (mine.signal.aborted) return; if (!b) return fail(); made.current = String(b.made); }
    const b = await act({ action: "send", id: made.current }); if (mine.signal.aborted) return; if (b) sent(made.current); else fail();
  };
  return <section className={s.stage}><div className={s.film}><SignedClip src={take?.url ?? src(ready!)} label="Your film" autoPlay loop /></div>
    <div className={s.side}><Steps at="send" /><h1 tabIndex={-1}>Watch it first</h1><p className={s.asked}>Nobody has seen it yet.</p><Made made={v.ready.some((r) => r.id === ready) || undefined} />{msg && !busy ? <p className="notice" role="alert"><b>{msg}</b></p> : <p className="note" role="status">{msg}</p>}
      <div className={s.buttons}><button data-step="use-film" className={s.big} disabled={busy} onClick={send}><Icon of="send" />Send it</button>{film && <button data-step="film-again" className={s.calm} disabled={busy} onClick={again}><Icon of="film" />{take ? "Film it again" : "Film my own"}</button>}</div>
      <button data-step="cancel" className={s.quiet} onClick={cancel}><Icon of="no" />Cancel</button></div></section>;
}

/** Everything that she does not need every day, behind one quiet button. */
function More({ v, act, src, setPlace, film, error, takeBack, close, start }: P & { takeBack: (id: string) => void; close: () => void; start: (question: string) => void }) {
  const [own, setOwn] = useState(""), [name, setName] = useState(""), [link, setLink] = useState<{ name: string; link: string } | null>(null);
  const ideas = IDEAS.filter((i) => !v.answers.some((a) => a.question === i) && !v.asks.some((q) => q.text === i)).slice(0, 4);
  const invite = async (body: object, who: string) => { const b = await act(body); if (b) { setLink({ name: who, link: `${location.origin}/f/${b.invite}` }); setName(""); } };
  return <><section className="asktop"><h1 tabIndex={-1}>More</h1>{error}<div className="row"><button data-step="close-more" className="btn yellow" onClick={close}>Back to the questions</button></div></section>
    <section><h2>Your answers</h2>{v.answers.length ? <ul className="answers">{v.answers.map((a) => <li key={a.id}><Still src={src(a.id)} /><p><b>{a.question}</b></p><p>{a.english ? `“${a.english}”` : a.shown ? "No English yet." : "Only you can see this one."}</p>{a.english && a.englishBy && <p>English by {a.englishBy}.</p>}{a.backs.filter((b) => b.verdict).map((b) => <div key={b.id}><p>{b.by} signed it back. You said: {b.verdict === "understood" ? "I understood you." : "Not yet."}</p><Reads r={b.reading} /></div>)}<div className="row">{a.shown ? <button data-step="hide" className="btn line" onClick={() => takeBack(a.id)}>Take it back</button> : <button data-step="send-old" className="btn yellow" onClick={() => act({ action: "send", id: a.id })}>Send it</button>}<button data-step="words" className="btn line" onClick={() => setPlace({ at: "words", id: a.id })}>{a.english ? "Watch or change" : "Watch or add English"}</button>{a.shown && a.askedBy && <Nudge name={a.askedBy} text={`I answered you on our page: “${a.question}”`} />}<a href={src(a.id)} download={`${a.question.replace(/[^\p{L}\p{N} ]/gu, "")}.mp4`}>Save the film</a><Sure label="Delete" sure="Delete this film for everybody?" onYes={() => act({ action: "delete", id: a.id })} /></div></li>)}</ul> : <p>None yet. Short is good: up to 40 seconds.</p>}</section>
    <section><h2>Tell them something nobody asked</h2><ul className="ideas">{ideas.map((i) => <li key={i}><button className="btn line" disabled={!film} onClick={() => start(i)}>{i}</button></li>)}</ul>
      <form className="typeask" onSubmit={(e) => { e.preventDefault(); if (own.trim()) start(own.trim()); }}><label htmlFor="own">Or your own. What question does it answer?</label><div className="row"><input id="own" type="text" maxLength={200} autoComplete="off" value={own} onChange={(e) => setOwn(e.target.value)} /><button data-step="film-own" className="btn ink" disabled={!film || !own.trim()}>Film it</button></div></form></section>
    <section className="settings"><h2>Your family</h2>{v.people.length > 0 && <ul className="people">{v.people.map((p) => <li key={p.id}><b>{p.name}</b> {!p.joined && "has not opened the link yet."} <button className="btn link" onClick={() => invite({ action: "reinvite", id: p.id }, p.name)}>New link</button><Sure label="Take off this page" sure={`Take ${p.name} off, and delete their films?`} onYes={() => act({ action: "remove", id: p.id })} /></li>)}</ul>}
      {link ? <LinkOut link={link.link} name={link.name} /> : null}<form className="typeask" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void invite({ action: "invite", name }, name.trim()); }}><label htmlFor="who">Who else may ask you?</label><div className="row"><input id="who" type="text" maxLength={40} autoComplete="off" value={name} onChange={(e) => setName(e.target.value)} /><button className="btn ink" disabled={!name.trim()}>Get their link</button></div></form>
      <KeepLink /><p>A tablet in your room? Open this link on it. It starts on your questions every day.</p><Sure step="delete-all" label="Delete everything" sure="Every film, question and link of this page will be deleted. It can't be undone." onYes={() => act({ action: "delete-all" })} /></section></>;
}

/** The English is theirs. IRIS may write a first draft, and the person corrects it before anybody can find it. */
export function WordsStep({ v, act, src, url, onView, error, back, a }: P & { a: AnswerView }) {
  const [english, setE] = useState(a.english), [question, setQ] = useState(a.question), [busy, setBusy] = useState(false), used = useRef(!!a.english), done = a.shown && !!a.english, draft = done ? "" : readText(a.draft); useReads(a.id, a.draft, url, onView);
  useEffect(() => { if (draft && !used.current) { used.current = true; setE(draft); } }, [draft]);
  const show = async () => { setBusy(true); const b = await act({ action: "words", id: a.id, text: english, value: question }); setBusy(false); if (b) back(); };
  return <>{inDanger(english) && <Danger />}<section className="panel"><h1 tabIndex={-1}>{done ? "Your answer" : "What did you say, in English?"}</h1><SignedClip src={src(a.id)} poster={src(a.id) + "?poster"} label="Your film" autoPlay /><Made made={a.made} />{!done && <Reads r={a.draft} />}{draft && <p>IRIS makes mistakes, more with stories. Please correct it: your family sees your words, not IRIS&apos;s.</p>}
    {!done && <ReadAgain id={a.id} r={a.draft} canRead={a.canRead} act={async (b) => { used.current = false; return act(b); }} />}
    {a.canRead && !a.draft && !done && <details open={a.made}><summary>Let IRIS write a first draft</summary>{a.shown && <p>Your family sees the draft too, marked as not checked.</p>}<LetRead id={a.id} label="Write a draft" act={act} made={a.made} /></details>}
    <label htmlFor="aq">The question it answers</label><input id="aq" type="text" maxLength={200} value={question} onChange={(e) => setQ(e.target.value)} />
    <label htmlFor="en">Your words</label><textarea id="en" rows={3} maxLength={400} value={english} onChange={(e) => setE(e.target.value)} />{error}
    <div className="row"><button data-step="show" className="btn yellow" disabled={busy || !english.trim() || !question.trim()} onClick={show}>{a.shown ? "Save" : "Show it to my family"}</button><button className="btn link" onClick={back}>{a.shown ? "Back" : "Not now"}</button></div>{a.shown && !a.english && <p className="small">Your family has your film. English is not needed.</p>}{!a.shown && <p className="small">Nobody but you can see it until you press the button. You can hide or delete it at any time.</p>}</section></>;
}
