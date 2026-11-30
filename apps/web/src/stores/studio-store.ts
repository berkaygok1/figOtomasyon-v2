"use client";

import { create } from "zustand";
import type {
  DatasetRow,
  DatasetSource,
  ExportNamingPattern,
  LayerNode,
  MultiImageMode,
  QaReport,
  RenderEngineMode,
  RenderJobProgress,
  RenderOutputFormat,
  SceneDocument,
  StudioSkin,
  TimelineComposition,
} from "@figotomasyon/creative-schema";
import { DEMO_DATASET, DEMO_SCENE, DEMO_TIMELINES } from "@/lib/demo-campaign";
import { runPreFlightQa } from "@/lib/qa-engine";

export type StudioStation = "figma" | "data" | "editor" | "timeline" | "export";

export interface EngineHealthState {
  loaded: boolean;
  bffProxy: boolean;
  figmaServerToken: boolean;
  llmProvider: string;
  aiVisionOnline: boolean;
  aiVisionConfigured: boolean;
  renderFarmOnline: boolean;
  renderFarmConfigured: boolean;
  teamSyncFirebase: boolean;
}

interface StudioState {
  skin: StudioSkin;
  darkMode: boolean;
  activeStation: StudioStation;
  commandPaletteOpen: boolean;

  scene: SceneDocument;
  pastScenes: SceneDocument[];
  futureScenes: SceneDocument[];

  dataset: DatasetSource;
  selectedFrameIds: string[];
  activeFrameId: string;
  activeRowId: string;
  selectedLayerId: string | null;

  stageZoom: number;
  stagePage: number;
  pageSize: number;
  lightboxTarget: { frameId: string; rowId: string } | null;

  timelines: Record<string, TimelineComposition>;
  playheadSec: number;
  isPlaying: boolean;

  qaReport: QaReport | null;

  exportFormat: RenderOutputFormat;
  exportScale: 1 | 2 | 3;
  exportQuality: number;
  namingPattern: ExportNamingPattern;
  engineMode: RenderEngineMode;
  webhookUrl: string;
  activeJob: RenderJobProgress | null;

  health: EngineHealthState;
  toastMessage: string | null;

  // Actions
  setSkin: (skin: StudioSkin) => void;
  toggleDarkMode: () => void;
  setActiveStation: (station: StudioStation) => void;
  setCommandPaletteOpen: (open: boolean) => void;
  notify: (msg: string) => void;

  loadScene: (scene: SceneDocument) => void;
  toggleFrameSelection: (frameId: string) => void;
  setActiveFrameId: (frameId: string) => void;
  setActiveRowId: (rowId: string) => void;
  setSelectedLayerId: (layerId: string | null) => void;

  updateLayer: (frameId: string, layerId: string, patch: Partial<LayerNode>) => void;
  addLayer: (frameId: string, layer: LayerNode) => void;
  deleteLayer: (frameId: string, layerId: string) => void;
  undoScene: () => void;
  redoScene: () => void;

  setDataset: (dataset: DatasetSource) => void;
  updateRowCell: (rowId: string, column: string, value: string) => void;
  toggleRowEnabled: (rowId: string) => void;
  setMultiImageMode: (mode: MultiImageMode) => void;
  replaceInDataset: (column: string, findText: string, replaceText: string) => number;

  setStageZoom: (zoom: number) => void;
  setStagePage: (page: number) => void;
  setLightboxTarget: (target: { frameId: string; rowId: string } | null) => void;

  updateTimeline: (frameId: string, patch: Partial<TimelineComposition>) => void;
  setPlayheadSec: (sec: number) => void;
  setIsPlaying: (playing: boolean) => void;

  runQaScan: () => QaReport;
  autoFixQa: () => number;

  setExportConfig: (patch: {
    exportFormat?: RenderOutputFormat;
    exportScale?: 1 | 2 | 3;
    exportQuality?: number;
    namingPattern?: ExportNamingPattern;
    engineMode?: RenderEngineMode;
    webhookUrl?: string;
  }) => void;
  setActiveJob: (job: RenderJobProgress | null) => void;
  fetchHealth: () => Promise<void>;
}

