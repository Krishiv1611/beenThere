import { deleteFamily, dropAnswer, dropAsk, dropBack, dropPerson, familyView, FAMILY_AGREEMENT, invitePerson, join, learn, leaveAsk, loadFamily, MAX, mayRead, openFamily, ownFilm, put, reinvite, savedReading, search, sendAnswer, takeBack } from "@/lib/family.ts";
import { sampleFilms } from "@/lib/family-sample.ts";
import { inDanger } from "@/lib/danger.ts";
import { fileBytes, newId } from "@/lib/files.ts";
import { GateError, READ_CONSENT } from "@/lib/gate.ts";
import { handle, json, limit, LimitError, sameSite } from "@/lib/server.ts";
import { startReading } from "@/lib/signspeak.ts";
import { sameQuestion } from "@/lib/search.ts";
import type { Answer, Ask, Reading, SampleFilm, Verdict, Words } from "@/lib/types.ts";

type Ctx = { params: Promise<{ token: string }> };
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const GONE = "This link does not work any more. Ask your family for a new one.";
const line = (x: unknown, max: number) => (typeof x === "string" ? x.trim().replace(/\s+/g, " ").slice(0, max) : "");

export const GET = (_: Request, { params }: Ctx) => handle(async () => {
  const w = await openFamily((await params).token); if (!w) return json({ error: GONE }, 404);
  return json(w.invited ? { role: "invite", name: w.person.name, answers: w.person.role === "teller", teller: w.f.meta.teller } : await familyView(w));
});

