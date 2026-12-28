import { App } from "@/components/App.tsx";
import { publicLibrary, publicSettings } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export default async function Page() { return <App library={await publicLibrary()} settings={publicSettings()} />; }