const DEFAULT_HEALTH: EngineHealthState = {
  loaded: false,
  bffProxy: true,
  figmaServerToken: false,
  llmProvider: "fallback",
  aiVisionOnline: false,
  aiVisionConfigured: false,
  renderFarmOnline: false,
  renderFarmConfigured: false,
  teamSyncFirebase: true,
};

function updateLayersRecursive(
  layers: LayerNode[],
  layerId: string,
  patch: Partial<LayerNode>,
): LayerNode[] {
  return layers.map((l) => {
    if (l.id === layerId) {
      return {
        ...l,
        ...patch,
        textStyle: patch.textStyle ? { ...(l.textStyle ?? {}), ...patch.textStyle } : l.textStyle,
        fill: patch.fill ? { ...(l.fill ?? {}), ...patch.fill } : l.fill,
        effects: patch.effects ? { ...(l.effects ?? {}), ...patch.effects } : l.effects,
      };
    }
    if (l.children?.length) {
      return { ...l, children: updateLayersRecursive(l.children, layerId, patch) };
    }
    return l;
  });
}

function removeLayerRecursive(layers: LayerNode[], layerId: string): LayerNode[] {
  return layers
    .filter((l) => l.id !== layerId)
    .map((l) =>
      l.children?.length ? { ...l, children: removeLayerRecursive(l.children, layerId) } : l,
    );
}