type Body = { action?: string; id?: string; text?: string; name?: string; value?: string; consent?: string; agreed?: string };
export const POST = (req: Request, { params }: Ctx) => handle(async () => {
  sameSite(req); const { token } = await params, w = await openFamily(token), no = (status: number, error: string) => json({ error }, status); if (!w) return no(404, GONE);
  await limit(req, "change", !!w.f.meta.sample);
  const b = (await req.json().catch(() => ({}))) as Body, { f, person } = w, id = String(b.id ?? ""), text = line(b.text, 400), now = new Date().toISOString(), has = (t: object) => Object.hasOwn(t, id);
  if (w.invited) {
    if (b.action !== "join") return no(403, "Open the page first."); if (b.agreed !== FAMILY_AGREEMENT) return no(403, "Please read and agree first.");
    const mine = await join(w); return mine ? json({ token: mine }) : no(409, "Somebody has already opened this link.");
  }
  const done = async (more: object = {}) => { const n = await openFamily(token); return n ? json({ view: await familyView(n), ...more }) : no(404, GONE); };
  if (b.action === "read") {
    const film = ownFilm(w, id); if (!film) return no(404, "That is not your film.");
    if (!mayRead(f, film)) throw new GateError("IRIS is off until Sign-Speak approves this app."); if (b.consent !== READ_CONSENT) throw new GateError("Please agree before this film goes to Sign-Speak.");
    const r = f.readings[id]; if (r && !r.failed && r.jobId) return done();
    // A sample film has the words that IRIS read when it was made. They stay, with their date, and the page says why there are no new ones.
    try { await limit(req, "read", !!f.meta.sample); } catch (e) { if (!(e instanceof LimitError) || !r?.saved) throw e; await put(f, `reading:${id}`, { ...r, failed: true, limit: true } satisfies Reading); return done(); }
    const job = await startReading(await fileBytes(film.src), "video/mp4", r?.jobId ? `${id}-${r.jobId.slice(-6)}` : id);
    await put(f, `reading:${id}`, { jobId: job.id, at: now, ...(r?.saved ? { saved: r.saved } : {}) } satisfies Reading); return done();
  }
  /** A judge picks a ready film instead of filming. Only in the sample family. */
  const readyFilm = async (kind: "ask" | "later") => (f.meta.sample ? (await sampleFilms()).find((s) => s.id === id && s.kind === kind) : undefined), keepSaved = async (to: string, s: SampleFilm) => { const r = savedReading(s); if (r) await put(f, `reading:${to}`, r); };
  return person.role === "teller" ? hers() : theirs();

  async function theirs(): Promise<Response> {
    const { asks, tries, words } = f, mine = has(asks) && asks[id].by === w!.id ? asks[id] : undefined, full = Object.values(asks).filter((q) => q.by === w!.id).length >= MAX.asks;
    switch (b.action) {
      case "ready": { const s = await readyFilm("ask"); if (!s) return no(404, "That film is not here."); if (full) return no(409, "That is a lot of questions. Delete one first."); const q = newId(); await put(f, `ask:${q}`, { by: w!.id, text: "", at: now, film: s.film } satisfies Ask); await keepSaved(q, s); return done({ made: q }); }
      // Suggests, and never plays. The person who asked decides if it is the right one.
      case "find": return text ? json({ found: search(f, text), danger: inDanger(text) }) : no(400, "Please write your question first.");
      case "meant": if (!has(words)) return no(404, "That answer is not here any more."); if (!inDanger(text)) await learn(f, id, text); return done();
      case "ask": {
        if (!text) return no(400, "Please write your question first."); if (id && !mine) return no(404, "That is not your question."); if (!id && full) return no(409, "That is a lot of questions. Delete one first.");
        if (mine?.sent) return done();
        // She has this very question already, so she does not get it twice.
        if (Object.values(asks).some((q) => q.by === w!.id && q.sent && !q.left && !q.answer && sameQuestion(q.text, text))) { if (mine) await dropAsk(f, id); return done(); }
        await put(f, `ask:${id || newId()}`, { ...(mine ?? { by: w!.id, at: now }), text, sent: now } satisfies Ask); return done();
      }
      // The live line answers the browser, not our server. These are the words about their own question, and they can change them anyway.
      case "heard": if (!mine || !text) return no(404, "That is not your question."); await put(f, `reading:${id}`, { jobId: "live", text, model: "iris.5.glance, live", at: now } satisfies Reading); return done();
      case "forget": if (!mine) return no(404, "That is not your question."); await dropAsk(f, id); return done();
      // Her film came without English. Anybody in the family may write it, and the page says who did. Her own words are hers.
      case "english": {
        if (!has(words)) return no(404, "That answer is not here any more."); if (!text) return no(400, "Please write the English first."); if (words[id].english && !words[id].by) return no(409, `${f.meta.teller} has written the English already.`);
        await put(f, `words:${id}`, { ...words[id], english: text, by: person.name } satisfies Words); return done();
      }
      case "send-back": if (!has(tries) || tries[id].by !== w!.id) return no(404, "That is not your film."); if (!f.shared[id]) await put(f, `shared:${id}`, now); return done();
      case "delete-back": if (!has(tries) || tries[id].by !== w!.id) return no(404, "That is not your film."); await dropBack(f, id); return done();
      case "invite-teller": { const t = Object.entries(f.people).find(([, p]) => p.role === "teller"); if (!t || t[1].hash) return no(409, `${f.meta.teller} is already here.`); return json({ invite: await reinvite(f, t[0]) }); }
      case "leave": { await dropPerson(f, w!.id); const n = await loadFamily(f.meta.id); if (n && !Object.values(n.people).some((p) => p.hash)) await deleteFamily(n); return json({ left: true }); }
      default: return no(403, `Only ${f.meta.teller} can do that.`);
    }
  }
  async function hers(): Promise<Response> {
    const { answers, asks, people } = f;
    switch (b.action) {
      case "ready": {
        const s = await readyFilm("later"), ask = String(b.value ?? ""), q = Object.hasOwn(asks, ask) ? asks[ask] : undefined; if (!s) return no(404, "That film is not here.");
        const a = newId(); await put(f, `answer:${a}`, { film: s.film, question: q?.text || s.question, ...(q ? { ask, askedBy: people[q.by]?.name } : {}) } satisfies Answer); await keepSaved(a, s); return done({ made: a });
      }
      case "words": {
        if (!has(answers)) return no(404, "That is not your film."); const question = line(b.value, 200); if (!text || !question) return no(400, "Please write the question and the English first."); if (f.words[id] && text === f.words[id].english && question === answers[id].question) return done();
        await put(f, `answer:${id}`, { ...answers[id], question } satisfies Answer); await sendAnswer(f, id, text); return done();
      }
      // The film alone. It is found by the question it answers, so she never needs English.
      case "send": if (!has(answers)) return no(404, "That is not your film."); if (!answers[id].question) return no(400, "Please choose a question first."); if (!f.words[id]) await sendAnswer(f, id); return done();
      case "hide": if (!has(answers)) return no(404, "That is not your film."); await takeBack(f, id); return done();
      case "delete": if (!has(answers)) return no(404, "That is not your film."); await dropAnswer(f, id); return done();
      case "leave-it": case "unleave": if (!has(asks) || !asks[id].sent) return no(404, "That question is not here any more."); await leaveAsk(f, id, b.action === "leave-it"); return done();
      case "verdict": if (!f.shared[id] || !has(f.tries)) return no(404, "That film is not here."); if (b.value !== "understood" && b.value !== "not-yet") return no(400, "Please choose one."); await put(f, `verdict:${id}`, { value: b.value, at: now } satisfies Verdict); return done();
      case "invite": { const name = line(b.name, 40); if (!name) return no(400, "Please write a name first."); if (Object.keys(people).length >= MAX.people) return no(409, `A page holds ${MAX.people} people.`); return done({ invite: await invitePerson(f, name) }); }
      case "reinvite": if (!has(people) || people[id].role === "teller") return no(404, "That person is not here."); return done({ invite: await reinvite(f, id) });
      case "remove": if (!has(people) || people[id].role === "teller") return no(404, "That person is not here."); await dropPerson(f, id); return done();
      case "delete-all": await deleteFamily(f); return json({ deleted: true });
      default: return no(403, "That is not possible here.");
    }
  }
});
