# 80 new questions, third set, December 30, 2026

We wrote all questions and answers. No Deaf family did, and nobody signed them. The writer knew the rule. Three rules ran on the same words. This is the unchanged output of the first and only run that counts as a test.

Rule: commit d14786b, made before the questions. Questions and script: commit 6387e72. The rule has not changed since.

**The right film first: 11 of 40, before 4 of 40. A wrong film offered as her answer: 6 of 80, before 6 of 80.** So the right film comes first more often, and wrong films are not more. The 6 are not the same 6.

Why a third set: after the second one we had written that we would not make another. But the rule still offered one wrong film too many, so we changed it, and a changed rule needs questions that it has not seen. It is our third try, and all three are here: [first](search-40-new-questions-first-set.md), [second](search-40-new-questions-second-set.md).

What the change costs. The rule before it (commit 11b4947), run afterwards for comparison:

| | That rule, right film first | That rule, wrong film | Rule now, right film first | Rule now, wrong film |
|---|---|---|---|---|
| These 80 questions | 12 of 40 | 10 of 80 | 11 of 40 | 6 of 80 |
| Second set of 40, seen before | 7 of 20 | 3 of 40 | 7 of 20 | 2 of 40 |
| First set of 40, seen before | 7 of 20 | 0 of 40 | 2 of 20 | 0 of 40 |
| 60 older questions, seen before | 15 of 36 | 1 of 60 | 6 of 36 | 0 of 60 |

The rule now is more careful. On older questions it puts the right film first less often than the rule before it, and shows it under "Mom may have told you this" instead.

