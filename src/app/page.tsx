import { SampleDoor } from "@/components/SampleDoor.tsx";
import { SignedClip } from "@/components/SignedClip.tsx";
import { Outline, Top } from "@/components/parts.tsx";
import { sampleFilms } from "@/lib/family-sample.ts";
import { outputShown, switches } from "@/lib/gate.ts";
import { isJudge } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export default async function Page({ searchParams }: { searchParams: Promise<{ judge?: string | string[] }> }) {
  const { judge } = await searchParams, ok = isJudge(judge), code = ok ? String(judge) : "", s = switches(), q = code && `?judge=${encodeURIComponent(code)}`, films = outputShown(s, ok) ? await sampleFilms().catch(() => null) : [], x = films?.find((f) => f.kind === "answer" && /soup/.test(f.question));
  return <><Top judge={code} /><main id="main"><section className="hero"><div><h1>Ask Mom anything. <em>She answers in her own signing.</em></h1>
      <p className="lead">She signs the small things: her soup, how she met Dad, what to do when you&apos;re scared. You sign a question, any time, and she is there.</p>
      <div className="row">{x ? <SampleDoor judge={code} /> : <a className="btn yellow big" href="/start">Start your family&apos;s page</a>}{x && <a className="btn line big" href="/start">Start your family&apos;s page</a>}</div>{!films && <p className="notice" role="alert"><b>The sample family is not answering right now.</b> <a href={`/${q}`}>Try again</a></p>}</div>
      {x ? <div className="first"><p className="asked">“{x.question}”</p><SignedClip src={`/api/family/sample/${x.id}${q}`} poster={`/api/family/sample/${x.id}${q ? q + "&" : "?"}poster`} label={`Computer-generated signer: ${x.english}`} autoPlay loop /><p className="english">“{x.english}”</p><p><span className="tag">Computer-generated signer</span> In your family, it is really her.</p></div>
        : <div className="first"><p className="asked">“How do I make your soup?”</p><Outline>This place is for somebody you love.</Outline></div>}</section>
    <section className="how"><h2>How it goes</h2><ol><li><b>She signs, you ask.</b> She films short answers when she likes. You sign a question, or write it.</li><li><b>IRIS 5 reads your question.</b> You see the words, and can change them.</li><li><b>“Did you mean this?”</b> Nothing plays until you say yes. Then it is her, in her own film.</li><li><b>“Mom never told you that.”</b> One tap asks her. Her answer stays for the whole family.</li></ol></section>
    <section className="promise"><h2>AI never makes her up</h2><p className="lead">It reads your question. It does not sign for her, finish her sentences or guess what she would say. She checks every word, and she can hide or delete any film.</p><p>And when you want to say it back: learn her sentence from her own film, and sign it to her. Only she decides if she understood you.</p></section></main>
    <footer><p>For Deaf parents, grandparents, aunts and uncles, and everybody who wants to ask them. Made by three hearing people who don&apos;t sign. No Deaf family has tested it yet.{!s.approved && " IRIS stays off for people's own films until Sign-Speak approves this app. Until then you write your question."}</p><p><a href={`/one${q}`}>One sentence, for one person</a> <a href={`/proof${q}`}>How it was made and tested</a> <a href="https://www.sign-speak.com/legal/customer" target="_blank" rel="noreferrer">Sign-Speak&apos;s terms</a> <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noreferrer">Privacy</a></p></footer></>;
}
