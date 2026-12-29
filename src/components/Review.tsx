"use client";
import { useEffect, useState } from "react";
import type { Task } from "@/lib/clips.ts";
import type { ReviewView } from "@/lib/review.ts";
import { canFilm, CantFilm, Record } from "./Record.tsx";
import { SignedClip } from "./SignedClip.tsx";

type Item = ReviewView["clips"][number];
export function ReviewPage({ token }: { token: string }) {
  const [v, setV] = useState<ReviewView | null>(null), [err, setErr] = useState(""), [filming, setFilming] = useState<Task | null>(null);
  const url = `/api/review/${encodeURIComponent(token)}`;
  useEffect(() => { fetch(url).then(async (r) => { const b = await r.json(); if (r.ok) setV(b); else setErr(b.error); }).catch(() => setErr("The page did not load. Please try again.")); }, [url]);
  const act = async (body: object) => { setErr(""); const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null), b = await r?.json().catch(() => null); if (r?.ok) setV(b); else setErr(b?.error ?? "That was not saved. Please try again."); return !!r?.ok; };
  if (!v) return <main><section className="doc"><h1>{err ? "Your clips" : "Loading your clips…"}</h1>{err && <p role="alert">{err}</p>}</section></main>;
  if (filming) return <Record task={filming} view={v} token={token} act={act} onView={setV} onClose={() => { setFilming(null); scrollTo(0, 0); }} />;
  const can = canFilm(), left = v.clips.filter((c) => !c.approved && !c.review?.refused);
  return <main><section className="doc">
    <h1>Your page, {v.name}</h1>
    {v.tasks.length > 0 && <section className="tasks" aria-labelledby="film-h"><h2 id="film-h">Film here</h2>{!can && <CantFilm />}
      <ul>{v.tasks.map((t) => <li key={t.for}><p><b>{t.kind === "question" ? "Your own question" : t.kind === "verdict" ? "Did the answer help you?" : t.text}</b>{t.kind === "question" ? ` You can ask ${t.left}.` : t.kind === "verdict" ? ` You asked: “${t.text}”` : ""}</p><button className="btn ink" disabled={!can} onClick={() => setFilming(t)}>{t.kind === "question" ? "Ask" : t.kind === "verdict" ? "Tell us" : v.clips.some((c) => c.kind === "answer" && c.asked === t.text) ? "Film it again" : "Answer"}</button></li>)}</ul></section>}
    <h2>Your clips</h2>
    <p>Visitors can&apos;t see a clip until you approve it. You can say no to any of them, and you don&apos;t have to say why. If you change the English later, the clip is hidden until you approve it again.</p>
    <p>{v.clips.length ? `${v.clips.filter((c) => c.approved).length} of ${v.clips.length} approved.` : "No clips yet."} You are shown as <b>{v.name}</b>, “{v.about}”. Tell us if that is wrong.</p>
    {left.length > 0 && <p><a className="btn ink next" href={`#clip-${left[0].id}`}>Go to the next clip to check ({left.length} left)</a></p>}
    {err && <p role="alert"><b>{err}</b></p>}
    {v.clips.map((c) => <Clip key={c.id} c={c} token={token} act={act} next={left.find((x) => x.id !== c.id)?.id} />)}
    <h2>Leave the app</h2>
    {v.hidden ? <><p><b>You are hidden.</b> None of your clips can be seen in the app.</p><button className="btn line" onClick={() => act({ action: "show" })}>Show my approved clips again</button></>
      : <><p>This hides all your clips at once. We will also delete the files if you ask. If a clip went to Sign-Speak, their licence to use it stays. We can&apos;t undo that.{v.agreed?.demoVideo ? " Our demo video may already show a clip. Tell us, and we take that part out of our copy." : ""}</p><button className="btn line" onClick={() => act({ action: "hide" })}>Hide all my clips now</button></>}
  </section></main>;
}
/** What someone typed but has not approved stays in their own browser, in case the page closes. */
const kept = (id: string) => { try { return JSON.parse(localStorage.getItem(`bt-${id}`) ?? "null") as { english: string; words: string } | null; } catch { return null; } };
const keep = (id: string, v: { english: string; words: string } | null) => { try { if (v) localStorage.setItem(`bt-${id}`, JSON.stringify(v)); else localStorage.removeItem(`bt-${id}`); } catch { /* private window */ } };

