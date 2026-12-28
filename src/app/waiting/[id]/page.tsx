import { Player } from "@/components/Player.tsx";
import { EmptySeat } from "@/components/parts.tsx";
import { publicLibrary, publicSettings } from "@/lib/server.ts";
import { store, type Waiting } from "@/lib/store.ts";
export const dynamic = "force-dynamic";
export const metadata = { title: "Been There: your question" };
export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params, w = (await store().hall<Waiting>("waiting"))[id], lib = await publicLibrary(), { duty } = publicSettings();
  const q = w?.answeredBy ? lib.questions.find((x) => x.id === w.answeredBy && x.answers.length) : undefined;
  return <><header className="top"><a className="brand" href="/">Been There</a></header><main>
    {q ? <section className="answers"><h1 className="sr">Your answer</h1><Player question={q} /></section>
      : <section className="nobody"><EmptySeat /><div><h1>{w ? "Still waiting." : "We can't find that question."}</h1>{w && <><p>You asked: <b>“{w.text}”</b></p><p>{duty ? `A Deaf signer checks questions once a day until ${duty}. They can skip a question, so an answer is not certain.` : "Nobody is on duty any more, so this will not be answered."}</p></>}<a className="btn yellow" href="/">See other questions</a></div></section>}
  </main></>;
}
