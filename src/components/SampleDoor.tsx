"use client";
import { useState } from "react";

/** Gives every judge a fresh copy of the sample family, so nobody finds somebody else's questions. */
export function SampleDoor({ judge }: { judge: string }) {
  const [busy, setBusy] = useState(false), [msg, setMsg] = useState("");
  const open = async () => {
    setBusy(true); setMsg(""); const r = await fetch("/api/family", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ sample: true, judge }) }).catch(() => null), b = await r?.json().catch(() => null);
    if (!r?.ok) { setBusy(false); return setMsg(b?.error ?? "That did not work. Please try again."); }
    try { sessionStorage.setItem("sample", JSON.stringify(b)); } catch { /* The switch between the two people is missing then. */ } location.assign(`/f/${b.family}`);
  };
  return <><button data-step="open-sample" className="btn yellow big" disabled={busy} onClick={open}>Ask a sample family</button>{msg && <p role="alert">{msg}</p>}</>;
}