export const useStudioStore = create<StudioState>((set, get) => ({
  skin: "obsidian",
  darkMode: true,
  activeStation: "figma",
  commandPaletteOpen: false,

  scene: DEMO_SCENE,
  pastScenes: [],
  futureScenes: [],

  dataset: DEMO_DATASET,
  selectedFrameIds: DEMO_SCENE.frames.filter((f) => !f.isOutro).map((f) => f.id),
  activeFrameId: DEMO_SCENE.frames[0]?.id ?? "",
  activeRowId: DEMO_DATASET.rows[0]?.id ?? "",
  selectedLayerId: DEMO_SCENE.frames[0]?.layers[4]?.id ?? null,

  stageZoom: 0.24,
  stagePage: 1,
  pageSize: 24,
  lightboxTarget: null,

  timelines: DEMO_TIMELINES,
  playheadSec: 0,
  isPlaying: false,

  qaReport: null,

  exportFormat: "jpg",
  exportScale: 2,
  exportQuality: 92,
  namingPattern: "{olcu}/{otel}",
  engineMode: "auto",
  webhookUrl: "",
  activeJob: null,

  health: DEFAULT_HEALTH,
  toastMessage: null,

  setSkin: (skin) => {
    if (typeof document !== "undefined") {
      document.documentElement.setAttribute("data-studio-skin", skin);
    }
    set({ skin });
  },

  toggleDarkMode: () => {
    const next = !get().darkMode;
    if (typeof document !== "undefined") {
      document.documentElement.classList.toggle("dark", next);
    }
    set({ darkMode: next });
  },

  setActiveStation: (activeStation) => set({ activeStation }),
  setCommandPaletteOpen: (commandPaletteOpen) => set({ commandPaletteOpen }),

  notify: (toastMessage) => {
    set({ toastMessage });
    setTimeout(() => {
      if (get().toastMessage === toastMessage) {
        set({ toastMessage: null });
      }
    }, 3600);
  },

  loadScene: (scene) => {
    const mainFrames = scene.frames.filter((f) => !f.isOutro);
    const firstFrame = mainFrames[0] ?? scene.frames[0];
    set({
      scene,
      pastScenes: [],
      futureScenes: [],
      selectedFrameIds: mainFrames.map((f) => f.id),
      activeFrameId: firstFrame?.id ?? "",
      selectedLayerId: firstFrame?.layers[0]?.id ?? null,
      stagePage: 1,
      qaReport: null,
    });
  },

  toggleFrameSelection: (frameId) => {
    const current = get().selectedFrameIds;
    const exists = current.includes(frameId);
    const next = exists
      ? current.length > 1
        ? current.filter((id) => id !== frameId)
        : current
      : [...current, frameId];
    set({ selectedFrameIds: next, stagePage: 1 });
  },

  setActiveFrameId: (activeFrameId) => {
    const frame = get().scene.frames.find((f) => f.id === activeFrameId);
    set({
      activeFrameId,
      selectedLayerId: frame?.layers[0]?.id ?? null,
    });
  },

  setActiveRowId: (activeRowId) => set({ activeRowId }),
  setSelectedLayerId: (selectedLayerId) => set({ selectedLayerId }),

  updateLayer: (frameId, layerId, patch) => {
    const prev = get().scene;
    const next: SceneDocument = {
      ...prev,
      frames: prev.frames.map((f) =>
        f.id === frameId ? { ...f, layers: updateLayersRecursive(f.layers, layerId, patch) } : f,
      ),
    };
    set({
      scene: next,
      pastScenes: [...get().pastScenes.slice(-24), prev],
      futureScenes: [],
    });
  },

  addLayer: (frameId, layer) => {
    const prev = get().scene;
    const next: SceneDocument = {
      ...prev,
      frames: prev.frames.map((f) =>
        f.id === frameId ? { ...f, layers: [...f.layers, layer] } : f,
      ),
    };
    set({
      scene: next,
      selectedLayerId: layer.id,
      pastScenes: [...get().pastScenes.slice(-24), prev],
      futureScenes: [],
    });
  },

  deleteLayer: (frameId, layerId) => {
    const prev = get().scene;
    const next: SceneDocument = {
      ...prev,
      frames: prev.frames.map((f) =>
        f.id === frameId ? { ...f, layers: removeLayerRecursive(f.layers, layerId) } : f,
      ),
    };
    set({
      scene: next,
      selectedLayerId: null,
      pastScenes: [...get().pastScenes.slice(-24), prev],
      futureScenes: [],
    });
  },

  undoScene: () => {
    const past = get().pastScenes;
    if (past.length === 0) return;
    const previous = past[past.length - 1];
    set({
      scene: previous,
      pastScenes: past.slice(0, -1),
      futureScenes: [get().scene, ...get().futureScenes.slice(0, 24)],
    });
  },

  redoScene: () => {
    const future = get().futureScenes;
    if (future.length === 0) return;
    const next = future[0];
    set({
      scene: next,
      pastScenes: [...get().pastScenes.slice(-24), get().scene],
      futureScenes: future.slice(1),
    });
  },

  setDataset: (dataset) =>
    set({
      dataset,
      activeRowId: dataset.rows[0]?.id ?? "",
      stagePage: 1,
      qaReport: null,
    }),

  updateRowCell: (rowId, column, value) => {
    const ds = get().dataset;
    const nextRows: DatasetRow[] = ds.rows.map((r) =>
      r.id === rowId ? { ...r, values: { ...r.values, [column]: value } } : r,
    );
    set({ dataset: { ...ds, rows: nextRows } });
  },

  toggleRowEnabled: (rowId) => {
    const ds = get().dataset;
    const nextRows = ds.rows.map((r) => (r.id === rowId ? { ...r, enabled: !r.enabled } : r));
    set({ dataset: { ...ds, rows: nextRows }, stagePage: 1 });
  },

  setMultiImageMode: (multiImageMode) => {
    set({ dataset: { ...get().dataset, multiImageMode }, stagePage: 1 });
  },

  replaceInDataset: (column, findText, replaceText) => {
    if (!findText) return 0;
    let count = 0;
    const ds = get().dataset;
    const nextRows = ds.rows.map((row) => {
      const nextValues = { ...row.values };
      const targetCols = column === "__ALL__" ? ds.columns : [column];
      for (const col of targetCols) {
        const cur = nextValues[col] ?? "";
        if (cur.includes(findText)) {
          nextValues[col] = cur.split(findText).join(replaceText);
          count += 1;
        }
      }
      return { ...row, values: nextValues };
    });
    set({ dataset: { ...ds, rows: nextRows } });
    return count;
  },

  setStageZoom: (stageZoom) => set({ stageZoom: Math.max(0.12, Math.min(0.85, stageZoom)) }),
  setStagePage: (stagePage) => set({ stagePage: Math.max(1, stagePage) }),
  setLightboxTarget: (lightboxTarget) => set({ lightboxTarget }),

  updateTimeline: (frameId, patch) => {
    const cur = get().timelines[frameId] ?? {
      frameId,
      durationSec: 6,
      fps: 30 as const,
      choreographyPresetId: "resort_silk",
      kenBurnsMode: "zoom-in" as const,
      kenBurnsSpeed: 0.85,
      outroEnabled: true,
      outroDurationSec: 2.5,
      outroTransition: "crossfade" as const,
      audioVolume: 0.8,
      audioFadeOutSec: 1.0,
      tracks: [],
    };
    set({
      timelines: {
        ...get().timelines,
        [frameId]: { ...cur, ...patch },
      },
    });
  },

  setPlayheadSec: (playheadSec) => set({ playheadSec }),
  setIsPlaying: (isPlaying) => set({ isPlaying }),

  runQaScan: () => {
    const state = get();
    const report = runPreFlightQa({
      scene: state.scene,
      selectedFrameIds: state.selectedFrameIds,
      rows: state.dataset.rows,
      format: state.exportFormat,
      timelines: state.timelines,
    });
    set({ qaReport: report });
    return report;
  },

  autoFixQa: () => {
    const report = get().qaReport ?? get().runQaScan();
    let fixed = 0;
    const prev = get().scene;
    let nextScene = prev;

    for (const issue of report.issues) {
      if (issue.code === "TEXT_OVERFLOW_RISK" && issue.frameId && issue.layerId) {
        nextScene = {
          ...nextScene,
          frames: nextScene.frames.map((f) => {
            if (f.id !== issue.frameId) return f;
            return {
              ...f,
              layers: f.layers.map((l) => {
                if (l.id !== issue.layerId || !l.textStyle) return l;
                fixed += 1;
                return {
                  ...l,
                  textStyle: {
                    ...l.textStyle,
                    fontSize: Math.max(16, Math.round(l.textStyle.fontSize * 0.88)),
                  },
                };
              }),
            };
          }),
        };
      }
    }

    if (fixed > 0) {
      set({ scene: nextScene, pastScenes: [...get().pastScenes.slice(-24), prev] });
      get().runQaScan();
    }
    return fixed;
  },

  setExportConfig: (patch) => set((state) => ({ ...state, ...patch })),
  setActiveJob: (activeJob) => set({ activeJob }),

  fetchHealth: async () => {
    try {
      const res = await fetch("/api/health", { cache: "no-store" });
      if (!res.ok) return;
      const data = (await res.json()) as {
        engines?: {
          bffProxy?: boolean;
          figmaServerToken?: boolean;
          llmProvider?: string;
          aiVisionPython?: { configured?: boolean; online?: boolean };
          renderFarmFfmpeg?: { configured?: boolean; online?: boolean };
          teamSyncFirebase?: boolean;
        };
      };
      set({
        health: {
          loaded: true,
          bffProxy: Boolean(data.engines?.bffProxy),
          figmaServerToken: Boolean(data.engines?.figmaServerToken),
          llmProvider: data.engines?.llmProvider || "fallback",
          aiVisionConfigured: Boolean(data.engines?.aiVisionPython?.configured),
          aiVisionOnline: Boolean(data.engines?.aiVisionPython?.online),
          renderFarmConfigured: Boolean(data.engines?.renderFarmFfmpeg?.configured),
          renderFarmOnline: Boolean(data.engines?.renderFarmFfmpeg?.online),
          teamSyncFirebase: Boolean(data.engines?.teamSyncFirebase),
        },
      });
    } catch {
      // keep defaults
    }
  },
}));
