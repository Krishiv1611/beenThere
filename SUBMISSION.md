# Answers for the submission form

Each answer below is true on 29 December 2026. Read them again on the day you submit, change what has changed, and fill in every [bracket]. Long answers stop at 1,000 characters; `npm test` checks the ones marked with a limit.

## Project name

Been There

## Short description

Sign a question about your first week at a college or job where nobody signs. IRIS 5 reads it, and the app opens the ASL help that exists. Where there is none, we leave the place empty instead of using an avatar. No Deaf person has answered or tested it yet.

**Once two people have swapped a question and an answer, use this instead:**

"[Name], starting [job], signed a real question. [Name] answered in ASL [5] hours later. Did it help? "[Their words]." The answer is there for the next person."

## What problem does it solve, and who is it for? (1000)

<!-- answer -->
For a Deaf person starting at a college or job where nobody signs.

The first interpreter request, the first meeting, the first lunch: there may be nobody to ask who has done it. In a National Deaf Center survey of 65 US institutions, about half of disability-services directors or coordinators said they had 10 or fewer deaf students. We checked 20 state universities, picked before looking. Of the 14 whose sites we could read, one had a signed video on its page about getting interpreters.

You ask in ASL or by typing. The app opens what exists: an answer in ASL by someone who has been there, played whole, or signed help on another site. Where there is neither, the place stays empty. No avatar answers anyone, and it never pretends a question was sent.

We are hearing and don't sign, and we chose the idea before Deaf people were involved. No Deaf person has answered or tested it yet. Our "For judges" page also shows the evidence against us.
<!-- end -->

**When a Deaf person has answered or tested it, that sentence is no longer true.** Put this in its place, and shorten the rest to fit: "[Name], starting [job], signed a real question. [Name] answered in ASL [5] hours later. Did it help? "[Their words]." The answer is there for the next person."

## Which parts are new? (1000)

<!-- answer -->
All of it. The first commit is from December 28, 2026, inside the submission period. There was no earlier product. We used open-source libraries (Next.js, React and others, listed in package.json), the Atkinson Hyperlegible font and the Sign-Speak API. The search can use the Claude API. Without a key it uses our own word match.
<!-- end -->

## How is Sign-Speak's technology integrated? (1000)

<!-- answer -->
IRIS 5 is how a signed question gets in.

Live: our server gets a one-use secret from POST /realtime/client_secrets, and the browser streams video to Sign-Speak over WebRTC. iris.5.glimpse gives a quick reading, iris.5.glance the final one. We search with both, so one bad reading can still reach the right question. If no line opens, the same recording goes to POST /sign/translations, so nobody signs twice.

No camera: on the judges' link, a stored signed clip plays and you see what IRIS read, live or saved, with model and time. Those clips are made with POST /sign/generations and always labelled. They only ask, never answer.

One gate in our code (src/lib/gate.ts) stands before every call. It checks consent and your written approval. Until you approve, visitors' cameras stay off, and generated signers and IRIS's words are shown on the judges' link only. We show what IRIS read beside what was signed, mistakes included.
<!-- end -->

**Once Sign-Speak has approved in writing,** replace the sentence that starts "Until you approve" with: "You approved the screens on [date]."

If Sign-Speak says no to publishing the mistakes (question 4 of the email), delete the last sentence and the table on the "For judges" page.

## Technical verification (1000)

<!-- answer -->
1. Hosted app, no login: [link]
2. "For judges" page, with what to click for each criterion: [link]/proof
3. Code: [repository link]. src/lib/live.ts is the live session, src/lib/signspeak.ts has every server call, src/lib/gate.ts is the consent gate.
4. Tests: unit tests for the rules, and a real Chrome run with a fake camera and a stand-in for Sign-Speak. It covers the live path, the slower path, IRIS being down, consent, approval, phone size and automated accessibility rules (axe, WCAG 2.2 AA).
5. API usage: our calls to client_secrets, translations and generations are under the account [email you registered with].

To see IRIS work without signing: open [judges' link], press "Watch a question find its answer", tick the box, press "Ask this". The public address shows none of this until you approve the app.
<!-- end -->

## Product feedback

Write this yourselves from real use. Some true starting points from building it:

- **Worked well:** two readings in one live session, quick and final. A one-use secret, so the key never reaches the browser.
- **To improve, the big one:** sending live video 1280 pixels wide made IRIS read 0 of our 6 test clips right. At 640 it read 5 of 6. The docs mention 640x480 only as a way to be faster. Please say it also protects accuracy at the start of a call.
- **To improve:** quick readings sometimes say "Captioned by aslcaptions.com" when nobody signed that. We filter it out.
- **To improve:** a call took 5 to 7 seconds to be ready for us, from India. A way to open it early would help.
- **To improve:** WebM files recorded by a browser have no length in them, and the file endpoint refuses them, so we repair them first.
- **To improve:** the live session treats the first section as audio, so we had to offer a silent one. A line in the docs would help.
- **To improve:** clause 3.4 asks for written approval of every screen. A short standard consent screen for hackathons would save everyone time.

## Last check before pressing submit

- [ ] `npm run check:live -- [link] --iris` says nothing is broken
- [ ] The link opens in a private window, signed out, on a phone
- [ ] The video is under 3 minutes, public or unlisted, and opens signed out
- [ ] Everyone shown has approved the final cut and the app
- [ ] No [brackets] left in any answer
- [ ] All collaborators are listed. Nobody is on another team
