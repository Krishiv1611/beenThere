/** Somebody who may be in danger is shown real help first, whatever else the page does. */
export const inDanger = (text: string) => /suicid|\b(kill|hurt|harm)(ing)? myself\b|\bend(ing)? my life\b|\bwant to die\b|\bdon['’]?t want to live\b/i.test(text);
