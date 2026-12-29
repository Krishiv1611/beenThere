"use client";
import { createContext, forwardRef, useContext, useState } from "react";
import help from "../../content/help.json";
import type { PublicClip } from "@/lib/types.ts";

export const media = (c: { id: string }, poster = false, judge = "") => { const q = [poster && "poster", judge && `judge=${encodeURIComponent(judge)}`].filter(Boolean).join("&"); return `/api/media/${encodeURIComponent(c.id)}${q && `?${q}`}`; };
/** The judges' code, for generated clips: before approval our server shows them to nobody else. */
export const JudgeCode = createContext("");
export const when = (iso: string) => new Date(iso).toLocaleString("en-US", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET";

/** Says plainly when a face on screen is not a person. */
export const NotAPerson = ({ clip }: { clip?: PublicClip }) => clip?.label ? <span className="tag">{clip.label === "generated" ? "Computer-generated signer" : "Sample, not a person"}</span> : null;

/** An empty seat. When somebody answers, their face takes its place. */
export const EmptySeat = ({ children }: { children?: React.ReactNode }) => (
  <div className="seat"><svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="9 7" strokeLinecap="round"><circle cx="100" cy="70" r="33" /><path d="M28 198c0-62 32-86 72-86s72 24 72 86" /></g></svg>{children && <p>{children}</p>}</div>
);

export const Video = forwardRef<HTMLVideoElement, { clip?: PublicClip; label: string } & React.VideoHTMLAttributes<HTMLVideoElement>>(({ clip, label, ...p }, ref) => {
  const judge = useContext(JudgeCode), code = clip?.label ? judge : "";
  return <video ref={ref} src={clip && media(clip, false, code)} poster={clip && media(clip, true, code)} muted playsInline preload="metadata" crossOrigin="anonymous" aria-label={label} {...p} />;
});
Video.displayName = "Video";

/** Comes before any search result. The link is 988's own page for Deaf people: they answer in ASL by videophone. */
export const Danger = () => (
  <section className="danger" role="alert"><p><b>In danger now? Call or text 911.</b></p><p>Thinking about suicide? <a href="https://988lifeline.org/deaf-hard-of-hearing-hearing-loss/" target="_blank" rel="noreferrer">988 has help in ASL (US).</a></p></section>
);

/** While we can't know who has answered, the page says that instead of "nobody". */
export const Down = () => <section className="danger" role="status"><p>Our storage is not answering right now. If somebody has answered in ASL, their answer is missing on this page.</p></section>;

/** Written information from others, so a question is never a dead end. Kept apart from people's own answers. */
export function Help({ id }: { id?: string }) {
  const links = (help as Record<string, { title: string; by: string; url: string }[]>)[id ?? "anything"]; if (!links) return null;
  return <aside className="help" aria-label="Written help"><h2>{id ? "Written help on this" : "People who can help today"}</h2><ul>{links.map((l) => <li key={l.url}><a href={l.url} target="_blank" rel="noreferrer">{l.title}</a> <span>{l.by}</span></li>)}</ul><p className="small">US websites, in English. Not ours, and not a signer&apos;s answer.</p></aside>;
}

export function CopyWords({ clip }: { clip: PublicClip }) {
  const [state, set] = useState("");
  if (!clip.words) return null;
  const copy = async () => { try { await navigator.clipboard.writeText(clip.words!); set("Copied"); } catch { set("Select the words above and copy them"); } };
  return <details className="words"><summary>See the words {clip.name} used</summary><blockquote>{clip.words}</blockquote><button className="btn ink" onClick={copy}>Copy the words</button> <span role="status">{state}</span></details>;
}