```
===== THIRD NEW TEST, written after the rule of today: 80 questions to 4 Deaf mothers. We wrote all of them, no Deaf family did.
Questions last changed in commit: 6387e72, 2026-12-30 15:48:02 +0530

FIRST RULE (find): offered whatever looked similar
  She told it (40)
    right film first                34
    wrong film first                0
    "may have told you", with it    -   (this rule has no close ones)
    right film not shown            6
  She never told it (40)
    no film offered as her answer   11
    a film offered as her answer    29
  Every miss:
    not shown  | Beatriz: We are splitting up. What do I say to the children? | want divorce | got never
    not shown  | Beatriz: Were you born deaf? | want hearing | got never
    WRONG FILM | Beatriz: Where does Aunt Lucia live now? | want never told | got answered: lucia
    WRONG FILM | Beatriz: Why did you never get divorced? | want never told | got answered: divorce
    WRONG FILM | Beatriz: Can I wear your ring at my wedding? | want never told | got answered: ring
    WRONG FILM | Beatriz: Did you get married in a church? | want never told | got answered: church
    WRONG FILM | Beatriz: What is your favorite flower? | want never told | got answered: stall
    not shown  | June: How many times did you take the driving test for the bus? | want license | got never
    not shown  | June: Did you and your sister go hiking? | want hike | got never
    WRONG FILM | June: What did the children on the bus call you? | want never told | got answered: snow
    WRONG FILM | June: Did your tattoo hurt? | want never told | got answered: tattoo
    WRONG FILM | June: What did Dad die of? | want never told | got answered: grief
    WRONG FILM | June: Did you ever have a bad boss? | want never told | got answered: boss
    WRONG FILM | June: Did Dad like to dance? | want never told | got answered: grief, dance
    WRONG FILM | June: Where are my glasses? | want never told | got answered: glasses
    not shown  | Winnie: Were we poor when I was a kid? | want money | got never
    WRONG FILM | Winnie: How long did you work at the print shop? | want never told | got answered: print
    WRONG FILM | Winnie: Where did you and Dad go on your honeymoon? | want never told | got answered: elope
    WRONG FILM | Winnie: Did I cry a lot as a baby? | want never told | got answered: crying
    WRONG FILM | Winnie: Where is your wedding dress now? | want never told | got answered: dress
    WRONG FILM | Winnie: Can you lend me some money? | want never told | got answered: money
    WRONG FILM | Winnie: Why don't you talk to your sister? | want never told | got answered: sorry
    WRONG FILM | Winnie: Who taught me to play chess? | want never told | got answered: chess
    WRONG FILM | Winnie: Where should we go on holiday this year? | want never told | got answered: island
    WRONG FILM | Winnie: How old is Grandpa? | want never told | got answered: old
    not shown  | Tomasa: Am I too old to study again? | want college | got never
    WRONG FILM | Tomasa: How did Dad propose to you? | want never told | got answered: twice
    WRONG FILM | Tomasa: How did I get the scar on my knee? | want never told | got answered: burn
    WRONG FILM | Tomasa: Who was the judge? | want never told | got answered: citizen
    WRONG FILM | Tomasa: Were you difficult as a teenager? | want never told | got answered: teen
    WRONG FILM | Tomasa: What do you put in your tamales? | want never told | got answered: tamales
    WRONG FILM | Tomasa: Did you go to college? | want never told | got answered: college
    WRONG FILM | Tomasa: What does Dad do for fun? | want never told | got answered: rodeo, twice
    WRONG FILM | Tomasa: Can we plant something in your garden? | want never told | got answered: garden
    WRONG FILM | Tomasa: What did the doctor say? | want never told | got answered: courage

WORD RULE (wordRule): in the app until December 30
  She told it (40)
    right film first                4
    wrong film first                0
    "may have told you", with it    31
    right film not shown            5
  She never told it (40)
    no film offered as her answer   34   (26 of them say "may have told you")
    a film offered as her answer    6
  Every miss:
    only close | Beatriz: When did you begin selling flowers? | want stall | got close: stall
    only close | Beatriz: How did you make phone calls? | want phone | got close: phone
    only close | Beatriz: Were you seasick on the boat? | want boat | got close: boat
    only close | Beatriz: What's the secret of your black beans? | want beans | got close: beans
    only close | Beatriz: Did you and Aunt Lucia get along as kids? | want lucia | got close: lucia, divorce
    not shown  | Beatriz: We are splitting up. What do I say to the children? | want divorce | got never
    only close | Beatriz: Was there an interpreter at your church? | want church | got close: church
    not shown  | Beatriz: Were you born deaf? | want hearing | got never
    only close | Beatriz: How often should I water my plants? | want plants | got close: plants
    only close | June: How many times did you take the driving test for the bus? | want license | got close: license
    only close | June: Did the bus ever get stuck? | want snow | got close: snow, license
    only close | June: How did I find out that I'm adopted? | want adopt | got close: adopt
    only close | June: Which apples do you use for the pie? | want pie | got close: pie
    not shown  | June: Did you and your sister go hiking? | want hike | got never
    only close | June: I miss Dad. How did you get through it? | want grief | got close: grief
    only close | June: My boss is awful. What should I do? | want boss | got close: boss
    only close | June: How do you feel the music? | want dance | got close: dance
    only close | June: How old were you when you started wearing glasses? | want glasses | got close: glasses
    WRONG FILM | June: Did you ever have a bad boss? | want never told | got answered: boss
    WRONG FILM | June: Where are my glasses? | want never told | got answered: glasses
    only close | Winnie: What was it like in the print shop? | want print | got close: print
    only close | Winnie: Did you and Dad elope? | want elope | got close: elope
    only close | Winnie: Were you afraid of storms? | want storm | got close: storm
    only close | Winnie: How did you wake up when I cried? | want crying | got close: crying
    only close | Winnie: Did you sew your own wedding dress? | want dress | got close: dress
    not shown  | Winnie: Were we poor when I was a kid? | want money | got never
    only close | Winnie: I had a fight with my sister. How do I fix it? | want sorry | got close: sorry
    only close | Winnie: How did you learn chess? | want chess | got close: chess
    only close | Winnie: Tell me about the island. | want island | got close: island
    only close | Winnie: How does it feel to get old? | want old | got close: old
    WRONG FILM | Winnie: Where is your wedding dress now? | want never told | got answered: dress
    WRONG FILM | Winnie: Who taught me to play chess? | want never told | got answered: chess
    only close | Tomasa: Is it true that you married Dad two times? | want twice | got close: twice
    only close | Tomasa: What happened to your hand? | want burn | got close: burn
    only close | Tomasa: When did you become a citizen? | want citizen | got close: citizen
    only close | Tomasa: Can you show me how to fold tamales? | want tamales | got close: tamales
    not shown  | Tomasa: Am I too old to study again? | want college | got never
    only close | Tomasa: Did you ever go to a rodeo? | want rodeo | got close: rodeo
    only close | Tomasa: Did you have a lemon tree? | want garden | got close: garden
    only close | Tomasa: My doctor never listens to me. What can I do? | want courage | got close: courage
    WRONG FILM | Tomasa: Were you difficult as a teenager? | want never told | got answered: teen
    WRONG FILM | Tomasa: Did you go to college? | want never told | got answered: college

RULE IN THE APP NOW (match): words and their meaning
  She told it (40)
    right film first                11
    wrong film first                0
    "may have told you", with it    24
    right film not shown            5
  She never told it (40)
    no film offered as her answer   34   (28 of them say "may have told you")
    a film offered as her answer    6
  Every miss:
    only close | Beatriz: When did you begin selling flowers? | want stall | got close: stall
    only close | Beatriz: Were you seasick on the boat? | want boat | got close: boat
    only close | Beatriz: What's the secret of your black beans? | want beans | got close: beans
    only close | Beatriz: Did you and Aunt Lucia get along as kids? | want lucia | got close: lucia
    only close | Beatriz: We are splitting up. What do I say to the children? | want divorce | got close: divorce
    only close | Beatriz: Was there an interpreter at your church? | want church | got close: church
    not shown  | Beatriz: Were you born deaf? | want hearing | got never
    only close | Beatriz: How often should I water my plants? | want plants | got close: plants
    only close | June: How many times did you take the driving test for the bus? | want license | got close: license, snow
    only close | June: How did I find out that I'm adopted? | want adopt | got close: adopt
    only close | June: Why did you get a tattoo? | want tattoo | got close: tattoo
    only close | June: Did you and your sister go hiking? | want hike | got close: hike
    only close | June: I miss Dad. How did you get through it? | want grief | got close: grief
    only close | June: How do you feel the music? | want dance | got close: dance
    only close | June: How old were you when you started wearing glasses? | want glasses | got close: glasses
    WRONG FILM | June: What did Dad die of? | want never told | got answered: grief
    WRONG FILM | June: Where are my glasses? | want never told | got answered: glasses
    not shown  | Winnie: What was it like in the print shop? | want print | got never
    not shown  | Winnie: Did you and Dad elope? | want elope | got never
    only close | Winnie: Were you afraid of storms? | want storm | got close: storm
    only close | Winnie: How did you wake up when I cried? | want crying | got close: crying, storm
    only close | Winnie: Did you sew your own wedding dress? | want dress | got close: dress
    not shown  | Winnie: Were we poor when I was a kid? | want money | got close: crying
    only close | Winnie: I had a fight with my sister. How do I fix it? | want sorry | got close: sorry
    only close | Winnie: Tell me about the island. | want island | got close: island
    only close | Winnie: How does it feel to get old? | want old | got close: old
    WRONG FILM | Winnie: Where is your wedding dress now? | want never told | got answered: dress
    WRONG FILM | Winnie: Who taught me to play chess? | want never told | got answered: chess
    only close | Tomasa: What happened to your hand? | want burn | got close: burn, citizen
    only close | Tomasa: When did you become a citizen? | want citizen | got close: citizen
    not shown  | Tomasa: Am I too old to study again? | want college | got close: twice
    only close | Tomasa: Did you have a lemon tree? | want garden | got close: garden
    only close | Tomasa: My doctor never listens to me. What can I do? | want courage | got close: courage
    WRONG FILM | Tomasa: Who was the judge? | want never told | got answered: citizen
    WRONG FILM | Tomasa: What did the doctor say? | want never told | got answered: courage
```
