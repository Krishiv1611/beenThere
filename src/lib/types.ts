/** Who may see a clip leave our servers. A = may go to Sign-Speak. B = never. */
export type Consent = "A" | "B";
export type ClipKind = "question" | "answer" | "verdict" | "howto";

export type Draft = { text: string; quick?: string; model: string; at: string; source: "live" | "file" };

export type Person = {
  id: string;
  name: string;
  /** In their own words, e.g. "Deaf, works in design". */
  about: string;
  /** sha256 of the private link token. */
  tokenHash?: string;
  consentDate?: string;
  /** We paid them. Only then does the app say so. */
  paid?: boolean;
  /** What they may film in the app. answer: question ids, or "w-<waiting id>". ask: how many questions of their own. verdict: did the answer help? */
  invited?: { answer: string[]; ask?: number; verdict?: boolean };
  /** Not a person. "placeholder" is only in old data and is never shown. */
  notAPerson?: "placeholder" | "generated";
};

export type Clip = {
  id: string;
  personId: string;
  kind: ClipKind;
  /** File name in data/media, or an https URL. */
  src: string;
  poster: string;
  sha: string;
  seconds: number;
  consent: Consent;
  drafts: Draft[];
  /** When it was filmed in the app. */
  at?: string;
};

/** A clip filmed in the app, kept in a table of its own so that our loader can never overwrite it. */
export type Recorded = { clip: Clip; questionId?: string; helped?: Journey["helped"] };
/** What a signer agreed to, before their first clip. */
export type Agreement = { version: string; at: string; demoVideo: boolean };
/** A question passed on by a visitor. Only its own private link shows it. */
export type Waiting = { id: string; text: string; at: string; answeredBy?: string };

export type Question = {
  id: string;
  text: string;
  /** "list" = one of our twelve. "real" = a person asked it. */
  source: "list" | "real";
  clipId?: string;
};

export type Answer = { id: string; questionId: string; clipId: string };

export type Journey = {
  questionId: string;
  askedAt: string;
  sentAt?: string;
  answeredAt?: string;
  helpedAt?: string;
  helped?: "yes" | "partly" | "no";
  verdictClipId?: string;
};

/** verdicts: filmed in the app. The saved library has none, because its journey names its own. */
export type Library = { people: Person[]; clips: Clip[]; questions: Question[]; answers: Answer[]; journey: Journey | null; verdicts?: { clipId: string; questionId: string; helped: NonNullable<Journey["helped"]> }[] };

/** Written only by the signer, from their private link. */
export type Review = {
  english: string;
  /** The real message they sent, for "Copy the words they used". */
  words?: string;
  /** hash(clip sha + english + words). Any change makes it stale. */
  hash?: string;
  at?: string;
  refused?: boolean;
  /** Their own judgement of what IRIS read, made after typing their English. */
  irisWas?: "same" | "partly" | "wrong";
};

export type PublicClip = {
  id: string; name: string; about: string; english: string; words?: string; seconds: number;
  label?: "generated";
  iris?: { text: string; at: string; model: string; was?: Review["irisWas"] };
  /** IRIS may read this clip now. "file" means our server sends it, so the browser never gets a pass. */
  canReadLive: boolean;
  way?: "live" | "file";
};
export type PublicQuestion = { id: string; text: string; source: Question["source"]; clip?: PublicClip; answers: PublicClip[]; published: Published[] };
/** Signed help somebody else already put online. We link to it in our own words. It is never one of our answers, and never goes to Sign-Speak. */
export type Published = { id: string; title: string; publisher: string; presenter: string; url: string; covers: string; not: string };
export type PublicLibrary = {
  questions: PublicQuestion[];
  /** Signed questions kept only to ask with, for people who can't or won't use a camera. */
  asks: PublicClip[];
  howto?: PublicClip;
  journey: (Omit<Journey, "verdictClipId"> & { answer?: PublicClip; verdict?: PublicClip }) | null;
  /** People with at least one approved answer. */
  people: number;
  allPaid: boolean;
  /** Our storage does not answer, so nobody's clips can be shown. Then nothing may be said about who has answered. */
  down?: boolean;
};
