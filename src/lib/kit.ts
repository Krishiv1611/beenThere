/** Texts to fill in and send yourself. Written by hearing people, and the page says so. Nothing typed here is saved or sent anywhere. */
export type Details = { me: string; need: string; what: string; when: string; where: string; long: string; by: string; office: string; askedOn: string; name: string; emailOnly: boolean };

const INTERPRETER = "a qualified ASL interpreter";
export const NEEDS = [INTERPRETER, "live captions (CART)"];
export const START: Details = { me: "I'm Deaf and use ASL.", need: INTERPRETER, what: "", when: "", where: "", long: "", by: "", office: "", askedOn: "", name: "", emailOnly: true };

/** An empty field takes its whole line with it, so nobody sends "Where:" with nothing behind it. */
const lines = (...all: (string | false)[]) => all.filter((l) => l !== false).join("\n").replace(/\n{3,}/g, "\n\n").trim();
const trimmed = (d: Details) => Object.fromEntries(Object.entries(d).map(([k, v]) => [k, typeof v === "string" ? v.trim() : v])) as Details;
const forWhat = (d: Details) => (d.what ? ` for ${d.what}` : "");
const inBrackets = (...parts: string[]) => { const some = parts.filter(Boolean).join(", "); return some ? ` (${some})` : ""; };
const title = (d: Details) => { const t = d.need.replace(/^an? (qualified )?/i, ""); return t[0].toUpperCase() + t.slice(1) + forWhat(d); };
const end = (d: Details) => ["", "Thank you,", !!d.name && d.name];

export function request(raw: Details) {
  const d = trimmed(raw), wrong = d.need === INTERPRETER ? "if the interpreter doesn't arrive" : "if something goes wrong on the day";
  return { subject: title(d), body: lines("Hello,", "", `${d.me ? d.me + " " : ""}I need ${d.need}${forWhat(d)}.`, "",
    !!d.when && `When: ${d.when}`, !!d.where && `Where: ${d.where}`, !!d.long && `How long: ${d.long}`, "",
    `Please confirm${d.by ? ` by ${d.by}` : ""}, and tell me who to contact ${wrong}.`, d.emailOnly && "Please reply by email, not phone.", ...end(d)) };
}

export function followUp(raw: Details) {
  const d = trimmed(raw);
  return { subject: `No reply yet: ${title(d)}`, body: lines("Hello,", "", `${d.askedOn ? `On ${d.askedOn} I` : "I"} asked for ${d.need}${forWhat(d)}${inBrackets(d.when)}. I haven't had a reply.`, "",
    `Please confirm${d.by ? ` by ${d.by}` : ""}, so there is time to book.`, ...end(d)) };
}

export function noShow(raw: Details) {
  const d = trimmed(raw);
  return {
    card: lines("I'm Deaf. My ASL interpreter isn't here.", `Please wait${d.office ? `, and contact ${d.office}` : ""}.`, "Until they come, please type or turn on live captions."),
    subject: `No interpreter${forWhat(d)}`,
    body: lines("Hello,", "", `My ASL interpreter hasn't arrived${forWhat(d)}${inBrackets(d.when, d.where)}. Please send a replacement now. If you can't, tell me how I'll get everything I miss.`, ...end(d)),
  };
}
