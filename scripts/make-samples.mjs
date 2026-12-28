// Draws the "empty seat" clips used until real signers' clips arrive. They show an outline and say so. Nobody is imitated.
import { execFileSync } from "node:child_process";
import { mkdirSync, writeFileSync, rmSync } from "node:fs";
import path from "node:path";
import sharp from "sharp";
const dir = path.join(process.env.DATA_DIR || "data", "media"); mkdirSync(dir, { recursive: true });
const seats = [["sample-1", "#0F4C5C"], ["sample-2", "#17606F"], ["sample-3", "#0B3D4B"]];
for (const [name, bg] of seats) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="720"><rect width="1280" height="720" fill="${bg}"/>
  <g fill="none" stroke="#EAF3F4" stroke-width="6" stroke-dasharray="22 16" stroke-linecap="round"><circle cx="640" cy="235" r="105"/><path d="M395 720 C395 480 505 385 640 385 S885 480 885 720"/></g>
  <text x="640" y="585" text-anchor="middle" font-family="Arial" font-weight="700" font-size="46" letter-spacing="5" fill="#FFFFFF">SAMPLE</text></svg>`;
  const jpg = path.join(dir, name + ".jpg"), tmp = path.join(dir, name + ".tmp.png");
  await sharp(Buffer.from(svg)).jpeg({ quality: 88 }).toFile(jpg); writeFileSync(tmp, await sharp(Buffer.from(svg)).png().toBuffer());
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-i", tmp, "-f", "lavfi", "-i", "color=c=0xFFD166:s=1280x14:r=30", "-filter_complex", "[0][1]overlay=x='-1280+1280*t/6':y=706:shortest=0", "-t", "6", "-r", "30", "-c:v", "libx264", "-pix_fmt", "yuv420p", "-movflags", "+faststart", path.join(dir, name + ".mp4")]);
  rmSync(tmp);
}
console.log("made", seats.length, "sample clips in", dir);
