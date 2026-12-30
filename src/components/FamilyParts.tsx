"use client";
import { useEffect, useState } from "react";
import { READ_CONSENT } from "@/lib/gate.ts";
import type { Pass } from "@/lib/live.ts";
import type { FamilyView, ReadView } from "@/lib/types.ts";
import type { Take } from "./Film.tsx";
import { Terms } from "./parts.tsx";

export const FAMILY_AGREE = "I am 18 or over. Only people invited to this page can open it. The Been There team stores our videos, names and words, so that the page works, and could see them. I can delete my own films at any time.";
export type Act = (body: object) => Promise<Record<string, unknown> | null>;
export type Common = { v: FamilyView; act: Act; src: (id: string) => string; url: string; onView: (v: FamilyView) => void; error: React.ReactNode; back: () => void };
export const Made = ({ made }: { made?: true }) => (made ? <p><span className="tag">Computer-generated signer</span></p> : null);
/** What a screen reader hears about her film. */
export const signs = (teller: string, a: { question: string; english: string }) => (a.english ? `${teller} signs: ${a.english}` : `${teller} answers: ${a.question}`);
export const Still = ({ src }: { src: string }) => <img src={src + "?poster"} alt="" loading="lazy" />;

/** The tick for live reading, or for the sample family. It holds in this tab only, and never for a person's stored film: that one is asked for each time. */
export const agreed = { get: () => { try { return sessionStorage.getItem("iris") === READ_CONSENT; } catch { return false; } }, set: (yes: boolean) => { try { if (yes) sessionStorage.setItem("iris", READ_CONSENT); else sessionStorage.removeItem("iris"); } catch { /* Asked again next time. */ } } };
export const livePass = (url: string): Pass => async () => { const r = await fetch(`${url}/live`, { method: "POST", headers: { "x-consent": READ_CONSENT }, signal: AbortSignal.timeout(20_000) }), b = await r.json().catch(() => ({})); if (!r.ok) throw new Error(b.error); return b; };
/** Sends one film to our own storage. */
export async function upload(url: string, to: string, take: Take, question?: string, signal?: AbortSignal): Promise<{ made: string; view: FamilyView } | { error: string }> {
  const f = new FormData(); f.set("video", take.video, "film.mp4"); f.set("poster", take.poster, "film.jpg"); f.set("seconds", take.seconds.toFixed(1)); if (question) f.set("question", question);
  const r = await fetch(`${url}/film?for=${to}`, { method: "POST", body: f, signal }).catch(() => null), b = await r?.json().catch(() => null);
  return r?.ok ? b : { error: b?.error ?? "That did not arrive. Your film is still here. Please try again." };
}
/** We send no messages ourselves, so this puts the words in the person's own chat app. No link goes with it: a private link belongs to one person. */
export function Nudge({ name, text }: { name: string; text: string }) {
  const [said, setSaid] = useState("");
  const go = async () => { if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } try { await navigator.clipboard.writeText(text); setSaid("Copied. Paste it in your chat."); } catch { setSaid(text); } };
  return <><button data-step="nudge" className="btn line" onClick={go}>Let {name} know</button><span role="status">{said}</span></>;
}
/** Without the link nobody can come back, not even us. */
export function KeepLink() {
  const [said, setSaid] = useState("");
  return <div className="invite"><h2>Don&apos;t lose this page</h2><p>There is no password. Your link is the only way back, also on another phone. Keep it like a key, and don&apos;t pass it on.</p><div className="row"><button data-step="keep-link" className="btn line" onClick={async () => { try { await navigator.clipboard.writeText(location.href.split("#")[0]); setSaid("Copied. Save it in your notes, or send it to yourself."); } catch { setSaid("Copy the address at the top of your browser."); } }}>Copy my own link</button><span role="status">{said}</span></div><p className="small">Or put it on your home screen: open your browser&apos;s menu, then “Add to Home Screen”.</p></div>;
}

