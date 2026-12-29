"use client";
import { useEffect, useState } from "react";
import { READ_CONSENT } from "@/lib/gate.ts";
import type { FamilyView, ReadView } from "@/lib/types.ts";
import { Terms } from "./parts.tsx";

export const FAMILY_AGREE = "I am 18 or over. Only people invited to this page can open it. The Been There team stores our videos, names and words, so that the page works, and could see them. I can delete my own films at any time.";
export type Act = (body: object) => Promise<Record<string, unknown> | null>;
export type Common = { v: FamilyView; act: Act; src: (id: string) => string; url: string; onView: (v: FamilyView) => void; error: React.ReactNode; back: () => void };
export const Made = ({ made }: { made?: true }) => (made ? <p><span className="tag">Computer-generated signer</span></p> : null);
export const Still = ({ src }: { src: string }) => <img src={src + "?poster"} alt="" loading="lazy" />;

/** Exactly what IRIS read. A bad reading is never the signer's fault, so we never say so. */
export const Reads = ({ r }: { r?: ReadView }) => (!r ? null : <p className="irisread" role="status">{r.state === "working" ? "IRIS is reading. About 15 seconds…" : r.state === "failed" ? "IRIS did not answer this time. You can write it instead." : r.text ? <>IRIS read: <b>“{r.text}”</b></> : "We didn't read that well. You can write it instead."}</p>);
/** Keeps asking until IRIS has answered. */
export function useReads(id: string | undefined, r: ReadView | undefined, url: string, onView: (v: FamilyView) => void) {
  const working = r?.state === "working";
  useEffect(() => { if (!id || !working) return; const t = setInterval(() => void fetch(`${url}/read/${id}`).then(async (x) => { if (x.ok) onView((await x.json()).view); }).catch(() => {}), 2000); return () => clearInterval(t); }, [id, working, url, onView]);
}
/** One tick for one film, then it goes to IRIS. */
export function LetRead({ id, label, act, made }: { id: string; label: string; act: Act; made?: true }) {
  const [yes, setYes] = useState(false), [busy, setBusy] = useState(false);
  return <div className="letiris"><label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>Send this one film to Sign-Speak, so that IRIS can read it. {made ? "It shows a computer-generated signer. " : ""}I am 18 or over, and I agree to Sign-Speak&apos;s <Terms />.</span></label>
    <button className="btn yellow" disabled={!yes || busy} onClick={async () => { setBusy(true); await act({ action: "read", id, consent: READ_CONSENT }); setBusy(false); }}>{label}</button></div>;
}
/** A private link for one person, to copy or share. */
export function LinkOut({ link, name }: { link: string; name: string }) {
  const [said, setSaid] = useState("");
  const send = async () => { if (navigator.share) { try { await navigator.share({ url: link }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } try { await navigator.clipboard.writeText(link); setSaid("Copied."); } catch { setSaid("Please copy it by hand."); } };
  return <div className="invite"><p><b>Send this to {name}.</b> It works once, for one person.</p><p className="link">{link}</p><button className="btn yellow" onClick={send}>Copy or share the link</button><p role="status">{said}</p></div>;
}
/** Two presses for something that can't be taken back. */
export function Sure({ label, sure, onYes }: { label: string; sure: string; onYes: () => void }) {
  const [open, setOpen] = useState(false);
  return open ? <span className="sure"><b>{sure}</b> <button className="btn line" onClick={() => { setOpen(false); onYes(); }}>Yes, delete</button> <button className="btn link" onClick={() => setOpen(false)}>No</button></span> : <button className="btn link" onClick={() => setOpen(true)}>{label}</button>;
}
