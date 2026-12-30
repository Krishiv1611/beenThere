# Been There

**Ask Mom anything. She answers in her own signing.**

A Deaf parent signs short answers in their own words: the soup, how they met Dad, what to do when you're scared. The family asks by signing, at any time. IRIS 5 reads the question, the app asks "Did you mean this?", and the parent's own film plays. If there is no answer yet, the question goes to them, and their answer stays for the whole family.

**AI never makes them up.** It reads the question. It does not sign, finish sentences or guess for anybody.

Products such as [StoryFile](https://storyfile.com/) let families talk to recorded answers of people who speak. We looked for one that works in a sign language and found none.

An entry for the Sign-Speak IRIS 5 Hackathon, December 2026. Written on or after December 28, 2026.

**Status:** the app works on our own computer. No Deaf family has used it yet. The sample family is computer-generated and says so on every screen. Made by three hearing people who don't sign.

## What we measured

Computer-generated signers asked, and we wrote the questions and the answers. No real person signed.

| | First rule | Word rule, until December 30 | In the app now |
|---|---|---|---|
| **80 new written questions**, committed before the run: right film first | 34 of 40 | 4 of 40 | 11 of 40 |
| The same 80: "Mom may have told you this", with the right film | - | 31 of 40 | 24 of 40 |
| The same 80: right film not shown | 6 of 40 | 5 of 40 | 5 of 40 |
| The same 80: a wrong film as her answer | 29 of 80 | 6 of 80 | 6 of 80 |
| 28 signed questions, read by IRIS 5: right film first | 16 of 18 | 9 of 18 | 11 of 18 |
| The same 28: a wrong film as her answer | 3 of 28 | 1 of 28 | 1 of 28 |
| 60 earlier written questions, **not signed to IRIS yet**: right film first | 23 of 36 | 2 of 36 | 6 of 36 |
| The same 60: a wrong film as her answer | 15 of 60 | 1 of 60 | 0 of 60 |

Only the 80 are a fair test of the rule in the app: we had seen the results of the others when we wrote it. **It puts the right film first more often than the word rule, and offers no more wrong ones.** This was our third try, and each time we changed the rule we wrote new questions: [first](evidence/search-40-new-questions-first-set.md), [second](evidence/search-40-new-questions-second-set.md), [third](evidence/search-80-new-questions-third-set.md), each with every miss. Nothing plays before a tap.

"Mom never told you that" now shows only when the search finds no film near. When one or two are, the app says "Mom may have told you this", shows them, and has "Ask Mom" right below. It still says "may have told you" for 28 of the 40 questions that she never told, and "never told" for 3 of the 40 that she did tell. Every miss is on the judges' page (`/proof`), and in `npm run bench`, which needs no key.

## Check it in two minutes

1. Open the judges' link and press "Ask a sample family".
2. Pick "What did you think when you first saw me?" You see what IRIS read, and "Mom never told you that." Press "Ask Mom".
3. Press "You are Rosa (Mom)", and answer. IRIS drafts the English, and you correct it.
4. Press "You are Emma" and pick the same question. Now it offers Rosa's new film. Nothing plays before your yes.

## How it works

| Step | What happens |
|---|---|
| Tell | The parent films an answer, up to 40 seconds. IRIS can draft the English. The parent corrects it, and only then the family can see it |
| Ask | Somebody signs a question, or writes it. After their tick for that one film, our server sends exactly that file to `POST /sign/translations` with `iris.5.glance`. No hint goes with it. They see what IRIS read and can change it |
| Ask live | After Sign-Speak's approval, IRIS can also read during the filming ([`src/lib/live.ts`](src/lib/live.ts), WebRTC). Words appear while you sign, and the question is stored only if the parent has to see it. If the line fails, the film goes the slower way |
| Find | [`src/lib/search.ts`](src/lib/search.ts) compares the question with answers the parent has shown, on our own server: the words, their meaning with a [small open table](content/word-table.md) (MIT), and who the question is about. It offers at most three, or none. Nothing plays before a yes. A confirmed question is remembered, so the same words find it next time |
| Not answered | The parent gets the question with its film, and answers or leaves it, without giving a reason |
| Sign it back | Learn the parent's sentence from their film, and sign it to them. Only they decide: "I understood you", or "Not yet" |

There is also a page for [one sentence between two people](src/app/one/page.tsx), at `/one`.

**Rules in code.** [`src/lib/gate.ts`](src/lib/gate.ts): before Sign-Speak approves the app in writing, no person's film is read, and IRIS's words and generated signers show on the judges' link only. [`src/lib/family.ts`](src/lib/family.ts): what each person in a family may see. [`src/lib/pairs.ts`](src/lib/pairs.ts): the same for two people. Films are served only through our server.

## Run it

Needs Node 24 or newer and ffmpeg.

```
npm install
cp .env.example .env.local     # add your keys
npm run family -- sample       # the sample family for judges: nine labelled computer-generated films (needs a Sign-Speak key)
npm run pairs -- sample-set    # optional: four labelled computer-generated clips for judges (needs a Sign-Speak key)
npm run dev                    # http://localhost:3210
```

## Put it online

1. Import the repository into a host for Next.js, such as Vercel.
2. Add an Upstash Redis database and a Vercel Blob store. **Create the Blob store as a private one.** A public one refuses our films.
3. Set the values in `.env.example`. Leave `SIGN_SPEAK_APPROVED=no` until Sign-Speak approves in writing.
4. Put the same storage keys in your own `.env.local` and run `npm run family -- sample` and `npm run pairs -- sample-set`. The clips then go online.
5. `npm run check:live -- "https://your-address/?judge=CODE" --iris`, then try it on a real iPhone and a real Android phone.

## Tests

```
npm test                                # who may see what, the gate, the numbers
npm run build && npm run test:family    # a whole family in real Chrome with a fake camera, and accessibility rules
npm run iris-test -- --score            # every number and miss on the judges' page, from saved rows. No key
npm run iris-test -- --first 3          # signs the held-out questions to the real IRIS 5. Uses credit. Leave out "--first 3" for all 60. Goes on where it stopped
npm run search-test                     # does the search find her answer? Prints every miss
npm run bench                           # 220 written questions to eleven Deaf mothers, three search rules. No key. Prints every miss
npm run test:pair      # two people in real Chrome with a fake camera, and accessibility rules
npm run test:online                     # online storage, with stand-ins (needs openssl)
npm run try-test -- clips               # our own test: can IRIS read beginners? Uses credit
npm run tries -- clips/results.json 2   # puts every try on the judges' page, misses first
```

MIT licence.
