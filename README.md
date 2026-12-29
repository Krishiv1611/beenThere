# Been There

**Say it to me. In my language.**

A Deaf person signs something they have always wanted a hearing person to sign to them. That person understands it today, learns it from the film, and signs it back. The Deaf person alone decides: "I understood you", or "Not yet".

An entry for the Sign-Speak IRIS 5 Hackathon, December 2026. Written on or after December 28, 2026.

**Status:** the app works on our own computer. No Deaf person has used it or judged our tries yet. Made by three hearing people who don't sign.

## Check it in two minutes

1. Open the judges' link and press "Watch IRIS read signing". Tick the box and press "Read it now".
2. Press "Say it", write two names, and film anything. Get the link for the other person.
3. Open that link in another browser window. You are now the learner: learn it, film a try, send it.
4. In the first window, decide: "I understood you", or "Not yet".
5. Delete everything at the bottom of the page.

## How it works

| Step | What happens |
|---|---|
| Say it | One film, up to 15 seconds, made in the browser. The signer writes the English and, if they like, how they mean it. IRIS 5 can draft the English, but only after a tick for that one film |
| Understand it | A private link shows the signing with those words. It works once, for one person |
| Learn it | The film loops beside a mirror. The try stays in the browser until its owner sends it |
| IRIS reads | With the learner's own tick, our server sends exactly the stored file to `POST /sign/translations` with `iris.5.glance`. No hint, sentence or name goes with it. The page shows IRIS's words as they are. No code and no AI scores a try |
| Decide | Only the Deaf person can. They see IRIS's words after deciding, never before |

**Rules in code.** [`src/lib/gate.ts`](src/lib/gate.ts): before Sign-Speak approves the app in writing, no person's film is read, and IRIS's words and generated signers show on the judges' link only. [`src/lib/pairs.ts`](src/lib/pairs.ts): what each of the two people may see. Films are served only through our server.

## Run it

Needs Node 24 or newer and ffmpeg.

```
npm install
cp .env.example .env.local     # add your keys
npm run pairs -- sample-set    # optional: four labelled computer-generated clips for judges (needs a Sign-Speak key)
npm run dev                    # http://localhost:3210
```

## Put it online

1. Import the repository into a host for Next.js, such as Vercel.
2. Add an Upstash Redis database and a Vercel Blob store. **Create the Blob store as a private one.** A public one refuses our films.
3. Set the values in `.env.example`. Leave `SIGN_SPEAK_APPROVED=no` until Sign-Speak approves in writing.
4. Put the same storage keys in your own `.env.local` and run `npm run pairs -- sample-set`. The clips then go online.
5. `npm run check:live -- "https://your-address/?judge=CODE" --iris`, then try it on a real iPhone and a real Android phone.

## Tests

```
npm test                                # who may see what, the gate, the numbers
npm run build && npm run test:pair      # two people in real Chrome with a fake camera, and accessibility rules
npm run test:online                     # online storage, with stand-ins (needs openssl)
npm run try-test -- clips               # our own test: can IRIS read beginners? Uses credit
npm run tries -- clips/results.json 2   # puts every try on the judges' page, misses first
```

MIT licence.
