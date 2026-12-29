"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import type { FamilyView } from "@/lib/types.ts";
import { AskSide, AskStep, Lesson, WatchAnswer } from "./FamilyAsk.tsx";
import { agreed, FAMILY_AGREE, livePass, upload, type Act } from "./FamilyParts.tsx";
import { listen } from "@/lib/live.ts";
import { TellSide, WordsStep } from "./FamilyTell.tsx";
import { canFilm, Film, type Take } from "./Film.tsx";
import { SignedClip } from "./SignedClip.tsx";

type Invite = { role: "invite"; name: string; answers: boolean; teller: string };
type FilmFor = { kind: "ask" } | { kind: "answer"; ask?: string; question?: string } | { kind: "back"; answer: string };
export type Place = { at: "page" } | { at: "film"; to: FilmFor } | { at: "check"; to: FilmFor; take: Take } | { at: "ask"; id?: string; text?: string; take?: Take } | { at: "answer"; id: string } | { at: "lesson"; id: string } | { at: "words"; id: string };
const both = (token: string): { teller: string; family: string } | null => { try { const x = JSON.parse(sessionStorage.getItem("sample") ?? "null"); return x && [x.teller, x.family].includes(token) ? x : null; } catch { return null; } };

export function FamilyPage({ token, agreement }: { token: string; agreement: string }) {
  const [v, setV] = useState<FamilyView | Invite | null>(null), [err, setErr] = useState(""), [place, setPlace] = useState<Place>({ at: "page" }), [film, setFilm] = useState(true), [gone, setGone] = useState(false), [pair, setPair] = useState<ReturnType<typeof both>>(null), url = `/api/family/${encodeURIComponent(token)}`, first = useRef(true), main = useRef<HTMLElement>(null);
  const load = useCallback(() => fetch(url).then(async (r) => { const b = await r.json(); if (r.ok) { setV(b); setErr(""); } else { setErr(b.error); if (r.status === 404) setV(null); } }).catch(() => setErr("The page did not load. Please try again.")), [url]);
  useEffect(() => { setFilm(canFilm()); setPair(both(token)); void load(); }, [load, token]);
  useEffect(() => { if (place.at !== "page" || gone) return; const t = setInterval(() => { if (!document.hidden) void load(); }, 8000); return () => clearInterval(t); }, [place.at, load, gone]);
  useEffect(() => { if (first.current) { first.current = false; return; } scrollTo(0, 0); main.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); }, [place]);
  const act: Act = useCallback(async (body) => {
    setErr(""); const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null), b = await r?.json().catch(() => null);
    if (!r?.ok) { setErr(b?.error ?? "That was not saved. Please try again."); return null; } if (b.view) setV(b.view); if (b.left || b.deleted) setGone(true); return b;
  }, [url]);
  const src = (id: string) => `${url}/media/${id}`, back = () => { setErr(""); setPlace({ at: "page" }); }, error = err && <p className="notice" role="alert"><b>{err}</b></p>;
  if (gone) return <main id="main"><section className="panel"><h1>Done. It is deleted.</h1><p>Your films are gone from our storage, and your link opens nothing now.</p><div className="row"><a className="btn line" href="/">First page</a></div></section></main>;
  if (!v) return <main id="main" ref={main}><section className="panel"><h1 tabIndex={-1}>{err ? "We can't open this page" : "One moment…"}</h1>{error}</section></main>;
  if (v.role === "invite") return <Join v={v} act={act} error={error} agreement={agreement} />;

  const common = { v, act, src, url, onView: setV, error, back, setPlace, film }, answer = "id" in place ? v.answers.find((a) => a.id === place.id) : undefined, teller = v.role === "teller";
  const say = (to: FilmFor) => (to.kind === "ask" ? `Sign your question to ${v.teller}` : to.kind === "answer" ? to.question || "Sign your answer" : `Sign it to ${v.teller}`);
  const cancel = (to: FilmFor) => (to.kind === "back" ? setPlace({ at: "lesson", id: to.answer }) : back());
  return <main id="main" ref={main}>
    {pair && place.at === "page" && <section className="switch" aria-label="Sample family"><p><b>Sample family: Emma, and Rosa, her Mom.</b> We wrote the words, and computer-generated signers sign them. In a real family, every film is the person themselves.</p><div className="row"><a data-step="be-family" className="btn line" aria-current={!teller ? "page" : undefined} href={`/f/${pair.family}`}>You are Emma</a><a data-step="be-teller" className="btn line" aria-current={teller ? "page" : undefined} href={`/f/${pair.teller}`}>You are Rosa ({v.teller})</a></div></section>}
    {place.at === "page" && (teller ? <TellSide {...common} /> : <AskSide {...common} />)}
    {place.at === "film" && <Film title={say(place.to)} max={place.to.kind === "answer" ? 40 : 15} onClose={() => cancel(place.to)} listen={place.to.kind === "ask" && v.canLive && agreed.get() ? (track, onText) => listen(track, livePass(url), onText) : undefined} onTake={(take) => setPlace(take.heard ? { at: "ask", take } : { at: "check", to: place.to, take })} />}
    {place.at === "check" && <Check to={place.to} take={place.take} v={v} url={url} act={act} onView={setV} again={() => setPlace({ at: "film", to: place.to })} cancel={() => cancel(place.to)} next={(id) => setPlace(place.to.kind === "ask" ? { at: "ask", id } : place.to.kind === "answer" ? { at: "words", id } : { at: "answer", id: place.to.answer })} />}
    {place.at === "ask" && <AskStep {...common} key={place.id ?? place.take?.url ?? "typed"} id={place.id} typed={place.text} take={place.take} />}
    {place.at === "answer" && answer && <WatchAnswer {...common} a={answer} />}
    {place.at === "lesson" && answer && <Lesson {...common} a={answer} />}
    {place.at === "words" && answer && <WordsStep {...common} a={answer} />}
    {"id" in place && place.at !== "ask" && !answer && <section className="panel"><h1 tabIndex={-1}>That film is not here any more</h1><div className="row"><button className="btn line" onClick={back}>Back</button></div></section>}
  </main>;
}

