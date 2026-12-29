"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { inDanger } from "@/lib/danger.ts";
import { AGREEMENT, READ_CONSENT } from "@/lib/gate.ts";
import type { PairView, ReadView, SentenceView, TryView } from "@/lib/types.ts";
import { canFilm, CantFilm, Film, openCamera, type Take } from "./Film.tsx";
import { AGREE, Danger, Outline, Terms } from "./parts.tsx";
import { SignedClip } from "./SignedClip.tsx";

type Invite = { role: "invite"; from: string; to: string };
type Place = { at: "page" } | { at: "film"; for: "sentence" | "slower" | "try"; id?: string } | { at: "watch"; for: "sentence" | "slower" | "try"; id?: string; take: Take } | { at: "words"; id: string } | { at: "learn"; id: string } | { at: "together"; id: string; tryId: string };
type Act = (body: object) => Promise<Record<string, unknown> | null>;

export function PairPage({ token }: { token: string }) {
  const [v, setV] = useState<PairView | Invite | null>(null), [err, setErr] = useState(""), [place, setPlace] = useState<Place>({ at: "page" }), [film, setFilm] = useState(true), url = `/api/pair/${encodeURIComponent(token)}`, first = useRef(true), main = useRef<HTMLElement>(null);
  const load = useCallback(() => fetch(url).then(async (r) => { const b = await r.json(); if (r.ok) { setV(b); setErr(""); } else { setErr(b.error); if (r.status === 404) setV(null); } }).catch(() => setErr("The page did not load. Please try again.")), [url]);
  useEffect(() => { setFilm(canFilm()); void load().then(() => { if (location.hash === "#new") { history.replaceState(null, "", location.pathname); if (canFilm()) setPlace({ at: "film", for: "sentence" }); } }); }, [load]);
  useEffect(() => { if (place.at !== "page") return; const t = setInterval(() => { if (!document.hidden) void load(); }, 8000); return () => clearInterval(t); }, [place.at, load]);
  useEffect(() => { if (first.current) { first.current = false; return; } scrollTo(0, 0); main.current?.querySelector<HTMLElement>("h1")?.focus({ preventScroll: true }); }, [place]);
  const act: Act = async (body) => {
    setErr(""); const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null), b = await r?.json().catch(() => null);
    if (!r?.ok) { setErr(b?.error ?? "That was not saved. Please try again."); return null; } if (b.role) setV(b); return b;
  };
  const src = (id: string) => `${url}/media/${id}`, back = () => setPlace({ at: "page" });
  const error = err && <p className="notice" role="alert"><b>{err}</b></p>;
  if (!v) return <main id="main" ref={main}><section className="panel"><h1 tabIndex={-1}>{err ? "We can't open this page" : "One moment…"}</h1>{error}</section></main>;
  if (v.role === "invite") return <Open v={v} act={act} error={error} />;
  const sentence = "id" in place ? v.sentences.find((s) => s.id === place.id) : undefined, danger = v.sentences.some((s) => inDanger(`${s.english} ${s.meant ?? ""}`)) && <Danger />;
  const props = { v, act, src, setPlace, back, error };
  return <main id="main" ref={main}>{place.at === "page" && danger}
    {place.at === "film" && <Film title={place.for === "sentence" ? "Sign what you want to say" : place.for === "slower" ? "Sign it again, slower" : `Sign it to ${v.other}`} max={place.for === "try" && sentence ? Math.min(15, Math.max(5, Math.ceil(sentence.seconds * 1.6 + 2))) : 15} onClose={() => setPlace(place.for === "try" ? { at: "learn", id: place.id! } : { at: "page" })} onTake={(take) => setPlace({ ...place, at: "watch", take })} />}
    {place.at === "watch" && <Watch {...props} place={place} sentence={sentence} url={url} onView={setV} />}
    {place.at === "words" && sentence && <WordsStep {...props} s={sentence} url={url} onView={setV} />}
    {place.at === "learn" && sentence && <Learn {...props} s={sentence} />}
    {place.at === "together" && sentence && <Together {...props} s={sentence} tryId={place.tryId} />}
    {(place.at === "page" || ("id" in place && place.id && !sentence)) && <Page {...props} film={film} url={url} onView={setV} />}
  </main>;
}
type Props = { v: PairView; act: Act; src: (id: string) => string; setPlace: (p: Place) => void; back: () => void; error: React.ReactNode };

