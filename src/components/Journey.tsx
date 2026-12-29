"use client";
import type { PublicLibrary } from "@/lib/types.ts";
import { EmptySeat, NotAPerson, when } from "./parts.tsx";
import { SignedClip } from "./SignedClip.tsx";

const HELPED = { yes: "Yes, it helped.", partly: "It helped a little.", no: "No, it did not help." };

/** One real question that went from one Deaf person to another, with its real times. */
export function JourneyView({ library, onPlay }: { library: PublicLibrary; onPlay: (id: string) => void }) {
  const j = library.journey, q = library.questions.find((x) => x.id === j?.questionId);
  if (!j || !q?.clip) return null; // never filled with a made-up story
  const a = j.answer;
  return (
    <section className="journey" aria-label="A real question"><h2>{j.answeredAt ? "A question that travelled" : "A real question, waiting for an answer"}</h2>
      <ol>
        <li><time>{when(j.askedAt)}</time><h3>{q.clip.name} asked</h3><SignedClip clip={q.clip} label={`${q.clip.name} asks: ${q.text}`} /><NotAPerson clip={q.clip} /><p>{q.text}</p></li>
        {j.sentAt && <li><time>{when(j.sentAt)}</time><h3>No answer yet, so we passed it on ourselves</h3></li>}
        <li>{a && j.answeredAt ? <><time>{when(j.answeredAt)}</time><h3>{a.name} answered</h3><SignedClip clip={a} label={`${a.name} answers: ${a.english}`} /><NotAPerson clip={a} /><p>{a.english}</p></> : <EmptySeat>Waiting for someone who has been there.</EmptySeat>}</li>
        {j.helped && j.verdict && <li>{j.helpedAt && <time>{when(j.helpedAt)}</time>}<h3>Did it help? {HELPED[j.helped]}</h3><SignedClip clip={j.verdict} label={`${j.verdict.name} says: ${j.verdict.english}`} /><p>{j.verdict.english}</p></li>}
      </ol>
      {q.answers.length > 0 && <button className="btn ink" onClick={() => onPlay(q.id)}>Ask it again</button>}
    </section>
  );
}
