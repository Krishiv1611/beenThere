# Answers for the submission form

True on December 29, 2026. Read them again on the day you submit, change what has changed, and fill in every [bracket]. `npm test` checks the 1,000-character limit.

## Project name

Been There

## Short description

Sign something you have always wanted a hearing person to sign to you. They learn it from your film and sign it back. IRIS 5 shows what it read; only you decide if you understood. No Deaf person has tested it yet.

**When two signers have taken part:** replace the last sentence with "Two Deaf signers chose the sentences. Three hearing beginners learned them, bad tries included."

## What problem does it solve, and who is it for? (1000)

<!-- answer -->
For Deaf people surrounded by people who don't sign. In one US study, 80.6% of 175 deaf adults with hearing parents recalled following the family talk around them only sometimes to never as children. Bridging that gap is usually left to the Deaf person.

Here the hearing person does some of the work. A Deaf person signs a sentence they want somebody to be able to sign to them. A private link shows it with their own English and how they mean it, so it is understood the same day. Then the other person learns it from that film and signs it back. IRIS 5 shows what it read. Only the Deaf person decides: "I understood you", or "Not yet".

We are hearing, don't sign, and chose this idea before Deaf people were involved. No Deaf person has tested it yet. One sentence is not a language, and this does not replace learning ASL.
<!-- end -->

**When signers have judged our tries,** replace the last paragraph with: "Two Deaf ASL signers, [A] and [B], paid whatever they said, chose [4] sentences. We three, hearing beginners, learned them. They understood [x] of [12] last tries; IRIS read [y]. [A] told us to change [this]. We did. One sentence is not a language."

## Which parts are new? (1000)

<!-- answer -->
All of it. The first commit is from December 28, 2026, inside the submission period. There was no earlier product. On December 29 we changed the idea and rebuilt the app on our own code from the day before. We used open-source libraries (Next.js, React and others, listed in package.json), the Atkinson Hyperlegible font and the Sign-Speak API. An AI coding assistant helped write the code.
<!-- end -->

## How is Sign-Speak's technology integrated? (1000)

<!-- answer -->
IRIS 5 reads people who have only just learned a sentence, and the app shows its words as they are.

A person films a try. After their own tick for that one film, our server sends exactly the stored file to POST /sign/translations with iris.5.glance. No hint, sentence or name goes with it, so IRIS cannot be led to the answer. No code and no AI compares or scores. The Deaf person sees IRIS's words only after deciding.

IRIS can also draft the English of the Deaf person's own film. They correct it.

On the judges' link, IRIS reads clips made with POST /sign/generations, saved or right now. They are labelled as computer-generated.

One gate in our code (src/lib/gate.ts) stands before every call from the app. Until you approve the app in writing, no person's film is read, and your AI's output shows on the judges' link only.
<!-- end -->

## Technical verification (1000)

<!-- answer -->
1. App, no login: [link]. Judges' link: [link with code]
2. "For judges" page, with a two-minute check: [link]/proof
3. Code: [repository link]. src/lib/signspeak.ts has every server call, src/lib/gate.ts the consent gate, src/lib/pairs.ts who may see what.
4. Tests: unit tests for the rules, and a real Chrome run with two people, a fake camera and a stand-in for Sign-Speak. The stand-in answers by the film's own content, and a swap test proves that the words follow the film. Accessibility rules (axe, WCAG 2.2 AA) run on every main screen.
5. API usage: our calls to translations and generations are under the account [email you registered with].
<!-- end -->

## Product feedback

Write this yourselves from real use. True so far:

- **To improve, the big one:** in our first tests, sending live video 1280 pixels wide made IRIS read 0 of 6 test clips right. At 640 it read 5 of 6. Please say in the docs that the size also protects accuracy at the start of a call.
- **To improve:** quick live readings sometimes said "Captioned by aslcaptions.com" when nobody signed that.
- **To improve:** clause 3.4 asks for written approval of every screen. A short standard consent screen for hackathons would save everyone time.
- [What you saw when IRIS read you as beginners]

## Last check before pressing submit

- [ ] `npm run check:live -- "[judges' link]" --iris` says nothing is broken
- [ ] The link opens signed out, on a real iPhone and a real Android phone, and filming works on both
- [ ] The video is under 3 minutes and opens signed out. No private or judges' link is visible in it
- [ ] Everyone shown has approved the film and the app
- [ ] No [brackets] left. All collaborators are listed, and nobody is on another team