/** Chat apps open links by themselves to show a preview, so only this button takes the page. */
function Open({ v, act, error }: { v: Invite; act: Act; error: React.ReactNode }) {
  const [yes, setYes] = useState(false), [busy, setBusy] = useState(false);
  const open = async () => { setBusy(true); const b = await act({ action: "open", agreed: AGREEMENT }); if (b?.token) location.replace(`/p/${b.token}`); else setBusy(false); };
  return <main id="main"><section className="panel"><h1 tabIndex={-1}>{v.from} signed something for you.</h1><p>You will see what it means. Then you can learn to sign it back.</p>
    <label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>{AGREE}</span></label>{error}
    <div className="row"><button className="btn yellow" disabled={!yes || busy} onClick={open}>Open it</button></div><p className="small">This link works once, for one person.</p></section></main>;
}

/** Exactly what IRIS read. We never compare it with anything. */
const Read = ({ r, who }: { r?: ReadView; who?: string }) => !r ? null : <p className="irisread">{r.state === "working" ? "IRIS is reading. About 15 to 30 seconds…" : r.state === "failed" ? "IRIS did not answer this time." : r.text ? <>IRIS read: <b>“{r.text}”</b></> : "IRIS read nothing this time."}{r.state === "done" && <span className="small"> {who && `${who} decides, not IRIS. `}{r.model}</span>}</p>;

/** Keeps asking until IRIS has answered. */
function useReading(id: string | undefined, r: ReadView | undefined, url: string, onView: (v: PairView) => void) {
  const working = r?.state === "working";
  useEffect(() => { if (!id || !working) return; const t = setInterval(() => void fetch(`${url}/read/${id}`).then(async (x) => { if (x.ok) onView(await x.json()); }).catch(() => {}), 2500); return () => clearInterval(t); }, [id, working, url, onView]);
}
/** The only way a film reaches Sign-Speak: its own signer ticks this, for this one film. */
function LetIris({ id, label, act }: { id: string; label: string; act: Act }) {
  const [yes, setYes] = useState(false), [busy, setBusy] = useState(false);
  return <div className="letiris"><label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>Send this film to Sign-Speak, a US company, so that IRIS 5 can read it. <b>They keep a permanent licence to use it, also to train AI. This can&apos;t be undone.</b> I agree to their <Terms />.</span></label>
    <button className="btn line" disabled={!yes || busy} onClick={async () => { setBusy(true); await act({ action: "read", id, consent: READ_CONSENT }); setBusy(false); }}>{label}</button></div>;
}

function Page({ v, act, src, setPlace, error, film, url, onView }: Props & { film: boolean; url: string; onView: (v: PairView) => void }) {
  const [link, setLink] = useState(""), [said, setSaid] = useState(""), [sure, setSure] = useState(false), [left, setLeft] = useState(false), sender = v.role === "sender", ready = v.sentences.some((s) => s.sent);
  const waiting = v.sentences.flatMap((s) => s.tries).find((t) => t.reading?.state === "working"); useReading(sender ? undefined : waiting?.id, waiting?.reading, url, onView);
  const share = async () => {
    const b = await act({ action: "invite" }); if (!b?.invite) return; const to = `${location.origin}/p/${b.invite}`; setLink(to); setSaid("");
    if (navigator.share) await navigator.share({ text: `${v.me} signed something for you.`, url: to }).catch(() => {}); else await copy(to);
  };
  const copy = async (to: string) => { try { await navigator.clipboard.writeText(to); setSaid("Copied. Paste it in a message."); } catch { setSaid("Hold your finger on the link to copy it."); } };
  if (left) return <section className="panel"><h1 tabIndex={-1}>{sender ? "Everything is deleted." : "Your films are deleted."}</h1><p>This page does not open any more.</p><a href="/">Been There</a></section>;
  return <><section className="pairtop"><h1 tabIndex={-1}>{v.me} and {v.other}</h1>{error}{!film && <CantFilm />}
      {sender && ready && !v.joined && <div className="invite"><p>{v.other} has not opened it yet.</p><button className="btn yellow big" onClick={share}>{link ? "Make a new link" : `Get the link for ${v.other}`}</button>{link && <p className="link"><a href={link}>{link}</a></p>}<p role="status">{said}</p><p className="small">It works once, for one person. A new link stops the old one. Keep the address of this page for yourself.</p></div>}
      {!v.sentences.length && (sender ? <p>Sign something you have always wanted {v.other} to sign to you.</p> : <p>There is nothing here right now.</p>)}
      {sender && <div className="row"><button className={`btn big ${ready && !v.joined ? "line" : "yellow"}`} disabled={!film} onClick={() => setPlace({ at: "film", for: "sentence" })}>{v.sentences.length ? "Another one" : "Sign it"}</button></div>}
      {!sender && <p className="small">Keep the address of this page. It is yours only.</p>}</section>
    {[...v.sentences].reverse().map((s) => <SentenceCard key={s.id} s={s} v={v} act={act} src={src} setPlace={setPlace} film={film} />)}
    <section className="settings"><h2>This page</h2>
      {v.sentences.some((s) => s.tries.some((t) => t.verdict === "understood")) && <label className="check"><input type="checkbox" checked={v.show.me} onChange={(e) => act({ action: "show", yes: e.target.checked })} /><span>Been There may show our last understood sentence on its first page and in its contest film: both our films, our names and the words. {v.other} has to say yes too. {v.show.other ? `${v.other} said yes.` : ""} I can take this back here.</span></label>}
      {sender && v.joined && <p><button className="btn link" onClick={share}>New link for {v.other}</button> The old one stops at once. {link && <a href={link}>{link}</a>} {said}</p>}
      {sure ? <p><b>{sender ? "Delete every film and word on this page, for both of you?" : "Delete all your films and leave?"}</b> This can&apos;t be undone. A film that IRIS read stays with Sign-Speak. <button className="btn ink" onClick={async () => { if (await act({ action: sender ? "delete-all" : "leave" })) setLeft(true); }}>Yes, delete</button> <button className="btn link" onClick={() => setSure(false)}>No</button></p>
        : <p><button className="btn link" onClick={() => setSure(true)}>{sender ? "Delete everything" : "Delete my films and leave"}</button></p>}
    </section></>;
}

