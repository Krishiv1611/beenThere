"use client";
import { forwardRef, useState } from "react";
import type { PublicClip } from "@/lib/types.ts";

export const media = (c: { id: string }, poster = false) => `/api/media/${encodeURIComponent(c.id)}${poster ? "?poster" : ""}`;
export const when = (iso: string) => new Date(iso).toLocaleString("en-US", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit", timeZone: "America/New_York" }) + " ET";

/** Says plainly when a face on screen is not a person. */
export const NotAPerson = ({ clip }: { clip?: PublicClip }) => clip?.label ? <span className="tag">{clip.label === "generated" ? "Computer-generated signer" : "Sample, not a person"}</span> : null;

/** An empty seat. When somebody answers, their face takes its place. */
export const EmptySeat = ({ children }: { children?: React.ReactNode }) => (
  <div className="seat"><svg viewBox="0 0 200 200" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="9 7" strokeLinecap="round"><circle cx="100" cy="70" r="33" /><path d="M28 198c0-62 32-86 72-86s72 24 72 86" /></g></svg>{children && <p>{children}</p>}</div>
);

export const Video = forwardRef<HTMLVideoElement, { clip: PublicClip; label: string } & React.VideoHTMLAttributes<HTMLVideoElement>>(({ clip, label, ...p }, ref) => (
  <video ref={ref} src={media(clip)} poster={media(clip, true)} muted playsInline preload="metadata" crossOrigin="anonymous" aria-label={label} {...p} />
));
Video.displayName = "Video";

export function CopyWords({ clip }: { clip: PublicClip }) {
  const [state, set] = useState("");
  if (!clip.words) return null;
  const copy = async () => { try { await navigator.clipboard.writeText(clip.words!); set("Copied"); } catch { set("Select the words above and copy them"); } };
  return <details className="words"><summary>See the words {clip.name} used</summary><blockquote>{clip.words}</blockquote><button className="btn ink" onClick={copy}>Copy the words</button> <span role="status">{state}</span></details>;
}
