"use client";
import { useEffect, useState } from "react";
import type { ReviewView } from "@/app/api/review/[token]/route.ts";

type Item = ReviewView["clips"][number];
export function ReviewPage({ token }: { token: string }) {
  const [v, setV] = useState<ReviewView | null>(null), [err, setErr] = useState("");
  const url = `/api/review/${encodeURIComponent(token)}`;
  useEffect(() => { fetch(url).then(async (r) => { const b = await r.json(); if (r.ok) setV(b); else setErr(b.error); }).catch(() => setErr("The page did not load. Please try again.")); }, [url]);
  const act = async (body: object) => { setErr(""); const r = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null), b = await r?.json().catch(() => null); if (r?.ok) setV(b); else setErr(b?.error ?? "That was not saved. Please try again."); return !!r?.ok; };
  if (!v) return <main><section className="doc"><h1>{err ? "Your clips" : "Loading your clips…"}</h1>{err && <p role="alert">{err}</p>}</section></main>;
  return <main><section className="doc">
    <h1>Your clips, {v.name}</h1>
    <p>Nobody else can see a clip until you approve it. You can say no to any of them, and you don&apos;t have to say why. If you change the English later, the clip is hidden until you approve it again.</p>
    <p>{v.clips.filter((c) => c.approved).length} of {v.clips.length} approved. You are shown as <b>{v.name}</b>, “{v.about}”. Tell us if that is wrong.</p>
    {err && <p role="alert"><b>{err}</b></p>}
    {v.clips.map((c) => <Clip key={c.id} c={c} token={token} act={act} />)}
    <h2>Leave the app</h2>
    {v.hidden ? <><p><b>You are hidden.</b> None of your clips can be seen in the app.</p><button className="btn line" onClick={() => act({ action: "show" })}>Show my approved clips again</button></>
      : <><p>This hides all your clips at once. We will also delete the files if you ask. If a clip went to Sign-Speak, their licence to use it stays. We can&apos;t undo that.</p><button className="btn line" onClick={() => act({ action: "hide" })}>Hide all my clips now</button></>}
  </section></main>;
}
function Clip({ c, token, act }: { c: Item; token: string; act: (b: object) => Promise<boolean> }) {
  const [english, setE] = useState(c.review?.english ?? ""), [words, setW] = useState(c.review?.words ?? ""), [busy, setBusy] = useState(false);
  const changed = english.trim() !== (c.review?.english ?? "") || words.trim() !== (c.review?.words ?? "");
  const go = async (action: string, extra = {}) => { setBusy(true); await act({ action, clipId: c.id, english, words, ...extra }); setBusy(false); };
  const src = `/api/media/${c.id}?t=${encodeURIComponent(token)}`;
  return <article className="review" aria-label={c.asked ?? c.kind}>
    <h2>{c.kind === "answer" ? `You were asked: ${c.asked}` : c.kind === "question" ? "Your question" : c.kind === "verdict" ? "Did the answer help you?" : "How it works"}</h2>
    <video src={src} poster={src + "&poster"} controls muted playsInline preload="metadata" />
    <p>{c.consent === "A" ? "You chose A: this clip may go to Sign-Speak." : "You chose B: this clip never goes to Sign-Speak."}</p>
    <label htmlFor={c.id}>What this clip says, in English, in full</label>
    <textarea id={c.id} rows={3} value={english} onChange={(e) => setE(e.target.value)} />
    {c.draftWaiting && <p className="small">IRIS has read this clip too. Write and save yours first, then you will see its version.</p>}
    {c.draft && <fieldset><legend>IRIS read: “{c.draft.text || "(nothing)"}”. Is that what you signed?</legend>{(["same", "partly", "wrong"] as const).map((k) => <label key={k}><input type="radio" name={`iris-${c.id}`} checked={c.review?.irisWas === k} onChange={() => go(c.approved && !changed ? "approve" : "save", { irisWas: k })} />{k === "same" ? "Yes" : k === "partly" ? "Partly" : "No"}</label>)}</fieldset>}
    {c.kind === "answer" && <><label htmlFor={c.id + "w"}>Real words you sent or wrote, if you want to share them (take out names)</label><textarea id={c.id + "w"} rows={2} value={words} onChange={(e) => setW(e.target.value)} /></>}
    <p role="status" className={`state ${c.approved && !changed ? "yes" : ""}`}>{changed && c.approved ? "Changed. Approve again to show it." : c.approved ? "Approved. People can see this clip." : c.review?.refused ? "You said no. Nobody can see this clip." : "Not approved yet. Only you can see this clip."}</p>
    <div className="row"><button className="btn ink" disabled={busy || !english.trim() || (c.approved && !changed)} onClick={() => go("approve")}>Approve this clip</button>{c.draftWaiting && <button className="btn line" disabled={busy || !english.trim()} onClick={() => go("save")}>Save my English</button>}<button className="btn line" disabled={busy || !!c.review?.refused} onClick={() => go("refuse")}>Don&apos;t use this clip</button></div>
  </article>;
}