function SentenceCard({ s, v, act, src, setPlace, film }: { s: SentenceView; v: PairView; act: Act; src: (id: string) => string; setPlace: (p: Place) => void; film: boolean }) {
  const sender = v.role === "sender", open = s.tries.filter((t) => sender ? !t.verdict : true).at(-1), got = s.tries.findLast((t) => t.verdict === "understood"), from = sender ? v.me : v.other;
  return <section className="sentence" aria-label={s.english || "Not sent yet"}>
    <div className="two"><div><SignedClip src={src(s.id)} poster={src(s.id) + "?poster"} label={`${from} signs: ${s.english}`} />
        <p className="english">{s.english ? `“${s.english}”` : "Not sent yet"}</p>{s.meant && <p className="meant">{from} meant it: <b>{s.meant}</b></p>}
        {sender && <p><button className="btn link" onClick={() => setPlace({ at: "words", id: s.id })}>{s.sent ? "Change the words" : "Write the words"}</button> <button className="btn link" onClick={() => act({ action: "delete", id: s.id })}>Delete</button></p>}</div>
      <div>{got ? <><SignedClip src={src(got.id)} poster={src(got.id) + "?poster"} label={`${sender ? v.other : v.me} signs it back`} /><p className="verdict">{sender ? `You understood ${v.other}.` : `${v.other} understood you.`}</p><Read r={got.reading} /><p><button className="btn yellow" onClick={() => setPlace({ at: "together", id: s.id, tryId: got.id })}>Watch both together</button></p></>
        : sender ? (open ? <TryForSender t={open} v={v} act={act} src={src} /> : <Outline>{!s.sent ? "" : s.tries.length ? `You said “Not yet”. ${v.other} can try again.` : `Waiting for ${v.other} to sign it back.`}</Outline>)
        : <TryForLearner t={open} v={v} act={act} src={src} />}
        {sender && !got && s.tries.some((t) => t.verdict === "not-yet") && <p><button className="btn line" disabled={!film} onClick={() => setPlace({ at: "film", for: "slower", id: s.id })}>{s.slower ? "Film a new slower one" : "Show it slower"}</button></p>}
        {!sender && <p><button className={`btn ${!open ? "yellow big" : "line"}`} disabled={!film} onClick={() => setPlace({ at: "learn", id: s.id })}>{open ? "Practise again" : "Learn it"}</button></p>}</div></div>
    {sender && s.tries.length > 1 && <details><summary>All {s.tries.length} tries</summary><ul className="alltries">{s.tries.map((t) => <li key={t.id}><SignedClip src={src(t.id)} poster={src(t.id) + "?poster"} label={`Try ${t.n}`} /><p>Try {t.n}. {t.verdict === "understood" ? "You understood." : t.verdict ? "Not yet." : ""}</p><Read r={t.reading} /></li>)}</ul></details>}
  </section>;
}

