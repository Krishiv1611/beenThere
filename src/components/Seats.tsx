"use client";
import { kindOf, seatsOf, type SeatKind } from "@/lib/seats.ts";
import type { PublicLibrary, PublicQuestion, Published } from "@/lib/types.ts";
import { Player } from "./Player.tsx";
import { EmptySeat, Help, NotAPerson, media } from "./parts.tsx";

const names = (q: PublicQuestion) => [...new Set(q.answers.map((a) => a.name))].join(" and ");

const Figure = () => <g><circle cx="20" cy="13" r="7.5" /><path d="M5 40c0-12 6-17 15-17s15 5 15 17z" /></g>;
/** The state of all twelve seats at a glance. The same facts are in the words below it. */
export function SeatMap({ library }: { library: PublicLibrary }) {
  const seats = seatsOf(library), n = (k: SeatKind) => seats.filter((q) => kindOf(q) === k).length;
  return <div className="map"><ul aria-hidden="true">{seats.map((q) => <li key={q.id} data-kind={kindOf(q)}><svg viewBox="0 0 40 42"><Figure /></svg></li>)}</ul>
    <p>{n("recorded") > 0 && <><b>{n("recorded")}</b> answered here. </>}{n("online") > 0 && <><b>{n("online")}</b> with some help in ASL on another site. </>}{n("empty") > 0 && <><b>{n("empty")}</b> with nobody yet.</>}</p></div>;
}

export function SeatCard({ q, onOpen }: { q: PublicQuestion; onOpen: () => void }) {
  const kind = kindOf(q), first = q.answers[0];
  return <button className="card seat-card" data-kind={kind} onClick={onOpen}>
    {kind === "recorded" ? <img src={media(first, true)} alt="" /> : <span className="chair" aria-hidden="true"><svg viewBox="0 0 40 42"><Figure /></svg></span>}
    <span className="card-text"><b>{q.text}</b><span>{kind === "recorded" ? <>{names(q)} {q.answers.length === 1 ? "answers" : "answer"} <NotAPerson clip={first} /></> : kind === "online" ? "Tips in ASL on another site" : "Nobody yet"}</span></span>
  </button>;
}

/** Links in our own words. No picture, player or face: those belong to them. */
export function Elsewhere({ items }: { items: Published[] }) {
  if (!items.length) return null;
  return <section className="elsewhere" aria-label="Already online in ASL"><h2>Already online in ASL</h2><ul>{items.map((p) => <li key={p.id}>
    <h3>{p.title}</h3><p>{p.presenter} signs this for the {p.publisher}.</p>
    <dl><dt>Covers</dt><dd>{p.covers}</dd><dt>Doesn&apos;t cover</dt><dd>{p.not}</dd></dl>
    <a className="btn yellow" href={p.url} target="_blank" rel="noreferrer">Watch on their site</a></li>)}</ul>
    <p className="small">Not made for Been There, and they are not involved. The notes are ours. Links only: nothing is copied or sent to Sign-Speak.</p></section>;
}

/** Where every question ends: a person, signed help elsewhere, or an honest empty seat. */
export function Seat({ q, searched, onBack }: { q: PublicQuestion; searched: boolean; onBack: () => void }) {
  const kind = kindOf(q);
  return <section className="answers">
    {kind === "recorded" ? <><h1 tabIndex={-1} className="sr">Answers</h1><Player key={q.id} question={q} /></> :
      <div className="player"><h1 tabIndex={-1}>{q.text}</h1>{kind === "empty" && <EmptySeat />}
        <p className="english">{kind === "online" ? "Nobody has recorded an answer for Been There yet. This is the nearest help we found in ASL." : searched ? "We couldn’t find a signed answer to this." : "We haven’t found a signed answer to this yet."}</p></div>}
    <div className="player"><Elsewhere items={q.published} />{kind !== "recorded" && <Help id={q.id} />}
      <div className="row"><button className="btn line" onClick={onBack}>Ask something else</button></div></div>
  </section>;
}
