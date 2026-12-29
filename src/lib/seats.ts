import type { PublicLibrary, PublicQuestion } from "./types.ts";

/** What a question's seat holds: a person's answer here, signed help on another site, or nobody yet. */
export type SeatKind = "recorded" | "online" | "empty";
export const kindOf = (q: PublicQuestion): SeatKind => (q.answers.length ? "recorded" : q.published.length ? "online" : "empty");
const ORDER: SeatKind[] = ["recorded", "online", "empty"];
export const seatsOf = (l: PublicLibrary) => l.questions.filter((q) => q.source === "list").sort((a, b) => ORDER.indexOf(kindOf(a)) - ORDER.indexOf(kindOf(b)));
