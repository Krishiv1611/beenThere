import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import type { Hidden, Reviews } from "./approval.ts";
import type { Library } from "./types.ts";

/** A tiny key-value store: Upstash Redis online, one JSON file on your own computer. */
export interface KV {
  get<T>(key: string): Promise<T | null>;
  set(key: string, value: unknown): Promise<void>;
  hset(key: string, field: string, value: unknown): Promise<void>;
  hdel(key: string, field: string): Promise<void>;
  hall<T>(key: string): Promise<Record<string, T>>;
  /** Adds n and returns the total; the count disappears after ttl seconds. */
  count(key: string, n: number, ttl: number): Promise<number>;
}

export const DATA = process.env.DATA_DIR || path.join(/*turbopackIgnore: true*/ process.cwd(), "data");

class FileKV implements KV {
  private file = path.join(DATA, "state.json");
  private queue: Promise<unknown> = Promise.resolve();
  private counts = new Map<string, { n: number; until: number }>();
  private async read(): Promise<Record<string, unknown>> {
    try { return JSON.parse(await readFile(this.file, "utf8")); }
    catch (e) { if ((e as NodeJS.ErrnoException).code === "ENOENT") return {}; throw e; }
  }
  private change(fn: (s: Record<string, unknown>) => void) {
    const run = this.queue.then(async () => {
      const s = await this.read(); fn(s);
      await mkdir(DATA, { recursive: true });
      await writeFile(this.file + ".tmp", JSON.stringify(s, null, 1)); await rename(this.file + ".tmp", this.file);
    });
    this.queue = run.catch(() => {});
    return run;
  }
  async get<T>(k: string) { return ((await this.read())[k] as T) ?? null; }
  set(k: string, v: unknown) { return this.change((s) => { s[k] = v; }); }
  hset(k: string, f: string, v: unknown) { return this.change((s) => { s[k] = { ...(s[k] as object), [f]: v }; }); }
  hdel(k: string, f: string) { return this.change((s) => { const h = { ...(s[k] as Record<string, unknown>) }; delete h[f]; s[k] = h; }); }
  async hall<T>(k: string) { return ((await this.read())[k] as Record<string, T>) ?? {}; }
  async count(k: string, n: number, ttl: number) {
    const now = Date.now(), c = this.counts.get(k), cur = c && c.until > now ? c : { n: 0, until: now + ttl * 1000 };
    cur.n += n; this.counts.set(k, cur); return cur.n;
  }
}

class RedisKV implements KV {
  constructor(private url: string, private token: string) {}
  private async cmd<T>(...args: (string | number)[]): Promise<T> {
    const r = await fetch(this.url, { method: "POST", cache: "no-store", headers: { Authorization: `Bearer ${this.token}`, "Content-Type": "application/json" }, body: JSON.stringify(args), signal: AbortSignal.timeout(6000) });
    const b = (await r.json()) as { result: T; error?: string };
    if (!r.ok || b.error) throw new Error(`storage: ${b.error ?? r.status}`);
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
  async count(k: string, n: number, ttl: number) {
    const total = await this.cmd<number>("INCRBY", "bt:n:" + k, n);
    if (total === n) await this.cmd("EXPIRE", "bt:n:" + k, ttl);
    return total;
  }
}

let kv: KV | undefined;
export function store(): KV {
  if (kv) return kv;
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim(), token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (url && token) kv = new RedisKV(url, token);
  else if (process.env.VERCEL) throw new Error("Set UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN");
  else kv = new FileKV();
  return kv;
}

export const EMPTY: Library = { people: [], clips: [], questions: [], answers: [], journey: null };
export const getLibrary = async () => (await store().get<Library>("library")) ?? EMPTY;
export const saveLibrary = (l: Library) => store().set("library", l);
export const getReviews = () => store().hall<Reviews[string]>("reviews");
export const getHidden = () => store().hall<string>("hidden") as Promise<Hidden>;

export type Waiting = { id: string; text: string; at: string; answeredBy?: string };
