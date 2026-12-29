/** One film: two files on our server, never at a public address. */
export type Film = { id: string; src: string; poster: string; sha: string; seconds: number; at: string };
export type Role = "sender" | "learner";
/** What a private address opens. An invitation opens nothing until its button is pressed. */
export type Link = { pairId: string; role: Role | "invite" };
export type Meta = { id: string; at: string; senderName: string; learnerName: string; senderHash: string };
export type Claim = { hash: string; at: string };
export type Agreement = { version: string; at: string };
export type Sentence = { film: Film; consentRead?: string };
/** The sender's own words. sentAt: the other person can see it. */
export type Words = { english: string; meant?: string; sentAt: string };
export type Attempt = { sentenceId: string; film: Film; n: number };
/** What IRIS read. Exactly its words, without any score. */
export type Reading = { jobId: string; text?: string; model?: string; at: string; failed?: true };
export type Verdict = { value: "understood" | "not-yet"; at: string };

/** Everything in one pair's space. Each part is stored by itself, so a late reading can never wipe a verdict. */
export type Pair = {
  meta: Meta; claim?: Claim; inviteHash?: string; agreed: Partial<Record<Role, Agreement>>; show: Partial<Record<Role, true>>;
  sentences: Record<string, Sentence>; words: Record<string, Words>; slower: Record<string, Film>;
  tries: Record<string, Attempt>; shared: Record<string, string>; readings: Record<string, Reading>; verdicts: Record<string, Verdict>;
};

export type ReadView = { text?: string; model?: string; at: string; state: "working" | "done" | "failed" };
export type TryView = { id: string; n: number; at: string; seconds: number; sent: boolean; reading?: ReadView; verdict?: Verdict["value"] };
export type SentenceView = { id: string; at: string; seconds: number; english: string; meant?: string; sent: boolean; draft?: ReadView; slower?: { id: string; seconds: number }; tries: TryView[] };
/** What one person's page may know. Nothing else leaves the server. */
export type PairView = { role: Role; me: string; other: string; joined: boolean; agreed: boolean; canRead: boolean; show: { me: boolean; other: boolean }; sentences: SentenceView[] };

/** A true exchange that both people allowed us to show. */
export type Shown = { pairId: string; sender: string; learner: string; sentence: { id: string; english: string; meant?: string }; first: { id: string; read?: string }; last: { id: string; read?: string }; tries: number };
/** Signed by Sign-Speak's computer-generated signer. Only judges see it before approval. Always labelled. */
export type Sample = { film: Film; text: string; reading?: Reading };
