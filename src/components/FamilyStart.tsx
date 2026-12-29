"use client";
import { useState } from "react";
import { FAMILY_AGREE } from "./FamilyParts.tsx";

/** Who answers, who asks, one tick, and there is a page for a family. */
export function FamilyStart({ agreement }: { agreement: string }) {
  const [mine, setMine] = useState<boolean | null>(null), [teller, setTeller] = useState(""), [me, setMe] = useState(""), [yes, setYes] = useState(false), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const start = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg("");
    const r = await fetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ teller, me, iAnswer: mine, agreed: agreement }) }).catch(() => null), b = await r?.json().catch(() => null);
    if (r?.ok) location.assign(`/f/${b.token}`); else { setBusy(false); setMsg(b?.error ?? "That did not work. Please try again."); }
  };
  return <form className="panel" onSubmit={start}><h1>Whose page is it?</h1>
    <fieldset><legend className="sr">Who are you?</legend><label><input type="radio" name="who" checked={mine === true} onChange={() => setMine(true)} />Mine. My family will ask me.</label><label><input type="radio" name="who" checked={mine === false} onChange={() => setMine(false)} />Somebody I love. I want to ask them.</label></fieldset>
    {mine !== null && <>
      <label htmlFor="teller">{mine ? "What does your family call you?" : "What do you call them?"} <span className="small">Mom, Grandpa, Aunt Rosa…</span></label><input id="teller" type="text" maxLength={40} autoComplete="off" value={teller} onChange={(e) => setTeller(e.target.value)} />
      {!mine && <><label htmlFor="me">Your name</label><input id="me" type="text" maxLength={40} autoComplete="off" value={me} onChange={(e) => setMe(e.target.value)} /></>}
      <label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>{FAMILY_AGREE}</span></label></>}
    <p className="note" role="alert">{msg}</p><div className="row"><button className="btn yellow" disabled={busy || !yes || !teller.trim() || (!mine && !me.trim())}>Make our page</button><a href="/">Back</a></div></form>;
}
