"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { inDanger } from "@/lib/danger.ts";
import type { AnswerView, AskView } from "@/lib/types.ts";
import { IDEAS } from "@/lib/ideas.ts";
import type { Found } from "@/lib/search.ts";
import { READ_CONSENT } from "@/lib/gate.ts";
import { readClipLive } from "@/lib/live.ts";
import { agreed, type Common, KeepLink, Keeps, LetRead, LinkOut, livePass, Made, Nudge, ReadAgain, Reads, readText, signs, Still, Sure, upload, useReads } from "./FamilyParts.tsx";
import type { Place } from "./FamilyPage.tsx";
import { NoEnglish } from "./NoEnglish.tsx";
import { CantFilm, openCamera, type Take } from "./Film.tsx";
import { Danger, Terms } from "./parts.tsx";
import { SignedClip } from "./SignedClip.tsx";

type P = Common & { setPlace: (p: Place) => void; film: boolean };

/** The family's side: one question, and everything already answered. */
export function AskSide({ v, act, src, setPlace, film, error }: P) {
  const [text, setText] = useState(""), [link, setLink] = useState(""), [busy, setBusy] = useState(false), [live, setLive] = useState(false), drafts = v.asks.filter((q) => q.state === "draft"), sent = v.asks.filter((q) => q.state !== "draft");
  useEffect(() => setLive(agreed.get()), []);
  const known = [...v.answers.map((a) => a.question), ...v.asks.map((q) => q.text)], ideas = IDEAS.filter((i) => !known.includes(i)).slice(0, 4);
  const ready = async (id: string) => { setBusy(true); const b = await act({ action: "ready", id }); setBusy(false); if (b) setPlace({ at: "ask", id: String(b.made) }); };
  return <><section className="asktop"><h1 tabIndex={-1}>Ask {v.teller} anything.</h1>{error}
      {v.ready.length > 0 && <div className="readyasks"><h2>Pick a signed question</h2><ul>{v.ready.map((r) => <li key={r.id}><button data-step="ready-ask" disabled={busy} onClick={() => ready(r.id)}><Still src={src(r.id)} /><span>“{r.text}”</span></button></li>)}</ul></div>}
      <div className="row">{film && <button data-step="sign-ask" className={v.ready.length ? "btn line" : "btn yellow big"} onClick={() => setPlace({ at: "film", to: { kind: "ask" } })}>Sign your question</button>}</div>{film && v.canLive && <label className="check"><input type="checkbox" checked={live} onChange={(e) => { setLive(e.target.checked); agreed.set(e.target.checked); }} /><span>Let IRIS 5 read while I sign. While I film a question, my camera picture goes to Sign-Speak, a US company. <Keeps />I am 18 or over, and I agree to their <Terms />.</span></label>}{!film && <CantFilm />}
      <form className="typeask" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setPlace({ at: "ask", text: text.trim() }); }}><label htmlFor="ask">Or write it</label><div className="row"><input id="ask" type="text" maxLength={300} autoComplete="off" value={text} onChange={(e) => setText(e.target.value)} /><button data-step="write-ask" className="btn line" disabled={!text.trim()}>Ask</button></div></form>
      {ideas.length > 0 && !v.ready.length && <div><h2>Don&apos;t know what to ask?</h2><ul className="ideas">{ideas.map((i) => <li key={i}><button className="btn line" onClick={() => setPlace({ at: "ask", text: i })}>{i}</button></li>)}</ul></div>}</section>
    {!v.tellerJoined && <section className="panel"><h2>{v.teller} is not here yet</h2><p>Nobody answers without agreeing first. Send {v.teller} their own link.</p>{link ? <LinkOut link={link} name={v.teller} /> : <div className="row"><button data-step="teller-link" className="btn yellow" onClick={async () => { const b = await act({ action: "invite-teller" }); if (b) setLink(`${location.origin}/f/${b.invite}`); }}>Get {v.teller}&apos;s link</button></div>}</section>}
    {(sent.length > 0 || drafts.length > 0) && <section><h2>Your questions</h2><ul className="asks">{[...sent, ...drafts].map((q) => <Mine key={q.id} q={q} v={v} act={act} setPlace={setPlace} />)}</ul></section>}
    <section><h2>{v.teller}&apos;s answers</h2>{v.answers.length ? <ul className="answers">{v.answers.map((a) => <li key={a.id}><button onClick={() => setPlace({ at: "answer", id: a.id })}><Still src={src(a.id)} /><span>{a.question}</span></button></li>)}</ul> : <p>None yet. Ask the first question.</p>}</section>
    <section className="settings"><KeepLink /><Sure label="Leave this page" sure="Your own films and questions will be deleted." onYes={() => act({ action: "leave" })} /></section></>;
}
function Mine({ q, v, act, setPlace }: { q: AskView; v: P["v"]; act: P["act"]; setPlace: P["setPlace"] }) {
  const forget = () => act({ action: "forget", id: q.id });
  return <li><p><b>{q.text ? `“${q.text}”` : "A question you signed"}</b></p>
    <p>{q.state === "answered" ? `${v.teller} answered you.` : q.state === "left" ? `${v.teller} left this one.` : q.state === "waiting" ? `${v.teller} has your question.` : "Not sent yet."}</p>
    <div className="row">{q.state === "answered" && <button data-step="watch-answer" className="btn yellow" onClick={async () => { setPlace({ at: "answer", id: q.answer! }); await forget(); }}>Watch the answer</button>}{q.state === "waiting" && <Nudge name={v.teller} text={`I asked you something on our page: “${q.text}”`} />}{q.state === "draft" && <button data-step="go-on" className="btn line" onClick={() => setPlace({ at: "ask", id: q.id })}>Go on</button>}{q.state !== "answered" && <button data-step="take-back" className="btn link" onClick={forget}>{q.state === "left" ? "OK" : "Take it back"}</button>}</div></li>;
}

