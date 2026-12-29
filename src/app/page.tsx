import results from "../../content/results.json";
import { App } from "@/components/App.tsx";
import { isJudge, publicLibrary, publicSettings } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ judge?: string | string[] }> }) {
  const { judge } = await searchParams, ok = isJudge(judge);
  return <App library={await publicLibrary(ok)} settings={publicSettings()} judge={ok ? String(judge) : ""} searched={!!results.seatSearch} />;
}
