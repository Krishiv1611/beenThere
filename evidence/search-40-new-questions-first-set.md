# 40 new questions, first set, December 30, 2026

We wrote all questions and answers. No Deaf family did, and nobody signed them. Three rules ran on the same words. This is the unchanged output of the first and only run that counts as a test.

Questions and script: commit bfff7ef. Rule: commit 279d287, made before the questions.

**The right film first: 7 of 20, before 2 of 20. A wrong film offered as her answer: 2 of 40, before 1 of 40.** We wanted "not more wrong ones", and missed it by one. We then changed the rule (commit 908b47c), so this set is no longer new for it.

```
===== NEW TEST: 40 questions to 2 Deaf mothers. We wrote all of them, no Deaf family did.
Questions last changed in commit: bfff7ef, 2026-12-30 15:15:54 +0530

FIRST RULE (find): offered whatever looked similar
  She told it (20)
    right film first                11
    wrong film first                1
    "may have told you", with it    -   (this rule has no close ones)
    right film not shown            8
  She never told it (20)
    no film offered as her answer   7
    a film offered as her answer    13
  Every miss:
    not shown  | Irene: Was it hard with two babies at once? | want twins | got never
    not shown  | Irene: What made you quit cigarettes? | want smoking | got never
    not shown  | Irene: Have you ever seen Shakespeare in ASL? | want theater | got never
    not shown  | Irene: How did you and the neighbor understand each other? | want neighbor | got never
    WRONG FILM | Irene: We keep arguing. What should we do? | want fight | got answered: roses
    WRONG FILM | Irene: How much did the post office pay you? | want never told | got answered: post
    WRONG FILM | Irene: Who was born first, me or my twin? | want never told | got answered: twins
    WRONG FILM | Irene: Did you have insurance for the flood? | want never told | got answered: flood
    WRONG FILM | Irene: Can we play cards on Sunday? | want never told | got answered: cards
    WRONG FILM | Irene: When did you start smoking? | want never told | got answered: smoking
    WRONG FILM | Irene: Did you ever act in a play? | want never told | got answered: cards, theater
    WRONG FILM | Irene: Is Mrs. Olsen still alive? | want never told | got answered: neighbor
    not shown  | Dolores: Where did we go on our road trip? | want van | got never
    not shown  | Dolores: Have you ever fallen off a horse? | want arm | got never
    not shown  | Dolores: Why did you stop working? | want retire | got never
    not shown  | Dolores: I have to give a speech and I'm so nervous. | want speech | got never
    WRONG FILM | Dolores: Did you have an interpreter when I was born? | want never told | got answered: interpret
    WRONG FILM | Dolores: What is the best book for my daughter? | want never told | got answered: book
    WRONG FILM | Dolores: What do you eat at the nursing home? | want never told | got answered: home
    WRONG FILM | Dolores: What is your favorite TV show now? | want never told | got answered: book
    WRONG FILM | Dolores: Can I have your red coat? | want never told | got answered: coat
    WRONG FILM | Dolores: What was my sister's first sign? | want never told | got answered: milk

WORD RULE (wordRule): in the app until December 30
  She told it (20)
    right film first                2
    wrong film first                0
    "may have told you", with it    10
    right film not shown            8
  She never told it (20)
    no film offered as her answer   19   (13 of them say "may have told you")
    a film offered as her answer    1
  Every miss:
    only close | Irene: Tell me about your job at the post office. | want post | got close: post
    only close | Irene: My roses keep dying. What am I doing wrong? | want roses | got close: roses
    not shown  | Irene: Was it hard with two babies at once? | want twins | got never
    only close | Irene: Did our house ever flood? | want flood | got close: flood
    not shown  | Irene: What made you quit cigarettes? | want smoking | got never
    only close | Irene: Have you ever seen Shakespeare in ASL? | want theater | got close: theater
    not shown  | Irene: How did you and the neighbor understand each other? | want neighbor | got never
    not shown  | Irene: We keep arguing. What should we do? | want fight | got close: roses
    only close | Irene: What's the trick with your pancakes? | want pancakes | got close: pancakes
    not shown  | Dolores: Where did we go on our road trip? | want van | got never
    only close | Dolores: Did you take the van to Oregon? | want van | got close: van
    only close | Dolores: What did you like to read? | want book | got close: book
    not shown  | Dolores: Have you ever fallen off a horse? | want arm | got never
    not shown  | Dolores: Why did you stop working? | want retire | got never
    only close | Dolores: Are you lonely there? | want home | got close: home
    only close | Dolores: How did you watch TV without captions? | want tv | got close: tv
    not shown  | Dolores: I have to give a speech and I'm so nervous. | want speech | got never
    only close | Dolores: What did I sign first as a baby? | want milk | got close: milk
    WRONG FILM | Dolores: Can I have your red coat? | want never told | got answered: coat

RULE IN THE APP NOW (match): words and their meaning
  She told it (20)
    right film first                7
    wrong film first                0
    "may have told you", with it    9
    right film not shown            4
  She never told it (20)
    no film offered as her answer   18   (13 of them say "may have told you")
    a film offered as her answer    2
  Every miss:
    only close | Irene: Tell me about your job at the post office. | want post | got close: post
    only close | Irene: My roses keep dying. What am I doing wrong? | want roses | got close: roses
    not shown  | Irene: Was it hard with two babies at once? | want twins | got never
    only close | Irene: Did our house ever flood? | want flood | got close: flood
    only close | Irene: What made you quit cigarettes? | want smoking | got close: smoking
    only close | Irene: Have you ever seen Shakespeare in ASL? | want theater | got close: theater
    not shown  | Irene: How did you and the neighbor understand each other? | want neighbor | got never
    only close | Irene: We keep arguing. What should we do? | want fight | got close: fight
    WRONG FILM | Irene: When did you start smoking? | want never told | got answered: smoking
    only close | Dolores: What did you like to read? | want book | got close: interpret, book
    only close | Dolores: Have you ever fallen off a horse? | want arm | got close: arm
    not shown  | Dolores: Why did you stop working? | want retire | got close: arm
    only close | Dolores: Are you lonely there? | want home | got close: home
    not shown  | Dolores: I have to give a speech and I'm so nervous. | want speech | got never
    WRONG FILM | Dolores: Can I have your red coat? | want never told | got answered: coat
```
