# Ask one expert to check our screens

**Nothing here is a result yet. Nobody has been asked.** Allnighter's task: 71ea80. A person of the team does this, never an agent.

**Your time: about 40 minutes.** 5 to send the message, 20 while they read (stay near for questions), 15 to write down what they said. **Send it first of all today**, because waiting for the answer takes longest. We need the answer by Thursday, December 31, 12:00 noon ET, to have time for the changes.

## Who

Somebody you know, or a friend's friend, who fits one of these:

- an ASL interpreter
- an ASL teacher
- an adult child of Deaf parents (a CODA)
- a Deaf person. If they also want to try the app itself, use [SIGNER-GUIDE.md](../SIGNER-GUIDE.md) instead. That is worth more

Not somebody who works for Sign-Speak, and not a judge. Ask one person at a time, and only once. Don't post this in groups.

## The message

Attach `docs/approval/Been-There-screens-for-approval.pdf`. No real person and no generated signer appears in it. Send this as it is, with your name at the end:

> Hello! We are three hearing people who don't sign. For a contest we made an app for Deaf parents and their families. A family asks a question in ASL, and the parent's own film answers. If there is no answer yet, the question goes to the parent. AI only reads the question. It never signs for the parent.
>
> Would you look at the pictures of our screens for 20 minutes and tell us what is wrong? There are five questions below. Short answers are fine, and "this is a bad idea, because..." helps us too.
>
> It is a favour: we can't pay you. No is a fine answer, and you don't have to say why. If yes, we would need it by Thursday noon (New York time).
>
> 1. Which words on the screens are wrong, unclear or hard to read for somebody whose first language is ASL?
> 2. One screen asks to send a film to the company Sign-Speak, which keeps it for good and may train AI with it. Would a Deaf parent understand what they agree to? What would you change?
> 3. Does anything talk down to the parent, or take a decision away from them?
> 4. What is missing that a Deaf family would need?
> 5. What is the one thing that we must change?
>
> May we quote your answers in our contest entry? Please choose: (a) no, (b) yes, without my name, (c) yes, with my name and my work. The company that runs the contest, Sign-Speak, may show our entry to others for three years.

## Write it down

Use their own words, not ours. Don't defend the app. Keep this filled page, with any name, in `private/` (Git ignores it).

| | |
|---|---|
| Date | |
| Who they are (interpreter, teacher, CODA, Deaf) | |
| Hearing or Deaf, only if they told us | |
| How long they looked | |
| Quote: a, b or c | |

| Question | Their own words | What we change, or why not |
|---|---|---|
| 1. Words | | |
| 2. Consent | | |
| 3. Respect | | |
| 4. Missing | | |
| 5. The one change | | |

## Afterwards

1. Make the change from question 5 first, or write down why not. Keep a picture of the screen before and after.
2. A consent text or a screen changed? Run `npm run build` and `npm run approval-pdf`, and send Sign-Speak the new PDF: their terms (3.4) approve only what they saw.
3. If they chose b or c, put their words and the changes in a new file in `evidence/`, then: `allnighter evidence add`. If they chose a, publish nothing of what they said.
4. Say it exactly: "One [interpreter] looked at pictures of our screens." It is not "tested by the Deaf community". If the reviewer is hearing, say so, and leave "No Deaf person has tried it yet" where it stands.
