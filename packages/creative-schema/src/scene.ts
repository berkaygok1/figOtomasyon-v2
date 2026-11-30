import { z } from "zod";

export const StudioSkinSchema = z.enum([
  "obsidian",
  "aurora",
  "cinema",
  "editorial",
  "crimson",
  "emerald",
  "royal",
]);
export type StudioSkin = z.infer<typeof StudioSkinSchema>;

export const LayerBindingKindSchema = z.enum([
  "none",
  "editable_text", // [EDITABLE]
  "editable_image", // [EDITABLE_IMG]
  "visible_toggle", // [VISIBLE]
  "top_visible_toggle", // [TOP VISIBLE]
]);
export type LayerBindingKind = z.infer<typeof LayerBindingKindSchema>;

export const LayerNodeTypeSchema = z.enum([
  "FRAME",
  "GROUP",
  "TEXT",
  "IMAGE",
  "SHAPE",
  "BADGE",
  "QR",
  "SCRIM",
  "VECTOR",
]);
export type LayerNodeType = z.infer<typeof LayerNodeTypeSchema>;

export const FillStyleSchema = z.object({
  type: z.enum(["solid", "linear-gradient", "image", "none"]).default("none"),
  color: z.string().optional(),
  gradientCss: z.string().optional(),
  imageUrl: z.string().optional(),
  scaleMode: z.enum(["cover", "contain", "fill"]).default("cover"),
  opacity: z.number().min(0).max(1).default(1),
});
export type FillStyle = z.infer<typeof FillStyleSchema>;

export const TextStyleSchema = z.object({
  fontFamily: z.string().default("Plus Jakarta Sans"),
  fontSize: z.number().positive().default(28),
  fontWeight: z.number().int().min(100).max(900).default(700),
  lineHeight: z.number().positive().optional(),
  letterSpacing: z.number().optional(),
  color: z.string().default("#FFFFFF"),
  textAlign: z.enum(["left", "center", "right"]).default("left"),
  textTransform: z.enum(["none", "uppercase", "lowercase", "capitalize"]).default("none"),
  strikethrough: z.boolean().default(false),
});
export type TextStyle = z.infer<typeof TextStyleSchema>;

export const LayerEffectsSchema = z.object({
  shadowPreset: z
    .enum(["none", "soft", "strong", "glow", "gold", "crimson"])
    .default("none"),
  blurPx: z.number().min(0).max(60).default(0),
  brightness: z.number().min(0).max(2).default(1),
  contrast: z.number().min(0).max(2).default(1),
  saturate: z.number().min(0).max(2.5).default(1),
  sepia: z.number().min(0).max(1).default(0),
  vignette: z.number().min(0).max(1).default(0),
  flipX: z.boolean().default(false),
  flipY: z.boolean().default(false),
});
export type LayerEffects = z.infer<typeof LayerEffectsSchema>;

export const LayerNodeSchema: z.ZodType<LayerNode, z.ZodTypeDef, unknown> = z.lazy(() =>
  z.object({
    id: z.string(),
    figmaId: z.string().optional(),
    name: z.string(),
    type: LayerNodeTypeSchema,
    x: z.number(),
    y: z.number(),
    width: z.number().nonnegative(),
    height: z.number().nonnegative(),
    rotation: z.number().default(0),
    opacity: z.number().min(0).max(1).default(1),
    visible: z.boolean().default(true),
    locked: z.boolean().default(false),
    borderRadius: z.number().min(0).default(0),
    strokeColor: z.string().optional(),
    strokeWidth: z.number().min(0).default(0),
    strokeStyle: z.enum(["solid", "dashed", "dotted"]).default("solid"),
    bindingKind: LayerBindingKindSchema.default("none"),
    bindingKey: z.string().optional(),
    text: z.string().optional(),
    textStyle: TextStyleSchema.optional(),
    fill: FillStyleSchema.optional(),
    effects: LayerEffectsSchema.optional(),
    qrPayload: z.string().optional(),
    zIndex: z.number().int().default(0),
    children: z.array(LayerNodeSchema).optional(),
  }),
);

export interface LayerNode {
  id: string;
  figmaId?: string;
  name: string;
  type: LayerNodeType;
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  opacity: number;
  visible: boolean;
  locked: boolean;
  borderRadius: number;
  strokeColor?: string;
  strokeWidth: number;
  strokeStyle: "solid" | "dashed" | "dotted";
  bindingKind: LayerBindingKind;
  bindingKey?: string;
  text?: string;
  textStyle?: TextStyle;
  fill?: FillStyle;
  effects?: LayerEffects;
  qrPayload?: string;
  zIndex: number;
  children?: LayerNode[];
}

export const SceneFrameSchema = z.object({
  id: z.string(),
  figmaId: z.string().optional(),
  name: z.string(),
  width: z.number().positive(),
  height: z.number().positive(),
  backgroundColor: z.string().default("#0F172A"),
  isOutro: z.boolean().default(false),
  matchedOutroFrameId: z.string().optional(),
  thumbnailUrl: z.string().optional(),
  layers: z.array(LayerNodeSchema),
});
export type SceneFrame = z.infer<typeof SceneFrameSchema>;

export const SceneDocumentSchema = z.object({
  schemaVersion: z.literal("2.0"),
  id: z.string(),
  name: z.string(),
  source: z.enum(["figma", "demo", "legacy-import", "custom"]),
  figmaFileKey: z.string().optional(),
  lastModified: z.string().optional(),
  frames: z.array(SceneFrameSchema),
  discoveredFields: z.array(
    z.object({
      key: z.string(),
      kind: LayerBindingKindSchema,
      sampleValue: z.string().optional(),
    }),
  ),
});
export type SceneDocument = z.infer<typeof SceneDocumentSchema>;
