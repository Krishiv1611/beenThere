# Answers for the submission form

True on December 29, 2026. Read them again on the day you submit, change what has changed, and fill in every [bracket]. `npm test` checks the 1,000-character limit.

## Project name

Been There

## Short description

Ask your Deaf mom anything, in sign language, and she answers in her own signing. IRIS 5 reads your question and finds the film she really made. Not answered yet? It goes to her. AI never makes her up. No Deaf family has tested it yet.

**When a real parent has taken part:** replace the last sentence with what they said, with their permission.

## What problem does it solve, and who is it for? (1000)

<!-- answer -->
Deaf parents and their families, near or far. A parent's recipes, stories and advice in ASL can be lost in long videos, or were never filmed. And you can't ask a video a question. StoryFile and others offer that to people who speak. We found nothing like it in a sign language.

With Been There, a Deaf parent signs short answers in their own words. Anybody in the family signs a question, at any time. IRIS 5 reads it, the app asks "Did you mean this?", and the parent's own film plays. If they never answered it, the question goes to them. They answer, or leave it, and the answer stays for the whole family.

AI never makes the parent up. They check the English and can delete any film. A child can also learn a sentence from the film and sign it back. Only the parent decides: "I understood you", or "Not yet".

We are hearing and don't sign, and chose this idea before Deaf people were involved. No Deaf family has tested it yet.
<!-- end -->

**When a Deaf family has used it,** replace the last paragraph with: "[Name], a Deaf [parent], signed [x] answers for [their] family. [They] told us to change [this]. We did."

## Which parts are new? (1000)

<!-- answer -->
All of it. The first commit is from December 28, 2026, inside the submission period. There was no earlier product. On December 29 we changed the idea and rebuilt the app on our own code from the day before. We used open-source libraries (Next.js, React and others, listed in package.json), the Atkinson Hyperlegible font and the Sign-Speak API. An AI coding assistant helped write the code.
<!-- end -->

## How is Sign-Speak's technology integrated? (1000)

<!-- answer -->
Without IRIS 5 you could not ask in ASL.

1. Asking: after the signer's tick, IRIS reads the question, either live over WebRTC while they sign (glimpse for quick words, glance for the final text) or as a stored film with POST /sign/translations. No hint goes with it. The person sees what IRIS read and can change it. Then our own search offers the parent's films.
2. Answering: IRIS drafts the English. It loses details in stories, so the parent corrects it before anybody can find it.
3. Signing back: the learner can see what IRIS read. The parent sees that only after deciding.

The sample family on the judges' link was made with POST /sign/generations. It is labelled on every screen, and IRIS reads it on request.

One gate (src/lib/gate.ts) stands before every reading. Until you approve the app in writing, no person's film is read, nobody gets a live pass, and your AI's output shows on the judges' link only.
<!-- end -->

## Technical verification (1000)

<!-- answer -->
1. App, no login: [link]. Judges' link: [link with code]
2. "For judges" page, with a two-minute check: [link]/proof
3. Code: [repository link]. src/lib/signspeak.ts has every server call, gate.ts the consent gate, family.ts who may see what, search.ts the search.
4. Signed question to film: four generated signers, 28 questions, IRIS 5, then our search. Right film first for 16 of 18, never a wrong one first. Of 10 unanswered questions, it said so for 7. Every row is on the judges' page.
5. Unit tests for the rules, and real Chrome runs with a fake camera and a stand-in for Sign-Speak. Accessibility rules (axe, WCAG 2.2 AA) run on every main screen.
6. API usage: our calls to translations and generations are under the account [email you registered with].
<!-- end -->

## Product feedback

Write this yourselves from real use. True so far:

- **To improve, the big one:** in our first tests, sending live video 1280 pixels wide made IRIS read 0 of 6 test clips right. At 640 it read 5 of 6. Please say in the docs that the size also protects accuracy at the start of a call.
- **To improve:** a stored film of 2 to 4 seconds took 9 to 22 seconds to read, with glimpse, glance and view alike. The live line gave the final text about 2 seconds after the last sign. A fast lane for short films would help apps that ask one question at a time.
- **To improve:** when a live line sees no signing, it answers `slr.stopped` and then nothing. A final event with empty text would save apps from guessing with a timer.
- **To improve:** quick live readings sometimes said "Captioned by aslcaptions.com" when nobody signed that.
- **To improve:** clause 3.4 asks for written approval of every screen. A short standard consent screen for hackathons would save everyone time.
- [What you saw when IRIS read you as beginners]

## Last check before pressing submit

- [ ] `npm run check:live -- "[judges' link]" --iris` says nothing is broken
- [ ] The link opens signed out, on a real iPhone and a real Android phone, and filming works on both
- [ ] The video is under 3 minutes and opens signed out. No private or judges' link is visible in it
- [ ] Everyone shown has approved the film and the app
- [ ] No [brackets] left. All collaborators are listed, and nobody is on another team
