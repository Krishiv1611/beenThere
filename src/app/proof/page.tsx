import college from "../../../content/college-check.json";
import results from "../../../content/results.json";
import list from "../../../content/questions.json";
import { kindOf, seatsOf } from "@/lib/seats.ts";
import { candidates, matchWords } from "@/lib/match.ts";
import { publicLibrary, publicSettings } from "@/lib/server.ts";
export const dynamic = "force-dynamic";
export const metadata = { title: "Been There: for judges" };

type Frozen = { date: string; rows: { question: string; kind: string; want: string[]; got: string[]; pass: boolean }[]; baseline: number };
export default async function Proof() {
  const lib = await publicLibrary(), s = publicSettings(), frozen = results.frozen as Frozen | null, questionClips = [...lib.asks, ...lib.questions.flatMap((q) => q.clip ?? [])].filter((c) => c.canReadLive || c.iris?.text), live = questionClips.some((c) => c.canReadLive);
  const seen = college.rows.filter((r) => r.found !== "not checked"), signed = seen.filter((r) => r.found === "yes");
  const read = [...lib.asks, ...lib.questions.flatMap((q) => q.clip ?? [])].filter((c) => c.iris);
  const cands = candidates(lib, Object.fromEntries(list.map((q) => [q.id, q.words]))), found = (t: string) => { const id = matchWords([t], cands).suggestions[0]?.questionId; return lib.questions.find((q) => q.id === id)?.text ?? "No answer yet"; };
  return <>
    <header className="top"><a className="brand" href="/">Been There</a><nav><a href="/">Back to the app</a></nav></header>
    <main><section className="doc">
      <h1>For judges</h1>
      <p><b>Most sign language apps put a hearing person on the other side. This one is made for Deaf people to answer each other.</b></p>
      <p>A Deaf person signs a question about their first week somewhere nobody signs. {lib.people ? "Someone who has been there answers in ASL." : "The app is ready for someone who has been there to answer in ASL. Nobody has yet."} If there is no answer, {s.duty ? "the question can be passed on to a signer, and the answer stays for the next person." : "the app says so, and points to help elsewhere."}</p>
      <h2>Check it in 60 seconds</h2>
      <div className="table"><table><thead><tr><th>Time</th><th>Do this</th><th>You should see</th></tr></thead><tbody>
        {questionClips.length > 0 && <><tr><th>0:00</th><td>Press “Watch a question find its answer” on the first page.</td><td>A signed question, and what IRIS 5 read from it. Under it: {live ? "“live” or “read just now”, how long it took, and which model" : "“saved”, its date, and which model. IRIS is not called from this page until Sign-Speak approves it"}.</td></tr>
        <tr><th>0:20</th><td>On “Did you mean this?”, watch the signing and press “Yes, this”.</td><td>You check by watching ASL, not by reading English.</td></tr></>}
        <tr><th>0:30</th><td>Look at where the question ends.</td><td>A person&apos;s whole answer, signed help on another site, or an honest empty seat.</td></tr>
        <tr><th>0:40</th><td>Type “Can I bring my dog to work?”</td><td>“No answer yet”. It never pretends, and it never says a question was sent when nobody will read it.</td></tr>
        <tr><th>0:50</th><td>Go back, and use only the Tab and Enter keys.</td><td>Every step works without a mouse or sound.</td></tr>
      </tbody></table></div>
      {lib.journey?.answeredAt && <p>Then look at <a href="/">“A question that travelled”</a>: a real question and a real answer{lib.journey.helped ? ", and whether it helped" : ""}, with their times.</p>}
      <h2>The twelve seats</h2>
      <div className="table"><table><thead><tr><th>Question</th><th>Answered here</th><th>Signed help elsewhere</th></tr></thead><tbody>{seatsOf(lib).map((q) => <tr key={q.id} data-kind={kindOf(q)}><td>{q.text}</td><td>{q.answers.map((a) => a.name).join(", ") || "Nobody yet"}</td><td>{q.published.map((x) => <span key={x.id}><a href={x.url} target="_blank" rel="noreferrer">{x.publisher}</a>: {x.covers}. <b>Not:</b> {x.not}. </span>)}{!q.published.length && (results.seatSearch ? "We could not find any" : "Not found so far")}</td></tr>)}</tbody></table></div>
      {!results.seatSearch && <p>We have only looked at four videos from the National Deaf Center so far. We will write down where and how we search first, then search, then show the whole log here.</p>}
      <h2>How it works</h2>
      <ul>
        <li>With the camera, the browser sends video straight to Sign-Speak over WebRTC. <b>iris.5.glimpse</b> gives a quick reading and <b>iris.5.glance</b> a final one. We search with both, so one bad reading can still reach the right question.</li>
        <li>Saved readings of stored questions use <b>iris.5.gaze</b>.</li>
        <li>Claude compares the reading with approved questions and answers and names up to three. Our server rejects any result whose quote is not really in the library.</li>
        <li>Before Sign-Speak approves the app, no visitor&apos;s browser is ever given a pass to a live line, because a pass could carry any video.</li>
        <li>Nothing goes to Sign-Speak before the person agrees. Signers choose, clip by clip, whether it goes there at all.</li>
        <li>A signer approves each clip and its English. Changing either one cancels the approval.</li>
      </ul>
      <h2>What IRIS read from signed questions</h2>
      {read.length ? <div className="table"><table><thead><tr><th>Signed by</th><th>What was signed</th><th>IRIS read</th><th>Our simple search then suggests</th><th>Read by</th><th>The signer says</th></tr></thead><tbody>{read.map((c) => <tr key={c.id}><td>{c.name}</td><td>{c.english}</td><td>{c.iris!.text || "(nothing)"}</td><td>{found(c.iris!.text)}</td><td>{c.iris!.model}</td><td>{c.label ? "Nobody signed this. The sentence was given to a computer." : c.iris!.was ?? "Not judged yet"}</td></tr>)}</tbody></table></div> : <p>No readings saved yet.</p>}
      <p>Computer-generated signing is easier to read than real people. Do not take these rows as a score for IRIS.</p>
      <h3>A mistake we made and fixed</h3>
      <p>Our first live version sent video 1280 pixels wide. The browser could not keep up at the start of a call and dropped about half the frames, and IRIS read none of 6 test clips correctly. At 640 pixels wide it read 5 of the same 6. The clips were computer-generated.</p>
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
        <li>{lib.people ? `${lib.people === 1 ? "One Deaf signer answers" : `${lib.people} Deaf signers answer`} here. That is not “Deaf people” in general.` : "No Deaf person has recorded an answer for this or tested it yet."}</li>
        <li>Hearing people who do not sign chose this idea before Deaf people were involved.</li>
        <li>Some signed questions here are made by computer, and say so. They only ask. They never answer.</li>
        <li>Early tests used computer-generated signers and our own scripts: 8 of 8 short questions read well enough to find the right answer. On two public films of real signers IRIS gave the gist of one and failed on the other. We do not use those films here.</li>
      </ul>
      <h2>Ideas we learned from other entries</h2>
      <p>Freely (check the problem yourself), Handcut (freeze a test before running it), Leave a Sign (test on real signers, repair browser recordings), Ask by Hand (real faces first), SignStory (say whose English it is), Signed Before You Go (label live and saved), Hold the Table (one gate before any call). No code or text was copied.</p>
    </section></main>
  </>;
}
