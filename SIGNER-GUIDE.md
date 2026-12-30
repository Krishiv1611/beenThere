# Try our app: for a Deaf parent

**We ask you for a favour. We have no money, so we can't pay you.** It takes about 30 minutes. You can say no. You don't have to tell us why, and nobody will be upset. You can also stop in the middle.

We are three hearing people. We don't sign. We made an app for Deaf parents and their families, and no Deaf person has tried it yet. We may be wrong about many things. Please tell us. "This is a bad idea, because..." helps us too.

**The app:** Your family asks you a question. You answer on film, in your own signing. Your family keeps the film. When they ask the same thing again, the app finds your film.

**You need:** a quiet place, and light in front of you. We bring the computer. You can write your answers to us. Or sign them, if somebody you trust can tell us in English.

## Before we start (5 minutes)

**Which sign language do you use?** Every sign language is welcome. The AI in our app, IRIS, reads only ASL. But today you don't need it.

**Please read this, and tick what is OK for you.** Empty boxes mean no. You can say no to all of the last four and still try the app.

> - [ ] I am 18 or over. I want to try the app. I know that I get no money. I can stop at any time.
> - [ ] The app may film me. My films stay on this computer. The team can see them. We delete them together at the end.
>
> **What may the team tell other people?** The team is in a contest. The judges read what they write. The contest belongs to a company, Sign-Speak. It may show the team's contest entry to other people for three years.
>
> - [ ] The team may write down what I say, and use my words **without my name**.
> - [ ] The team may use my **first name** with my words.
> - [ ] The team may show a **photo or film of me** in the contest video. I want to see it first and say yes again.
> - [ ] The team may **write to me again** with a question.
>
> If I change my mind, I tell the team. They take my words, name and pictures out. After the contest closes on December 31, they can't take back what the judges have already read or seen.
>
> **My film does not go to Sign-Speak or to any AI today.**
>
> Name or initials: ______________________ Date: ______________

## Five parts, one question in each (25 minutes)

You are the parent. One of us plays your son or daughter, and writes the questions to you. If a question makes you sad or is too private, leave it.

**1. Answer a question.** The screen shows: "What food makes you think of home?" Press **Answer**, then **Start filming**. Sign your answer. Short is good. Press **Done**. Watch your film. Then press **Send it**.

> **Question 1: What was hard, or not clear?**

**2. You decide.** Press **OK**. A new question comes. You don't want to answer this one. Press **Not this one**. Now press **More**. You see your film. Under it, press **Take it back**. Then the question about food comes again. That is right: nobody has your answer now.

> **Question 2: Who can see your film now? How do you know?**

**3. See what your family sees.** Press **More**. Under your film, press **Send it**. Your family has your film again. Now look at the other window. We ask about food with other words. Then we ask something that you never told.

> **Question 3: What do you think about the way your family finds your film?**

**4. AI.** Your son or daughter could sign a question, and the AI would read it. The AI could also write the first English for your film. For that, the film goes to the company Sign-Speak. The app asks this first, for each film:

> "Send this one film to Sign-Speak, a US company, so that IRIS 5 can read it. They keep a permanent licence to use it, also to train AI. This can't be undone."

You don't tick anything now. No film goes anywhere.

> **Question 4: Would you say yes to this? Why, or why not?**

**5. The end.** Go down on the page "More". Press **Delete everything**, then **Yes, delete**. All your films are gone from the computer.

> **Question 5: Would you use this with your own family? What is the one thing that we must change?**

Thank you. Do you want to see what we change because of you? Then tick "write to me again".

---

# The sheet: what they said

One of us writes. **Write their own words, not ours.** Don't explain, don't help too early, and don't defend the app. If they used the app in a way we did not expect, that is the best thing to write down. Read it to them at the end, and let them correct it.

| | |
|---|---|
| Date, and who wrote this | |
| Which sign language do they use? | |
| Did somebody help with English? Who? | |
| Which boxes did they tick? | |
| Did a film go to Sign-Speak? | No |

| Part | Their own words | What we saw: where they stopped, pressed something else, or needed help |
|---|---|---|
| 1. What was hard, or not clear? | | |
| 2. Who can see your film now? How do you know? | | |
| 3. The way your family finds your film | | |
| 4. Would you say yes to the AI? Why? | | |
| 5. Would you use it? What must we change? | | |

**The one change that they asked for:**

**Did they read this sheet and say it is right?** Yes / No

---

# For us: before, during and after

**Ask like this.** Send it as it is:

> Hello! We are three hearing people, and we made an app for Deaf parents and their families. No Deaf person has tried it yet, so we don't know if it is any good. Would you try it for 30 minutes and tell us what is wrong? It is a favour: we can't pay you. No is a fine answer, and you don't have to say why.

- Ask somebody who can easily say no to you. Don't ask twice.
- If they don't use ASL, ask them anyway. They can judge the idea and the screens. Write down that IRIS can't read their language.
- A helper may make the English clear. The parent alone decides and ticks.

**In the same room, on our computer.** This works today, and nothing can go to Sign-Speak, because the app has no key:

1. Move `.env.local` out of the folder, if there is one. Then run `npm install` and `npm run dev`, and open http://localhost:3210 in Chrome.
2. Press **Start your family's page**. Choose **Somebody I love. I want to ask them.** Write what the family calls them, and your own name. Tick the box, and press **Make our page**.
3. Press the button that gets their link. Open that link in a second window. **They** read and tick the box there, and press **Open our page**.
4. In your window, write "What food makes you think of home?", press **Ask**, and then the yellow button. After Part 1, do the same with "What went wrong when you were young, and what did you learn?"
5. In Part 3, ask "Which food reminds you of home?" and then "Did you ever break a bone?" If the app shows the wrong thing, write that down too.

**Far away.** Only when the app is online. Send them their link, and write to each other in a chat while they try it. Then their films are in our online storage, not on our computer: change the second box in the consent before you send it.

**Sign-Speak's approval.** Until Sign-Speak approves the app in writing (API terms 3.4), a parent's film never goes there, and every question is a written one. After a yes, nothing in this guide changes. The parent may try IRIS after Part 4 only if they ask for it. Then the app must run with our key, and they tick the box in the app themselves, for that one film. Write it on the sheet.

**After.**

1. Check together that the films are gone.
2. Save the filled sheet and the consent in the folder `private/`. Git ignores it. Never put a name, a face or a contact in Git.
3. If they ticked "use my words", copy only those words, the mistakes and the one change to a file in `evidence/`. If they did not, write only that one person tried it, and nothing else.
4. Make the change that they asked for, or write down why not. Tell them, if they ticked that box.
