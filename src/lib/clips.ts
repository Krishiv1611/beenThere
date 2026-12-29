import { randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import list from "../../content/questions.json";
import { canShow, sha256, type Hidden, type Reviews } from "./approval.ts";
import { DATA, getHidden, getLibrary, getReviews, store } from "./store.ts";
import type { Clip, Library, Person, Waiting } from "./types.ts";

export async function findShown(id: string) {
  const [lib, reviews, hidden] = await Promise.all([getLibrary(), getReviews(), getHidden()]);
  const clip = lib.clips.find((c) => c.id === id), person = lib.people.find((p) => p.id === clip?.personId);
  return canShow(clip, person, reviews, hidden) ? { clip: clip!, person: person! } : null;
}

/** The signer's own link shows their clips before visitors can see them. */
export async function findByToken(token: string) {
  const lib = await getLibrary(), hash = sha256(token);
  const person = token.length >= 20 ? lib.people.find((p) => p.tokenHash === hash) : undefined;
  return person ? { lib, person, clips: lib.clips.filter((c) => c.personId === person.id) } : null;
}

/** A question in words: ours, the approved English of a real one, or the text a visitor passed on. */
export const questionText = (id: string | undefined, lib: Library, reviews: Reviews, waiting: Record<string, Waiting>) => {
  const q = lib.questions.find((x) => x.id === id);
  return id?.startsWith("w-") ? waiting[id.slice(2)]?.text : q?.source === "real" ? reviews[q.clipId ?? ""]?.english : (q ?? list.find((x) => x.id === id))?.text;
};

/** for: what the clip is for, as sent to /api/record. watch: a clip to look at first. left: how many questions they may still ask. */
export type Task = { for: string; kind: "answer" | "question" | "verdict"; questionId?: string; text: string; watch?: string; left?: number };
/** What a signer may film right now. The page shows this list, and the server takes nothing else. */
export function tasksFor(person: Person, lib: Library, reviews: Reviews, hidden: Hidden, waiting: Record<string, Waiting>): Task[] {
  const shown = (id?: string) => { const c = lib.clips.find((x) => x.id === id); return canShow(c, lib.people.find((p) => p.id === c?.personId), reviews, hidden) ? id : undefined; };
  const mine = lib.questions.filter((q) => q.source === "real" && lib.clips.some((c) => c.id === q.clipId && c.personId === person.id)), i = person.invited;
  const answers = (i?.answer ?? []).flatMap((id): Task[] => {
    const q = lib.questions.find((x) => x.id === id), text = questionText(id, lib, reviews, waiting), watch = shown(q?.clipId);
    return text && (q?.source !== "real" || watch) ? [{ for: id, kind: "answer", questionId: id, text, watch }] : [];
  });
  const left = (i?.ask ?? 0) - mine.filter((q) => lib.clips.some((c) => c.id === q.clipId && c.at)).length;
  // They say if it helped once somebody else's answer to their question can be seen.
  const got = i?.verdict ? mine.flatMap((q) => { const a = lib.answers.find((x) => x.questionId === q.id && shown(x.clipId) && lib.clips.find((c) => c.id === x.clipId)!.personId !== person.id); return a && shown(q.clipId) ? [{ q, a }] : []; }) : [];
  const next = got.find(({ q }) => !lib.verdicts?.some((v) => v.questionId === q.id && shown(v.clipId))) ?? got[0];
  return [...answers, ...(left > 0 ? [{ for: "ask", kind: "question" as const, text: "", left }] : []), ...(next ? [{ for: "verdict", kind: "verdict" as const, questionId: next.q.id, text: questionText(next.q.id, lib, reviews, waiting)!, watch: next.a.clipId }] : [])];
}

/** H.264 in an MP4 plays on every phone. Some browsers write other codecs into a file with the same name, and list "avc1" at the front anyway. */
export const isH264 = (bytes: Uint8Array) => { const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength); return b.toString("latin1", 4, 8) === "ftyp" && b.includes("avc1") && b.includes("avcC"); };

/** Which question an answer or a "did it help" belongs to. */
export const usedFor = (lib: Library, clipId: string) => [...lib.answers, ...(lib.verdicts ?? [])].find((x) => x.clipId === clipId)?.questionId;

export const isUrl = (s: string) => s.startsWith("https://");
export const mediaPath = (name: string) => path.join(DATA, "media", path.basename(name));
export async function clipBytes(c: Clip): Promise<Uint8Array> {
  if (!isUrl(c.src)) return readFile(mediaPath(c.src));
  const r = await fetch(c.src); if (!r.ok) throw new Error("clip file missing");
  return new Uint8Array(await r.arrayBuffer());
}
const online = () => !!process.env.BLOB_READ_WRITE_TOKEN?.trim();
/** The host's own disk is not kept, so online a clip is only taken when there is a store for it. */
export const canKeep = () => online() || !process.env.VERCEL;
/** Returns where it is now: an address nobody can guess, or a file name in data/media. */
export async function saveFile(bytes: Uint8Array, name: string, type: string): Promise<string> {
  if (online()) { const { put } = await import("@vercel/blob"); return (await put(`clips/${randomBytes(12).toString("hex")}${path.extname(name)}`, Buffer.from(bytes), { access: "public", contentType: type })).url; }
  await mkdir(path.join(DATA, "media"), { recursive: true }); await writeFile(mediaPath(name), bytes); return path.basename(name);
}
export async function deleteFiles(files: string[]) {
  for (const f of files.filter((f) => !isUrl(f))) await rm(mediaPath(f), { force: true });
  const urls = files.filter(isUrl); if (urls.length) { const { del } = await import("@vercel/blob"); await del(urls); }
}
/** Deletes a clip filmed in the app. Its approval goes first, so it is out of sight at once, and the entry last, so this can be run again. */
export async function dropRecorded(c: Clip) { await store().hdel("reviews", c.id); await deleteFiles([c.src, c.poster]); await store().hdel("recorded", c.id); }