/** Reads the question, offers what was answered before, and plays nothing until the person who asked says yes. */
export function AskStep({ v, act, src, url, onView, error, back, setPlace, id, typed, take }: P & { id?: string; typed?: string; take?: Take }) {
  const q = v.asks.find((x) => x.id === id), draft = q?.draft, [text, setText] = useState(typed ?? take?.heard ?? q?.text ?? ""), [found, setFound] = useState<(Found & { for: string }) | null>(null), [busy, setBusy] = useState(false), read = readText(draft), [peek, setPeek] = useState(""), used = useRef(false), clip = useRef<HTMLVideoElement>(null), begun = useRef(false), [quick, setQuick] = useState<string | null>(null), [wrong, setWrong] = useState(""), result = useRef<HTMLHeadingElement>(null);
  useReads(id, draft, url, onView);
  const look = useCallback(async (t: string) => { setBusy(true); const b = await act({ action: "find", text: t }); setBusy(false); if (b) { setPeek(""); setFound({ ...(b.found as Found), for: t }); } }, [act]);
  useEffect(() => { if (used.current) return; const t = typed ?? take?.heard ?? read; if (t) { used.current = true; setText(t); void look(t); } }, [typed, take, read, look]);
  useEffect(() => () => { if (take) URL.revokeObjectURL(take.url); }, [take]);
  useEffect(() => { if (!found) return; result.current?.focus({ preventScroll: true }); /* On a phone the film fills the screen, and this is the moment that counts. */ result.current?.closest(".found")?.scrollIntoView({ block: "nearest" }); }, [found]);
  const changed = !!found && found.for !== text.trim(), hits = (found?.ids ?? []).flatMap((x) => v.answers.find((a) => a.id === x) ?? []), told = found?.kind === "answered" && hits.length > 0, made = q?.made, canRead = !!q?.canRead;
  /** The sample films: one tick for all of them. Live if there is a line, else as a file. */
  const start = useCallback(async () => {
    if (begun.current || !id) return; begun.current = true; let alive = true;
    if (v.canLive && clip.current) try { setQuick(""); const h = await readClipLive(livePass(url), clip.current, setQuick, () => alive && !!clip.current); if (h.final.trim() && (await act({ action: "heard", id, text: h.final.trim() }))) return; } catch { /* The file way is slower, and always there. */ } finally { alive = false; setQuick(null); }
    if (!(await act({ action: "read", id, consent: READ_CONSENT }))) begun.current = false;
  }, [id, v.canLive, url, act]);
  useEffect(() => { if (made && canRead && !draft && agreed.get()) void start(); }, [made, canRead, draft, start]);
  const again = async () => { begun.current = false; used.current = false; await start(); return {}; };
  // The question has found its answer, so its film has no more work to do.
  const yes = async (a: AnswerView) => { setBusy(true); await act({ action: "meant", id: a.id, text: found!.for }); if (id) await act({ action: "forget", id }); setPlace({ at: "answer", id: a.id }); };
  const send = async () => { setBusy(true); setWrong(""); let of = id;
    // A question that was read live is stored only now, when somebody has to see it.
    if (take) { const u = await upload(url, "ask", take); if ("error" in u) { setBusy(false); return setWrong(u.error); } of = u.made; onView(u.view); }
    const b = await act({ action: "ask", id: of, text: text.trim() }); setBusy(false); if (b) back(); };
  const open = !id || !!draft || !q?.canRead;
  return <>{inDanger(text) && <Danger />}<section className="panel wide"><h1 tabIndex={-1}>Your question</h1>{error}
    {id && <div className="askfilm"><SignedClip src={src(id)} poster={src(id) + "?poster"} label="Your signed question" ref={clip} busy={quick !== null} loop={draft?.state === "working"} autoPlay={!(made && v.canLive)} /><Made made={made} /></div>}{take && <div className="askfilm"><SignedClip src={take.url} label="Your signed question" autoPlay /><p className="irisread">IRIS read: <b>“{take.heard}”</b></p><button className="btn link" onClick={() => setPlace({ at: "film", to: { kind: "ask" } })}>Film it again</button></div>}{quick !== null && <p className="irisread">{quick ? <b>“{quick}”</b> : "IRIS is watching…"}</p>}
    {id && !draft && q?.canRead && quick === null && !(made && !error && (begun.current || agreed.get())) && <LetRead id={id} label="Read my question" act={made ? async () => { await start(); return {}; } : act} made={made} />}<Reads r={draft} />{id && quick === null && <ReadAgain id={id} r={draft} canRead={canRead} act={again} />}
    {id && !q?.canRead && !draft && <p>{made ? "IRIS is switched off right now. Please write the question." : "IRIS stays off for people's own films until Sign-Speak approves this app. Please write what you signed."}</p>}
    {open && draft?.state !== "working" && <form onSubmit={(e) => { e.preventDefault(); void look(text.trim()); }}><label htmlFor="q">{read || take ? "Not quite right? Change it here." : "In English"}</label><textarea id="q" rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} />{(!found || changed) && <div className="row"><button data-step="find" className="btn yellow" disabled={busy || !text.trim()}>Find the answer</button></div>}</form>}
    {id && !draft && q?.canRead && <details><summary>I would rather write it</summary><form onSubmit={(e) => { e.preventDefault(); void look(text.trim()); }}><label htmlFor="q2">In English</label><textarea id="q2" rows={2} maxLength={300} value={text} onChange={(e) => setText(e.target.value)} /><div className="row"><button data-step="find" className="btn line" disabled={busy || !text.trim()}>Find the answer</button></div></form></details>}
    {/* With saved words nobody has to wait for new ones. */}{found && !changed && (!!draft?.saved || (draft?.state !== "working" && quick === null)) && <div className="found"><h2 ref={result} tabIndex={-1}>{told ? (hits.length > 1 ? "Did you mean one of these?" : "Did you mean this?") : hits.length > 1 ? `${v.teller} may have told you this. Is it one of these?` : hits.length ? `${v.teller} may have told you this. Is it this one?` : `${v.teller} never told you that.`}</h2>
      {told && <ul className="answers">{hits.map((a) => <li key={a.id}><button data-step="yes-play" disabled={busy} onClick={() => yes(a)}><Still src={src(a.id)} /><span>{a.question}</span><b className="btn yellow">Yes, play it</b></button></li>)}</ul>}
      {!told && hits.length > 0 && <div className="near"><ul className="answers">{hits.map((a) => <li key={a.id}>{peek === a.id ? <><SignedClip src={src(a.id)} poster={src(a.id) + "?poster"} label={signs(v.teller, a)} autoPlay /><p><b>{a.question}</b></p><p>{a.english ? `“${a.english}”` : "No English yet."}</p><Made made={a.made} /><button data-step="that-answers" className="btn line" disabled={busy} onClick={() => yes(a)}>That answers me</button></> : <button data-step="play-close" onClick={() => setPeek(a.id)}><Still src={src(a.id)} /><span>{a.question}</span><b className="btn line">Watch it</b></button>}</li>)}</ul></div>}
      <div className="row"><button data-step="ask-her" className={told ? "btn line big" : "btn yellow big"} disabled={busy} onClick={send}>{told ? `No. Ask ${v.teller}` : `Ask ${v.teller}`}</button></div><p>{v.teller} gets your words{id || take ? " and your film" : ""}, and can answer or leave it. An answer is for the whole family.</p>{wrong && <p className="notice" role="alert"><b>{wrong}</b></p>}</div>}
    <div className="row"><button data-step="back" className="btn link" onClick={back}>Back</button></div></section></>;
}

