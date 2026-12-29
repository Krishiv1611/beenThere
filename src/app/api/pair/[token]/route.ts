import { fileBytes } from "@/lib/files.ts";
import { AGREEMENT, GateError, mayReadPeople, READ_CONSENT, switches } from "@/lib/gate.ts";
import { claim, deletePair, drop, dropSentence, dropTry, invite, openPair, put, viewFor } from "@/lib/pairs.ts";
import { handle, json, limit, sameSite } from "@/lib/server.ts";
import { startReading } from "@/lib/signspeak.ts";

type Ctx = { params: Promise<{ token: string }> };
export const dynamic = "force-dynamic";
export const maxDuration = 30;
const GONE = "This link does not work any more. Ask the person who sent it for a new one.";

export const GET = (_: Request, { params }: Ctx) => handle(async () => {
  const f = await openPair((await params).token); if (!f) return json({ error: GONE }, 404);
  return json(f.role === "invite" ? { role: "invite", from: f.pair.meta.senderName, to: f.pair.meta.learnerName } : viewFor(f.pair, f.role));
});

type Body = { action?: string; id?: string; english?: string; meant?: string; value?: string; yes?: boolean; consent?: string; agreed?: string };
export const POST = (req: Request, { params }: Ctx) => handle(async () => {
  sameSite(req); const { token } = await params, f = await openPair(token); if (!f) return json({ error: GONE }, 404);
  await limit(req, "change");
  const b = (await req.json().catch(() => ({}))) as Body, { pair: p, role } = f, id = String(b.id ?? ""), now = new Date().toISOString(), no = (status: number, error: string) => json({ error }, status);
  if (role === "invite") {
    if (b.action !== "open") return no(403, "Open the page first."); if (b.agreed !== AGREEMENT) return no(403, "Please read and agree first.");
    const mine = await claim(p); return mine ? json({ token: mine }) : no(409, "Somebody has already opened this link.");
  }
  const done = async () => { const n = await openPair(token); return n ? json(viewFor(n.pair, role)) : no(404, GONE); };
  const has = (table: object) => Object.hasOwn(table, id);
  if (b.action === "show") { if (b.yes) await put(p, `show:${role}`, true); else await drop(p, `show:${role}`); return done(); }
  if (b.action === "read") {
    // Only the person in the film may send it, and only with their own tick.
    const film = role === "sender" ? has(p.sentences) && p.sentences[id].film : has(p.tries) && p.tries[id].film; if (!film) return no(404, "That is not your film.");
    if (!mayReadPeople(switches())) throw new GateError("IRIS is off until Sign-Speak approves this app."); if (b.consent !== READ_CONSENT) throw new GateError("Please agree before your film goes to Sign-Speak.");
    const r = p.readings[id]; if (r && !r.failed) return done();
    await limit(req, "read"); const job = await startReading(await fileBytes(film.src), "video/mp4", r ? `${id}-${r.jobId.slice(-6)}` : id); await put(p, `reading:${id}`, { jobId: job.id, at: now }); return done();
  }
  if (role === "learner") {
    if (b.action === "leave") { for (const t of Object.keys(p.tries)) await dropTry(p, t); await drop(p, "show:learner"); await drop(p, "claim"); return json({ left: true }); }
    if (!has(p.tries)) return no(404, "That is not your film.");
    if (b.action === "send") { if (!p.shared[id]) await put(p, `shared:${id}`, now); return done(); }
    if (b.action === "delete") { await dropTry(p, id); return done(); }
    return no(403, "Only the person who asked can do that.");
  }
  if (b.action === "invite") return json({ invite: await invite(p) });
  if (b.action === "delete-all") { await deletePair(p); return json({ deleted: true }); }
  if (b.action === "words") {
    const english = String(b.english ?? "").trim().slice(0, 300), meant = String(b.meant ?? "").trim().slice(0, 30); if (!has(p.sentences)) return no(404, "That is not your film."); if (!english) return no(400, "Please write the English first.");
    await put(p, `words:${id}`, { english, meant: meant || undefined, sentAt: p.words[id]?.sentAt ?? now }); return done();
  }
  if (b.action === "verdict") {
    if (!has(p.tries) || !p.shared[id]) return no(404, "That try is not here."); if (b.value !== "understood" && b.value !== "not-yet") return no(400, "Say if you understood.");
    await put(p, `verdict:${id}`, { value: b.value, at: now }); return done();
  }
  if (b.action === "delete") { if (has(p.sentences)) await dropSentence(p, id); else if (has(p.tries) && p.shared[id]) await dropTry(p, id); else return no(404, "That film is not here."); return done(); }
  return no(400, "Unknown action.");
});
