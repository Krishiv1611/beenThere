/**
 * Loads people, clips and questions. Works on ./data, or online when the storage keys are in .env.local.
 *   npm run library -- samples                                   empty seats, for before anyone has said yes
 *   npm run library -- person ana "Ana" "Deaf, works in design" 2026-12-29     prints her private link once
 *   npm run library -- answer ana lunch video.mp4                add an answer (always kept away from Sign-Speak)
 *   npm run library -- import ana folder A                       every clip in a folder, named as in SIGNER-GUIDE.md: 1q.mp4, 1a.mp4 ... howto.mp4. A or B is for the questions
 *   npm run library -- question ana ana-q1 video.mp4 A           a real question. A = may go to Sign-Speak, B = never
 *   npm run library -- sign-list ana lunch video.mp4 A           one of our twelve questions, signed
 *   npm run library -- howto ana video.mp4
 *   npm run library -- journey asked|sent|answered <question-id> [ISO time]
 *   npm run library -- journey helped ana video.mp4 yes|partly|no
 *   npm run library -- generated "Where should I sit?" where-to-sit            computer-generated test clip
 *   npm run library -- ask "My interpreter did not come."                      computer-generated clip to ask with, tied to no question
 *   npm run library -- ask-clip ana film.mp4 A                                 the same, signed by a real person
 *   npm run library -- generated-set                                           every computer-generated clip the app can use, then run "read"
 *   npm run library -- read                                      save IRIS's reading of every clip that allows it
 *   npm run library -- remove ask-1a2b3c4d                       deletes one clip and its files (names are in "status")
 *   npm run library -- forget ana                                deletes a person: their clips, files, words and link. Cannot be undone
 *   npm run library -- hide|show ana      npm run library -- status      npm run library -- waiting
 *   npm run library -- answered <waiting-id> <question-id>        show an answer on a waiting question's private link
 */
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import list from "../content/questions.json";
import { approvalHash, isApproved, sha256 } from "../src/lib/approval.ts";
import { clipBytes, isUrl, mediaPath } from "../src/lib/clips.ts";
import { clipMayBeRead, switches } from "../src/lib/gate.ts";
import { getGeneration, getReading, startGeneration, startReading, type Job } from "../src/lib/signspeak.ts";
import { DATA, getHidden, getLibrary, getReviews, saveLibrary, store, type Waiting } from "../src/lib/store.ts";
import type { Clip, ClipKind, Consent, Library, Person } from "../src/lib/types.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const [cmd, ...a] = process.argv.slice(2);
const site = process.env.SITE_URL || "http://localhost:3210";
const need = (v: string | undefined, what: string) => { if (!v) throw new Error(`Missing: ${what}`); return v; };
const before = await getLibrary(), lib: Library = structuredClone(before);
for (const q of list) if (!lib.questions.some((x) => x.id === q.id)) lib.questions.push({ id: q.id, text: q.text, source: "list" });

const put = async (file: string, type: string) => {
  if (!process.env.BLOB_READ_WRITE_TOKEN?.trim()) return path.basename(file);
  const { put } = await import("@vercel/blob");
  return (await put(`clips/${randomBytes(12).toString("hex")}${path.extname(file)}`, readFileSync(file), { access: "public", contentType: type })).url;
};

