"use client";
import { useState } from "react";
import { AGREEMENT } from "@/lib/gate.ts";
import { AGREE } from "./parts.tsx";

/** Two names, one tick, and there is a page for two people. */
export function Say() {
  const [me, setMe] = useState(""), [other, setOther] = useState(""), [yes, setYes] = useState(false), [msg, setMsg] = useState(""), [busy, setBusy] = useState(false);
  const start = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy(true); setMsg("");
    const r = await fetch("/api/pair", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ me, other, agreed: AGREEMENT }) }).catch(() => null), b = await r?.json().catch(() => null);
    if (r?.ok) location.assign(`/p/${b.token}#new`); else { setBusy(false); setMsg(b?.error ?? "That did not work. Please try again."); }
  };
  return <form className="panel" onSubmit={start}><h1>Who should sign it to you?</h1>
    <label htmlFor="other">Their name</label><input id="other" type="text" maxLength={40} autoComplete="off" value={other} onChange={(e) => setOther(e.target.value)} />
    <label htmlFor="me">Your name, as they know it</label><input id="me" type="text" maxLength={40} autoComplete="off" value={me} onChange={(e) => setMe(e.target.value)} />
    <label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>{AGREE}</span></label>
    <p className="note" role="alert">{msg}</p><div className="row"><button className="btn yellow" disabled={busy || !yes || !me.trim() || !other.trim()}>Make our page</button><a href="/">Back</a></div></form>;
}
