"use client";
import { useId, useRef, useState } from "react";
import { followUp, NEEDS, noShow, request, START, type Details } from "@/lib/kit.ts";

type Text = { [K in keyof Details]: Details[K] extends string ? K : never }[keyof Details];
const FIELDS: Record<Text, [label: string, like: string]> = {
  me: ["About you", "leave it empty if you like"], need: ["What do you need?", ""], what: ["What for?", "Biology 101"], when: ["When?", "Monday, January 11, 9 AM"], where: ["Where?", "Room 204"], long: ["How long?", "1 hour"],
  askedOn: ["When did you ask?", "December 29"], by: ["Reply by when?", "January 5"], office: ["Who should they contact?", "Disability Services"], name: ["Your name", ""],
};
const KINDS = { request: { make: request, fields: ["me", "need", "what", "when", "where", "long", "by", "name"] }, followUp: { make: followUp, fields: ["need", "askedOn", "what", "when", "by", "name"] }, noShow: { make: noShow, fields: ["office", "what", "when", "where", "name"] } } satisfies Record<string, { make: (d: Details) => { subject: string; body: string }; fields: Text[] }>;
const ON: Record<string, keyof typeof KINDS> = { "ask-interpreter": "request", "first-email": "request", "no-show": "noShow" };

/** A message to fill in, copy and send yourself. Nothing typed here is saved or leaves the browser. */
export function Kit({ id }: { id: string }) {
  const first = ON[id], [open, setOpen] = useState(false), [kind, setKind] = useState(first), [d, setD] = useState(START), [said, setSaid] = useState(""), card = useRef<HTMLDialogElement>(null), n = useId();
  if (!first) return null;
  if (!open) return <section className="kit"><button className="btn yellow" onClick={() => setOpen(true)}>{first === "noShow" ? "Fill in a card and an email" : "Fill in a request"}</button></section>;
  const { fields } = KINDS[kind], text = KINDS[kind].make(d), show = kind === "noShow" ? noShow(d).card : "";
  const copy = async (what: string, t: string) => { try { await navigator.clipboard.writeText(t); setSaid(`${what} copied`); } catch { setSaid("Select the words and copy them"); } };
  return <section className="kit" aria-labelledby={n}><div className="paper">
    <h2 id={n}>{first === "noShow" ? "Fill in a card and an email" : "Fill in a request"}</h2>
    <p><b>A template by hearing people. Change it or ignore it. No Deaf person has checked it.</b> Nothing you type here is saved or sent.</p>
    {first === "request" && <fieldset><legend>Which message?</legend>{(["request", "followUp"] as const).map((k) => <label key={k}><input type="radio" name={n} checked={kind === k} onChange={() => { setKind(k); setSaid(""); }} />{k === "request" ? "Asking for the first time" : "I asked, and nobody replied"}</label>)}</fieldset>}
    <div className="fields">{fields.map((f) => <label key={f}><span>{FIELDS[f][0]}{FIELDS[f][1] && <small> {FIELDS[f][1]}</small>}</span>
      {f === "need" ? <select value={d.need} onChange={(e) => setD({ ...d, need: e.target.value })}>{NEEDS.map((x) => <option key={x}>{x}</option>)}</select> : <input type="text" maxLength={120} autoComplete="off" value={d[f]} onChange={(e) => { setD({ ...d, [f]: e.target.value }); setSaid(""); }} />}</label>)}</div>
    {kind === "request" && <label className="check"><input type="checkbox" checked={d.emailOnly} onChange={(e) => setD({ ...d, emailOnly: e.target.checked })} /><span>Ask them to reply by email, not phone</span></label>}
    {show && <><h3>Card to show on your phone</h3><blockquote>{show}</blockquote><div className="row"><button className="btn ink" onClick={() => card.current!.showModal()}>Show it on the whole screen</button></div>
      <dialog ref={card} className="show" aria-label="Card"><p>{show}</p><button className="btn line" onClick={() => card.current!.close()}>Close</button></dialog></>}
    <h3>Email</h3><blockquote><b>{text.subject}</b>{"\n\n"}{text.body}</blockquote>
    <div className="row"><button className="btn ink" onClick={() => copy("Message", text.body)}>Copy the message</button><button className="btn line" onClick={() => copy("Subject", text.subject)}>Copy the subject</button><span role="status">{said}</span></div>
  </div></section>;
}