/** The day of a saved reading, in words. */
const day = (at: string) => new Date(at).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });
/** The words that IRIS read in a film: from now, or from the day a sample film was made. */
export const readText = (r?: ReadView) => (r?.state === "done" ? r.text : r?.state === "working" ? "" : r?.saved?.text) ?? "";
/** Exactly what IRIS read. A bad reading is never the signer's fault, so we never say so. */
export const Reads = ({ r }: { r?: ReadView }) => (!r ? null : <p className="irisread" role="status">{r.state === "working" ? <>IRIS is reading. This takes 10 to 20 seconds. <progress aria-label="IRIS is reading" /></> : (r.state === "saved" || r.state === "failed") && r.saved ? <>{r.state === "failed" && (r.limit ? "New readings are used up for now. " : "IRIS did not answer this time. ")}IRIS read this film on {day(r.saved.at)}: <b>“{r.saved.text}”</b></> : r.state === "failed" ? "IRIS did not answer this time. You can write it instead." : r.text ? <>IRIS read: <b>“{r.text}”</b></> : "We didn't read that well. You can write it instead."}</p>);
/** Keeps asking until IRIS has answered. Sign-Speak takes 600 calls a minute: 20 judges at once make 400. */
export function useReads(id: string | undefined, r: ReadView | undefined, url: string, onView: (v: FamilyView) => void) {
  const working = r?.state === "working";
  useEffect(() => { if (!id || !working) return; const t = setInterval(() => void fetch(`${url}/read/${id}`).then(async (x) => { if (x.ok) onView((await x.json()).view); }).catch(() => {}), 3000); return () => clearInterval(t); }, [id, working, url, onView]);
}
/** The part people must not miss. Said before every video of a person goes out. */
export const Keeps = () => <><b>They keep a permanent licence to use it, also to train AI. This can&apos;t be undone.</b> </>;
/** One tick for one film, then it goes to IRIS. */
export function LetRead({ id, label, act, made, step = "read" }: { id: string; label: string; act: Act; made?: true; step?: string }) {
  const [yes, setYes] = useState(false), [busy, setBusy] = useState(false);
  return <div className="letiris"><label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>{made ? <>Let IRIS read the sample films. They show computer-generated signers, so no video of a person is sent. </> : <>Send this one film to Sign-Speak, a US company, so that IRIS 5 can read it. <Keeps /></>}I am 18 or over, and I agree to their <Terms />.</span></label>
    <button data-step={step} className={step === "read" ? "btn yellow" : "btn line"} disabled={!yes || busy} onClick={async () => { setBusy(true); if (made) agreed.set(true); await act({ action: "read", id, consent: READ_CONSENT }); setBusy(false); }}>{label}</button></div>;
}
/** A saved reading is shown at once. This is the way to a real one, now. */
export function ReadAgain({ id, r, canRead, act }: { id: string; r?: ReadView; canRead: boolean; act: Act }) {
  if (!r?.saved || (r.state !== "saved" && r.state !== "failed")) return null;
  return canRead ? <details><summary data-step="open-read-again">Let IRIS read it again now</summary><LetRead id={id} label="Read it now" act={act} made step="read-again" /></details> : <p className="small">IRIS is switched off right now, so this is the saved reading.</p>;
}
/** A private link for one person, to copy or share. */
export function LinkOut({ link, name }: { link: string; name: string }) {
  const [said, setSaid] = useState("");
  const send = async () => { if (navigator.share) { try { await navigator.share({ url: link }); return; } catch (e) { if ((e as Error).name === "AbortError") return; } } try { await navigator.clipboard.writeText(link); setSaid("Copied."); } catch { setSaid("Please copy it by hand."); } };
  return <div className="invite"><p><b>Send this to {name}.</b> It works once, for one person.</p><p className="link">{link}</p><button className="btn yellow" onClick={send}>Copy or share the link</button><p role="status">{said}</p></div>;
}
/** Two presses for something that can't be taken back. */
export function Sure({ label, sure, step, onYes }: { label: string; sure: string; step?: string; onYes: () => void }) {
  const [open, setOpen] = useState(false);
  return open ? <span className="sure"><b>{sure}</b> <button data-step="yes-delete" className="btn line" onClick={() => { setOpen(false); onYes(); }}>Yes, delete</button> <button className="btn link" onClick={() => setOpen(false)}>No</button></span> : <button data-step={step} className="btn link" onClick={() => setOpen(true)}>{label}</button>;
}
