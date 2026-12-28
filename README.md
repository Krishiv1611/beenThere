# Been There

**Sign your question. Someone who's been there signs back.**

For a Deaf person's first week at a college or job where nobody signs. You sign a question. Sign-Speak's IRIS 5 reads it and finds people who have been there, and they answer in ASL. If nobody has answered, the app says so.

An entry for the Sign-Speak IRIS 5 Hackathon, December 2026. Everything here was written after 28 December 2026, except our early API tests, which are described on the "For judges" page.

**Status:** the app works. No Deaf signer has recorded for it or tested it yet. Built by a hearing person who doesn't sign.

## What it will not do

- Answer with an avatar
- Summarise a person, or cut inside their answer
- Pretend to have an answer, or to have sent a question nobody will read

## How it works

| Step | What happens |
|---|---|
| Ask | The browser sends video straight to Sign-Speak over WebRTC. `iris.5.glimpse` gives a quick reading, `iris.5.glance` the final one. If the live line is busy, the same recording goes to `POST /sign/translations`, so nobody signs twice |
| Match | Claude compares both readings with approved questions and answers. The server drops any result whose quote is not really in the library. If Claude is down, a word match takes over |
| Confirm | "Did you mean this?" plays the closest questions, signed. You confirm by watching, not by checking English |
| Answer | Whole answers, one person after another, with their approved English |

**Consent is enforced in code.** [`src/lib/gate.ts`](src/lib/gate.ts) stands in front of every Sign-Speak call. [`src/lib/approval.ts`](src/lib/approval.ts) ties a signer's approval to the exact clip and English: change either and the clip disappears until they approve again.

## Run it

Needs Node 24 or newer and ffmpeg.

```
npm install
cp .env.example .env.local     # add your keys
npm run samples && npm run library -- samples
npm run dev                    # http://localhost:3210
```

Without a Sign-Speak key the app still runs, with reading switched off. Without `ANTHROPIC_API_KEY`, search uses a simple word match.

People, clips and approvals live in `data/`, or in online storage. They are never in this repository. `scripts/library.ts` lists the commands for adding them.

## Tests

```
npm test                       # approval, consent and matching rules
npm run build && npm run test:browser    # real Chrome, a fake camera and a stand-in for Sign-Speak
npm run test:frozen -- tune    # search practice questions
```

MIT licence.
