import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import archiver from "archiver";
import { chromium } from "playwright";
import {
  findMatchingOutroFrame,
  type RenderJobProgress,
  type RenderJobSpec,
  type SceneFrame,
} from "@figotomasyon/creative-schema";
import { compileFrameToHtml } from "./renderers/scene-html";
import { composeVideoWithFfmpeg } from "./renderers/ffmpeg-video";

export interface StoredJobRecord {
  progress: RenderJobProgress;
  zipPath?: string;
}

const ARTIFACTS_DIR = path.resolve(process.cwd(), "artifacts");
const JOBS = new Map<string, StoredJobRecord>();

function ensureDir(dirPath: string): void {
  if (!fs.existsSync(dirPath)) {
    fs.mkdirSync(dirPath, { recursive: true });
  }
}

function sanitizeSegment(raw: string): string {
  return String(raw || "item")
    .trim()
    .replace(/[İIı]/g, "i")
    .replace(/[Şş]/g, "s")
    .replace(/[Ğğ]/g, "g")
    .replace(/[Üü]/g, "u")
    .replace(/[Öö]/g, "o")
    .replace(/[Çç]/g, "c")
    .replace(/[^a-zA-Z0-9_-]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .slice(0, 64) || "item";
}

function buildOutputRelativePath(
  pattern: RenderJobSpec["namingPattern"],
  hotelName: string,
  frameName: string,
  ext: string,
  suffix = "",
): string {
  const safeHotel = sanitizeSegment(hotelName);
  const safeFrame = sanitizeSegment(frameName);
  const today = new Date().toISOString().slice(0, 10);

  const raw = pattern
    .replace("{otel}", `${safeHotel}${suffix}`)
    .replace("{olcu}", safeFrame)
    .replace("{tarih}", today);

  return `${raw}.${ext}`;
}

export function getJobRecord(jobId: string): StoredJobRecord | undefined {
  return JOBS.get(jobId);
}

export function enqueueRenderJob(spec: RenderJobSpec): RenderJobProgress {
  ensureDir(ARTIFACTS_DIR);
  const jobId = `job_${Date.now().toString(36)}_${crypto.randomBytes(3).toString("hex")}`;

  const selectedFrames = spec.scene.frames.filter((f) => spec.frameIds.includes(f.id));
  const enabledRows = spec.rows.filter((r) => r.enabled !== false);

  const tasks: Array<{
    frame: SceneFrame;
    rowIndex: number;
    overrideImage?: string;
    imageIdx: number;
  }> = [];

  for (const frame of selectedFrames) {
    enabledRows.forEach((row, rowIndex) => {
      if (spec.multiImageMode === "explode_cards" && row.extraImages.length > 0) {
        row.extraImages.forEach((imgUrl, imageIdx) => {
          tasks.push({ frame, rowIndex, overrideImage: imgUrl, imageIdx });
        });
      } else {
        tasks.push({ frame, rowIndex, imageIdx: 0 });
      }
    });
  }

  const now = new Date().toISOString();
  const progress: RenderJobProgress = {
    jobId,
    status: "queued",
    engine: "cloud-farm",
    totalItems: tasks.length,
    completedItems: 0,
    failedItems: 0,
    percent: 0,
    message: `${tasks.length} çıktı FFmpeg/Playwright kuyruğuna alındı.`,
    createdAt: now,
    updatedAt: now,
  };

  JOBS.set(jobId, { progress });

  void processJob(jobId, spec, enabledRows, tasks);
  return progress;
}

async function processJob(
  jobId: string,
  spec: RenderJobSpec,
  enabledRows: RenderJobSpec["rows"],
  tasks: Array<{ frame: SceneFrame; rowIndex: number; overrideImage?: string; imageIdx: number }>,
): Promise<void> {
  const record = JOBS.get(jobId);
  if (!record) return;

  const jobDir = path.join(ARTIFACTS_DIR, jobId);
  const outDir = path.join(jobDir, "files");
  ensureDir(outDir);

  const update = (patch: Partial<RenderJobProgress>) => {
    record.progress = {
      ...record.progress,
      ...patch,
      updatedAt: new Date().toISOString(),
    };
  };

  update({ status: "rendering", message: "Chromium & FFmpeg işçileri başlatılıyor..." });

  const browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage"],
  });

  try {
    const concurrency = Math.max(1, Math.min(8, Number(process.env.RENDER_CONCURRENCY || 4)));
    let cursor = 0;

    const workerLoop = async () => {
      const context = await browser.newContext({ deviceScaleFactor: spec.scale });
      const page = await context.newPage();

      while (cursor < tasks.length) {
        const myIndex = cursor++;
        const task = tasks[myIndex];
        const row = enabledRows[task.rowIndex];

        try {
          await page.setViewportSize({
            width: Math.round(task.frame.width),
            height: Math.round(task.frame.height),
          });

          const html = compileFrameToHtml(task.frame, row, task.overrideImage);
          await page.setContent(html, { waitUntil: "networkidle", timeout: 25_000 });

          const hotelLabel =
            row.values["Otel Adı"] ||
            row.values["OTEL_ADI"] ||
            row.values["hotel"] ||
            Object.values(row.values)[0] ||
            `Kart_${task.rowIndex + 1}`;
          const imgSuffix = task.imageIdx > 0 ? `_gorsel${task.imageIdx + 1}` : "";
          const relPath = buildOutputRelativePath(
            spec.namingPattern,
            hotelLabel,
            task.frame.name,
            spec.format,
            imgSuffix,
          );
          const absOutPath = path.join(outDir, relPath);
          ensureDir(path.dirname(absOutPath));

          if (spec.format === "jpg" || spec.format === "png") {
            await page.screenshot({
              path: absOutPath,
              type: spec.format === "jpg" ? "jpeg" : "png",
              quality: spec.format === "jpg" ? spec.quality : undefined,
            });
          } else {
            const tempMainPng = path.join(jobDir, `main_${myIndex}.png`);
            await page.screenshot({ path: tempMainPng, type: "png" });

            let tempOutroPng: string | undefined;
            const timeline = spec.timelineByFrame?.[task.frame.id];
            const outroFrame =
              timeline?.outroEnabled !== false
                ? findMatchingOutroFrame(spec.scene.frames, task.frame)
                : undefined;

            if (outroFrame) {
              const outroHtml = compileFrameToHtml(outroFrame, row);
              await page.setContent(outroHtml, { waitUntil: "networkidle", timeout: 25_000 });
              tempOutroPng = path.join(jobDir, `outro_${myIndex}.png`);
              await page.screenshot({ path: tempOutroPng, type: "png" });
            }

            await composeVideoWithFfmpeg({
              mainImagePath: tempMainPng,
              outroImagePath: tempOutroPng,
              outputPath: absOutPath,
              width: Math.round(task.frame.width),
              height: Math.round(task.frame.height),
              fps: timeline?.fps ?? 30,
              durationSec: timeline?.durationSec ?? 6,
              outroDurationSec: timeline?.outroDurationSec ?? 2.5,
              outroTransition: timeline?.outroTransition ?? "crossfade",
              format: spec.format,
              kenBurnsMode: timeline?.kenBurnsMode ?? "zoom-in",
            });
          }

          const done = record.progress.completedItems + 1;
          update({
            completedItems: done,
            percent: Math.min(95, Math.round((done / Math.max(1, tasks.length)) * 95)),
            message: `${done}/${tasks.length} tamamlandı (${hotelLabel})`,
          });
        } catch (itemErr) {
          record.progress.failedItems += 1;
          console.error(`[render-engine] item ${myIndex} failed:`, itemErr);
        }
      }

      await context.close();
    };

    await Promise.all(Array.from({ length: Math.min(concurrency, Math.max(1, tasks.length)) }, () => workerLoop()));

    update({ status: "packaging", percent: 97, message: "ZIP paketi hazırlanıyor..." });

    const zipPath = path.join(jobDir, `${sanitizeSegment(spec.jobName)}_${jobId}.zip`);
    await new Promise<void>((resolve, reject) => {
      const output = fs.createWriteStream(zipPath);
      const archive = archiver("zip", { zlib: { level: 6 } });
      output.on("close", () => resolve());
      archive.on("error", (err) => reject(err));
      archive.pipe(output);
      archive.directory(outDir, false);
      void archive.finalize();
    });

    record.zipPath = zipPath;
    update({
      status: "completed",
      percent: 100,
      message: `${record.progress.completedItems} dosya başarıyla üretildi.`,
      downloadUrl: `/v1/jobs/${jobId}/download`,
    });

    if (spec.webhookUrl) {
      await fetch(spec.webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "ETSTUR_Creative_OS_2.0",
          event: "render.completed",
          jobId,
          progress: record.progress,
        }),
      }).catch((err) => console.warn("[render-engine] webhook failed:", err));
    }
  } catch (err) {
    update({
      status: "failed",
      error: err instanceof Error ? err.message : "Unknown render failure",
      message: "Render sırasında hata oluştu.",
    });
  } finally {
    await browser.close();
  }
}
