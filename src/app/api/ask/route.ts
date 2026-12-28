import list from "../../../../content/questions.json";
import { candidates, match } from "@/lib/match.ts";
import { aiMatcher } from "@/lib/match-ai.ts";
import { handle, json, limit, publicLibrary, sameSite } from "@/lib/server.ts";

const words = Object.fromEntries(list.map((q) => [q.id, q.words]));
export const maxDuration = 30;
export const POST = (req: Request) => handle(async () => {
  sameSite(req); await limit(req, "ask");
  const body = (await req.json().catch(() => null)) as { texts?: unknown } | null;
  const texts = Array.isArray(body?.texts) ? body.texts.filter((t): t is string => typeof t === "string").map((t) => t.slice(0, 400)).slice(0, 2) : [];
  if (!texts.some((t) => t.trim())) return json({ error: "Please ask a question first." }, 400);
  return json(await match(texts, candidates(await publicLibrary(), words), aiMatcher()));
});