/** Every clip becomes the same shape: 720p, 30 fps, no sound, starts fast. Never cropped, mirrored or sped up. */
async function addClip(person: string, id: string, kind: ClipKind, file: string, consent: Consent): Promise<Clip> {
  if (!lib.people.some((p) => p.id === person)) throw new Error(`Unknown person: ${person}`);
  if (!existsSync(file)) throw new Error(`No such file: ${file}`);
  mkdirSync(path.join(DATA, "media"), { recursive: true });
  const mp4 = mediaPath(id + ".mp4"), jpg = mediaPath(id + ".jpg");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-an", "-map_metadata", "-1", "-vf", "scale=-2:720,fps=30", "-c:v", "libx264", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString());
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(seconds * 0.4), "-i", mp4, "-frames:v", "1", "-q:v", "3", jpg]);
  const clip: Clip = { id, personId: person, kind, src: await put(mp4, "video/mp4"), poster: await put(jpg, "image/jpeg"), sha: sha256(readFileSync(mp4)), seconds: Math.round(seconds * 10) / 10, consent, drafts: [] };
  lib.clips = [...lib.clips.filter((c) => c.id !== id), clip];
  return clip;
}
const answer = (questionId: string, clipId: string) => {
  if (!lib.questions.some((q) => q.id === questionId)) throw new Error(`Unknown question: ${questionId}`);
  lib.answers = [...lib.answers.filter((x) => x.clipId !== clipId), { id: clipId, questionId, clipId }];
};
const drop = (id: string) => {
  lib.clips = lib.clips.filter((c) => c.id !== id); lib.answers = lib.answers.filter((x) => x.clipId !== id);
  lib.questions = lib.questions.filter((q) => !(q.source === "real" && q.clipId === id)); for (const q of lib.questions) if (q.clipId === id) delete q.clipId;
  if (lib.journey?.verdictClipId === id) { delete lib.journey.verdictClipId; delete lib.journey.helped; delete lib.journey.helpedAt; }
  if (lib.journey && !lib.questions.some((q) => q.id === lib.journey!.questionId)) lib.journey = null;
};
/** Files nobody uses any more are deleted, here and online. An address someone copied stops working too. */
async function deleteUnused() {
  const files = (l: Library) => l.clips.flatMap((c) => [c.src, c.poster]), used = new Set(files(lib)), old = [...new Set(files(before))].filter((f) => !used.has(f));
  const gone = before.clips.filter((c) => !lib.clips.some((x) => x.id === c.id));
  for (const f of [...old.filter((f) => !isUrl(f)), ...gone.flatMap((c) => [c.id + ".mp4", c.id + ".jpg"])]) rmSync(mediaPath(f), { force: true });
  const online = old.filter(isUrl); if (online.length) { const { del } = await import("@vercel/blob"); await del(online); }
  for (const c of gone) await store().hdel("reviews", c.id);
  if (cmd === "forget") await store().hdel("hidden", a[0]);
  if (gone.length) console.log(`deleted ${gone.length} clips and their files`);
}
const ab = (v?: string): Consent => { if (v !== "A" && v !== "B") throw new Error("Say A (may go to Sign-Speak) or B (never)"); return v; };
const wait = async <T extends Job>(j: T, get: (id: string) => Promise<T>) => { for (let i = 0; i < 90 && (j.status === "queued" || j.status === "in_progress"); i++) { await new Promise((r) => setTimeout(r, 2000)); j = await get(j.id); } if (j.status !== "completed") throw new Error(`job ${j.status} ${j.error?.code ?? ""}`); return j; };
const autoApprove = (c: Clip, english: string) => store().hset("reviews", c.id, { english, hash: approvalHash(c, english), at: new Date().toISOString() });

/** A labelled, computer-generated signer. Only ever asks, never answers. */
async function generate(text: string, id: string): Promise<Clip> {
  if (!switches().hasKey || switches().off) throw new Error("Needs SIGN_SPEAK_API_KEY, and SIGN_SPEAK_OFF not set to yes");
  if (!lib.people.some((p) => p.id === "generated")) lib.people.push({ id: "generated", name: "Computer-generated signer", about: "Not a person", notAPerson: "generated" });
  const j = await wait(await startGeneration(text, "v2-subject-2", randomUUID()), getGeneration);
  const r = await fetch(need(j.output?.url, "video from Sign-Speak")), tmp = mediaPath("generated.tmp.mp4"); mkdirSync(path.dirname(tmp), { recursive: true }); writeFileSync(tmp, Buffer.from(await r.arrayBuffer()));
  const c = await addClip("generated", id, "question", tmp, "A"); rmSync(tmp); await autoApprove(c, text); return c;
}

