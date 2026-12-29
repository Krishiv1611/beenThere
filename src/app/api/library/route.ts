import { handle, isJudge, json, publicLibrary } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export const GET = (req: Request) => handle(async () => json(await publicLibrary(isJudge(new URL(req.url).searchParams.get("judge")))));
