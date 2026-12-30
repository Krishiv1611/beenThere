/** The demo's test cards: films of three seconds that say themselves that nobody signs in them. */
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import path from "node:path";
import { ImageResponse } from "next/og.js";
import { createElement as h } from "react";

/** Makes card.mp4 and its picture card.jpg in this folder. Needs ffmpeg, but not to write the words: many builds of it can't read a web font, and crash. */
export async function makeCard(n: number, dir: string) {
  const [png, mp4, jpg] = ["card.png", "card.mp4", "card.jpg"].map((f) => path.join(dir, f)), size = { width: 1280, height: 720 };
  const line = (text: string, fontSize: number, top: number) => h("div", { key: text, style: { position: "absolute", top, left: 0, width: size.width, display: "flex", justifyContent: "center", fontSize, lineHeight: 1 } }, text);
  const card = h("div", { style: { width: "100%", height: "100%", display: "flex", background: "#24304a", color: "white" } }, line(`TEST CARD ${n}`, 90, 220), line("Nobody signs here", 60, 350), line("IRIS did not read this", 60, 440));
  writeFileSync(png, new Uint8Array(await new ImageResponse(card, size).arrayBuffer()));
  // A still picture: one core is enough, and the unit tests beside it keep the others.
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-loop", "1", "-framerate", "1", "-t", "3", "-i", png, "-r", "30", "-c:v", "libx264", "-preset", "veryfast", "-threads", "1", "-pix_fmt", "yuv420p", "-movflags", "+faststart", mp4], { stdio: "pipe" });
  execFileSync("ffmpeg", ["-y", "-loglevel", "error", "-i", mp4, "-frames:v", "1", jpg], { stdio: "pipe" });
  return { mp4, jpg };
}