/** The person, large. Nothing on this screen was made by AI, unless the label says so. */
export function WatchAnswer({ v, act, src, a, setPlace, back, error, url, onView, film }: P & { a: AnswerView }) {
  const mine = a.backs[0]; useReads(mine?.id, mine?.reading, url, onView);
  return <><section className="watch"><h1 tabIndex={-1}>{a.question}</h1><div className="one"><SignedClip src={src(a.id)} poster={src(a.id) + "?poster"} label={signs(v.teller, a)} autoPlay />{a.english ? <p className="english">“{a.english}”</p> : <NoEnglish v={v} a={a} act={act} url={url} onView={onView} />}<Made made={a.made} />{a.english && a.englishBy ? <p className="small">English by {a.englishBy}.</p> : !a.made && <p className="small">{v.teller}&apos;s own film{a.english && ", and own words"}.</p>}</div>{error}
      <div className="row">{film && a.seconds <= 15 && <button data-step="sign-back" className="btn yellow" onClick={() => setPlace({ at: "lesson", id: a.id })}>Sign it back</button>}<button data-step="ask-more" className="btn line" onClick={back}>Ask something else</button></div></section>
    {a.backs.length > 0 && <section><h2>You signed it back</h2><ul className="answers">{a.backs.map((t) => <li key={t.id}><SignedClip src={src(t.id)} poster={src(t.id) + "?poster"} label="You sign it back" /><p className="verdict">{t.verdict === "understood" ? `${v.teller}: “I understood you.”` : t.verdict === "not-yet" ? `${v.teller}: “Not yet.”` : t.sent ? `${v.teller} has it.` : "Not sent."}</p>
      <Reads r={t.reading} />{t.canRead && !t.reading && <details><summary>See what IRIS reads</summary><LetRead id={t.id} label="Read my film" act={act} /></details>}<Sure label="Delete" sure="Delete this film?" onYes={() => act({ action: "delete-back", id: t.id })} /></li>)}</ul></section>}</>;
}

