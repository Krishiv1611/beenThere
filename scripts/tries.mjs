// Puts the results of try-test into the judges' page:  npm run tries -- clips/results.json 2 "December 30, 2026"
// The number is how many Deaf signers judged the tries. In results.json write "understood": true or false for each try they watched. Every row goes in, misses too.
import { readFileSync, writeFileSync } from "node:fs";
const [file, signers = "0", date = new Date().toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" })] = process.argv.slice(2);
if (!file) { console.log("Say which file: npm run tries -- clips/results.json 2"); process.exit(1); }
const old = JSON.parse(readFileSync("content/tries.json", "utf8")), rows = JSON.parse(readFileSync(file, "utf8")).map((r) => ({ who: r.who[0].toUpperCase() + r.who.slice(1), sentence: r.sentence, try: r.try, ...(r.wrongOnPurpose && { wrongOnPurpose: true }), read: r.read, model: r.model, sameMeaning: r.sameMeaning ?? null, understood: r.understood ?? null }));
if (rows.some((r) => r.understood !== null) && !(Number(signers) > 0)) throw new Error("Somebody judged tries, so say how many Deaf signers there were.");
writeFileSync("content/tries.json", JSON.stringify({ ...old, date, signers: Number(signers), rows }, null, 2) + "\n"); console.log(`${rows.length} tries, ${rows.filter((r) => r.sameMeaning === null).length} not judged yet`);
