# The mail to Sign-Speak

A person sends this, never an agent.

- **Send from** the address that is registered for the hackathon.
- **To:** management@sign-speak.com
- **Cc:** ryan@sign-speak.com (the rules name both for questions)
- **Attach:** `Been-There-screens-for-approval.pdf` from this folder.
- **Subject:** IRIS 5 Hackathon: approval of our screens (API terms 3.4)

Copy everything between the lines.

---

Hello Sign-Speak team,

We are three people in the IRIS 5 Hackathon. Our app is called Been There. A Deaf parent signs short answers, and their family keeps them. Somebody in the family signs a question, IRIS 5 reads it, and the parent's own film answers. If there is no answer yet, the question goes to the parent.

Clause 3.4 of your API terms asks for your written approval before people use an app. The hackathon rules ask for a prototype that judges can try. So we have three questions:

1. Does the hackathon already cover use of our app by judges and a few testers, or do we need your approval for that too?

2. If we need it: do you approve the attached screens, notices and consents? If you can only approve a part, please tell us which:
(a) IRIS reads one stored film, after the person ticks a box for that film.
(b) IRIS reads live while a person signs a question, after they tick a box.
(c) Our sample family shows computer-generated signers from your API, always labelled. Today only the judges' link opens it. After your yes, everybody can.

3. Our consent says: "They keep a permanent licence to use it, also to train AI. This can't be undone." Is that right and enough, or do you want other words?

The PDF shows every screen, the full consent texts and all short messages. No real person appears in it.

Until you answer, our server sends no person's video to you. Only computer-generated signing is read, and only we and the judges can see it. Our app is not online yet, and nobody outside our team has used it.

The hackathon ends on Thursday, December 31, at 11:59 PM ET. An answer by noon ET that day would help us a lot. One line is enough. If you want something changed, tell us and we will change it and send you the new screens.

Thank you for your time,
The Been There team

---

## After the answer

- **Yes to everything:** save the mail in `private/` (it stays out of Git). Set `SIGN_SPEAK_APPROVED=yes` where the app runs, and restart it.
- **Yes to a part, or a change:** leave `SIGN_SPEAK_APPROVED=no`. The switch turns on (a), (b) and (c) together, so the code must change first. Then run `npm run build` and `npm run approval-pdf`, and send the new PDF.
- **No, or no answer:** leave `SIGN_SPEAK_APPROVED=no`. The app works with written questions, and IRIS reads the computer-generated films on the judges' link. If the answer is no to (c), take the judges' link away too: leave `JUDGE_CODE` empty.
- **A screen or a text changed later:** clause 3.4 wants the app kept as approved. Make the PDF again and send it before the change goes online.

**Before you send:** if the app is online by then, or somebody outside the team has tried it, change that sentence in the mail.
