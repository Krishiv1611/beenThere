/**
 * The judges' path on your own computer, without a key: npx tsx scripts/demo.ts   (after npm run build; needs ffmpeg)
 * Opens http://localhost:3211/?judge=local-demo with the sample family. Its films are test cards that say so: nobody signs in them,
 * and IRIS did not read them. The words that IRIS would have read are put there by this script, and Sign-Speak is switched off.
 * Everything lies in a temporary folder and is deleted at the end. Your ./data and your keys are not used.
 */
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import net from "node:net";
import os from "node:os";
import path from "node:path";

const PORT = 3211, CODE = "local-demo", dir = mkdtempSync(path.join(os.tmpdir(), "bt-demo-"));
const clean = () => { try { rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }); } catch { console.error(`Please delete ${dir}`); } };
process.on("exit", clean);
// Set before the storage is loaded: nothing of this may reach an online store. An empty value also wins over .env.local.
Object.assign(process.env, { DATA_DIR: dir, UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "", KV_REST_API_URL: "", KV_REST_API_TOKEN: "", BLOB_READ_WRITE_TOKEN: "", VERCEL: "", SIGN_SPEAK_API_KEY: "", SIGN_SPEAK_OFF: "yes", SIGN_SPEAK_APPROVED: "no", JUDGE_CODE: CODE });

const free = await new Promise<boolean>((ok) => { const s = net.connect(PORT, "localhost"); s.on("connect", () => { s.destroy(); ok(false); }); s.on("error", () => ok(true)); });
if (!free) { console.error(`Port ${PORT} is taken. Stop the program that uses it, and try again.`); process.exit(1); }
if (!existsSync(".next/BUILD_ID")) { console.error("Run this first: npm run build"); process.exit(1); }

const { SCRIPT } = await import("../src/lib/family-sample.ts"), { saveFilm } = await import("../src/lib/files.ts"), { store } = await import("../src/lib/store.ts"), { makeCard } = await import("./test-card.ts");
try {
  for (const [i, s] of SCRIPT.entries()) {
    const { mp4, jpg } = await makeCard(i + 1, dir);
    const film = { ...(await saveFilm(readFileSync(mp4), readFileSync(jpg), 3)), made: true as const };
    await store().hset("family-sample", film.id, { film, ...s, reading: { jobId: "", text: s.kind === "ask" ? s.question : s.english, model: "none: test card", at: new Date().toISOString() } });
  }
} catch (e) { console.error("The test cards were not made. Is ffmpeg installed?", e instanceof Error ? e.message : e); process.exit(1); }

const app = spawn(process.execPath, ["node_modules/next/dist/bin/next", "start", "-p", String(PORT)], { stdio: "inherit" });
console.log(`\nThe judges' path with test cards: http://localhost:${PORT}/?judge=${CODE}\nStop it with Ctrl+C.\n`);
app.on("exit", (code) => process.exit(code ?? 0));
for (const s of ["SIGINT", "SIGTERM"] as const) process.on(s, () => app.kill());
