"use client";

import { useEffect } from "react";
import { Film, Pause, Play, Sparkles } from "lucide-react";
import {
  CHOREOGRAPHY_PRESETS,
  type KenBurnsMode,
  type OutroTransition,
} from "@figotomasyon/creative-schema";
import { useStudioStore } from "@/stores/studio-store";

export function TimelinePanel() {
  const {
    scene,
    activeFrameId,
    timelines,
    playheadSec,
    isPlaying,
    updateTimeline,
    setPlayheadSec,
    setIsPlaying,
    notify,
  } = useStudioStore();

  const frame = scene.frames.find((f) => f.id === activeFrameId) ?? scene.frames[0];
  const comp = frame ? timelines[frame.id] : undefined;
  const totalSec = (comp?.durationSec ?? 6) + (comp?.outroEnabled ? comp?.outroDurationSec ?? 2.5 : 0);

  useEffect(() => {
    if (!isPlaying) return;
    const id = window.setInterval(() => {
      const next = useStudioStore.getState().playheadSec + 0.05;
      setPlayheadSec(next >= totalSec ? 0 : Number(next.toFixed(2)));
    }, 50);
    return () => window.clearInterval(id);
  }, [isPlaying, totalSec, setPlayheadSec]);

  if (!frame) return null;

  const durationSec = comp?.durationSec ?? 6;
  const fps = comp?.fps ?? 30;
  const presetId = comp?.choreographyPresetId ?? "resort_silk";
  const kenBurns = comp?.kenBurnsMode ?? "zoom-in";
  const outroTransition = comp?.outroTransition ?? "crossfade";
  const outroEnabled = comp?.outroEnabled ?? true;

  function applyChoreography(id: string) {
    const preset = CHOREOGRAPHY_PRESETS.find((p) => p.id === id);
    if (!preset) return;
    const tracks = frame.layers.slice(0, 8).map((l, idx) => ({
      layerId: l.id,
      layerName: l.name,
      inAnimation: preset.defaultIn,
      delaySec: Number((0.1 + idx * preset.staggerSec).toFixed(2)),
      durationSec: 0.65,
      easing: preset.easing,
      emphasis: preset.emphasis,
      emphasisRepeat: "once" as const,
      exitAnimation: "none" as const,
      muted: false,
      solo: false,
      keyframes: [],
    }));
    updateTimeline(frame.id, {
      choreographyPresetId: id,
      kenBurnsMode: preset.kenBurns,
      tracks,
    });
    notify(`"${preset.label}" koreografisi uygulandı.`);
  }

  return (
    <div className="space-y-4 text-xs">
      {/* Transport Deck */}
      <section className="rounded-xl border p-3 space-y-3 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold flex items-center gap-1.5">
            <Film className="w-3.5 h-3.5 text-amber-400" />
            After Effects Timeline ({frame.name})
          </h3>
          <span className="font-mono text-[11px] text-amber-400">
            {playheadSec.toFixed(2)}s / {totalSec.toFixed(1)}s
          </span>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setIsPlaying(!isPlaying)}
            className="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-black font-bold flex items-center gap-1"
          >
            {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {isPlaying ? "Duraklat" : "Oynat"}
          </button>
          <input
            type="range"
            min={0}
            max={totalSec}
            step={0.05}
            value={playheadSec}
            onChange={(e) => setPlayheadSec(Number(e.target.value))}
            className="flex-1"
          />
        </div>
      </section>

      {/* Choreography & Motion Settings */}
      <section className="rounded-xl border p-3 space-y-2.5 studio-card">
        <h3 className="font-bold flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-fuchsia-400" />
          Koreografi &amp; Kamera Hareketi
        </h3>

        <label className="block space-y-1">
          <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
            Hazır Koreografi Preseti
          </span>
          <select
            value={presetId}
            onChange={(e) => applyChoreography(e.target.value)}
            className="w-full px-2.5 py-2 rounded-lg border bg-zinc-900/50 text-xs"
            style={{ borderColor: "var(--studio-border)" }}
          >
            {CHOREOGRAPHY_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </select>
        </label>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
              Ana Süre (sn)
            </span>
            <input
              type="number"
              min={2}
              max={30}
              value={durationSec}
              onChange={(e) =>
                updateTimeline(frame.id, { durationSec: Math.max(2, Number(e.target.value) || 6) })
              }
              className="w-full px-2 py-1.5 rounded-lg border bg-transparent font-mono"
              style={{ borderColor: "var(--studio-border)" }}
            />
          </label>
          <label className="space-y-1">
            <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
              FPS
            </span>
            <select
              value={fps}
              onChange={(e) =>
                updateTimeline(frame.id, {
                  fps: Number(e.target.value) as 24 | 25 | 30 | 50 | 60,
                })
              }
              className="w-full px-2 py-1.5 rounded-lg border bg-zinc-900/50 font-mono"
              style={{ borderColor: "var(--studio-border)" }}
            >
              <option value={24}>24 FPS</option>
              <option value={30}>30 FPS</option>
              <option value={60}>60 FPS</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
            Ken Burns Kamera Hareketi (FFmpeg zoompan)
          </span>
          <select
            value={kenBurns}
            onChange={(e) =>
              updateTimeline(frame.id, { kenBurnsMode: e.target.value as KenBurnsMode })
            }
            className="w-full px-2.5 py-1.5 rounded-lg border bg-zinc-900/50"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <option value="zoom-in">Sinematik Zoom-In</option>
            <option value="zoom-out">Sinematik Zoom-Out</option>
            <option value="pan-left">Yatay Pan (Sola)</option>
            <option value="pan-right">Yatay Pan (Sağa)</option>
            <option value="cinematic-drift">Yumuşak Süzülme (Drift)</option>
            <option value="none">Sabit Kamera</option>
          </select>
        </label>
      </section>

      {/* Packshot / -OUTRO Settings */}
      <section className="rounded-xl border p-3 space-y-2 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">-OUTRO Packshot Geçişi</h3>
          <input
            type="checkbox"
            checked={outroEnabled}
            onChange={(e) => updateTimeline(frame.id, { outroEnabled: e.target.checked })}
          />
        </div>
        <select
          value={outroTransition}
          disabled={!outroEnabled}
          onChange={(e) =>
            updateTimeline(frame.id, { outroTransition: e.target.value as OutroTransition })
          }
          className="w-full px-2.5 py-1.5 rounded-lg border bg-zinc-900/50 disabled:opacity-40"
          style={{ borderColor: "var(--studio-border)" }}
        >
          <option value="crossfade">Yumuşak Geçiş (FFmpeg xfade)</option>
          <option value="fade-black">Siyaha Kararma (fadeblack)</option>
          <option value="wipe-left">Perde Geçişi (wipeleft)</option>
          <option value="zoom-through">Yakınlaşarak Geçiş (zoomin)</option>
          <option value="cut">Keskin Kesme (Cut)</option>
        </select>
      </section>

      {/* Visual Multi-Track Bars */}
      <section className="rounded-xl border p-3 space-y-2 studio-card">
        <h3 className="font-bold">Katman Zaman Çubukları</h3>
        <div className="space-y-1.5">
          {frame.layers.slice(0, 7).map((l, idx) => {
            const track = comp?.tracks.find((t) => t.layerId === l.id);
            const delayPct = Math.min(70, ((track?.delaySec ?? idx * 0.14) / durationSec) * 100);
            const widthPct = Math.max(18, 100 - delayPct);
            return (
              <div key={l.id} className="space-y-0.5">
                <div className="flex justify-between text-[10px]">
                  <span className="truncate max-w-[160px]">{l.name}</span>
                  <span className="font-mono text-zinc-400">
                    {track?.inAnimation ?? "cinematic-rise"}
                  </span>
                </div>
                <div className="h-2.5 rounded-full bg-white/10 overflow-hidden relative">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-blue-500 to-fuchsia-500 absolute"
                    style={{ left: `${delayPct}%`, width: `${widthPct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
}
