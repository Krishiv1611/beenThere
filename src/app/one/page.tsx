import { Exchange, NoExchange } from "@/components/First.tsx";
import { Top } from "@/components/parts.tsx";
import { outputShown, switches } from "@/lib/gate.ts";
import { shownPairs } from "@/lib/pairs.ts";
import { isJudge } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export const metadata = { title: "Been There: say it to me, in my language" };
export default async function Page({ searchParams }: { searchParams: Promise<{ judge?: string | string[] }> }) {
  const { judge } = await searchParams, ok = isJudge(judge), code = ok ? String(judge) : "", s = switches(), x = (await shownPairs(outputShown(s, false)).catch(() => []))[0];
  return <><Top judge={code} /><main id="main"><section className="hero"><div><h1>Say it to me. <em>In my language.</em></h1>
      <p className="lead">Sign something you have always wanted a hearing person to sign to you. They learn it from you, and sign it back. Only you decide if you understood.</p>
      <div className="row"><a className="btn yellow big" href="/say">Say it</a>{(s.approved || ok) && <a className="btn line big" href={`/try${code && `?judge=${encodeURIComponent(code)}`}`}>Watch IRIS read signing</a>}</div></div>{x ? <Exchange x={x} /> : <NoExchange />}</section>
    <section className="how"><h2>How it goes</h2><ol><li><b>You sign it.</b> One sentence, in ASL. You say what it means, and how you mean it.</li><li><b>They understand it today.</b> A private link shows your signing and your words.</li><li><b>They learn it from you.</b> Your film beside their mirror. They film a try.</li><li><b>You decide.</b> “I understood you”, or “Not yet”. Nobody gets a score.</li></ol></section></main>
    <footer><p>Made by three hearing people who don&apos;t sign. {!x && "No exchange is shown here yet. "}{!s.approved && "IRIS stays off for people's own films until Sign-Speak approves this app. "}One sentence is not a language. This does not replace learning ASL.</p><p><a href={`/proof${code && `?judge=${encodeURIComponent(code)}`}`}>How it was made and tested</a> <a href="https://www.sign-speak.com/legal/customer" target="_blank" rel="noreferrer">Sign-Speak&apos;s terms</a> <a href="https://www.sign-speak.com/legal/privacy" target="_blank" rel="noreferrer">Privacy</a></p></footer></>;
}
