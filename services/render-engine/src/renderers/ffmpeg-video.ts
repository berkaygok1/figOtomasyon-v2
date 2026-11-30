import { spawn } from "node:child_process";
import type { OutroTransition, RenderOutputFormat } from "@figotomasyon/creative-schema";

export interface FfmpegComposeOptions {
  mainImagePath: string;
  outroImagePath?: string;
  audioPath?: string;
  outputPath: string;
  width: number;
  height: number;
  fps: number;
  durationSec: number;
  outroDurationSec: number;
  outroTransition: OutroTransition;
  format: RenderOutputFormat;
  kenBurnsMode: string;
}

function mapOutroTransitionToXfade(t: OutroTransition): string {
  switch (t) {
    case "fade-black":
      return "fadeblack";
    case "wipe-left":
      return "wipeleft";
    case "zoom-through":
      return "zoomin";
    case "cut":
      return "fade";
    case "crossfade":
    default:
      return "fade";
  }
}

export function runFfmpegCommand(args: string[]): Promise<void> {
  return new Promise((resolve, reject) => {
    const proc = spawn("ffmpeg", ["-y", ...args], { stdio: ["ignore", "pipe", "pipe"] });
    let stderr = "";
    proc.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    proc.on("error", (err) => reject(err));
    proc.on("close", (code) => {
      if (code === 0) resolve();
      else reject(new Error(`FFmpeg exited with code ${code}: ${stderr.slice(-500)}`));
    });
  });
}

/**
 * Composes a broadcast-grade MP4 (H.264 yuv420p) or WebM (VP9) video from
 * rendered Playwright frames, with smooth Ken Burns camera motion,
 * hardware-safe 48kHz audio normalization, and Figma -OUTRO Packshot xfade transitions.
 */
export async function composeVideoWithFfmpeg(opts: FfmpegComposeOptions): Promise<void> {
  const evenW = opts.width % 2 === 0 ? opts.width : opts.width + 1;
  const evenH = opts.height % 2 === 0 ? opts.height : opts.height + 1;
  const totalFrames = Math.max(1, Math.round(opts.durationSec * opts.fps));

  const zoomExpr =
    opts.kenBurnsMode === "zoom-out"
      ? `max(1.0,1.08-0.08*on/${totalFrames})`
      : opts.kenBurnsMode === "none"
        ? "1.0"
        : `min(1.10,1.0+0.10*on/${totalFrames})`;

  const args: string[] = [];
  args.push("-loop", "1", "-t", String(opts.durationSec), "-i", opts.mainImagePath);

  const hasOutro = Boolean(opts.outroImagePath);
  if (hasOutro && opts.outroImagePath) {
    args.push("-loop", "1", "-t", String(opts.outroDurationSec), "-i", opts.outroImagePath);
  }

  const hasAudio = Boolean(opts.audioPath);
  if (hasAudio && opts.audioPath) {
    args.push("-i", opts.audioPath);
  }

  const mainFilter = `[0:v]scale=${evenW * 2}:${evenH * 2}:force_original_aspect_ratio=increase,crop=${evenW * 2}:${evenH * 2},zoompan=z='${zoomExpr}':d=1:x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':s=${evenW}x${evenH}:fps=${opts.fps},format=yuv420p[vmain]`;

  if (hasOutro) {
    const transitionDur = opts.outroTransition === "cut" ? 0.05 : 0.6;
    const offset = Math.max(0.1, opts.durationSec - transitionDur);
    const xfadeName = mapOutroTransitionToXfade(opts.outroTransition);
    const outroFilter = `[1:v]scale=${evenW}:${evenH}:force_original_aspect_ratio=increase,crop=${evenW}:${evenH},fps=${opts.fps},format=yuv420p[voutro]`;
    const filterComplex = `${mainFilter};${outroFilter};[vmain][voutro]xfade=transition=${xfadeName}:duration=${transitionDur}:offset=${offset},format=yuv420p[vout]`;
    args.push("-filter_complex", filterComplex, "-map", "[vout]");
  } else {
    args.push("-filter_complex", mainFilter, "-map", "[vmain]");
  }

  const totalDur = hasOutro ? opts.durationSec + opts.outroDurationSec - 0.6 : opts.durationSec;

  if (hasAudio) {
    const audioInputIdx = hasOutro ? 2 : 1;
    args.push(
      "-map",
      `${audioInputIdx}:a:0`,
      "-af",
      `aresample=48000,afade=t=out:st=${Math.max(0, totalDur - 1)}:d=1`,
      "-ar",
      "48000",
      "-shortest",
    );
  }

  if (opts.format === "webm") {
    args.push("-c:v", "libvpx-vp9", "-crf", "28", "-b:v", "0");
    if (hasAudio) args.push("-c:a", "libopus", "-b:a", "128k");
  } else {
    args.push(
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "20",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
    );
    if (hasAudio) args.push("-c:a", "aac", "-b:a", "192k");
  }

  args.push("-t", String(totalDur), opts.outputPath);
  await runFfmpegCommand(args);
}
