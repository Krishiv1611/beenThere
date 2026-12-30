/** The only file that talks to Sign-Speak. Callers must ask gate.ts first. */
const API = process.env.SIGN_SPEAK_API_BASE || "https://api.sign-speak.com/v1";

export class SignSpeakError extends Error {
  constructor(public status: number, public code: string) { super(`Sign-Speak ${status} ${code}`); }
}

/** Tries once more when Sign-Speak is busy. A person is waiting, so both tries together get 12 seconds, and no answer at all is a failure like any other. */
async function call<T>(path: string, init: RequestInit & { json?: unknown } = {}, until = Date.now() + 12_000, again = true): Promise<T> {
  const { json, headers, ...rest } = init;
  const [r, text] = await fetch(API + path, {
    ...rest, cache: "no-store", signal: AbortSignal.timeout(Math.max(1, until - Date.now())),
    headers: { Authorization: `Bearer ${process.env.SIGN_SPEAK_API_KEY?.trim()}`, ...(json ? { "Content-Type": "application/json" } : {}), ...headers },
    body: json ? JSON.stringify(json) : rest.body,
  }).then(async (r) => [r, await r.text()] as const).catch((e: Error) => { throw new SignSpeakError(0, `no answer (${e.name})`); });
  let body: unknown = null;
  try { body = JSON.parse(text); } catch { /* not JSON */ }
  const wait = Number(r.headers.get("retry-after") ?? 1) * 1000;
  const code = (body as { error?: { code?: string } })?.error?.code ?? "unknown";
  // A used-up quota comes back in days, not in seconds.
  if (again && [429, 500, 503].includes(r.status) && code !== "quota_exceeded" && wait <= 3000) { await new Promise((ok) => setTimeout(ok, wait)); return call(path, init, until, false); }
  if (!r.ok) throw new SignSpeakError(r.status, code);
  return body as T;
}

export type Job = { id: string; status: "queued" | "in_progress" | "completed" | "failed" | "canceled"; model: string; text?: string | null; error?: { code?: string } | null };

/** Sends the film itself and nothing else: no hint, no sentence, no name. So IRIS cannot be led to what we hope it reads. */
export const startReading = (video: Uint8Array, mime: string, key: string, model = "iris.5.glance") =>
  call<Job>("/sign/translations", {
    method: "POST", headers: { "Idempotency-Key": key },
    json: { model, input: { data: Buffer.from(video).toString("base64"), mime_type: mime } },
  });

/** The page asks again by itself, so a busy answer is not tried twice here. */
export const getReading = (id: string) => call<Job>(`/sign/translations/${encodeURIComponent(id)}`, {}, Date.now() + 8000, false);

/** One-use pass, so the browser can open a live line without seeing our key. Six seconds are enough: without it, the film goes as a file. Two models give two readings: a quick one while signing, and a final one. */
export const liveSecret = () =>
  call<{ client_secret: { value: string }; ice_servers: RTCIceServer[] }>("/realtime/client_secrets", { method: "POST", json: { expires_after_seconds: 60, session: { modalities: ["slr"], slr: { model: "iris.5.glance", fps: 30, interim: { model: "iris.5.glimpse", rate_hz: 3 } } } } }, Date.now() + 6000);

/** Makes a labelled, computer-generated signer. Used only for test clips, never to answer anybody. */
export const startGeneration = (text: string, avatar: string, key: string) =>
  call<Job & { output?: { url?: string } }>("/sign/generations", { method: "POST", headers: { "Idempotency-Key": key }, json: { model: "slg.3.md", avatar, input: { text } } });
export const getGeneration = (id: string) => call<Job & { output?: { url?: string } }>(`/sign/generations/${encodeURIComponent(id)}`);
