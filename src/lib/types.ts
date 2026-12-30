/** One film: two files on our server, never at a public address. */
export type Film = { id: string; src: string; poster: string; sha: string; seconds: number; at: string };
export type Role = "sender" | "learner";
/** What a private address opens. An invitation opens nothing until its button is pressed. */
export type Link = { pairId: string; role: Role | "invite" };
export type Meta = { id: string; at: string; senderName: string; learnerName: string; senderHash: string };
export type Claim = { hash: string; at: string };
export type Agreement = { version: string; at: string };
export type Sentence = { film: Film; consentRead?: string };
/** The sender's own words. sentAt: the other person can see it. On a family's page the English may be empty: she sent the film alone. by: somebody else in the family wrote it. */
export type Words = { english: string; meant?: string; sentAt: string; by?: string };
export type Attempt = { sentenceId: string; film: Film; n: number };
/** What IRIS read. Exactly its words, without any score. */
export type Reading = { jobId: string; text?: string; model?: string; at: string; failed?: true; /** Nobody asked IRIS, because the limit of this hour or day was used up. */ limit?: true; /** Sample family only: what IRIS read when the film was made. An empty jobId means that nobody asked IRIS again yet. */ saved?: SavedRead };
export type SavedRead = { text: string; at: string };
export type Verdict = { value: "understood" | "not-yet"; at: string };

/** Everything in one pair's space. Each part is stored by itself, so a late reading can never wipe a verdict. */
export type Pair = {
  meta: Meta; claim?: Claim; inviteHash?: string; agreed: Partial<Record<Role, Agreement>>; show: Partial<Record<Role, true>>;
  sentences: Record<string, Sentence>; words: Record<string, Words>; slower: Record<string, Film>;
  tries: Record<string, Attempt>; shared: Record<string, string>; readings: Record<string, Reading>; verdicts: Record<string, Verdict>;
};

export type ReadView = { text?: string; model?: string; at: string; state: "saved" | "working" | "done" | "failed"; limit?: true; saved?: SavedRead };
export type TryView = { id: string; n: number; at: string; seconds: number; sent: boolean; reading?: ReadView; verdict?: Verdict["value"] };
export type SentenceView = { id: string; at: string; seconds: number; english: string; meant?: string; sent: boolean; draft?: ReadView; slower?: { id: string; seconds: number }; tries: TryView[] };
/** What one person's page may know. Nothing else leaves the server. */
export type PairView = { role: Role; me: string; other: string; joined: boolean; agreed: boolean; canRead: boolean; show: { me: boolean; other: boolean }; sentences: SentenceView[] };

/** A true exchange that both people allowed us to show. */
export type Shown = { pairId: string; sender: string; learner: string; sentence: { id: string; english: string; meant?: string }; first: { id: string; read?: string }; last: { id: string; read?: string }; tries: number };
/** Signed by Sign-Speak's computer-generated signer. Only judges see it before approval. Always labelled. */
export type Sample = { film: Film; text: string; reading?: Reading };

/** ---- A family's page. One person answers, in their own signing. The others ask. ---- */
export type FamilyRole = "teller" | "family";
/** made: signed by Sign-Speak's computer-generated signer. The file belongs to the sample family, so it is shared and never deleted with one page. */
export type Clip = Film & { made?: true };
export type FamilyMeta = { id: string; at: string; /** What the family calls the person who answers. */ teller: string; /** Opened from the judges' link, with computer-generated signers. */ sample?: true };
export type Person = { name: string; role: FamilyRole; at: string; hash?: string; invite?: string; agreed?: string };
export type Ask = { by: string; text: string; at: string; film?: Clip; /** She can see it from this moment. */ sent?: string; /** She left it. She never has to say why. */ left?: true; answer?: string };
export type Answer = { film: Clip; question: string; ask?: string; askedBy?: string };
export type SignBack = { answer: string; by: string; film: Clip };
export type Family = {
  meta: FamilyMeta; people: Record<string, Person>; asks: Record<string, Ask>; answers: Record<string, Answer>; words: Record<string, Words>; also: Record<string, string>;
  tries: Record<string, SignBack>; shared: Record<string, string>; verdicts: Record<string, Verdict>; readings: Record<string, Reading>;
};
export type BackView = { id: string; by: string; mine: boolean; at: string; made?: true; sent: boolean; canRead: boolean; verdict?: Verdict["value"]; reading?: ReadView };
export type AnswerView = { id: string; question: string; askedBy?: string; /** Empty while nobody has written or checked it. */ english: string; /** Who wrote the English, if it was not her. */ englishBy?: string; at: string; seconds: number; made?: true; shown: boolean; canRead: boolean; draft?: ReadView; backs: BackView[] };
export type AskView = { id: string; text: string; by: string; at: string; film: boolean; made?: true; canRead: boolean; draft?: ReadView; state: "draft" | "waiting" | "left" | "answered"; answer?: string };
export type FamilyView = { role: FamilyRole; me: string; teller: string; tellerJoined: boolean; sample: boolean; /** IRIS may read while somebody signs. */ canLive: boolean; people: { id: string; name: string; joined: boolean }[]; answers: AnswerView[]; asks: AskView[]; /** Ready films for judges. */ ready: { id: string; text: string }[] };
/** One film of the sample family, made once by scripts/family.ts. */
export type SampleFilm = { film: Clip; kind: "answer" | "later" | "ask"; question: string; english: string; reading?: Reading };