/** Learn it from the person who said it: their film, beside your mirror. */
export function Lesson({ v, src, a, setPlace }: P & { a: AnswerView }) {
  const [flip, setFlip] = useState(false), [mirror, setMirror] = useState(true), me = useRef<HTMLVideoElement>(null);
  useEffect(() => { let gone = false, st: MediaStream | undefined; openCamera().then((x) => { st = x; if (gone) return x.getTracks().forEach((t) => t.stop()); if (me.current) me.current.srcObject = x; }).catch(() => setMirror(false)); return () => { gone = true; st?.getTracks().forEach((t) => t.stop()); }; }, []);
  return <section className="learn"><h1 tabIndex={-1}>{a.english ? `“${a.english}”` : a.question}</h1><div className="lesson" data-mirror={mirror}><SignedClip src={src(a.id)} label={signs(v.teller, a)} autoPlay loop flip={flip} />{mirror && <div className="mirror"><video ref={me} autoPlay muted playsInline aria-label="You, like in a mirror" /></div>}</div>
    <p className="small">Use your own main hand. <button className="btn link" aria-pressed={flip} onClick={() => setFlip(!flip)}>{flip ? "Turn it back" : "Turn the picture around"}</button></p>
    <div className="row"><button data-step="film-back" className="btn yellow big" onClick={() => setPlace({ at: "film", to: { kind: "back", answer: a.id } })}>I&apos;m ready to film</button><button className="btn link" onClick={() => setPlace({ at: "answer", id: a.id })}>Back</button></div></section>;
}