function TryForSender({ t, v, act, src }: { t: TryView; v: PairView; act: Act; src: (id: string) => string }) {
  return <><h2>{v.other} signed it back.</h2><SignedClip src={src(t.id)} poster={src(t.id) + "?poster"} label={`${v.other} signs it back`} /><p>Did you understand? Only you can say.</p>
    <div className="row"><button className="btn yellow" onClick={() => act({ action: "verdict", id: t.id, value: "understood" })}>I understood you</button><button className="btn line" onClick={() => act({ action: "verdict", id: t.id, value: "not-yet" })}>Not yet</button></div></>;
}
function TryForLearner({ t, v, act, src }: { t?: TryView; v: PairView; act: Act; src: (id: string) => string }) {
  if (!t) return <Outline>Your place. Sign it back to {v.other}.</Outline>;
  return <><SignedClip src={src(t.id)} poster={src(t.id) + "?poster"} label={`Your try ${t.n}`} /><p>{t.verdict === "not-yet" ? `${v.other} said: not yet.` : t.sent ? `Sent. ${v.other} decides.` : `Your try ${t.n}. Only you can see it.`}</p><Read r={t.reading} who={v.other} />
    {!t.sent && <div className="row"><button className="btn yellow" onClick={() => act({ action: "send", id: t.id })}>Send it to {v.other}</button><button className="btn link" onClick={() => act({ action: "delete", id: t.id })}>Delete</button></div>}
    {v.canRead && !t.reading && !t.verdict && <details><summary>See what IRIS reads</summary><LetIris id={t.id} label="Read this try" act={act} /></details>}</>;
}

/** The film is still only in this browser. */
function Watch({ v, src, setPlace, place, sentence, url, onView }: Props & { place: Extract<Place, { at: "watch" }>; sentence?: SentenceView; url: string; onView: (v: PairView) => void }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState(""), stop = useRef<AbortController | null>(null), { take, for: what, id } = place;
  useEffect(() => () => { stop.current?.abort(); URL.revokeObjectURL(take.url); }, [take.url]);
  const again = () => setPlace({ at: "film", for: what, id }), cancel = () => { stop.current?.abort(); setPlace(what === "try" ? { at: "learn", id: id! } : { at: "page" }); };
  const use = async (send: boolean) => {
    setBusy(true); setMsg("Saving. Please keep this page open."); stop.current = new AbortController();
    const f = new FormData(); f.set("video", take.video, "film.mp4"); f.set("poster", take.poster, "film.jpg"); f.set("seconds", take.seconds.toFixed(1));
    const r = await fetch(`${url}/film?for=${what}${id ? `:${id}` : ""}`, { method: "POST", body: f, signal: stop.current.signal }).catch(() => null); if (stop.current.signal.aborted) return; const b = await r?.json().catch(() => null);
    if (!r?.ok) { setBusy(false); return setMsg(b?.error ?? "That did not arrive. Your film is still here. Please try again."); }
    let view = b.view as PairView; if (send) { const s = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "send", id: b.made }) }).catch(() => null); if (s?.ok) view = await s.json(); }
    onView(view); setPlace(what === "sentence" ? { at: "words", id: b.made } : { at: "page" });
  };
  return <section className="watch"><h1 tabIndex={-1}>{what === "try" ? `${v.other} and you` : "Watch it first"}</h1>
    <div className={sentence && what === "try" ? "two" : "one"}>{sentence && what === "try" && <div><SignedClip src={src(sentence.id)} poster={src(sentence.id) + "?poster"} label={`${v.other} signs it`} loop /><p>{v.other}</p></div>}<div><SignedClip src={take.url} label="Your film" autoPlay loop /><p>You. Nothing has been sent.</p></div></div>
    <p className="note" role={msg && !busy ? "alert" : "status"}>{msg}</p>
    <div className="row">{what === "try" ? <><button className="btn yellow" disabled={busy} onClick={() => use(true)}>Send it to {v.other}</button>{v.canRead && <button className="btn line" disabled={busy} onClick={() => use(false)}>Keep it, and see what IRIS reads</button>}</> : <button className="btn yellow" disabled={busy} onClick={() => use(false)}>Use this</button>}<button className="btn line" disabled={busy} onClick={again}>Film it again</button><button className="btn link" onClick={cancel}>Cancel</button></div></section>;
}

