/** Makes content/word-table.bin, the small open table of word meanings that the search uses, from its published model. Only needed to check or renew that file.  npx tsx scripts/word-table.ts */
import { createHash } from "node:crypto";
import { writeFileSync } from "node:fs";
export {};
const REPO = "https://huggingface.co/minishlab/potion-base-2M", { sha } = await (await fetch("https://huggingface.co/api/models/minishlab/potion-base-2M")).json() as { sha: string };
const get = async (f: string) => { const r = await fetch(`${REPO}/resolve/${sha}/${f}`); if (!r.ok) throw new Error(`${f}: ${r.status}`); return Buffer.from(await r.arrayBuffer()); };
const model = await get("model.safetensors"), at = 8 + Number(model.readBigUInt64LE(0)), [rows, size] = JSON.parse(model.subarray(8, at).toString()).embeddings.shape as [number, number];
const vocab = JSON.parse((await get("tokenizer.json")).toString()).model.vocab as Record<string, number>, words: string[] = []; for (const [w, i] of Object.entries(vocab)) words[i] = w;
if (words.length !== rows) throw new Error(`${words.length} words for ${rows} rows`);
// Each row: its scale as a float, then one byte per number. A quarter of the size, and the same results.
const table = Buffer.alloc(rows * (4 + size));
for (let i = 0; i < rows; i++) { const row = Array.from({ length: size }, (_, k) => model.readFloatLE(at + (i * size + k) * 4)), scale = Math.max(...row.map(Math.abs)) / 127 || 1; table.writeFloatLE(scale, i * (4 + size)); row.forEach((x, k) => table.writeInt8(Math.round(x / scale), i * (4 + size) + 4 + k)); }
const head = Buffer.from(JSON.stringify({ size, words })), length = Buffer.alloc(4); length.writeUInt32LE(head.length);
const out = Buffer.concat([length, head, table]); writeFileSync("content/word-table.bin", out);
console.log(`${REPO} at ${sha}: ${rows} words, ${out.length} bytes, sha256 ${createHash("sha256").update(out).digest("hex")}`);
