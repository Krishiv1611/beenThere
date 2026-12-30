import { NextResponse } from "next/server";
import { sha256 } from "./files.ts";
import { GateError } from "./gate.ts";
import { SignSpeakError } from "./signspeak.ts";
import { store, StoreError } from "./store.ts";

/** The judges' link. Off unless JUDGE_CODE is set. Before approval it shows computer-generated signing and lets IRIS read it. Nobody's own film. */
export const isJudge = (code: unknown) => { const want = process.env.JUDGE_CODE?.trim(); return !!want && want.length >= 8 && typeof code === "string" && sha256(code) === sha256(want); };

/** [per hour from one address, per day for everybody]. Limits per address are loose: several judges may share one office. The daily limit protects the credit.
 * Sign-Speak bills the length of a film, and a sample film takes about 5 seconds: 120 judges' readings are 10 minutes a day, 80 others of up to 15 seconds are 20. */
const LIMITS = { start: [3, 30], film: [40, 300], read: [30, 80], change: [300, 5000], judgeStart: [240, Infinity], judgeRead: [60, 120], judgeChange: [4000, Infinity] } as const;
const JUDGE = { start: "judgeStart", film: "film", read: "judgeRead", change: "judgeChange" } as const;
export class LimitError extends Error {}
/** Judges have counts of their own, so visitors can't use up what a judge needs. Opening the sample family and clicking through it costs nothing, so no daily limit ever shuts that door. Throws when the count can't be kept: then nothing that costs credit may run. */
export async function limit(req: Request, kind: keyof typeof JUDGE, judge = false) {
  const what = judge ? JUDGE[kind] : kind, ip = (req.headers.get("x-forwarded-for") ?? "local").split(",")[0].trim();
  const [perHour, perDay] = LIMITS[what], hour = Math.floor(Date.now() / 3.6e6), day = Math.floor(Date.now() / 8.64e7);
  // The address is only ever kept as a short-lived scrambled code.
  if ((await store().count(`${what}:${hour}:${sha256(ip + day).slice(0, 16)}`, 1, 3700)) > perHour) throw new LimitError("Too many tries this hour. Please wait a little.");
  if (perDay !== Infinity && (await store().count(`${what}:${day}`, 1, 90_000)) > perDay) throw new LimitError(kind === "read" ? "IRIS has read enough for today. Please write it instead." : "Today's limit is used up. Your films are safe.");
}

export const json = (data: unknown, status = 200) => NextResponse.json(data, { status, headers: { "Cache-Control": "no-store" } });

/** Plain reasons for people. Details stay in the server log, without anyone's words or video. */
export async function handle(fn: () => Promise<Response>): Promise<Response> {
  try { return await fn(); } catch (e) {
    if (e instanceof GateError) return json({ error: e.message, code: "gate" }, 403);
    if (e instanceof LimitError) return json({ error: e.message, code: "limit" }, 429);
    if (e instanceof StoreError) { console.error(e.message); return json({ error: "Our storage is not answering. Please try again in a minute.", code: "storage" }, 503); }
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
