# Been There

**Your Deaf mom is the only signer in her nursing home. Ask her something in ASL: she answers on film, and the family keeps it.**

![The app after a question that has no answer yet. It says: Mom never told you that. Below is one button: Ask Mom.](docs/images/never-told.png)

*The real app, with a written question on a new family's page. You can see it on your own computer in a few minutes, without a key: [Run it](#run-it).*

A Deaf parent signs short answers in their own words: the soup, how they met Dad, what to do when you're scared. The family asks by signing, at any time. IRIS 5 reads the question, the app asks "Did you mean this?", and the parent's own film plays. If there is no answer yet, the question goes to them, and their answer stays for the whole family.

**AI never makes them up.** It reads the question. It does not sign, finish sentences or guess for anybody.

**Status, December 30, 2026:** the app works on our own computers and is not online yet. No Deaf person has tried it. The sample family is computer-generated and says so on every screen. Made by three hearing people who don't sign, for the Sign-Speak IRIS 5 Hackathon.

## What we measured

We wrote all questions and answers. Computer-generated signers signed 28 of them, and the others were only written. No real person signed. Neither command needs a key.

| | First rule | Word rule, until December 30 | In the app now | Count it yourself |
|---|---|---|---|---|
| **80 new written questions**, committed before the run: right film first | 34 of 40 | 4 of 40 | 11 of 40 | `npm run bench` |
| The same 80: "Mom may have told you this", with the right film | - | 31 of 40 | 24 of 40 | `npm run bench` |
| The same 80: right film not shown | 6 of 40 | 5 of 40 | 5 of 40 | `npm run bench` |
| The same 80: a wrong film as her answer | 29 of 80 | 6 of 80 | 6 of 80 | `npm run bench` |
| 28 signed questions, read by IRIS 5: right film first | 16 of 18 | 9 of 18 | 11 of 18 | `npm run iris-test -- --score` |
| The same 28: a wrong film as her answer | 3 of 28 | 1 of 28 | 1 of 28 | `npm run iris-test -- --score` |
| 60 earlier written questions, **not signed to IRIS yet**: right film first | 23 of 36 | 2 of 36 | 6 of 36 | `npm run bench` |
| The same 60: a wrong film as her answer | 15 of 60 | 1 of 60 | 0 of 60 | `npm run bench` |

Only the 80 are a fair test of the rule in the app: we had seen the results of the others when we wrote it. **It puts the right film first more often than the word rule, and offers no more wrong ones.** This was our third try, and each time we changed the rule we wrote new questions: [first](evidence/search-40-new-questions-first-set.md), [second](evidence/search-40-new-questions-second-set.md), [third](evidence/search-80-new-questions-third-set.md), each with every miss. Nothing plays before a tap.

"Mom never told you that" now shows only when the search finds no film near. When one or two are, the app says "Mom may have told you this", shows them, and has "Ask Mom" right below. It still says "may have told you" for 28 of the 40 questions that she never told, and "never told" for 3 of the 40 that she did tell (`npm run bench`). Every miss is on the judges' page (`/proof`), and in the output of both commands.

## Check it in two minutes

On the judges' link, or on your own computer (see "Run it"):

1. Press "Ask a sample family". You are Emma, and Rosa is her Mom.
2. Pick the first question, "What did you think when you first saw me?" You see what IRIS read, and "Mom never told you that." Press "Ask Mom".
3. Press "You are Rosa (Mom)", then "Answer with a ready film" and "Send it". Rosa needs no English. "Add English" shows IRIS's draft, and she corrects it.
4. Press "You are Emma", then "Watch the answer".
5. Pick the same question again. Now the app asks "Did you mean this?" and offers Rosa's new film. Nothing plays before your yes.

The words from IRIS that you see first were saved when the film was made, and carry their date. "Let IRIS read it again now" sends the film to IRIS while you watch.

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

## What is new, and what others do

