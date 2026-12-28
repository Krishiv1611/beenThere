import type { Clip, Person } from "./types.ts";

export const CONSENT_VERSION = "2026-12-28";

export type Switches = { hasKey: boolean; approved: boolean; off: boolean };
export const switches = (env: Record<string, string | undefined> = process.env): Switches => ({
  hasKey: !!env.SIGN_SPEAK_API_KEY?.trim(),
  approved: env.SIGN_SPEAK_APPROVED === "yes",
  off: env.SIGN_SPEAK_OFF === "yes",
});

/** Visitors' cameras: only with a key and written approval. */
export const cameraOn = (s: Switches) => s.hasKey && s.approved && !s.off;

/** A stored clip may go to Sign-Speak if it is computer-generated, or if its signer chose A and we have approval. */
export function clipMayBeRead(s: Switches, clip: Clip, person: Person): boolean {
  if (!s.hasKey || s.off || person.notAPerson === "placeholder") return false;
  if (person.notAPerson === "generated") return true;
  return s.approved && clip.consent === "A";
}

export class GateError extends Error {}

/** Every request that would reach Sign-Speak passes through here first. */
export function assertMayCall(s: Switches, what: { camera: true; consent?: string } | { clip: Clip; person: Person }) {
  if (s.off) throw new GateError("Reading by IRIS is switched off right now.");
  if (!s.hasKey) throw new GateError("Reading by IRIS is not set up on this server.");
  if ("camera" in what) {
    if (!s.approved) throw new GateError("The camera is off until Sign-Speak approves this app.");
    if (what.consent !== CONSENT_VERSION) throw new GateError("Please agree before your video is sent.");
  } else if (!clipMayBeRead(s, what.clip, what.person)) {
    throw new GateError("This clip may not be sent to Sign-Speak.");
  }
}
