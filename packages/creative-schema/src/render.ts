import { z } from "zod";
import { SceneDocumentSchema } from "./scene";
import { DatasetRowSchema, MultiImageModeSchema } from "./dataset";
import { TimelineCompositionSchema } from "./timeline";

export const RenderOutputFormatSchema = z.enum(["jpg", "png", "mp4", "webm"]);
export type RenderOutputFormat = z.infer<typeof RenderOutputFormatSchema>;

export const RenderEngineModeSchema = z.enum([
  "auto",
  "cloud-farm",
  "browser-worker",
]);
export type RenderEngineMode = z.infer<typeof RenderEngineModeSchema>;

export const ExportNamingPatternSchema = z.enum([
  "{otel}_{olcu}",
  "{olcu}/{otel}",
  "{otel}/{olcu}",
  "{otel}_{olcu}_{tarih}",
]);
export type ExportNamingPattern = z.infer<typeof ExportNamingPatternSchema>;

export const RenderJobSpecSchema = z.object({
  jobName: z.string().min(1).default("ETSTUR_Kampanya"),
  scene: SceneDocumentSchema,
  frameIds: z.array(z.string()).min(1),
  rows: z.array(DatasetRowSchema).min(1),
  multiImageMode: MultiImageModeSchema.default("single_card"),
  format: RenderOutputFormatSchema.default("jpg"),
  scale: z.union([z.literal(1), z.literal(2), z.literal(3)]).default(2),
  quality: z.number().int().min(50).max(100).default(92),
  namingPattern: ExportNamingPatternSchema.default("{olcu}/{otel}"),
  timelineByFrame: z.record(z.string(), TimelineCompositionSchema).optional(),
  webhookUrl: z.string().url().optional(),
});
export type RenderJobSpec = z.infer<typeof RenderJobSpecSchema>;

export const RenderJobStatusSchema = z.enum([
  "queued",
  "rendering",
  "packaging",
  "completed",
  "failed",
]);
export type RenderJobStatus = z.infer<typeof RenderJobStatusSchema>;

export const RenderJobProgressSchema = z.object({
  jobId: z.string(),
  status: RenderJobStatusSchema,
  engine: z.enum(["cloud-farm", "browser-worker"]),
  totalItems: z.number().int().nonnegative(),
  completedItems: z.number().int().nonnegative(),
  failedItems: z.number().int().nonnegative().default(0),
  percent: z.number().min(0).max(100),
  message: z.string().optional(),
  downloadUrl: z.string().optional(),
  createdAt: z.string(),
  updatedAt: z.string(),
  error: z.string().optional(),
});
export type RenderJobProgress = z.infer<typeof RenderJobProgressSchema>;
