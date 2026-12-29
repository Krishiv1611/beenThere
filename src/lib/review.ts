import { isApproved } from "./approval.ts";
import { findByToken, questionText, tasksFor, usedFor } from "./clips.ts";
import { SIGNER_AGREEMENT } from "./gate.ts";
import { getAgreed, getHidden, getReviews, getWaiting } from "./store.ts";

/** Everything on a signer's own page. */
export async function signerView(token: string) {
  const f = await findByToken(token); if (!f) return null;
  const [reviews, hidden, agreed, waiting] = await Promise.all([getReviews(), getHidden(), getAgreed(), getWaiting()]), mine = agreed[f.person.id];
  // Which of our twelve a signed question is, so nobody has to guess from the picture.
  const listed = (clipId: string) => f.lib.questions.find((q) => q.source === "list" && [`list-${q.id}`, `list-${f.person.id}-${q.id}`].includes(clipId))?.text ?? null;
  return {
    name: f.person.name, about: f.person.about, hidden: !!hidden[f.person.id],
    agreed: mine?.version === SIGNER_AGREEMENT ? { demoVideo: mine.demoVideo } : null,
    tasks: tasksFor(f.person, f.lib, reviews, hidden, waiting),
    clips: f.clips.map((c) => {
      const r = reviews[c.id], d = c.drafts.at(-1);
      return { id: c.id, sha: c.sha, filmed: !!c.at, kind: c.kind, asked: questionText(usedFor(f.lib, c.id), f.lib, reviews, waiting) ?? null, listed: listed(c.id), consent: c.consent, review: r ?? null, approved: isApproved(c, r),
        // Their own English comes first. IRIS's reading is only shown after that, so it cannot lead them.
        draft: d && r?.english ? { text: d.text, at: d.at } : null, draftWaiting: !!d && !r?.english };
    }),
  };
}
export type ReviewView = NonNullable<Awaited<ReturnType<typeof signerView>>>;
