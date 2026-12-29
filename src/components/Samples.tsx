"use client";
import { useRef, useState } from "react";
import { READ_CONSENT } from "@/lib/gate.ts";
import { Terms } from "./parts.tsx";
import { SignedClip } from "./SignedClip.tsx";

export type SampleView = { id: string; text: string; saved?: { text: string; model: string; when: string } };
/** For judges: IRIS reading computer-generated signing, saved or right now. */
export function Samples({ list, judge, canRead }: { list: SampleView[]; judge: string; canRead: boolean }) {
  const [yes, setYes] = useState(false), [now, setNow] = useState<Record<string, string>>({}), busy = useRef(new Set<string>()), q = judge ? `judge=${encodeURIComponent(judge)}` : "";
  const read = async (id: string) => {
    if (busy.current.has(id)) return; busy.current.add(id); const say = (t: string) => setNow((n) => ({ ...n, [id]: t })), t0 = Date.now(); say("IRIS is reading. About 10 to 30 seconds…");
    try {
      const r = await fetch(`/api/sample/${id}?${q}`, { method: "POST", headers: { "x-consent": READ_CONSENT } }), b = await r.json(); if (!r.ok) throw new Error(b.error);
      for (let i = 0; i < 40; i++) { await new Promise((ok) => setTimeout(ok, 1500)); const j = await (await fetch(`/api/sample/${id}?${q}&job=${b.job}`)).json(); if (j.state === "done") return say(`IRIS read just now: “${j.text || "nothing"}” ${Math.round((Date.now() - t0) / 1000)} seconds, ${j.model}`); if (j.state !== "working") throw new Error(j.error ?? "IRIS did not answer this time."); }
      throw new Error("This is taking too long.");
    } catch (e) { say(e instanceof Error ? e.message : "IRIS did not answer this time."); } finally { busy.current.delete(id); }
  };
  return <>{canRead && <label className="check"><input type="checkbox" checked={yes} onChange={(e) => setYes(e.target.checked)} /><span>Let IRIS read these now. I am 18 or over, and I agree to Sign-Speak&apos;s <Terms />. No video of you is sent.</span></label>}
    <ul className="samples">{list.map((s) => <li key={s.id}><SignedClip src={`/api/sample/${s.id}?${q}`} poster={`/api/sample/${s.id}?${q}&poster`} label={`Computer-generated signer. The sentence it was given: ${s.text}`} /><p className="tag">Computer-generated signer</p><p>It was given: “{s.text}”</p>
      {s.saved && <p className="irisread">IRIS read: <b>“{s.saved.text || "nothing"}”</b> <span className="small">Saved {s.saved.when}, {s.saved.model}</span></p>}<p role="status">{now[s.id]}</p>{canRead && <button className="btn line" disabled={!yes} onClick={() => read(s.id)}>Read it now</button>}</li>)}</ul></>;
}
