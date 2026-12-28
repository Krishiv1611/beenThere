import { readFile } from "node:fs/promises";
import path from "node:path";
import { canShow, sha256 } from "./approval.ts";
import { DATA, getHidden, getLibrary, getReviews } from "./store.ts";
import type { Clip } from "./types.ts";

export async function findShown(id: string) {
  const [lib, reviews, hidden] = await Promise.all([getLibrary(), getReviews(), getHidden()]);
  const clip = lib.clips.find((c) => c.id === id), person = lib.people.find((p) => p.id === clip?.personId);
  return canShow(clip, person, reviews, hidden) ? { clip: clip!, person: person! } : null;
}

/** The signer's own link shows their clips before anyone else can see them. */
export async function findByToken(token: string) {
  const lib = await getLibrary(), hash = sha256(token);
  const person = token.length >= 20 ? lib.people.find((p) => p.tokenHash === hash) : undefined;
  return person ? { lib, person, clips: lib.clips.filter((c) => c.personId === person.id) } : null;
}

export const isUrl = (s: string) => s.startsWith("https://");
export const mediaPath = (name: string) => path.join(DATA, "media", path.basename(name));
export async function clipBytes(c: Clip): Promise<Uint8Array> {
  if (!isUrl(c.src)) return readFile(mediaPath(c.src));
  const r = await fetch(c.src); if (!r.ok) throw new Error("clip file missing");
  return new Uint8Array(await r.arrayBuffer());
}
