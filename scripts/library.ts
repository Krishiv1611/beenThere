/**
 * Loads people, clips and questions. Works on ./data, or online when the storage keys are in .env.local.
 *   npm run library -- person ana "Ana" "Deaf, works in design" 2026-12-29 paid     prints her private link once. Say "paid" only if you paid
 *   npm run library -- invite ana "Ana" "Deaf, works in design" unpaid answer:lunch,no-show ask:3 verdict
 *                                                                lets her film on her private link: those answers, up to 3 questions of her own, and if an answer helped.
 *                                                                For somebody new it prints the link. For somebody known the link stays, and this list replaces the old one. An answer to a
 *                                                                passed-on question is w-<waiting-id>. Never suggest a question to anybody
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
 *   npm run library -- unwait <waiting-id>                       deletes a waiting question
 */
import { execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import path from "node:path";
import list from "../content/questions.json";
import { approvalHash, isApproved, sha256 } from "../src/lib/approval.ts";
import { clipBytes, deleteFiles, dropRecorded, mediaPath, saveFile, usedFor } from "../src/lib/clips.ts";
import { switches, weMayRead } from "../src/lib/gate.ts";
import { getGeneration, getReading, startGeneration, startReading, type Job } from "../src/lib/signspeak.ts";
import { DATA, getAgreed, getHidden, getLibrary, getRecorded, getReviews, getSavedLibrary, getWaiting, saveLibrary, store } from "../src/lib/store.ts";
import type { Clip, ClipKind, Consent, Library, Person } from "../src/lib/types.ts";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const [cmd, ...a] = process.argv.slice(2);
const site = process.env.SITE_URL || "http://localhost:3210";
const need = (v: string | undefined, what: string) => { if (!v) throw new Error(`Missing: ${what}`); return v; };
// Clips filmed in the app live in a table of their own. We look at them here, and never write them back.
const before = await getSavedLibrary(), everything = await getLibrary(), lib: Library = structuredClone(before);
for (const q of list) if (!lib.questions.some((x) => x.id === q.id)) lib.questions.push({ id: q.id, text: q.text, source: "list" });

// Older versions drew grey "sample" people. They are gone, and so are their files at the next save.
const fake = new Set(lib.people.filter((p) => p.notAPerson === "placeholder").map((p) => p.id));
if (fake.size) { const out = new Set(lib.clips.filter((c) => fake.has(c.personId)).map((c) => c.id)); lib.people = lib.people.filter((p) => !fake.has(p.id)); lib.clips = lib.clips.filter((c) => !out.has(c.id)); lib.answers = lib.answers.filter((x) => !out.has(x.clipId)); for (const q of lib.questions) if (q.clipId && out.has(q.clipId)) delete q.clipId; }

/** Every clip becomes the same shape: 720p, 30 fps, no sound, starts fast. Never cropped, mirrored or sped up. */
async function addClip(person: string, id: string, kind: ClipKind, file: string, consent: Consent): Promise<Clip> {
  if (!lib.people.some((p) => p.id === person)) throw new Error(`Unknown person: ${person}`);
  if (!existsSync(file)) throw new Error(`No such file: ${file}`);
  mkdirSync(path.join(DATA, "media"), { recursive: true });
  const mp4 = mediaPath(id + ".mp4"), jpg = mediaPath(id + ".jpg");
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", file, "-an", "-map_metadata", "-1", "-vf", "scale=-2:720,fps=30", "-c:v", "libx264", "-crf", "21", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4]);
  const seconds = Number(execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", mp4]).toString());
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-ss", String(seconds * 0.4), "-i", mp4, "-frames:v", "1", "-q:v", "3", jpg]);
  const clip: Clip = { id, personId: person, kind, src: await saveFile(readFileSync(mp4), mp4, "video/mp4"), poster: await saveFile(readFileSync(jpg), jpg, "image/jpeg"), sha: sha256(readFileSync(mp4)), seconds: Math.round(seconds * 10) / 10, consent, drafts: [] };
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
  await deleteFiles([...old, ...gone.flatMap((c) => [c.id + ".mp4", c.id + ".jpg"])]); // our own copies too
  for (const c of gone) await store().hdel("reviews", c.id);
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
  case "person": {
    const [id, name, about, date, paid] = a, token = randomBytes(24).toString("base64url"), invited = lib.people.find((p) => p.id === id)?.invited;
    lib.people = lib.people.filter((p) => p.id !== id);
    lib.clips = lib.clips.filter((c) => lib.people.some((p) => p.id === c.personId) || c.personId === id);
    lib.answers = lib.answers.filter((x) => lib.clips.some((c) => c.id === x.clipId)); for (const q of lib.questions) if (q.clipId && !lib.clips.some((c) => c.id === q.clipId)) delete q.clipId;
    lib.people.push({ id: need(id, "id"), name: need(name, "name"), about: need(about, "how they describe themselves"), consentDate: need(date, "date of written consent"), tokenHash: sha256(token), paid: paid === "paid" || undefined, invited });
    console.log(`Private link for ${name}. Send it only to them. It is not stored anywhere:\n${site}/review/${token}`);
    break;
  }
  case "invite": {
    const [id, name, about, paid, ...film] = a, invited: NonNullable<Person["invited"]> = { answer: [] }, waiting = await getWaiting();
    need(id, "id"); need(name, "name"); need(about, "how they describe themselves"); if (paid !== "paid" && paid !== "unpaid") throw new Error("Say paid or unpaid"); if (!film.length) throw new Error("Say what they may film: answer:lunch,no-show ask:3 verdict");
    for (const f of film) {
      const [what, more = ""] = f.split(":");
      if (what === "answer") { invited.answer = more.split(",").filter(Boolean); for (const q of invited.answer) if (!everything.questions.some((x) => x.id === q) && !lib.questions.some((x) => x.id === q) && !(q.startsWith("w-") && waiting[q.slice(2)])) throw new Error(`Unknown question: ${q}`); }
      else if (what === "ask" && Number(more) > 0) invited.ask = Math.floor(Number(more));
      else if (f === "verdict") invited.verdict = true;
      else throw new Error(`Can't read "${f}". Say answer:lunch,no-show ask:3 verdict`);
    }
    const known = lib.people.find((p) => p.id === id); if (known?.notAPerson) throw new Error("That is not a person");
    if (known) { Object.assign(known, { name, about, paid: paid === "paid" || undefined, invited }); console.log(`${name} keeps the same private link. It now lets them film: ${film.join(" ")}`); }
    else { const token = randomBytes(24).toString("base64url"); lib.people.push({ id, name, about, tokenHash: sha256(token), paid: paid === "paid" || undefined, invited }); console.log(`Private link for ${name}. Send it only to them. It is not stored anywhere:\n${site}/review/${token}`); }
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
    for (const q of lib.questions) if (q.source === "list" && (!q.clipId)) { q.clipId = (await generate(q.text, `generated-${q.id}`)).id; await saveLibrary(lib); console.log("made", q.text); }
    break;
  }
  case "read": {
    const s = switches(), saved = new Set(lib.clips.map((c) => c.id)), filmed = await getRecorded(), todo = [...lib.clips, ...everything.clips.filter((c) => c.at && !saved.has(c.id))].filter((c) => c.kind === "question" && !c.drafts.length && weMayRead(s, c, lib.people.find((p) => p.id === c.personId)!));
    console.log(`${todo.length} clips to read`); let failed = 0;
    // Four at a time. Each reading costs credit, so each is saved at once and one failure keeps the others.
    const next = async () => { for (let c; (c = todo.shift()); ) try {
      const t0 = Date.now(), j = await wait(await startReading(await clipBytes(c), "video/mp4", randomUUID(), "iris.5.gaze"), getReading); c.drafts.push({ text: j.text ?? "", model: j.model, at: new Date().toISOString(), source: "file" }); if (saved.has(c.id)) await saveLibrary(lib); else await store().hset("recorded", c.id, { ...filmed[c.id], clip: c }); console.log(`${c.id}  ${((Date.now() - t0) / 1000).toFixed(0)}s  "${j.text}"`);
    } catch (e) { failed++; console.log(`${c!.id}  ${e instanceof Error ? e.message : "failed"}`); } };
    await Promise.all([next(), next(), next(), next()]);
    if (failed) { console.log(`${failed} failed. Run it again.`); process.exitCode = 1; }
    break;
  }
  case "remove": {
    const id = need(a[0], "clip id"), filmed = everything.clips.find((c) => c.id === id && c.at); if (filmed) { await dropRecorded(filmed); break; }
    if (!lib.clips.some((c) => c.id === id)) throw new Error(`Unknown clip: ${id}`);
    drop(id); break;
  }
  case "forget": {
    const id = need(a[0], "person id"); if (!lib.people.some((p) => p.id === id) && !(await getHidden())[id]) throw new Error(`Unknown person: ${id}`);
    await store().hset("hidden", id, new Date().toISOString()); // out of sight at once, also if a later step fails
    for (const { clip } of Object.values(await getRecorded())) if (clip.personId === id) await dropRecorded(clip);
    await store().hdel("agreed", id);
    for (const c of lib.clips.filter((c) => c.personId === id)) drop(c.id);
    lib.people = lib.people.filter((p) => p.id !== id); break;
  }
  case "hide": await store().hset("hidden", need(a[0], "person id"), new Date().toISOString()); break;
  case "show": await store().hdel("hidden", need(a[0], "person id")); break;
  case "waiting": for (const w of Object.values(await getWaiting())) console.log(w.at, w.id, w.text); break;
  case "unwait": { const id = need(a[0], "waiting id"); if (!(await getWaiting())[id]) throw new Error("Unknown waiting id"); await store().hdel("waiting", id); break; }
  case "answered": { const w = (await getWaiting())[need(a[0], "waiting id")]; if (!w) throw new Error("Unknown waiting id"); if (!everything.questions.some((q) => q.id === a[1])) throw new Error("Unknown question"); await store().hset("waiting", w.id, { ...w, answeredBy: a[1] }); break; }
  case "status": {
    const reviews = await getReviews(), hidden = await getHidden(), agreed = await getAgreed(), all = everything.clips;
    console.log("switches", switches());
    for (const p of lib.people) { const cs = all.filter((c) => c.personId === p.id), i = p.invited; console.log(`${p.id}: ${cs.length} clips, ${cs.filter((c) => isApproved(c, reviews[c.id])).length} approved${hidden[p.id] ? ", HIDDEN" : ""}${p.notAPerson ? `, ${p.notAPerson}` : ""}${i ? `, may film: ${[i.answer.length && `answer:${i.answer.join()}`, i.ask && `ask:${i.ask}`, i.verdict && "verdict"].filter(Boolean).join(" ")}` : ""}${agreed[p.id] ? `, agreed ${agreed[p.id].at.slice(0, 10)}, demo video: ${agreed[p.id].demoVideo ? "YES" : "NO"}` : ""}`); }
    for (const c of all) if (!c.id.startsWith("sample-")) console.log(`  ${c.id}  ${c.kind}${c.at ? `, filmed in the app${usedFor(everything, c.id) ? ` for ${usedFor(everything, c.id)}` : ""}, ${c.consent}` : ""}  ${reviews[c.id]?.english ?? "(no English yet)"}`);
    console.log(`questions with answers: ${new Set(everything.answers.map((x) => x.questionId)).size} of ${lib.questions.length}`);
    break;
  }
  default: console.log("Commands: person, invite, import, answer, question, sign-list, howto, journey, generated, ask, ask-clip, generated-set, read, remove, forget, hide, show, waiting, answered, unwait, status"); process.exit(1);
}
if (cmd === "forget" || cmd === "remove") { await deleteUnused(); await saveLibrary(lib); if (cmd === "forget") await store().hdel("hidden", a[0]); } // files first, so it can be run again if that fails
else if (!["status", "waiting", "unwait", "answered", "hide", "show"].includes(cmd)) { await saveLibrary(lib); await deleteUnused(); }
console.log("done");
