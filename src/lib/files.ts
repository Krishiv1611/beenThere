import { createHash, randomBytes } from "node:crypto";
import { mkdir, readFile, rm, writeFile } from "node:fs/promises";
import path from "node:path";
import { DATA } from "./store.ts";
import type { Film } from "./types.ts";

export const sha256 = (s: string | Uint8Array) => createHash("sha256").update(s).digest("hex");
export const newId = () => randomBytes(9).toString("hex");
/** H.264 in an MP4 plays on every phone. Some browsers write other codecs into a file with the same name, and list "avc1" at the front anyway. */
export const isH264 = (bytes: Uint8Array) => { const b = Buffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength); return b.toString("latin1", 4, 8) === "ftyp" && b.includes("avc1") && b.includes("avcC"); };

const token = () => process.env.BLOB_READ_WRITE_TOKEN?.trim(), isUrl = (s: string) => s.startsWith("https://"), local = (name: string) => path.join(DATA, "media", path.basename(name));
/** The host's own disk is not kept, so online a film is only taken when there is a store for it. */
export const canKeep = () => !!token() || !process.env.VERCEL;

async function save(bytes: Uint8Array, name: string, type: string): Promise<string> {
  // The store must be a private one. Then its addresses open nothing without our key.
  if (token()) { const { put } = await import("@vercel/blob"); return (await put(`films/${randomBytes(12).toString("hex")}${path.extname(name)}`, Buffer.from(bytes), { access: "private", contentType: type })).url; }
  await mkdir(path.join(DATA, "media"), { recursive: true }); await writeFile(local(name), bytes); return path.basename(name);
}
export async function fileBytes(src: string): Promise<Uint8Array> {
  if (!isUrl(src)) return readFile(local(src));
  const get = async () => { const r = await fetch(src, { cache: "no-store", headers: { Authorization: `Bearer ${token()}` }, signal: AbortSignal.timeout(7000) }); if (!r.ok) throw new Error(`film file: ${r.status}`); return new Uint8Array(await r.arrayBuffer()); };
  // One hiccup must not leave a black picture.
  return get().catch(() => get());
}
export async function saveFilm(video: Uint8Array, poster: Uint8Array, seconds: number): Promise<Film> {
  const id = newId(), src = await save(video, id + ".mp4", "video/mp4");
  try { return { id, src, poster: await save(poster, id + ".jpg", "image/jpeg"), sha: sha256(video), seconds: Math.round(seconds * 10) / 10, at: new Date().toISOString() }; }
  catch (e) { await dropFiles([src]).catch(() => {}); throw e; }
}
export async function dropFiles(files: string[]) {
  for (const f of files.filter((f) => !isUrl(f))) await rm(local(f), { force: true });
  const urls = files.filter(isUrl); if (urls.length) { const { del } = await import("@vercel/blob"); await del(urls); }
}
export const dropFilms = (films: Film[]) => dropFiles(films.flatMap((f) => [f.src, f.poster]));

/** Phones ask for a video in pieces, and iPhones play nothing without that. */
export async function serveFilm(req: Request, f: Film): Promise<Response> {
  const poster = new URL(req.url).searchParams.has("poster"), all = await fileBytes(poster ? f.poster : f.src), size = all.length;
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.get("range") ?? ""), part = !!m && !!(m[1] || m[2]);
  const start = part ? (m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]))) : 0, end = part && m[1] && m[2] ? Math.min(size - 1, Number(m[2])) : size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  return new Response(Buffer.from(all.subarray(start, end + 1)), { status: part ? 206 : 200, headers: { "Content-Type": poster ? "image/jpeg" : "video/mp4", "Content-Length": String(end - start + 1), "Accept-Ranges": "bytes", "Cache-Control": "private, no-store", ...(part ? { "Content-Range": `bytes ${start}-${end}/${size}` } : {}) } });
}