function WordsStep({ v, act, src, back, error, s, url, onView }: Props & { s: SentenceView; url: string; onView: (v: PairView) => void }) {
  const [english, setE] = useState(s.english), [meant, setM] = useState(s.meant ?? ""), used = useRef(false); useReading(s.id, s.draft, url, onView);
  const draft = s.draft?.state === "done" ? s.draft.text : ""; useEffect(() => { if (draft && !used.current) { used.current = true; setE((e) => e || draft); } }, [draft]);
  return <>{inDanger(`${english} ${meant}`) && <Danger />}<section className="panel"><h1 tabIndex={-1}>What does it mean in English?</h1><SignedClip src={src(s.id)} poster={src(s.id) + "?poster"} label="Your film" /><Read r={s.draft} />
    {v.canRead && !s.draft && !s.sent && <details><summary>Let IRIS write a first draft</summary><LetIris id={s.id} label="Write a draft" act={act} /></details>}
    <label htmlFor="en">For {v.other}, in your own way</label><textarea id="en" rows={2} maxLength={300} value={english} onChange={(e) => setE(e.target.value)} />
    <label htmlFor="mean">How do you mean it? In one or two words, if you like</label><input id="mean" type="text" maxLength={30} autoComplete="off" value={meant} onChange={(e) => setM(e.target.value)} />{error}
    <div className="row"><button className="btn yellow" disabled={!english.trim()} onClick={async () => { if (await act({ action: "words", id: s.id, english, meant })) back(); }}>{s.sent ? "Save" : v.joined ? `Send it to ${v.other}` : "Save it"}</button><button className="btn link" onClick={back}>{s.sent ? "Back" : "Later"}</button></div></section></>;
}

/** The other person's film, large and looping, with a small mirror under it. Nothing is filmed here. */
function Learn({ v, src, setPlace, back, s }: Props & { s: SentenceView }) {
  const [flip, setFlip] = useState(false), [mirror, setMirror] = useState(true), me = useRef<HTMLVideoElement>(null), id = s.slower?.id ?? s.id;
  useEffect(() => { let gone = false, st: MediaStream | undefined; openCamera().then((x) => { st = x; if (gone) return x.getTracks().forEach((t) => t.stop()); if (me.current) me.current.srcObject = x; }).catch(() => setMirror(false)); return () => { gone = true; st?.getTracks().forEach((t) => t.stop()); }; }, []);
  return <section className="learn"><h1 tabIndex={-1}>“{s.english}”</h1>{s.meant && <p className="meant">{v.other} meant it: <b>{s.meant}</b></p>}
    <div className="lesson" data-mirror={mirror}><SignedClip src={src(id)} label={`${v.other} signs: ${s.english}`} autoPlay loop flip={flip} />{mirror && <div className="mirror"><video ref={me} autoPlay muted playsInline aria-label="You, like in a mirror" /></div>}</div>
    <p className="small">Use your own main hand. <button className="btn link" aria-pressed={flip} onClick={() => setFlip(!flip)}>{flip ? "Turn it back" : "Turn the picture around"}</button></p>
    <div className="row"><button className="btn yellow big" onClick={() => setPlace({ at: "film", for: "try", id: s.id })}>I&apos;m ready to film</button><button className="btn link" onClick={back}>Back</button></div></section>;
}

function Together({ v, src, back, s, tryId, setPlace }: Props & { s: SentenceView; tryId: string }) {
  const a = useRef<HTMLVideoElement>(null), b = useRef<HTMLVideoElement>(null), sender = v.role === "sender", mine = sender ? s.id : tryId, theirs = sender ? tryId : s.id;
  const both = () => { for (const x of [a.current, b.current]) if (x) { x.currentTime = 0; void x.play().catch(() => {}); } };
  useEffect(() => { if (!matchMedia("(prefers-reduced-motion: reduce)").matches) { const t = setTimeout(both, 600); return () => clearTimeout(t); } }, []);
  return <section className="watch"><h1 tabIndex={-1}>“{s.english}”</h1><div className="two">{[[s.id, sender ? v.me : v.other, a], [tryId, sender ? v.other : v.me, b]].map(([id, name, ref]) => <div key={id as string}><video ref={ref as typeof a} src={src(id as string)} poster={src(id as string) + "?poster"} muted playsInline preload="auto" aria-label={`${name} signs: ${s.english}`} /><p>{name as string}</p></div>)}</div>
    <div className="row"><button className="btn yellow" onClick={both}>Play both</button>{sender && <button className="btn line" onClick={() => setPlace({ at: "film", for: "sentence" })}>Another one</button>}<a href={src(mine)} download={`${v.me}.mp4`}>Save yours</a><a href={src(theirs)} download={`${v.other}.mp4`}>Save {v.other}&apos;s</a><button className="btn link" onClick={back}>Back</button></div></section>;
}
