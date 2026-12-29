import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";

/** A tiny key-value store: Upstash Redis online, one JSON file on your own computer. */
export interface KV {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  hset(key: string, field: string, value: unknown): Promise<void>;
  hdel(key: string, field: string): Promise<void>;
  hall<T>(key: string): Promise<Record<string, T>>;
  /** Writes only if nothing is there yet. True for the one who was first. */
  hsetnx(key: string, field: string, value: unknown): Promise<boolean>;
  del(key: string): Promise<void>;
  /** Adds n and returns the total; the count disappears after ttl seconds. */
  count(key: string, n: number, ttl: number): Promise<number>;
}

/** Storage that is not set up, or does not answer. */
export class StoreError extends Error {}

export const DATA = process.env.DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "data");

class FileKV implements KV {
  private file = path.join(DATA, "state.json");
  private queue: Promise<unknown> = Promise.resolve();
  private counts = new Map<string, { n: number; until: number }>();
  private async read(): Promise<Record<string, unknown>> {
    try { return JSON.parse(await readFile(this.file, "utf8")); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return {}; throw e; }
  }
  /** Reads wait for writes: on Windows an open file cannot be replaced. */
  private look() { const run = this.queue.then(() => this.read()); this.queue = run.catch(() => {}); return run; }
  private change(fn: (s: Record<string, unknown>) => void) {
    const run = this.queue.then(async () => {
      const s = await this.read(); fn(s);
      await mkdir(DATA, { recursive: true });
      await writeFile(this.file + ".tmp", JSON.stringify(s, null, 1)); await rename(this.file + ".tmp", this.file);
    });
    this.queue = run.catch(() => {});
    return run;
  }
  async get<T>(k: string) { return ((await this.look())[k] as T) ?? null; }
  set(k: string, v: unknown) { return this.change((s) => { s[k] = v; }); }
  hset(k: string, f: string, v: unknown) { return this.change((s) => { s[k] = { ...(s[k] as object), [f]: v }; }); }
  hdel(k: string, f: string) { return this.change((s) => { const h = { ...(s[k] as Record<string, unknown>) }; delete h[f]; s[k] = h; }); }
  async hall<T>(k: string) { return ((await this.look())[k] as Record<string, T>) ?? {}; }
  async hsetnx(k: string, f: string, v: unknown) { let won = false; await this.change((s) => { const h = (s[k] ?? {}) as Record<string, unknown>; if (!(f in h)) { won = true; s[k] = { ...h, [f]: v }; } }); return won; }
  del(k: string) { return this.change((s) => { delete s[k]; }); }
  async count(k: string, n: number, ttl: number) {
    const now = Date.now(), c = this.counts.get(k), cur = c && c.until > now ? c : { n: 0, until: now + ttl * 1000 };
    cur.n += n; this.counts.set(k, cur); return cur.n;
  }
}

class RedisKV implements KV {
  constructor(private url: string, private token: string) {}
  private async cmd<T>(...args: (string | number)[]): Promise<T> {
    const [r, b] = await fetch(this.url, { method: "POST", cache: "no-store", headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(4000) })
      .then(async (r) => [r, (await r.json()) as { result: T; error?: string }] as const).catch((e: Error) => { throw new StoreError(`storage: ${e.name}`); });
    if (!r.ok || b.error) throw new StoreError(`storage: ${b.error ?? r.status}`);
    return b.result;
  }
  async get<T>(k: string) { const v = await this.cmd<string | null>("GET", "bt:" + k); return v ? (JSON.parse(v) as T) : null; }
  async set(k: string, v: unknown) { await this.cmd("SET", "bt:" + k, JSON.stringify(v)); }
  async hset(k: string, f: string, v: unknown) { await this.cmd("HSET", "bt:" + k, f, JSON.stringify(v)); }
  async hdel(k: string, f: string) { await this.cmd("HDEL", "bt:" + k, f); }
  async hall<T>(k: string) {
    const a = await this.cmd<string[]>("HGETALL", "bt:" + k), o: Record<string, T> = {};
    for (let i = 0; i < a.length; i += 2) o[a[i]] = JSON.parse(a[i + 1]);
    return o;
  }
  async hsetnx(k: string, f: string, v: unknown) { return (await this.cmd<number>("HSETNX", "bt:" + k, f, JSON.stringify(v))) === 1; }
  async del(k: string) { await this.cmd("DEL", "bt:" + k); }
  async count(k: string, n: number, ttl: number) {
    const total = await this.cmd<number>("INCRBY", "bt:n:" + k, n);
    if (total === n) await this.cmd("EXPIRE", "bt:n:" + k, ttl);
    return total;
  }
}

/** One for the whole server. Each route is its own bundle, and two file stores would overwrite each other's changes. */
const shared = globalThis as { beenThereStore?: KV };
export function store(): KV {
  if (shared.beenThereStore) return shared.beenThereStore; let kv: KV;
  // Vercel names them KV_... when you add the database from its own page.
  const env = process.env, url = (env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL)?.trim(), token = (env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN)?.trim();
  if (url && token) kv = new RedisKV(url, token);
  else if (process.env.VERCEL) throw new StoreError("storage: set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN");
  else kv = new FileKV();
  return (shared.beenThereStore = kv);
}
