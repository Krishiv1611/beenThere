// Puts every screen and both consent texts in one PDF for Sign-Speak (API terms 3.4). Run after `npm run test:browser`.
import { existsSync, mkdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
const img = (n) => `data:image/png;base64,${readFileSync(`shots/${n}.png`).toString("base64")}`;
const steps = [
  ["06-first-screen-approved", "1. First screen", "No login, no pop-up, no camera request. One tap on a question plays a signed answer. The seats are empty until real, consenting signers record. Until you approve, the camera button is not shown at all."],
  ["07-agree", "2. Consent, before the camera opens", "The box starts empty. Nothing reaches Sign-Speak before it is ticked and “Open camera” is pressed. The server checks this too."],
  ["08-get-ready", "3. Get ready", "The visitor sees themself. The green picture is a test pattern, not a person."],
  ["09-signing", "4. Signing", "Up to 20 seconds. IRIS 5 reads live over WebRTC. If the live line is busy, the same recording goes to POST /sign/translations. We never save it."],
  ["10-did-you-mean-signed", "5. “Did you mean this?”", "The closest questions, each signed by a consenting person. Until people record them, a computer-generated signer shows the question, always labelled, as here. Visitors confirm by watching. What IRIS read is shown and can be corrected."],
  ["02-answer", "6. The answer", "Whole answers by Deaf people who have been there, with their name and approved English. No avatar answers anybody."],
  ["05-no-answer-nobody-on-duty", "7. No answer yet", "The app says so. It never claims to have sent a question when nobody is there to answer."],
  ["18-recorded-question", "8. Ask with a recorded question", "For people without a camera. Only computer-generated clips, labelled, or clips whose signer chose A. Until you approve, only computer-generated clips can be read. (Shown with test patterns.)"],
  ["16-signer-approves", "9. Each signer’s private page", "Nothing is shown until the signer approves the clip and its English. Any change cancels the approval. They can hide everything at once. (Shown with a test pattern and a made-up name.)"],
];
if (!existsSync("MESSAGES.md")) console.log("MESSAGES.md is not here, so the signers' written consent is left out. Attach it separately.");
const md = existsSync("MESSAGES.md") ? readFileSync("MESSAGES.md", "utf8") : "", part = md.slice(md.indexOf("## 5. Signer consent"), md.indexOf("## 6. Visitor consent"));
const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
const consent = part.split("\n").filter((l) => l.startsWith(">")).map((l) => l.replace(/^> ?/, "")).filter((l) => !/^\|---/.test(l)).map((l) => esc(l).replace(/\*\*(.+?)\*\*/g, "<b>$1</b>").replace(/\*\((.+?)\)\*/g, "<i>($1)</i>").replace(/\[([^\]]+)\]\((https.+?)\)/g, "$1 ($2)").replace(/^\| ?(.*?) ?\|$/, (_, r) => r.split("|").map((x) => x.trim()).filter(Boolean).join("  /  "))).filter(Boolean).map((l) => `<p>${l}</p>`).join("");
const html = `<meta charset="utf-8"><style>@page{size:A4;margin:14mm}body{font:11pt/1.45 Arial;color:#10242b}h1{font-size:24pt;margin:0 0 4mm}h2{font-size:14pt;margin:0 0 2mm;color:#0f4c5c}section{break-inside:avoid;margin:0 0 9mm}img{display:block;max-width:100%;max-height:92mm;border:1px solid #0f4c5c}.tall{width:150mm;height:190mm;max-height:none;object-fit:cover;object-position:top}p{margin:0 0 3mm}.new{break-before:page}</style>
<h1>Been There</h1><p><b>Screens, steps and consent wording for approval under API terms 3.4.</b> An entry for the IRIS 5 Hackathon.</p><p>A Deaf person signs a question about their first week at a college or job where nobody signs. Deaf people who have been there answer in ASL.</p>
${steps.map(([f, t, d]) => `<section><h2>${t}</h2><p>${d}</p><img ${f.startsWith("16") ? 'class="tall"' : ""} src="${img(f)}"></section>`).join("")}
${consent ? `<div class="new"><h2>10. What signers agree to, in writing</h2>${consent}</div>` : ""}
<h2>${consent ? 11 : 10}. Where data goes</h2><p>Visitor video: straight from the browser to Sign-Speak. If the live line is busy, the recording passes through our server on its way to Sign-Speak. We do not store it or write it to our logs. Visitor question, as text: to an AI service that finds matching answers, and kept only if the visitor presses “Pass it on”. Signer video: kept by us, and sent to Sign-Speak only for clips where the signer chose A. Limits per visitor and per day protect the API.</p>`;
const b = await chromium.launch({ channel: "chrome" }), p = await b.newPage(); await p.setContent(html, { waitUntil: "load" });
mkdirSync("private", { recursive: true }); const out = path.join("private", "Been-There-screens-for-approval.pdf"); await p.pdf({ path: out, format: "A4", printBackground: true, preferCSSPageSize: true });
await p.setViewportSize({ width: 800, height: 1100 }); await b.close(); console.log("saved", out);
