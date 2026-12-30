import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { expect, test } from "vitest";

const walk = (d: string): string[] => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? walk(path.join(d, f.name)) : [path.join(d, f.name)]));
const app = [...walk("src/app"), ...walk("src/components")].filter((f) => f.endsWith(".tsx")).map((f) => readFileSync(f, "utf8")).join("\n").replace(/&apos;/g, "'").replace(/<\/?b>/g, "");
const guide = readFileSync("SIGNER-GUIDE.md", "utf8"), mail = readFileSync("docs/approval/MAIL.md", "utf8");

// A Deaf parent follows this guide alone. A button that is not there any more would stop them.
test("every button that the guide names is in the app", () => {
  const named = [...guide.matchAll(/(?:[Pp]ress|then|Choose) \*\*([^*]+)\*\*/g)].map((m) => m[1]);
  expect(named.length).toBeGreaterThan(12);
  expect(named.filter((n) => !app.includes(n))).toEqual([]);
});
test("the guide and the mail quote the app's own words about the licence", () => {
  const keeps = "They keep a permanent licence to use it, also to train AI. This can't be undone.";
  expect(app).toContain(keeps); expect(guide).toContain(keeps); expect(mail).toContain(keeps);
  expect(guide).toContain("Send this one film to Sign-Speak, a US company, so that IRIS 5 can read it."); expect(app).toContain("Send this one film to Sign-Speak, a US company, so that IRIS 5 can read it.");
});
test("the mail can be sent as it is", () => {
  const text = mail.split("\n---\n")[1];
  expect(text).toMatch(/3\.4/); expect(text).not.toMatch(/\[|\]|TODO|XX/);
  expect(existsSync("docs/approval/Been-There-screens-for-approval.pdf")).toBe(true);
});
test("the parent hears first that there is no money, and that no is fine", () => {
  expect(guide.slice(0, 400)).toMatch(/can't pay you[\s\S]*You can say no/); expect(guide).not.toMatch(/same pay/);
});
