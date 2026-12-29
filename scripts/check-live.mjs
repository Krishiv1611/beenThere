// Tries the online app the way a judge would. Run it after every deploy and once a day until 5 January.
//   npm run check:live -- https://your-address            or "https://your-address/?judge=CODE". Add --iris to spend a little credit on one real reading
//   Add --without-claude if the app runs without ANTHROPIC_API_KEY on purpose. Then the simple search is right, and otherwise it is a fault
const [address, ...rest] = process.argv.slice(2);
if (!address?.startsWith("http")) { console.log("Say which address: npm run check:live -- https://your-address"); process.exit(1); }
const code = new URL(address).searchParams.get("judge") ?? "", agreed = { "x-consent": "2026-12-28", "x-judge": code };
const at = (p) => new URL(p, address).href; let bad = 0, warned = 0;
const say = (state, what, more = "") => { if (state === "FAIL") bad++; if (state === "look") warned++; console.log(state.padEnd(5), what, more); };
const timed = async (p, o = {}) => { const t0 = Date.now(), r = await fetch(at(p), { redirect: "manual", signal: AbortSignal.timeout(45_000), ...o }), body = o.bytes ? new Uint8Array(await r.arrayBuffer()) : await r.text(); return { status: r.status, type: r.headers.get("content-type") ?? "", body, s: (Date.now() - t0) / 1000 }; };
const post = (p, b, h = {}) => timed(p, { method: "POST", headers: { "Content-Type": "application/json", ...h }, body: JSON.stringify(b) });
const step = async (what, fn) => { try { await fn(); } catch (e) { say("FAIL", what, e.message); } };
let lib;
for (const p of ["/", "/proof"]) await step(p, async () => {
  const r = await timed(p); say(r.status === 200 ? "ok" : "FAIL", `${p} opens without a login`, `${r.status}, ${r.s.toFixed(1)}s`);
  if (r.status === 200 && code && p === "/" && lib === undefined) { const wrong = await post("/api/live", {}, agreed); if (wrong.status !== 403) say("look", "the camera line is open", "right only after Sign-Speak approved"); }
  if (r.s > 4) say("look", `${p} was slow`, "a sleeping host? open it before judging starts");
  if (/s8k_(sk|cs)_\w|sk-ant-\w|tokenHash|vercel_blob_rw_/.test(r.body)) say("FAIL", `${p} shows a secret`);
});
await step("library", async () => {
  const r = await timed(`/api/library?judge=${encodeURIComponent(code)}`); if (r.status !== 200) return say("FAIL", "library loads", r.status);
  lib = JSON.parse(r.body); if (/tokenHash/.test(r.body)) say("FAIL", "library shows private links");
  const answered = lib.questions.filter((q) => q.answers.some((a) => !a.label)).length;
  say("ok", "library loads", `${lib.people} signers, ${answered} questions with a real answer, ${lib.asks.length} recorded questions`);
  const twelve = lib.questions.filter((q) => q.source === "list").length; if (twelve !== 12) say("FAIL", "all twelve questions are there", `${twelve} found`);
  if (!lib.people) say("look", "no signer has an approved answer yet"); if (!lib.journey?.answeredAt) say("look", "no travelled question yet");
  const clips = [...new Map([...lib.asks, lib.howto, lib.journey?.verdict, ...lib.questions.flatMap((q) => [q.clip, ...q.answers])].filter(Boolean).map((c) => [c.id, c])).values()], broken = [];
  await Promise.all(clips.map(async (c) => { for (const [q, want] of [["", "video/"], ["&poster", "image/"]]) { const m = await timed(`/api/media/${encodeURIComponent(c.id)}?judge=${encodeURIComponent(code)}${q}`, { bytes: true, redirect: "follow" }).catch(() => null); if (!m || m.status !== 200 || !m.type.startsWith(want) || m.body.length < 500) broken.push(c.id + q); } }));
  // IRIS can only read a stored clip live if its host lets other sites use the picture.
  for (const c of clips.slice(0, 3)) { const r = await fetch(at(`/api/media/${encodeURIComponent(c.id)}?judge=${encodeURIComponent(code)}`), { headers: { Range: "bytes=0-1", Origin: new URL(address).origin } }); await r.body?.cancel(); if (new URL(r.url).origin !== new URL(address).origin && !r.headers.get("access-control-allow-origin")) { say("FAIL", "live reading of stored clips", "the storage host sends no access-control-allow-origin"); break; } }
  say(broken.length ? "FAIL" : "ok", `all ${clips.length} clips and pictures load`, broken.join(", "));
});
for (const [q, want] of [["Where should I sit?", "found"], ["The interpreter never came, what now?", "found"], ["Can I bring my dog to work?", "none"]]) await step(q, async () => {
  const r = await post("/api/ask", { texts: [q] }), m = JSON.parse(r.body), free = rest.includes("--without-claude") && !m.fallback, by = m.by === "ai" || m.by === "exact" || free;
  const right = m.status === want || (free && want === "none" && m.status === "unsure"); // only Claude can say "none"
  say(r.status !== 200 || !by || m.status === "failed" ? "FAIL" : right ? "ok" : "look", `ask: ${q}`, `${m.status ?? r.status}, by ${m.by}, ${r.s.toFixed(1)}s${by ? "" : m.fallback ? ". Claude is not answering" : ". ANTHROPIC_API_KEY is not set. If that is on purpose, add --without-claude"}`);
});
await step("camera", async () => { const r = await post("/api/live", {}); say(r.status === 403 ? "ok" : "FAIL", "no live line without agreement", JSON.parse(r.body).error); });
if (lib) { const c = [...lib.asks, ...lib.questions.map((q) => q.clip)].find((x) => x?.canReadLive);
  if (!c) say("look", "IRIS cannot read a recorded question from this address", "normal on the public link before approval. For judges, check the ?judge= link");
  else if (rest.includes("--iris")) await step("IRIS", async () => {
    const t0 = Date.now(), start = await post(`/api/read?clip=${encodeURIComponent(c.id)}`, {}, agreed), { id } = JSON.parse(start.body); if (!id) return say("FAIL", "IRIS takes a clip", start.body);
    for (let i = 0; i < 60; i++) { await new Promise((r) => setTimeout(r, 1500)); const j = JSON.parse((await timed(`/api/read/${id}`, { headers: agreed })).body); if (j.status === "done") return say("ok", "IRIS reads a clip", `${((Date.now() - t0) / 1000).toFixed(0)}s, signed "${c.english}", read "${j.text}"`); if (j.status !== "working") return say("FAIL", "IRIS reads a clip", j.error); }
    say("FAIL", "IRIS reads a clip", "took too long");
  }); }
console.log(bad ? `\n${bad} BROKEN, ${warned} to look at` : `\nNothing broken, ${warned} to look at`); process.exit(bad ? 1 : 0);
