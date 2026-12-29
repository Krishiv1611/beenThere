# Been There

**Sign your question. Someone who's been there signs back.**

Most sign language apps put a hearing person on the other side. This one is for Deaf people answering each other.

For a Deaf person's first week at a college or job where nobody signs. You sign a question. Sign-Speak's IRIS 5 reads it and finds people who have been there, and they answer in ASL. If nobody has answered, the app says so.

An entry for the Sign-Speak IRIS 5 Hackathon, December 2026. The whole app was written on or after 28 December 2026. Our early API tests are described on the "For judges" page.

**Status:** the app works. No Deaf signer has recorded for it or tested it yet. Built by hearing people who don't sign.

## What it will not do

- Answer with an avatar
- Summarise a person, or cut inside their answer
- Pretend to have an answer, or to have sent a question nobody will read

## How it works

| Step | What happens |
|---|---|
| Ask | The browser sends video straight to Sign-Speak over WebRTC. `iris.5.glimpse` gives a quick reading, `iris.5.glance` the final one. If the live line is busy, the same recording goes to `POST /sign/translations`, so nobody signs twice |
| Ask without a camera | "Ask with a recorded question" sends a stored signed question down the same path. Clips are real signers' or computer-generated, and labelled. If IRIS is down, a saved reading is used and dated |
| Match | Claude compares both readings with approved questions and answers. The server drops any result whose quote is not really in the library. If Claude is down, a word match takes over |
| Confirm | "Did you mean this?" plays the closest questions, signed. You confirm by watching, not by checking English |
| Answer | Whole answers, one person after another, with their approved English. Replay five seconds, or slow it down |
| No answer | The app says so, sends nothing unless a signer is on duty, and links to written help from US organisations |

**Consent is enforced in code.** [`src/lib/gate.ts`](src/lib/gate.ts) stands in front of every Sign-Speak call. [`src/lib/approval.ts`](src/lib/approval.ts) ties a signer's approval to the exact clip and English: change either and the clip disappears until they approve again.

## Run it

Needs Node 24 or newer and ffmpeg.

```
npm install
cp .env.example .env.local     # add your keys
npm run samples && npm run library -- samples
npm run library -- generated-set && npm run library -- read     # optional: labelled computer-generated questions (needs a Sign-Speak key)
npm run dev                    # http://localhost:3210
```

Without a Sign-Speak key the app still runs, with reading switched off. Without `ANTHROPIC_API_KEY`, search uses a simple word match.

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
