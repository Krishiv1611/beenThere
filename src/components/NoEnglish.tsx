"use client";
import { useEffect, useRef, useState } from "react";
import type { AnswerView } from "@/lib/types.ts";
import { type Common, Reads, readText, useReads } from "./FamilyParts.tsx";

/** Under her film when she sent it alone. IRIS's draft is never shown as her words: somebody who knows ASL checks it first, and the page says who. */
export function NoEnglish({ v, a, act, url, onView }: Pick<Common, "v" | "act" | "url" | "onView"> & { a: AnswerView }) {
  const draft = readText(a.draft), [text, setText] = useState(""), [busy, setBusy] = useState(false), used = useRef(false); useReads(a.id, a.draft, url, onView);
  useEffect(() => { if (draft && !used.current) { used.current = true; setText((t) => t || draft); } }, [draft]);
  return <form className="typeask" onSubmit={async (e) => { e.preventDefault(); setBusy(true); await act({ action: "english", id: a.id, text }); setBusy(false); }}>
    <p className="english">No English yet.</p><Reads r={a.draft} />{draft && <p>Nobody has checked these words. IRIS makes mistakes. Watch the film, and correct them.</p>}
    <label htmlFor="noenglish">What does {v.teller} say, in English?</label><textarea id="noenglish" rows={2} maxLength={400} value={text} onChange={(e) => setText(e.target.value)} />
    <div className="row"><button data-step="write-english" className="btn line" disabled={busy || !text.trim()}>{draft ? "I checked it. Save" : "Save the English"}</button></div></form>;
}
