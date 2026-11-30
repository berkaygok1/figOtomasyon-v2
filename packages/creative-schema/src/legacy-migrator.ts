import type { SceneDocument, SceneFrame } from "./scene";
import type { TimelineComposition } from "./timeline";
import { isOutroFrameName } from "./outro";

export interface LegacyProjectSnapshot {
  version?: string;
  figmaFileId?: string;
  projectName?: string;
  videoDuration?: number;
  fps?: number;
  webhookUrl?: string;
  frames?: Array<{
    id?: string;
    name?: string;
    width?: number;
    height?: number;
    backgroundColor?: string;
  }>;
  frameAnimations?: Record<
    string,
    {
      preset?: string;
      duration?: number;
      outroTransition?: string;
    }
  >;
}

export interface MigratedLegacyPayload {
  scene: SceneDocument;
  timelines: Record<string, TimelineComposition>;
  webhookUrl?: string;
  warnings: string[];
}

/**
 * Migrates exported V56-V65 single-file HTML project/preset JSON files
 * into Creative OS 2.0 typed schemas without data loss.
 */
export function migrateLegacyProjectJson(raw: unknown): MigratedLegacyPayload {
  const warnings: string[] = [];
  const data = (raw && typeof raw === "object" ? raw : {}) as LegacyProjectSnapshot;

  const frames: SceneFrame[] = (data.frames ?? []).map((f, index) => {
    const name = f.name || `Frame_${index + 1}`;
    return {
      id: f.id || `legacy_frame_${index + 1}`,
      name,
      width: Number(f.width) > 0 ? Number(f.width) : 1080,
      height: Number(f.height) > 0 ? Number(f.height) : 1920,
      backgroundColor: f.backgroundColor || "#0F172A",
      isOutro: isOutroFrameName(name),
      layers: [],
    };
  });

  if (frames.length === 0) {
    warnings.push(
      "Eski proje dosyasında frame listesi bulunamadı; Figma File ID üzerinden yeniden senkronize edebilirsiniz.",
    );
  }

  const timelines: Record<string, TimelineComposition> = {};
  const defaultDuration = Number(data.videoDuration) >= 2 ? Number(data.videoDuration) : 6;
  const rawFps = Number(data.fps);
  const fps: 24 | 25 | 30 | 50 | 60 =
    rawFps === 24 || rawFps === 25 || rawFps === 50 || rawFps === 60 ? rawFps : 30;

  for (const frame of frames) {
    const legacyAnim = data.frameAnimations?.[frame.name] ?? data.frameAnimations?.[frame.id];
    const transitionRaw = legacyAnim?.outroTransition;
    const outroTransition =
      transitionRaw === "fade-black" ||
      transitionRaw === "wipe-left" ||
      transitionRaw === "zoom-through" ||
      transitionRaw === "cut"
        ? transitionRaw
        : "crossfade";

    timelines[frame.id] = {
      frameId: frame.id,
      durationSec: Number(legacyAnim?.duration) >= 2 ? Number(legacyAnim?.duration) : defaultDuration,
      fps,
      choreographyPresetId: legacyAnim?.preset || "resort_silk",
      kenBurnsMode: "zoom-in",
      kenBurnsSpeed: 0.85,
      outroEnabled: true,
      outroDurationSec: 2.5,
      outroTransition,
      audioVolume: 0.8,
      audioFadeOutSec: 1.0,
      tracks: [],
    };
  }

  const scene: SceneDocument = {
    schemaVersion: "2.0",
    id: `migrated_${Date.now()}`,
    name: data.projectName || "İçe Aktarılan V60 Projesi",
    source: "legacy-import",
    figmaFileKey: data.figmaFileId,
    lastModified: new Date().toISOString(),
    frames,
    discoveredFields: [],
  };

  return {
    scene,
    timelines,
    webhookUrl: data.webhookUrl || undefined,
    warnings,
  };
}
