import { Player } from "@/components/Player.tsx";
import { EmptySeat } from "@/components/parts.tsx";
import { publicLibrary, publicSettings } from "@/lib/server.ts";
import { getWaiting } from "@/lib/store.ts";
export const dynamic = "force-dynamic";
export const metadata = { title: "Been There: your question" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, all = await getWaiting().catch(() => null), w = all?.[id], lib = await publicLibrary(false, w), { duty } = publicSettings(lib.people);
  const q = w && lib.questions.find((x) => (x.id === `w-${w.id}` || x.id === w.answeredBy) && x.answers.length);
  return <><header className="top"><a className="brand" href="/">Been There</a></header><main>
    {q ? <section className="answers"><h1 className="sr">Your answer</h1><Player question={q} /></section>
      : <section className="nobody"><EmptySeat /><div><h1>{!all || lib.down ? "We can't look that up right now." : w ? "Still waiting." : "We can't find that question."}</h1>{(!all || lib.down) && <p>Our storage is not answering. Please open this link again in a few minutes.</p>}{w && !lib.down && <><p>You asked: <b>“{w.text}”</b></p><p>{duty ? `A Deaf signer checks questions once a day until ${duty}. They can skip a question, so an answer is not certain.` : "Nobody is on duty any more, so this will not be answered."}</p></>}<a className="btn yellow" href="/">See other questions</a></div></section>}
  </main></>;
}