switch (cmd) {
  case "samples": {
    if (lib.people.some((p) => !p.notAPerson)) throw new Error("Real people are loaded. Samples are only for an empty library.");
    if (!existsSync(mediaPath("sample-1.mp4"))) throw new Error("Run: npm run samples");
    lib.people = [1, 2, 3].map((n): Person => ({ id: `sample-${n}`, name: `Sample seat ${n}`, about: "Nobody yet", notAPerson: "placeholder" }));
    lib.clips = []; lib.answers = []; lib.journey = null; lib.questions = lib.questions.filter((q) => q.source === "list");
    const files: Record<string, [string, string]> = {};
    for (const n of [1, 2, 3]) files[n] = [await put(mediaPath(`sample-${n}.mp4`), "video/mp4"), await put(mediaPath(`sample-${n}.jpg`), "image/jpeg")];
    const add = async (id: string, n: number, kind: ClipKind, english: string) => { const c: Clip = { id, personId: `sample-${n}`, kind, src: files[n][0], poster: files[n][1], sha: `sample-${n}`, seconds: 6, consent: "B", drafts: [] }; lib.clips.push(c); await autoApprove(c, english); return c; };
    for (const [i, id] of ["ask-interpreter", "group-talk", "day-one"].entries()) { const c = await add(`sample-q-${id}`, i + 1, "question", lib.questions.find((q) => q.id === id)!.text); lib.questions.find((q) => q.id === id)!.clipId = c.id; }
    for (const q of lib.questions) for (const n of [1, 2]) { const c = await add(`sample-a-${q.id}-${n}`, n, "answer", "This is a sample answer. A Deaf signer’s own answer will play here."); answer(q.id, c.id); }
    break;
  }
  case "person": {
    const [id, name, about, date] = a, token = randomBytes(24).toString("base64url");
    lib.people = lib.people.filter((p) => p.notAPerson !== "placeholder" && p.id !== id); // the first real person clears the empty seats
    lib.clips = lib.clips.filter((c) => lib.people.some((p) => p.id === c.personId) || c.personId === id);
    lib.answers = lib.answers.filter((x) => lib.clips.some((c) => c.id === x.clipId)); for (const q of lib.questions) if (q.clipId && !lib.clips.some((c) => c.id === q.clipId)) delete q.clipId;
    lib.people.push({ id: need(id, "id"), name: need(name, "name"), about: need(about, "how they describe themselves"), consentDate: need(date, "date of written consent"), tokenHash: sha256(token) });
    console.log(`Private link for ${name}. Send it only to them. It is not stored anywhere:\n${site}/review/${token}`);
    break;
  }
  case "answer": answer(need(a[1], "question id"), (await addClip(a[0], `${a[0]}-${a[1]}`, "answer", need(a[2], "file"), "B")).id); break;
  case "question": { const c = await addClip(a[0], need(a[1], "question id"), "question", need(a[2], "file"), ab(a[3])); lib.questions = [...lib.questions.filter((q) => q.id !== a[1]), { id: a[1], text: "", source: "real", clipId: c.id }]; break; }
  case "sign-list": { const q = lib.questions.find((x) => x.id === a[1] && x.source === "list"); if (!q) throw new Error("Unknown list question"); q.clipId = (await addClip(a[0], `list-${a[1]}`, "question", need(a[2], "file"), ab(a[3]))).id; break; }
  case "import": {
    const who = a[0], dir = need(a[1], "folder"), consent = ab(a[2]), skipped: string[] = [];
    if (!lib.people.some((p) => p.id === who)) throw new Error(`Unknown person: ${who}. Add them first with "person".`);
    for (const f of readdirSync(dir).sort((x, y) => x.localeCompare(y, "en", { numeric: true }))) {
      const file = path.join(dir, f), name = path.parse(f).name.trim().toLowerCase();
      if (!/\.(mp4|mov|m4v|webm|mkv|avi|3gp)$/i.test(f)) { skipped.push(f); continue; }
      if (/^how-?to$/.test(name)) { await addClip(who, "howto", "howto", file, "B"); console.log("howto     ", f); continue; }
      const m = /^(\d{1,2})[ _-]*(q|a|question|answer)$/.exec(name), item = m && list[Number(m[1]) - 1]; if (!m || !item) { skipped.push(f); continue; }
      if (m[2][0] === "a") answer(item.id, (await addClip(who, `${who}-${item.id}`, "answer", file, "B")).id);
      else {
        const q = lib.questions.find((x) => x.id === item.id)!, c = await addClip(who, `list-${who}-${item.id}`, "question", file, consent), owner = lib.people.find((p) => p.id === lib.clips.find((x) => x.id === q.clipId)?.personId);
        if (!owner || owner.notAPerson || owner.id === who) q.clipId = c.id; // a second signer's version is still offered to ask with
      }
      console.log(m[2][0] === "a" ? "answer    " : "question  ", f, "->", item.text);
    }
    if (skipped.length) console.log("NOT LOADED, rename them:", skipped.join(", "));
    break;
  }
  case "howto": await addClip(a[0], "howto", "howto", need(a[1], "file"), "B"); break;
  case "journey": {
    if (a[0] === "helped") {
      if (!lib.journey) throw new Error("No journey yet"); if (!["yes", "partly", "no"].includes(a[3])) throw new Error("Say yes, partly or no");
      Object.assign(lib.journey, { helpedAt: a[4] ?? new Date().toISOString(), helped: a[3], verdictClipId: (await addClip(a[1], "verdict", "verdict", need(a[2], "file"), "B")).id });
    } else {
      const field = ({ asked: "askedAt", sent: "sentAt", answered: "answeredAt" } as const)[a[0] as "asked"]; if (!field) throw new Error("asked, sent, answered or helped");
      const q = lib.questions.find((x) => x.id === a[1] && x.source === "real"); if (!q) throw new Error("That is not a real person's question");
      lib.journey = { ...(lib.journey?.questionId === q.id ? lib.journey : { questionId: q.id, askedAt: "" }), [field]: a[2] ?? new Date().toISOString() };
    }
    break;
  }
  case "generated": {
    const text = need(a[0], "the sentence"), qid = need(a[1], "question id"), q = lib.questions.find((x) => x.id === qid); if (!q) throw new Error("Unknown question");
    q.clipId = (await generate(text, `generated-${qid}`)).id;
    break;
  }
  case "ask": { const text = need(a[0], "the sentence"); await generate(text, `ask-${sha256(text).slice(0, 8)}`); break; }
  case "ask-clip": { const file = need(a[1], "file"); await addClip(a[0], `ask-${a[0]}-${sha256(readFileSync(file)).slice(0, 8)}`, "question", file, ab(a[2])); break; }
  case "generated-set": {
    // Asked in other words than our list on purpose. The last one has no answer, to show what happens then.
    for (const text of ["My interpreter did not come to class. What do I do?", "Who do I email to get captions?", "I eat lunch alone every day. What can I do?", "Can I bring my dog to work?"]) {
      const id = `ask-${sha256(text).slice(0, 8)}`; if (!lib.clips.some((c) => c.id === id)) { await generate(text, id); await saveLibrary(lib); console.log("made", text); }
    }
    // Never over a real person's clip.
    for (const q of lib.questions) if (q.source === "list" && (!q.clipId || lib.people.find((p) => p.id === lib.clips.find((c) => c.id === q.clipId)?.personId)?.notAPerson === "placeholder")) { q.clipId = (await generate(q.text, `generated-${q.id}`)).id; await saveLibrary(lib); console.log("made", q.text); }
    break;
  }
  case "read": {
    const s = switches(), todo = lib.clips.filter((c) => c.kind === "question" && !c.drafts.length && clipMayBeRead(s, c, lib.people.find((p) => p.id === c.personId)!));
    console.log(`${todo.length} clips to read`);
    await Promise.all(todo.map(async (c) => { const t0 = Date.now(), j = await wait(await startReading(await clipBytes(c), "video/mp4", randomUUID(), "iris.5.gaze"), getReading); c.drafts.push({ text: j.text ?? "", model: j.model, at: new Date().toISOString(), source: "file" }); console.log(`${c.id}  ${((Date.now() - t0) / 1000).toFixed(0)}s  "${j.text}"`); }));
    break;
  }
  case "remove": {
    const id = need(a[0], "clip id"); if (!lib.clips.some((c) => c.id === id)) throw new Error(`Unknown clip: ${id}`);
    drop(id); break;
  }
  case "forget": {
    const id = need(a[0], "person id"); if (!lib.people.some((p) => p.id === id)) throw new Error(`Unknown person: ${id}`);
    for (const c of lib.clips.filter((c) => c.personId === id)) drop(c.id);
    lib.people = lib.people.filter((p) => p.id !== id); break;
  }
  case "hide": await store().hset("hidden", need(a[0], "person id"), new Date().toISOString()); break;
  case "show": await store().hdel("hidden", need(a[0], "person id")); break;
  case "waiting": for (const w of Object.values(await store().hall<Waiting>("waiting"))) console.log(w.at, w.id, w.text); break;
  case "answered": { const w = (await store().hall<Waiting>("waiting"))[need(a[0], "waiting id")]; if (!w) throw new Error("Unknown waiting id"); if (!lib.questions.some((q) => q.id === a[1])) throw new Error("Unknown question"); await store().hset("waiting", w.id, { ...w, answeredBy: a[1] }); break; }
  case "status": {
    const reviews = await getReviews(), hidden = await getHidden();
    console.log("switches", switches());
    for (const p of lib.people) { const cs = lib.clips.filter((c) => c.personId === p.id); console.log(`${p.id}: ${cs.length} clips, ${cs.filter((c) => isApproved(c, reviews[c.id])).length} approved${hidden[p.id] ? ", HIDDEN" : ""}${p.notAPerson ? `, ${p.notAPerson}` : ""}`); }
    for (const c of lib.clips) if (!c.id.startsWith("sample-")) console.log(`  ${c.id}  ${c.kind}  ${reviews[c.id]?.english ?? "(no English yet)"}`);
    console.log(`questions with answers: ${new Set(lib.answers.map((x) => x.questionId)).size} of ${lib.questions.length}`);
    break;
  }
  default: console.log("Commands: samples, person, import, answer, question, sign-list, howto, journey, generated, ask, ask-clip, generated-set, read, remove, forget, hide, show, waiting, answered, status"); process.exit(1);
}
if (!["status", "waiting", "hide", "show"].includes(cmd)) { await saveLibrary(lib); await deleteUnused(); }
console.log("done");
