/** The agreement of each person. Change this when its words change, and everybody is asked again. */
export const AGREEMENT = "2026-12-30";
/** The tick that lets one film go to Sign-Speak. */
export const READ_CONSENT = "2026-12-30";

export type Switches = { hasKey: boolean; approved: boolean; off: boolean };
export const switches = (env: Record<string, string | undefined> = process.env): Switches => ({
  hasKey: !!env.SIGN_SPEAK_API_KEY?.trim(),
  approved: env.SIGN_SPEAK_APPROVED === "yes",
  off: env.SIGN_SPEAK_OFF === "yes",
});

/** People's own films: only with a key and Sign-Speak's written approval (API terms 3.4). A judges' code does not change that. */
export const mayReadPeople = (s: Switches) => s.hasKey && s.approved && !s.off;
/** Computer-generated signing: also for judges, before approval. */
export const mayReadSamples = (s: Switches, judge: boolean) => s.hasKey && !s.off && (s.approved || judge);
/** Generated signers and IRIS's words are both Sign-Speak's "Output" (terms 3.10). Before approval only a judge sees them. */
export const outputShown = (s: Switches, judge: boolean) => s.approved || judge;

export class GateError extends Error {}
