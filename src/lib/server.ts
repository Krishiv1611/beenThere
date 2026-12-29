import { NextResponse } from "next/server";
import list from "../../content/questions.json";
import { sha256, toPublic } from "./approval.ts";
import { cameraOn, GateError, readWay, switches } from "./gate.ts";
import { SignSpeakError } from "./signspeak.ts";
import { getHidden, getLibrary, getReviews, store } from "./store.ts";

export async function publicLibrary(judge = false) {
  const [saved, reviews, hidden] = await Promise.all([getLibrary(), getReviews(), getHidden()]);
  // The twelve questions are part of the app. They must be there even when the store is new or empty.
  const missing = list.filter((q) => !saved.questions.some((x) => x.id === q.id)).map((q) => ({ id: q.id, text: q.text, source: "list" as const }));
  const s = switches();
  return toPublic({ ...saved, questions: [...saved.questions, ...missing] }, reviews, hidden, (c, p) => readWay(s, c, p, judge));
}

export const publicSettings = () => ({
  camera: cameraOn(switches()),
  duty: process.env.SIGNER_ON_DUTY === "yes" ? process.env.DUTY_UNTIL || "5 January" : null,
});
export type Settings = ReturnType<typeof publicSettings>;

/** The judges' link. Off unless JUDGE_CODE is set. It lets IRIS read computer-generated clips before we have approval. */
export const isJudge = (code: unknown) => { const want = process.env.JUDGE_CODE?.trim(); return !!want && want.length >= 8 && typeof code === "string" && sha256(code) === sha256(want); };

/** Limits per address are loose: several judges may share one office. The daily limit protects the credit. */
const LIMITS = { ask: [120, 3000], live: [30, 80], file: [30, 80], wait: [20, 200], review: [300, 5000] } as const;
export class LimitError extends Error {}
export async function limit(req: Request, what: keyof typeof LIMITS) {
  const ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const [perHour, perDay] = LIMITS[what], hour = Math.floor(Date.now() / 3.6e6), day = Math.floor(Date.now() / 8.64e7);
  // The address is only ever kept as a short-lived scrambled code.
  if ((await store().count(`${what}:${hour}:${sha256(ip + day).slice(0, 16)}`, 1, 3700)) > perHour) throw new LimitError("Too many tries this hour. Please wait a little.");
  if ((await store().count(`${what}:${day}`, 1, 90_000)) > perDay) throw new LimitError("Today's limit is used up. The saved answers still play.");
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Plain reasons for people. Details stay in the server log, without anyone's words or video. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try { return await fn(); } catch (e) {
    if (e instanceof GateError) return json({ error: e.message, code: "gate" }, 403);
    if (e instanceof LimitError) return json({ error: e.message, code: "limit" }, 429);
    if (e instanceof SignSpeakError) {
      console.error(e.message);
      return json({ error: "IRIS is not answering right now.", code: e.status === 402 || e.status === 429 ? "busy" : "iris" }, 502);
    }
    console.error(e instanceof Error ? e.message : "unknown error");
    return json({ error: "Something went wrong on our side.", code: "server" }, 500);
  }
}

/** Only our own pages may post. */
export function sameSite(req: Request) {
  const o = req.headers.get("origin");
  if (o && new URL(o).host !== req.headers.get("host")) throw new GateError("Not allowed from another site.");
}
