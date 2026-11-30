import { z } from "zod";

export const EasingCurveSchema = z.enum([
  "default",
  "ease-out-cubic",
  "bezier-smooth",
  "spring-overshoot",
  "expo-snap",
  "linear",
]);
export type EasingCurve = z.infer<typeof EasingCurveSchema>;

export const OutroTransitionSchema = z.enum([
  "crossfade",
  "fade-black",
  "wipe-left",
  "zoom-through",
  "cut",
]);
export type OutroTransition = z.infer<typeof OutroTransitionSchema>;

export const LayerAnimationTypeSchema = z.enum([
  "none",
  "cinematic-rise",
  "lens-focus-zoom",
  "curtain-left",
  "curtain-up",
  "drop-squash",
  "fade-in",
  "scale-pop",
  "iris-reveal",
  "smooth-fold",
]);
export type LayerAnimationType = z.infer<typeof LayerAnimationTypeSchema>;

export const EmphasisTypeSchema = z.enum([
  "none",
  "shine-pulse",
  "gentle-float",
  "heartbeat-discount",
  "glow-breathe",
]);
export type EmphasisType = z.infer<typeof EmphasisTypeSchema>;

export const KenBurnsModeSchema = z.enum([
  "none",
  "zoom-in",
  "zoom-out",
  "pan-left",
  "pan-right",
  "cinematic-drift",
]);
export type KenBurnsMode = z.infer<typeof KenBurnsModeSchema>;

export const KeyframeSchema = z.object({
  timeSec: z.number().min(0),
  property: z.enum(["x", "y", "scale", "opacity", "rotation", "blur"]),
  value: z.number(),
  easing: EasingCurveSchema.default("ease-out-cubic"),
});
export type Keyframe = z.infer<typeof KeyframeSchema>;

export const TimelineTrackSchema = z.object({
  layerId: z.string(),
  layerName: z.string(),
  inAnimation: LayerAnimationTypeSchema.default("cinematic-rise"),
  delaySec: z.number().min(0).default(0),
  durationSec: z.number().positive().default(0.65),
  easing: EasingCurveSchema.default("ease-out-cubic"),
  emphasis: EmphasisTypeSchema.default("none"),
  emphasisRepeat: z.enum(["once", "twice", "loop"]).default("once"),
  exitAnimation: z.enum(["none", "fade-out", "slide-down"]).default("none"),
  muted: z.boolean().default(false),
  solo: z.boolean().default(false),
  keyframes: z.array(KeyframeSchema).default([]),
});
export type TimelineTrack = z.infer<typeof TimelineTrackSchema>;

export const TimelineCompositionSchema = z.object({
  frameId: z.string(),
  durationSec: z.number().min(2).max(60).default(6),
  fps: z.union([
    z.literal(24),
    z.literal(25),
    z.literal(30),
    z.literal(50),
    z.literal(60),
  ]).default(30),
  choreographyPresetId: z.string().default("resort_silk"),
  kenBurnsMode: KenBurnsModeSchema.default("zoom-in"),
  kenBurnsSpeed: z.number().min(0.25).max(2).default(0.85),
  outroEnabled: z.boolean().default(true),
  outroDurationSec: z.number().min(1).max(10).default(2.5),
  outroTransition: OutroTransitionSchema.default("crossfade"),
  audioTrackUrl: z.string().optional(),
  audioVolume: z.number().min(0).max(1).default(0.8),
  audioFadeOutSec: z.number().min(0).max(5).default(1.0),
  tracks: z.array(TimelineTrackSchema).default([]),
});
export type TimelineComposition = z.infer<typeof TimelineCompositionSchema>;

export interface ChoreographyPreset {
  id: string;
  label: string;
  category: "resort" | "luxury" | "campaign" | "editorial" | "broadcast";
  defaultIn: LayerAnimationType;
  easing: EasingCurve;
  staggerSec: number;
  kenBurns: KenBurnsMode;
  emphasis: EmphasisType;
}

export const CHOREOGRAPHY_PRESETS: ChoreographyPreset[] = [
  {
    id: "resort_silk",
    label: "Ultra Sakin Resort (İpek Yükseliş)",
    category: "resort",
    defaultIn: "cinematic-rise",
    easing: "bezier-smooth",
    staggerSec: 0.14,
    kenBurns: "zoom-in",
    emphasis: "none",
  },
  {
    id: "luxury_lens",
    label: "Lüks Sinema Lensi (Odak Zoom)",
    category: "luxury",
    defaultIn: "lens-focus-zoom",
    easing: "expo-snap",
    staggerSec: 0.16,
    kenBurns: "cinematic-drift",
    emphasis: "shine-pulse",
  },
  {
    id: "editorial_curtain",
    label: "Dergi & Editorial (Temiz Perde)",
    category: "editorial",
    defaultIn: "curtain-left",
    easing: "ease-out-cubic",
    staggerSec: 0.12,
    kenBurns: "pan-right",
    emphasis: "none",
  },
  {
    id: "discount_spotlight",
    label: "İndirim & Fiyat Vurgulu",
    category: "campaign",
    defaultIn: "drop-squash",
    easing: "spring-overshoot",
    staggerSec: 0.1,
    kenBurns: "zoom-in",
    emphasis: "heartbeat-discount",
  },
  {
    id: "iris_reveal",
    label: "Perde & İris Sinema Açılışı",
    category: "luxury",
    defaultIn: "iris-reveal",
    easing: "expo-snap",
    staggerSec: 0.15,
    kenBurns: "zoom-out",
    emphasis: "glow-breathe",
  },
  {
    id: "broadcast_tv",
    label: "TV Reklam Paketi (Çarpıcı Giriş)",
    category: "broadcast",
    defaultIn: "scale-pop",
    easing: "spring-overshoot",
    staggerSec: 0.08,
    kenBurns: "pan-left",
    emphasis: "shine-pulse",
  },
  {
    id: "minimal_air",
    label: "Minimalist & Zarif (Hafif Süzülme)",
    category: "editorial",
    defaultIn: "fade-in",
    easing: "bezier-smooth",
    staggerSec: 0.18,
    kenBurns: "cinematic-drift",
    emphasis: "gentle-float",
  },
  {
    id: "smooth_fold",
    label: "Katlanan Zarif Kartlar",
    category: "resort",
    defaultIn: "smooth-fold",
    easing: "ease-out-cubic",
    staggerSec: 0.13,
    kenBurns: "zoom-in",
    emphasis: "none",
  },
];
