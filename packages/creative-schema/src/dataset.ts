import { z } from "zod";

export const DatasetRowSchema = z.object({
  id: z.string(),
  enabled: z.boolean().default(true),
  values: z.record(z.string(), z.string()),
  extraImages: z.array(z.string()).default([]),
});
export type DatasetRow = z.infer<typeof DatasetRowSchema>;

export const MultiImageModeSchema = z.enum([
  "single_card", // 1 row = 1 card using primary image
  "explode_cards", // 1 row x N images = N separate static cards (e.g. 80 hotels x 10 photos x 3 sizes = 2400 cards)
  "video_slideshow", // 1 row x N images = 1 video slideshow per size
]);
export type MultiImageMode = z.infer<typeof MultiImageModeSchema>;

export const DatasetSourceSchema = z.object({
  type: z.enum(["demo", "csv", "google-sheets"]),
  name: z.string(),
  sheetUrl: z.string().optional(),
  lastSyncedAt: z.string().optional(),
  columns: z.array(z.string()),
  rows: z.array(DatasetRowSchema),
  multiImageMode: MultiImageModeSchema.default("single_card"),
  maxExtraImages: z.number().int().min(1).max(20).default(5),
});
export type DatasetSource = z.infer<typeof DatasetSourceSchema>;

export const QaSeveritySchema = z.enum(["error", "warning", "info"]);
export type QaSeverity = z.infer<typeof QaSeveritySchema>;

export const QaIssueSchema = z.object({
  id: z.string(),
  severity: QaSeveritySchema,
  code: z.enum([
    "MISSING_IMAGE",
    "TEXT_OVERFLOW_RISK",
    "EMPTY_REQUIRED_FIELD",
    "MISSING_VIDEO_AUDIO",
    "UNMATCHED_OUTRO_FRAME",
    "LOW_CONTRAST",
  ]),
  frameId: z.string().optional(),
  rowId: z.string().optional(),
  layerId: z.string().optional(),
  message: z.string(),
  autoFixable: z.boolean().default(false),
});
export type QaIssue = z.infer<typeof QaIssueSchema>;

export const QaReportSchema = z.object({
  score: z.number().min(0).max(100),
  checkedCards: z.number().int().nonnegative(),
  errorCount: z.number().int().nonnegative(),
  warningCount: z.number().int().nonnegative(),
  issues: z.array(QaIssueSchema),
  scannedAt: z.string(),
});
export type QaReport = z.infer<typeof QaReportSchema>;
