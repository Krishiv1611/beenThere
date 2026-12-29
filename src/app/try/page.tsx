import { Samples } from "@/components/Samples.tsx";
import { Top } from "@/components/parts.tsx";
import { mayReadSamples, outputShown, switches } from "@/lib/gate.ts";
import { getSamples } from "@/lib/samples.ts";
import { isJudge } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export const metadata = { title: "Been There: watch IRIS read" };
export default async function Page({ searchParams }: { searchParams: Promise<{ judge?: string | string[] }> }) {
  const { judge } = await searchParams, ok = isJudge(judge), s = switches(), shown = outputShown(s, ok), list = shown ? await getSamples().catch(() => []) : [];
  return <><Top judge={ok ? String(judge) : ""} /><main id="main"><section className="doc wide"><h1>Watch IRIS read signing</h1>
    {list.length ? <><p>IRIS 5 gets the film and nothing else: not the sentence, and no hint. Computer-generated signing is easier to read than people. Do not take it as a score.</p><Samples judge={ok ? String(judge) : ""} canRead={mayReadSamples(s, ok)} list={list.map((x) => ({ id: x.id, text: x.text, saved: x.reading?.text === undefined ? undefined : { text: x.reading.text, model: x.reading.model ?? "", when: new Date(x.reading.at).toLocaleDateString("en-US", { month: "long", day: "numeric", timeZone: "America/New_York" }) } }))} /></>
      : <p>{shown ? "There is nothing to read here yet." : "This opens when Sign-Speak has approved the app, or with the judges' link."}</p>}</section></main></>;
}
