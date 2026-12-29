import type { Clip, Person } from "./types.ts";

export const CONSENT_VERSION = "2026-12-28";
/** The agreement on a signer's own page, in components/Record.tsx. Change this when its words change, and everybody is asked again. */
export const SIGNER_AGREEMENT = "2026-12-29";

export type Switches = { hasKey: boolean; approved: boolean; off: boolean };
export const switches = (env: Record<string, string | undefined> = process.env): Switches => ({
  hasKey: !!env.SIGN_SPEAK_API_KEY?.trim(),
  approved: env.SIGN_SPEAK_APPROVED === "yes",
  off: env.SIGN_SPEAK_OFF === "yes",
});

/** Visitors' cameras: only with a key and written approval. */
export const cameraOn = (s: Switches) => s.hasKey && s.approved && !s.off;

/** Generated signers and IRIS's words are both Sign-Speak's "Output". Nobody but a judge sees them before written approval (API terms 3.4 and 3.10). */
export const outputShown = (s: Switches, judge: boolean) => s.approved || judge;

/** For our own loader (scripts/library.ts), never for visitors: we may test with computer-generated clips before approval. */
export function weMayRead(s: Switches, clip: Clip, person: Person): boolean {
  if (!s.hasKey || s.off || person.notAPerson === "placeholder") return false;
  if (person.notAPerson === "generated") return true;
  return s.approved && clip.consent === "A";
}

/**
 * How a visitor may have a stored clip read.
 * "live": the browser gets a one-use pass. A pass can carry ANY video, so it is only given out after approval.
 * "file": our server sends the stored clip itself, and the browser gets nothing. For the judges' link before approval.
 */
export function readWay(s: Switches, clip: Clip, person: Person, judge = false): "live" | "file" | null {
  if (!weMayRead(s, clip, person)) return null;
  if (s.approved) return "live";
  return judge ? "file" : null;
}

export class GateError extends Error {}

type Call = { camera: true; consent?: string | null } | { clip: Clip; person: Person; judge?: boolean; consent?: string | null; pass?: boolean };
/** Every visitor's request that would reach Sign-Speak passes through here first. */
export function assertMayCall(s: Switches, what: Call) {
  if (s.off) throw new GateError("Reading by IRIS is switched off right now.");
  if (!s.hasKey) throw new GateError("Reading by IRIS is not set up on this server.");
  if ("camera" in what) {
    if (!s.approved) throw new GateError("The camera is off until Sign-Speak approves this app.");
    if (what.consent !== CONSENT_VERSION) throw new GateError("Please agree before your video is sent.");
    return;
  }
  const way = readWay(s, what.clip, what.person, what.judge);
  if (!way || (what.pass && way !== "live")) throw new GateError("This clip may not be read here.");
  if (what.consent !== CONSENT_VERSION) throw new GateError("Please agree to Sign-Speak's terms first.");
}
