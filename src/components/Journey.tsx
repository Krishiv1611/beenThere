"use client";
import type { PublicLibrary } from "@/lib/types.ts";
import { EmptySeat, NotAPerson, Video, when } from "./parts.tsx";

const HELPED = { yes: "Yes, it helped.", partly: "It helped a little.", no: "No, it did not help." };

/** One real question that went from one Deaf person to another, with its real times. */
export function JourneyView({ library, onPlay }: { library: PublicLibrary; onPlay: (id: string) => void }) {
  const j = library.journey, q = library.questions.find((x) => x.id === j?.questionId);
  if (!j || !q?.clip) return (
    <section className="journey empty"><h2>A question that travelled</h2><EmptySeat>This seat is empty. When a real question goes from one Deaf person to another, you will see it here, with the real times.</EmptySeat></section>
  );
  const a = q.answers[0];
  return (
    <section className="journey" aria-label="A question that travelled"><h2>A question that travelled</h2>
      <ol>
        <li><time>{when(j.askedAt)}</time><h3>{q.clip.name} asked</h3><Video clip={q.clip} label={`${q.clip.name} asks: ${q.text}`} controls /><NotAPerson clip={q.clip} /><p>{q.text}</p></li>
        {j.sentAt && <li><time>{when(j.sentAt)}</time><h3>No answer yet, so it was passed on</h3></li>}
        <li>{a && j.answeredAt ? <><time>{when(j.answeredAt)}</time><h3>{a.name} answered</h3><Video clip={a} label={`${a.name} answers: ${a.english}`} controls /><NotAPerson clip={a} /><p>{a.english}</p></> : <EmptySeat>Waiting for someone who has been there.</EmptySeat>}</li>
        {j.helped && j.verdict && <li>{j.helpedAt && <time>{when(j.helpedAt)}</time>}<h3>Did it help? {HELPED[j.helped]}</h3><Video clip={j.verdict} label={`${j.verdict.name} says: ${j.verdict.english}`} controls /><p>{j.verdict.english}</p></li>}
      </ol>
      {q.answers.length > 0 && <button className="btn ink" onClick={() => onPlay(q.id)}>Ask it again</button>}
    </section>
  );
}
