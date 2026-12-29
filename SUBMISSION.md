# Answers for the submission form

Each answer must be true on the day you submit. Pick the version that matches what happened, and delete the rest. Long answers stop at 1,000 characters; `npm test` checks the ones marked with a limit.

## Project name

Been There

## Short description

Most sign language apps connect a Deaf person to a hearing one. Been There is for Deaf people answering each other: sign a question about your first week somewhere nobody signs, IRIS 5 reads it, and someone who's been there answers in ASL.

## What problem does it solve, and who is it for? (1000)

<!-- answer -->
For a Deaf person starting at a college or job where nobody signs.

About half of the 65 US disability-services offices in a National Deaf Center survey had 10 or fewer deaf students. The first interpreter request, the first group meeting, the first lunch: there may be nobody to ask who has done it. We checked 20 state universities, picked before looking. Of the 14 whose sites we could read, one had a signed video on its page about getting interpreters.

In Been There you sign your question. You confirm by watching a signed question, not by checking English. Then people who have been there answer in ASL, each answer played whole. No avatar answers anyone. If nobody has answered, it says "No answer yet" and points to people who can help today. It never pretends a question was sent.

We are hearing and don't sign, and we chose the idea before Deaf people were involved. Our "For judges" page also shows the evidence against us.
<!-- end -->

**Add one of these if it is true, and shorten the rest to fit:**

- "[Name], who starts [a new job] in January, signed a real question. [Name] answered it in ASL [4 hours] later. Asked if it helped, [Name] signed: [their words]."
- "[Two] paid Deaf signers recorded and approved every answer."
- "No Deaf person has recorded for it or tested it yet. The answer seats are shown empty."

## Which parts are new? (1000)

<!-- answer -->
All of it. The first commit is from 28 December 2026, inside the submission period. There was no earlier product. We used open-source libraries (Next.js, React and others, listed in package.json), the Atkinson Hyperlegible font, the Sign-Speak API and the Claude API.
<!-- end -->

## How is Sign-Speak's technology integrated? (1000)

<!-- answer -->
IRIS 5 is how a question gets in.

Live: our server gets a one-use secret from POST /realtime/client_secrets, and the browser streams video straight to Sign-Speak over WebRTC. iris.5.glimpse gives a quick reading, iris.5.glance the final one. We search with both, so one bad reading can still reach the right question.

Backup: if the live line is busy, the same recording goes to POST /sign/translations, so nobody signs twice. If IRIS is down, a saved reading is used and labelled with its date.

No camera: "Watch a question find its answer" plays a stored signed clip and shows what IRIS read, live or saved, with its model and time. Some clips are made with POST /sign/generations, always labelled. They only ask, never answer.

Every call passes one gate in our code (src/lib/gate.ts), which checks consent and your written approval. IRIS's reading is never shown as a person's words until they approve it. We publish what IRIS read beside what was signed, mistakes included.
<!-- end -->

If Sign-Speak says no to publishing the mistakes (question 4 of the email), delete the last sentence and the table on the "For judges" page.

## Technical verification (1000)

<!-- answer -->
1. Hosted app, no login: [link]
2. "For judges" page, with what to click for each criterion: [link]/proof
3. Code: [repository link]. src/lib/live.ts is the live session, src/lib/signspeak.ts has every server call, src/lib/gate.ts is the consent gate.
4. Tests: unit tests for the rules, and a real Chrome run with a fake camera and a stand-in for Sign-Speak. It covers the live path, the slower path, IRIS being down, consent, approval, phone size and accessibility rules (WCAG 2.2 AA, checked by axe).
5. API usage: our calls to client_secrets, translations and generations are under the account [email you registered with].

To see IRIS work without signing: open [judges' link], press "Watch a question find its answer", tick the box, press "Ask this".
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
