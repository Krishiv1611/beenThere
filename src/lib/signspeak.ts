/** The only file that talks to Sign-Speak. Callers must ask gate.ts first. */
const API = process.env.SIGN_SPEAK_API_BASE || "https://api.sign-speak.com/v1";

export class SignSpeakError extends Error {
  constructor(public status: number, public code: string) { super(`Sign-Speak ${status} ${code}`); }
}

/** Tries once more when Sign-Speak is busy. Both tries together stay inside our routes' 30 seconds. */
async function call<T>(path: string, init: RequestInit & { json?: unknown } = {}, until = Date.now() + 25_000, again = true): Promise<T> {
  const { json, headers, ...rest } = init;
  const r = await fetch(API + path, {
    ...rest, cache: "no-store", signal: AbortSignal.timeout(Math.max(1, until - Date.now())),
    headers: { Authorization: `Bearer ${process.env.SIGN_SPEAK_API_KEY?.trim()}`, ...(json ? { "Content-Type": "application/json" } : {}), ...headers },
    body: json ? JSON.stringify(json) : rest.body,
  });
  const text = await r.text();
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* not JSON */ }
  const wait = Number(r.headers.get("retry-after") ?? 1) * 1000;
  if (again && [429, 500, 503].includes(r.status) && wait <= 3000) { await new Promise((ok) => setTimeout(ok, wait)); return call(path, init, until, false); }
  if (!r.ok) throw new SignSpeakError(r.status, (body as { error?: { code?: string } })?.error?.code ?? "unknown");
  return body as T;
}

export type Job = { id: string; status: "queued" | "in_progress" | "completed" | "failed" | "canceled"; model: string; text?: string | null; error?: { code?: string } | null };

/** Sends the film itself and nothing else: no hint, no sentence, no name. So IRIS cannot be led to what we hope it reads. */
export const startReading = (video: Uint8Array, mime: string, key: string, model = "iris.5.glance") =>
  call<Job>("/sign/translations", {
    method: "POST", headers: { "Idempotency-Key": key },
    json: { model, input: { data: Buffer.from(video).toString("base64"), mime_type: mime } },
  });

export const getReading = (id: string) => call<Job>(`/sign/translations/${encodeURIComponent(id)}`);

/** One-use pass, so the browser can open a live line without seeing our key. Two models give two readings: a quick one while signing, and a final one. */
export const liveSecret = () =>
  call<{ client_secret: { value: string }; ice_servers: RTCIceServer[] }>("/realtime/client_secrets", { method: "POST", json: { expires_after_seconds: 60, session: { modalities: ["slr"], slr: { model: "iris.5.glance", fps: 30, interim: { model: "iris.5.glimpse", rate_hz: 3 } } } } });

/** Makes a labelled, computer-generated signer. Used only for test clips, never to answer anybody. */
export const startGeneration = (text: string, avatar: string, key: string) =>
  call<Job & { output?: { url?: string } }>("/sign/generations", { method: "POST", headers: { "Idempotency-Key": key }, json: { model: "slg.3.md", avatar, input: { text } } });
export const getGeneration = (id: string) => call<Job & { output?: { url?: string } }>(`/sign/generations/${encodeURIComponent(id)}`);
