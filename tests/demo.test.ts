import { expect, it } from "vitest";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import os from "node:os";
import path from "node:path";
import { makeCard } from "../scripts/test-card.ts";

// Many ffmpeg builds can't read a web font, or can't write text at all. The judges' path without a key must open with those too.
it.skipIf(spawnSync("ffmpeg", ["-version"]).status !== 0)("npx tsx scripts/demo.ts can make its test cards with the ffmpeg of this computer, and words are on them", async () => {
  const dir = mkdtempSync(path.join(os.tmpdir(), "bt-card-"));
  try {
    const { mp4, jpg } = await makeCard(1, dir), size = (f: string) => execFileSync("ffprobe", ["-v", "error", "-show_entries", "stream=codec_name,width,height", "-of", "csv=p=0", f]).toString().trim();
    expect(size(mp4)).toBe("h264,1280,720"); expect(size(jpg)).toBe("mjpeg,1280,720");
    // Grey values of the picture: the dark background, and bright letters in each of the three lines.
    const grey = execFileSync("ffmpeg", ["-loglevel", "error", "-i", jpg, "-f", "rawvideo", "-pix_fmt", "gray", "-"], { maxBuffer: 2e6 }), bright = (from: number, to: number) => grey.subarray(from * 1280, to * 1280).filter((v) => v > 200).length;
    expect(grey[0]).toBeLessThan(80); expect(bright(0, 150)).toBe(0); for (const [from, to] of [[200, 330], [340, 425], [430, 520]]) expect(bright(from, to)).toBeGreaterThan(1000);
  } finally { rmSync(dir, { recursive: true, force: true }); }
}, 60_000);