function Join({ v, act, error, agreement }: { v: Invite; act: Act; error: React.ReactNode; agreement: string }) {
  const [yes, setYes] = useState(false), [busy, setBusy] = useState(false);
  const open = async () => { setBusy(true); const b = await act({ action: "join", agreed: agreement }); if (b?.token) location.replace(`/f/${b.token}`); else setBusy(false); };
  return <main id="main"><section className="panel"><h1 tabIndex={-1}>{v.answers ? `${v.name}, your family wants to ask you things.` : `${v.name}, ask ${v.teller} anything.`}</h1>
    <p>{v.answers ? "They sign or write a question. You answer in your own signing, whenever you like, or you leave it. Only you decide what they see." : `Sign or write a question. If ${v.teller} has answered it before, you see it at once. If not, ${v.teller} gets your question.`}</p>
    <label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>{FAMILY_AGREE}</span></label>{error}
    <div className="row"><button data-step="join" className="btn yellow" disabled={!yes || busy} onClick={open}>Open our page</button></div><p className="small">This link works once, for one person.</p></section></main>;
}

/** Watch your own film before anything leaves this browser. */
function Check({ to, take, v, url, act, onView, again, cancel, next }: { to: FilmFor; take: Take; v: FamilyView; url: string; act: Act; onView: (v: FamilyView) => void; again: () => void; cancel: () => void; next: (id: string) => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), stop = useRef<AbortController | null>(null);
  useEffect(() => () => { stop.current?.abort(); URL.revokeObjectURL(take.url); }, [take.url]);
  const use = async () => {
    setBusy(true); setMsg("Saving. Please keep this page open."); stop.current = new AbortController();
    const of = to.kind === "answer" ? to.ask : to.kind === "back" ? to.answer : undefined, b = await upload(url, `${to.kind}${of ? `:${of}` : ""}`, take, to.kind === "answer" ? to.question : undefined, stop.current.signal); if (stop.current.signal.aborted) return;
    if ("error" in b) { setBusy(false); return setMsg(b.error); }
    onView(b.view); if (to.kind === "back" && !(await act({ action: "send-back", id: b.made }))) return setBusy(false); next(b.made);
  };
  return <section className="watch"><h1 tabIndex={-1}>Watch it first</h1><div className="one"><SignedClip src={take.url} label="Your film" autoPlay loop /><p>You. Nothing has been sent.</p></div><p className="note" role={msg && !busy ? "alert" : "status"}>{msg}</p>
    <div className="row"><button data-step="use-film" className="btn yellow" disabled={busy} onClick={use}>{to.kind === "back" ? `Send it to ${v.teller}` : "Use this film"}</button><button data-step="film-again" className="btn line" disabled={busy} onClick={again}>Film it again</button><button className="btn link" onClick={() => { stop.current?.abort(); cancel(); }}>Cancel</button></div></section>;
}
