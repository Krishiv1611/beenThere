import college from "../../../content/college-check.json";
import results from "../../../content/results.json";
import list from "../../../content/questions.json";
import { kindOf, seatsOf } from "@/lib/seats.ts";
import { candidates, matchWords } from "@/lib/match.ts";
import { isJudge, publicLibrary, publicSettings } from "@/lib/server.ts";
import { Down } from "@/components/parts.tsx";
export const dynamic = "force-dynamic";
export const metadata = { title: "Been There: for judges" };

type Frozen = { date: string; rows: { question: string; kind: string; want: string[]; got: string[]; pass: boolean }[]; baseline: number };
export default async function Proof({ searchParams }: { searchParams: Promise<{ judge?: string | string[] }> }) {
  const { judge } = await searchParams, ok = isJudge(judge), app = ok ? `/?judge=${encodeURIComponent(String(judge))}` : "/";
  const lib = await publicLibrary(ok), s = publicSettings(lib.people, ok), frozen = results.frozen as Frozen | null, questionClips = [...lib.asks, ...lib.questions.flatMap((q) => q.clip ?? [])].filter((c) => c.canReadLive || c.iris?.text), live = questionClips.some((c) => c.canReadLive);
  const seen = college.rows.filter((r) => r.found !== "not checked"), signed = seen.filter((r) => r.found === "yes");
  const read = [...lib.asks, ...lib.questions.flatMap((q) => q.clip ?? [])].filter((c) => c.iris);
  const cands = candidates(lib, Object.fromEntries(list.map((q) => [q.id, q.words]))), found = (t: string) => { const id = matchWords([t], cands).suggestions[0]?.questionId; return lib.questions.find((q) => q.id === id)?.text ?? "No answer yet"; };
  return <>
    <header className="top"><a className="brand" href={app}>Been There</a><nav><a href={app}>Back to the app</a></nav></header>
    <main>{lib.down && <Down />}<section className="doc">
      <h1>For judges</h1>
      <p><b>For a Deaf person&apos;s first week at a college or job where nobody signs.</b> IRIS 5 reads a signed question. The app then opens what exists in ASL: an answer by someone who has been there, or signed help on another site. Where there is neither, the place stays empty. No avatar answers anyone.</p>
      <p>{lib.people ? `${lib.people === 1 ? "One Deaf signer has" : `${lib.people} Deaf signers have`} answered so far.` : lib.down ? "" : "No Deaf person has recorded an answer for this or tested it yet."}{s.duty ? " A question without an answer can be passed on to a signer, and the answer stays for the next person." : ""}</p>
      <h2>Check it in 60 seconds</h2>
      {s.quiet && <p>This is the public page. Sign-Speak&apos;s computer-generated signers, and everything IRIS read, are shown only on the link we gave the judges until Sign-Speak approves this app in writing.</p>}
      <div className="table"><table><thead><tr><th>Time</th><th>Do this</th><th>You should see</th></tr></thead><tbody>
        {questionClips.length > 0 && <><tr><th>0:00</th><td>Press “Watch a question find its answer” on the first page.</td><td>A signed question, and what IRIS 5 read from it. Under it: {live ? "“live” or “read just now”, how long it took, and which model" : "“saved”, its date, and which model. IRIS is switched off right now"}.</td></tr>
        <tr><th>0:20</th><td>On “Did you mean this?”, watch the signing and press “Yes, this”.</td><td>You check by watching ASL, not by reading English.</td></tr></>}
        <tr><th>0:30</th><td>Look at where the question ends.</td><td>A person&apos;s whole answer, signed help on another site, or an empty place that stays empty.</td></tr>
        <tr><th>0:40</th><td>Type “Can I bring my dog to work?”</td><td>{s.ai ? "“No answer yet”." : "“Is it one of these?” Press “None of these”, and it says “No answer yet”."} It never says a question was sent when nobody will read it.</td></tr>
        <tr><th>0:50</th><td>Go back, and use only the Tab and Enter keys.</td><td>Every step works without a mouse or sound.</td></tr>
      </tbody></table></div>
      {lib.journey?.answeredAt && <p>Then look at <a href={app}>“A question that travelled”</a>: a real question and a real answer{lib.journey.helped ? ", and whether it helped" : ""}, with their times.</p>}
      <h2>The twelve questions</h2>
      <div className="table"><table><thead><tr><th>Question</th><th>Answered here</th><th>Signed help elsewhere</th></tr></thead><tbody>{seatsOf(lib).map((q) => <tr key={q.id} data-kind={kindOf(q)}><td>{q.text}</td><td>{q.answers.map((a) => a.name).join(", ") || "Nobody yet"}</td><td>{q.published.map((x) => <span key={x.id}><a href={x.url} target="_blank" rel="noreferrer">{x.publisher}</a>: {x.covers}. <b>Not:</b> {x.not}. </span>)}{!q.published.length && (results.seatSearch ? "We could not find any" : "Not found so far")}</td></tr>)}</tbody></table></div>
      {!results.seatSearch && <p>We have only looked at four videos from the National Deaf Center so far. There may be more signed help out there that we don&apos;t know about.</p>}
      <h2>How it works</h2>
      <ul>
        <li>With the camera{s.camera ? "" : s.approved ? " (off right now)" : " (off until Sign-Speak approves this app)"}, the browser sends video straight to Sign-Speak over WebRTC. <b>iris.5.glimpse</b> gives a quick reading and <b>iris.5.glance</b> a final one. We search with both, so one bad reading can still reach the right question.</li>
        <li>Saved readings of stored questions use <b>iris.5.gaze</b>.</li>
        <li>{s.ai ? "Claude compares the reading with the questions and approved answers, and names up to three. Our server drops any result whose quote is not really in the library." : "A simple word search compares the reading with the twelve questions, names up to three, and says which words matched. It can't know that nothing fits, so then it asks."}</li>
        <li>Before Sign-Speak approves the app, no visitor&apos;s browser is ever given a pass to a live line, because a pass could carry any video.</li>
        <li>Nothing goes to Sign-Speak before the person agrees, and no picture before they press Start. Answers never go there. The signer of a question chooses if it may.</li>
        <li>A signer approves each clip and its English. Changing either one cancels the approval.</li>
      </ul>
      <h2>What IRIS read from signed questions</h2>
      {read.length ? <div className="table"><table><thead><tr><th>Signed by</th><th>What was signed</th><th>IRIS read</th><th>Our simple search then suggests</th><th>Read by</th><th>The signer says</th></tr></thead><tbody>{read.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.english}</td><td>{c.iris!.text || "(nothing)"}</td><td>{found(c.iris!.text)}</td><td>{c.iris!.model}</td><td>{c.label ? "Nobody signed this. The sentence was given to a computer." : c.iris!.was ?? "Not judged yet"}</td></tr>)}</tbody></table></div> : <p>{s.quiet ? "Not shown on this page until Sign-Speak approves this app in writing." : "No readings saved yet."}</p>}
      {read.some((c) => c.label) && <p>One company&apos;s computer-generated signers, read by the same company&apos;s reader. This says nothing about real people.</p>}
      <h3>A mistake we made and fixed</h3>
      <p>From our early notes. We did not keep the raw output. Our first live version sent video 1280 pixels wide. The browser could not keep up at the start of a call and dropped about half the frames, and IRIS read none of 6 test clips correctly. At 640 pixels wide it read 5 of the same 6. The clips were computer-generated.</p>
      <h2>Search test</h2>
      {frozen ? <><p>{frozen.rows.filter((r) => r.pass).length} of {frozen.rows.length} right, run once on {frozen.date}. Simple word match on the same questions: {frozen.baseline} of {frozen.rows.length}.</p><div className="table"><table><thead><tr><th>Question</th><th>Kind</th><th>Found</th><th>Right?</th></tr></thead><tbody>{frozen.rows.map((r) => <tr key={r.question}><td>{r.question}</td><td>{r.kind}</td><td>{r.got.join(", ") || "nothing"}</td><td>{r.pass ? "Yes" : "No"}</td></tr>)}</tbody></table></div></>
        : <p>Not run yet. Somebody other than the builder will write 30 questions. We save them publicly first, run once, and show every miss.</p>}
      <h2>Why this is needed</h2>
      <ul>
        <li>“Roughly 50% of directors or coordinators of disability services stated that their institution had 10 or fewer deaf students.” <a href="https://nationaldeafcenter.org/resources/research-data/dss-report/">National Deaf Center</a>, 65 US institutions, 2023-24.</li>
        <li>“One of the most commonly cited barriers to career progression was a lack of deaf role models within work.” <a href="https://www.royaldeaf.org.uk/wp-content/uploads/2023/01/2021_Deaf-Advance_Deaf-people-employment-and-career-progression.pdf">Royal Association for Deaf people</a>, 53 people, UK, 2020.</li>
        <li><b>Against us:</b> 62% of 180 deaf US students felt likely to have a supportive deaf peer to talk to. <a href="https://nationaldeafcenter.org/resources/research-data/deaf-college-student-data/access-belonging-and-affirmation/">National Deaf Center</a>. The UK survey is small and is about British signers.</li>
      </ul>
      <h3>Our own check of 20 US colleges</h3>
      <p>Does the college&apos;s disability office explain, in ASL, how to ask for an interpreter? <b>{signed.length} of the {seen.length} we could check has a signed video on that page: {signed.map((r) => r.college).join(", ")}.</b> The other {college.rows.length - seen.length} sites did not open for our script.</p>
      <p>{college.rule} {college.how}</p>
      <details><summary>All {college.rows.length} colleges</summary><div className="table"><table><thead><tr><th>College</th><th>Signed video found?</th><th>Note</th></tr></thead><tbody>{college.rows.map((r) => <tr key={r.college}><td><a href={r.url} target="_blank" rel="noreferrer">{r.college}</a></td><td>{r.found}</td><td>{"note" in r ? r.note : ""}</td></tr>)}</tbody></table></div></details>
      <h2>What this app refuses to do</h2>
      <ul><li>Answer with an avatar.</li><li>Summarise a person, or cut inside their answer.</li><li>Pretend to have an answer.</li></ul>
      <h2>Limits</h2>
      <ul>
        {!lib.down && <li>{lib.people ? `${lib.people === 1 ? "One Deaf signer answers" : `${lib.people} Deaf signers answer`} here. That is not “Deaf people” in general.` : "No Deaf person has recorded an answer for this or tested it yet."}</li>}
        <li>Hearing people who do not sign chose this idea before Deaf people were involved.</li>
        {questionClips.some((c) => c.label) && <li>Some signed questions here are made by computer, and say so. They only ask. They never answer.</li>}
        <li>From our early notes, raw output not kept: 8 of 8 short computer-generated questions were read well enough to find the right question. Of two public films of real signers, IRIS gave the gist of one and failed on the other. We don&apos;t use those films here.</li>
      </ul>
      <h2>Ideas we learned from other entries</h2>
      <p>Freely (check the problem yourself), Handcut (freeze a test before running it), Leave a Sign (test on real signers, repair browser recordings), Ask by Hand (real faces first), SignStory (say whose English it is), Signed Before You Go (label live and saved), Hold the Table (one gate before any call). No code or text was copied.</p>
    </section></main>
  </>;
}