function Clip({ c, token, act, next }: { c: Item; token: string; act: (b: object) => Promise<boolean>; next?: string }) {
  const [english, setE] = useState(() => kept(c.id)?.english ?? c.review?.english ?? ""), [words, setW] = useState(() => kept(c.id)?.words ?? c.review?.words ?? ""), [busy, setBusy] = useState(false);
  const changed = english.trim() !== (c.review?.english ?? "") || words.trim() !== (c.review?.words ?? "");
  const go = async (action: string, extra = {}) => { setBusy(true); if (await act({ action, clipId: c.id, sha: c.sha, english, words, ...extra })) keep(c.id, null); setBusy(false); };
  useEffect(() => { if (changed) keep(c.id, { english, words }); }, [changed, english, words, c.id]);
  const src = `/api/media/${c.id}?t=${encodeURIComponent(token)}`;
  return <article className="review" id={`clip-${c.id}`} aria-label={c.asked ? `Answer: ${c.asked}` : c.listed ? `Question: ${c.listed}` : c.kind}>
    <h2>{c.kind === "answer" ? `You were asked: ${c.asked}` : c.kind === "question" ? (c.listed ? `You signed the question: ${c.listed}` : "Your question") : c.kind === "verdict" ? "Did the answer help you?" : "How it works"}</h2>
    <SignedClip src={src} poster={src + "&poster"} label="Your clip" />
    <p>{c.consent === "A" ? "You chose A: this clip may go to Sign-Speak." : c.kind === "question" ? "You chose B: this clip never goes to Sign-Speak." : "This clip never goes to Sign-Speak."}</p>
    <label htmlFor={c.id}>What this clip says, in English, in full</label>
    <textarea id={c.id} rows={3} value={english} onChange={(e) => setE(e.target.value)} />
    {c.listed && !english.trim() && <p><button className="btn line" onClick={() => setE(c.listed!)}>I signed this: “{c.listed}”</button></p>}
    {c.draftWaiting && <p className="small">IRIS has read this clip too. Write and save yours first, then you will see its version.</p>}
    {c.draft && <fieldset><legend>IRIS read: “{c.draft.text || "(nothing)"}”. Is that what you signed?</legend>{(["same", "partly", "wrong"] as const).map((k) => <label key={k}><input type="radio" name={`iris-${c.id}`} checked={c.review?.irisWas === k} onChange={() => go(c.approved && !changed ? "approve" : "save", { irisWas: k })} />{k === "same" ? "Yes" : k === "partly" ? "Partly" : "No"}</label>)}</fieldset>}
    {c.kind === "answer" && <><label htmlFor={c.id + "w"}>Real words you sent or wrote, if you want to share them (take out names)</label><textarea id={c.id + "w"} rows={2} value={words} onChange={(e) => setW(e.target.value)} /></>}
    <p role="status" className={`state ${c.approved && !changed ? "yes" : ""}`}>{changed && c.approved ? "Changed. Approve again to show it." : c.approved ? "Approved. Visitors can see this clip." : c.review?.refused ? "You said no. Visitors can't see this clip." : "Not approved yet. Visitors can't see this clip."}</p>
    <div className="row"><button className="btn ink" disabled={busy || !english.trim() || (c.approved && !changed)} onClick={() => go("approve")}>Approve this clip</button>{c.draftWaiting && <button className="btn line" disabled={busy || !english.trim()} onClick={() => go("save")}>Save my English</button>}{c.filmed ? <button className="btn line" disabled={busy} onClick={() => { if (confirm("Delete this clip? You can't get it back.")) void go("delete"); }}>Delete this clip</button> : <button className="btn line" disabled={busy || !!c.review?.refused} onClick={() => go("refuse")}>Don&apos;t use this clip</button>}{(c.approved || c.review?.refused) && !changed && next && <a className="btn ink next" href={`#clip-${next}`}>Next clip</a>}</div>
  </article>;
}
