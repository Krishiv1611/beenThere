import { handle, json, publicLibrary } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export const GET = () => handle(async () => json(await publicLibrary()));
