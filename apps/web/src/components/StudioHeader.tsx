"use client";

import {
  Command,
  Cpu,
  Moon,
  Palette,
  ShieldCheck,
  Sparkles,
  Sun,
  Video,
} from "lucide-react";
import type { StudioSkin } from "@figotomasyon/creative-schema";
import { useStudioStore } from "@/stores/studio-store";

const SKINS: Array<{ id: StudioSkin; label: string; dot: string }> = [
  { id: "obsidian", label: "Obsidian", dot: "#3B82F6" },
  { id: "crimson", label: "ETSTUR Crimson", dot: "#E5252A" },
  { id: "aurora", label: "Aurora", dot: "#06B6D4" },
  { id: "cinema", label: "Cinema", dot: "#F59E0B" },
  { id: "emerald", label: "Emerald", dot: "#10B981" },
  { id: "royal", label: "Royal", dot: "#8B5CF6" },
  { id: "editorial", label: "Editorial", dot: "#D97706" },
];

export function StudioHeader() {
  const {
    skin,
    darkMode,
    scene,
    health,
    qaReport,
    setSkin,
    toggleDarkMode,
    setCommandPaletteOpen,
    setActiveStation,
    runQaScan,
  } = useStudioStore();

  return (
    <header
      className="h-14 shrink-0 border-b px-3 py-2 flex items-center justify-between gap-3 z-30"
      style={{
        backgroundColor: "var(--studio-header)",
        borderColor: "var(--studio-border)",
      }}
    >
      {/* Left: Brand + Active Project */}
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-[#E5252A] flex items-center justify-center shadow-md shadow-rose-600/30 shrink-0">
          <span className="text-white font-black text-sm tracking-tight">E</span>
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="font-extrabold text-xs tracking-wide uppercase">
              ETSTUR <span className="text-[#E5252A]">Creative OS</span>
            </span>
            <span className="px-1.5 py-0.5 text-[10px] font-mono font-bold rounded bg-blue-500/15 text-blue-400 border border-blue-500/25">
              2.0 NEXT
            </span>
          </div>
          <p className="text-[11px] truncate" style={{ color: "var(--studio-muted)" }}>
            {scene.name}
          </p>
        </div>
      </div>

      {/* Center: Spotlight Cmd+K */}
      <button
        type="button"
        onClick={() => setCommandPaletteOpen(true)}
        className="hidden md:flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs transition hover:border-blue-500/50"
        style={{
          borderColor: "var(--studio-border)",
          backgroundColor: "var(--studio-stage)",
          color: "var(--studio-muted)",
        }}
      >
        <Command className="w-3.5 h-3.5" />
        <span>Komut Paleti, Tema, QA veya Export...</span>
        <kbd className="ml-4 px-1.5 py-0.5 text-[10px] font-mono rounded border border-current/20">
          ⌘K
        </kbd>
      </button>

      {/* Right: Multi-Engine Telemetry + QA + Skins */}
      <div className="flex items-center gap-2">
        <div className="hidden xl:flex items-center gap-1.5 text-[10px] font-mono">
          <span
            title="Vercel Server-Side BFF (Sıfır CORS Proxy)"
            className="px-2 py-1 rounded-md border flex items-center gap-1 bg-emerald-500/10 text-emerald-400 border-emerald-500/25"
          >
            <Cpu className="w-3 h-3" />
            BFF: ON
          </span>
          <span
            title="Python AI Vision (rembg / OpenCV)"
            className={`px-2 py-1 rounded-md border flex items-center gap-1 ${
              health.aiVisionOnline
                ? "bg-cyan-500/10 text-cyan-400 border-cyan-500/25"
                : "bg-zinc-500/10 text-zinc-400 border-zinc-500/25"
            }`}
          >
            <Sparkles className="w-3 h-3" />
            PyAI: {health.aiVisionOnline ? "ONLINE" : "READY"}
          </span>
          <span
            title="Docker FFmpeg + Playwright Render Farm"
            className={`px-2 py-1 rounded-md border flex items-center gap-1 ${
              health.renderFarmOnline
                ? "bg-amber-500/10 text-amber-400 border-amber-500/25"
                : "bg-zinc-500/10 text-zinc-400 border-zinc-500/25"
            }`}
          >
            <Video className="w-3 h-3" />
            FFmpeg: {health.renderFarmOnline ? "FARM" : "LOCAL"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => {
            runQaScan();
            setActiveStation("export");
          }}
          className="px-2.5 py-1.5 rounded-lg border text-xs font-semibold flex items-center gap-1.5 transition hover:opacity-90"
          style={{
            borderColor: "var(--studio-border)",
            backgroundColor: "var(--studio-card)",
          }}
        >
          <ShieldCheck
            className={`w-3.5 h-3.5 ${
              !qaReport
                ? "text-blue-400"
                : qaReport.score >= 85
                  ? "text-emerald-400"
                  : "text-amber-400"
            }`}
          />
          <span>QA {qaReport ? `${qaReport.score}%` : "Tara"}</span>
        </button>

        <div className="flex items-center gap-1 px-2 py-1 rounded-lg border" style={{ borderColor: "var(--studio-border)" }}>
          <Palette className="w-3.5 h-3.5 mr-0.5" style={{ color: "var(--studio-muted)" }} />
          {SKINS.map((s) => (
            <button
              key={s.id}
              type="button"
              title={s.label}
              onClick={() => setSkin(s.id)}
              className={`w-3.5 h-3.5 rounded-full transition-transform ${
                skin === s.id ? "scale-125 ring-2 ring-white/70" : "opacity-65 hover:opacity-100"
              }`}
              style={{ backgroundColor: s.dot }}
            />
          ))}
        </div>

        <button
          type="button"
          onClick={toggleDarkMode}
          title="Koyu / Açık Mod"
          className="p-1.5 rounded-lg border transition hover:border-blue-500/50"
          style={{ borderColor: "var(--studio-border)" }}
        >
          {darkMode ? <Sun className="w-4 h-4 text-amber-400" /> : <Moon className="w-4 h-4 text-slate-700" />}
        </button>
      </div>
    </header>
  );
}
