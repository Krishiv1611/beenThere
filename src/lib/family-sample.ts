import { store } from "./store.ts";
import type { SampleFilm } from "./types.ts";

/** The sample family: Rosa, whom Emma calls Mom. We wrote these words, and Sign-Speak's computer-generated signers sign them. No real person said any of it, and every screen says so. */
export const TELLER = "Mom", CHILD = "Emma";
export const SCRIPT: { kind: SampleFilm["kind"]; question: string; english: string }[] = [
  { kind: "answer", question: "How did you and Dad meet?", english: "I met your dad at a Deaf club dance. He stepped on my foot." },
  { kind: "answer", question: "How do I make your soup?", english: "Cook the onions slowly. When they are brown, add the water." },
  { kind: "answer", question: "What were you like when you were little?", english: "I climbed every tree. My mother was always worried." },
  { kind: "answer", question: "What was your first job?", english: "My first job was in a bakery. I started at four in the morning." },
  { kind: "answer", question: "What should I do when I'm scared?", english: "Do not wait for people to understand you. Go first." },
  // She has not answered this one when the page opens. A judge can be her, and answer it.
  { kind: "later", question: "What did you think when you first saw me?", english: "I looked at your hands. They were so small." },
  { kind: "ask", question: "What did you think when you first saw me?", english: "" },
  { kind: "ask", question: "How did you meet Dad?", english: "" },
  { kind: "ask", question: "I want to cook your soup. What do I do first?", english: "" },
];
/** In the order of the story above. */
const place = (s: SampleFilm) => SCRIPT.findIndex((x) => x.kind === s.kind && x.question === s.question);
export const sampleFilms = async () => Object.entries(await store().hall<SampleFilm>("family-sample")).map(([id, s]) => ({ id, ...s })).sort((a, b) => place(a) - place(b));
