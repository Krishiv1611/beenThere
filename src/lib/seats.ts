import list from "../../content/questions.json";
import type { PublicLibrary, PublicQuestion } from "./types.ts";

/** What a question holds: a person's answer here, signed help on another site, or nobody yet. */
export type SeatKind = "recorded" | "online" | "empty";
export const kindOf = (q: PublicQuestion): SeatKind => (q.answers.length ? "recorded" : q.published.length ? "online" : "empty");
/** A first week, in order. */
export const WEEK = [["before", "Before you start"], ["day-one", "Day one"], ["class", "Class and meetings"], ["between", "In between"], ["wrong", "When it goes wrong"]] as const;
const part = (q: PublicQuestion) => WEEK.findIndex(([w]) => w === list.find((x) => x.id === q.id)?.when);
export const seatsOf = (l: PublicLibrary) => l.questions.filter((q) => q.source === "list").sort((a, b) => part(a) - part(b));
export const weekOf = (l: PublicLibrary) => WEEK.map(([id, title], n) => ({ id, title, questions: seatsOf(l).filter((q) => part(q) === n) }));
