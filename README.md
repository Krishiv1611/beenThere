# Been There

**First-week questions, for Deaf people starting at a college or job where nobody signs.**

Ask in ASL or by typing. Sign-Speak's IRIS 5 reads a signed question. Then the app opens what exists in ASL: an answer by someone who has been there, or a link to signed help on another site. Where there is neither, the place stays empty. No avatar answers anyone.

An entry for the Sign-Speak IRIS 5 Hackathon, December 2026. The whole app was written on or after 28 December 2026. Our early API tests are described on the "For judges" page.

**Status:** the app works. No Deaf person has recorded an answer for it or tested it yet. Signing to the camera is built, and stays off until Sign-Speak approves the app in writing. Until then the public page also shows no computer-generated signer and nothing that IRIS read. The judges' link does. Built by hearing people who don't sign.

## Check it in 60 seconds

| Time | Do this | You should see |
|---|---|---|
| 0:00 | On the judges' link, press "Watch a question find its answer" | A signed question, what IRIS 5 read, and whether that was live or saved |
| 0:20 | "Did you mean this?" Watch, then press "Yes, this" | You check by watching ASL, not by reading English |
| 0:30 | Look at where it ends | An answer, signed help elsewhere, or an empty place |
| 0:40 | Type "Can I bring my dog to work?" | "No answer yet". Without a Claude key the app first asks "Is it one of these?" |
| 0:50 | Use only Tab and Enter | Everything works without a mouse or sound |

## What it will not do

- Answer with an avatar
- Summarise a person, or cut inside their answer
- Pretend to have an answer, or to have sent a question nobody will read

## How it works

| Step | What happens |
|---|---|
| Ask | The camera sends nothing before you press Start. Then the browser sends video straight to Sign-Speak over WebRTC. `iris.5.glimpse` gives a quick reading, `iris.5.glance` the final one. If no line opens within 6 seconds, the same recording goes to `POST /sign/translations`, so nobody signs twice |
| Ask without a camera | "Watch a question find its answer" plays a stored signed question, says what IRIS 5 read, and goes down the same path. Clips are real signers' or computer-generated, and labelled. Every reading says live or saved, when, how long and which model |
| Match | One of our own questions, word for word, is found at once. For the rest, Claude compares both readings with the questions and approved answers, and the server drops any result whose quote is not really in the library. Without a Claude key, or when Claude is down, a simple word match takes over. It can't know that nothing fits, so then it asks "Is it one of these?" |
| Confirm | "Did you mean this?" plays the closest questions, signed. You confirm by watching, not by checking English |
| Answer | Whole answers, one person after another, with their approved English. Replay five seconds, or slow it down |
| Twelve questions | Every one ends somewhere: an answer, a link card in our own words ([`content/published.json`](content/published.json)), or an empty place with written help. Nothing is passed on unless a signer is on duty |

**Consent is enforced in code.** [`src/lib/gate.ts`](src/lib/gate.ts) stands in front of every Sign-Speak call. Before Sign-Speak approves the app, no browser gets a pass to a live line, because a pass could carry any video, and visitors see nothing that Sign-Speak's AI made. An optional judges' link (`JUDGE_CODE`) shows the computer-generated clips and what IRIS read from them, and lets our server send only those clips. [`src/lib/approval.ts`](src/lib/approval.ts) ties a signer's approval to the exact clip and English: change either and the clip disappears until they approve again.

## Run it

Needs Node 24 or newer and ffmpeg.

```
npm install
cp .env.example .env.local     # add your keys
npm run library -- generated-set && npm run library -- read     # optional: labelled computer-generated questions (needs a Sign-Speak key)
npm run dev                    # http://localhost:3210
```

Without a Sign-Speak key the app still runs, with reading switched off. Without `ANTHROPIC_API_KEY` it runs too: the search uses the simple word match, and the "For judges" page says so.

People, clips and approvals live in `data/`, or in online storage. They are never in this repository. Signers film with [SIGNER-GUIDE.md](SIGNER-GUIDE.md), and one command loads the whole folder: `npm run library -- import ana folder A`. `scripts/library.ts` lists the rest. If a signer asks, `npm run library -- forget ana` deletes their clips, files, words and link, here and online.

## Put it online

1. Import the repository into a host for Next.js, such as Vercel.
2. Add an Upstash Redis database and a Vercel Blob store. Online, `data/` is not kept.
3. Set every value in `.env.example` on the host. Leave `SIGN_SPEAK_APPROVED=no` until Sign-Speak approves in writing.
4. Put the same storage keys in your own `.env.local`, add `SITE_URL=https://your-address`, then run the `library` commands again. They now fill the online app.
5. Check it the way a judge would: `npm run check:live -- https://your-address --iris`. Then open it on a phone, signed out.

## Tests

```
npm test                       # approval, consent and matching rules
npm run build && npm run test:browser    # real Chrome, a fake camera, a stand-in for Sign-Speak, and accessibility rules
npx playwright install webkit firefox && npm run test:others    # the main paths in Safari's engine and Firefox
npm run test:online    # the same app on online storage, with stand-ins for Redis and Blob (needs openssl)
npm run test:frozen -- tune    # search practice questions
npm run film                   # films the running app for the demo video, uncut, with captions
```

MIT licence.