**Everything here is new.** The [first commit](https://github.com/Krishiv1611/beenThere/commit/5dfc193) is from December 28, 2026, inside the submission period. On December 29 we changed the idea and rebuilt the app on our own code from the day before. Not ours: the open-source packages in `package.json`, the Atkinson Hyperlegible font, and the [table of word meanings](content/word-table.md). An AI coding assistant helped write the code.

| | You ask | Who answers | If the answer is missing |
|---|---|---|---|
| [StoryFile](https://storyfile.com/) | A recorded person, in conversation | The real recorded person, on video | Its page doesn't say |
| [Smriti](https://github.com/nikithabharath11-collab/smriti-hackodisha) | "Ask Grandma", in a family's voice archive | The elder's own recorded voice | It never invents one. Its page doesn't say what you see |
| [Aangan](https://aangan-flame-beta.vercel.app) | It has a page "Ask", which we did not test | Grandparents' stories, in their own voice | Its page doesn't say |
| [Aqua](https://github.com/aqua-asl-app/aqua), also in this hackathon | In ASL, about up to six videos | The original signer, on film | It says that no video tells it |
| **Been There** | In ASL, or written | The parent, on film | **The question goes to the parent, and their film comes back** |

We read their public pages (Aqua on December 29, the others on December 30) and tested none of them. They do things that we don't: StoryFile holds a real conversation, and Smriti works in six languages. We found no other that sends a missing question on to the person, but we can't know them all.

## Run it

Needs [Node](https://nodejs.org) 24 or newer and Chrome. **No key and no account** for this part:

```
git clone https://github.com/Krishiv1611/beenThere.git
cd beenThere
npm install
npm run dev                    # http://localhost:3210
```

1. Open http://localhost:3210 and press "Start your family's page". Choose "Somebody I love", write "Mom" and your name, tick the box, and press "Make our page".
2. Write "What did you think when you first saw me?" and press "Ask". You see "Mom never told you that." Press "Ask Mom".
3. Press "Get Mom's link", and open that link in a second window. Tick the box, and press "Open our page". Now you are Mom.
4. Press "Answer", film yourself, and press "Send it".
5. In the first window, press "Watch the answer". Ask the same question again, and the app offers that film.

Without a key you write the question, because IRIS is what reads signing. Your films stay in the folder `data` on your computer.

**The judges' sample family without a key.** Needs ffmpeg. The films are test cards, nobody signs in them, and IRIS did not read them:

```
npm run build
npx tsx scripts/demo.ts        # http://localhost:3211/?judge=local-demo
```

**With a Sign-Speak key.** Needs ffmpeg, and uses credit:

```
cp .env.example .env.local     # add SIGN_SPEAK_API_KEY, and a JUDGE_CODE of at least 8 letters or numbers
npm run family -- sample       # nine labelled computer-generated films, each read by IRIS 5
npm run pairs -- sample-set    # optional: four labelled computer-generated clips
npm run dev                    # http://localhost:3210/?judge=YOUR_JUDGE_CODE
```

Real people's films go to IRIS only with `SIGN_SPEAK_APPROVED=yes`, after Sign-Speak approved the app in writing.

## Put it online

1. Import the repository into a host for Next.js, such as Vercel.
2. Add an Upstash Redis database and a Vercel Blob store. **Create the Blob store as a private one.** A public one refuses our films.
3. Set the values in `.env.example`. Leave `SIGN_SPEAK_APPROVED=no` until Sign-Speak approves in writing.
4. Put the same storage keys in your own `.env.local` and run `npm run family -- sample` and `npm run pairs -- sample-set`. The clips then go online.
5. `npm run check:live -- "https://your-address/?judge=CODE" --iris`, then try it on a real iPhone and a real Android phone.

## Tests

```
npm test                                # 65 unit tests: who may see what, the gate, the numbers, the form's limits
npm run build && npm run test:family    # a whole family in real Chrome with a fake camera, and accessibility rules
npm run iris-test -- --score            # every number and miss on the judges' page, from saved rows. No key
npm run iris-test -- --first 3          # signs the held-out questions to the real IRIS 5. Uses credit. Leave out "--first 3" for all 60. Goes on where it stopped
npm run search-test                     # does the search find her answer? Prints every miss
npm run bench                           # 220 written questions to eleven Deaf mothers, three search rules. No key. Prints every miss
npm run test:rosa                       # Rosa's screen on a phone and a tablet, by keyboard and at 200% zoom
npm run test:pair                       # two people in real Chrome with a fake camera, and accessibility rules
npm run test:online                     # online storage, with stand-ins (needs openssl)
npm run try-test -- clips               # our own test: can IRIS read beginners? Uses credit
npm run tries -- clips/results.json 2   # puts every try on the judges' page, misses first
```

`npm run build` comes before every `test:` command. They need Chrome and ffmpeg.

**Known failure:** on Windows with Node 24, 64 of the 65 unit tests pass. "An empty account stops the run" fails, because Node itself crashes when `scripts/iris-test.ts` stops.

MIT licence.
