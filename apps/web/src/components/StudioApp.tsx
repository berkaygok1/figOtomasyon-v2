"use client";

import { useEffect } from "react";
import {
  Database,
  Film,
  Layers,
  PenTool,
  Rocket,
} from "lucide-react";
import { useStudioStore, type StudioStation } from "@/stores/studio-store";
import { StudioHeader } from "@/components/StudioHeader";
import { VirtualStage } from "@/components/VirtualStage";
import { CommandPalette } from "@/components/CommandPalette";
import { FigmaPanel } from "@/components/panels/FigmaPanel";
import { DataPanel } from "@/components/panels/DataPanel";
import { MiniFigmaPanel } from "@/components/panels/MiniFigmaPanel";
import { TimelinePanel } from "@/components/panels/TimelinePanel";
import { ExportQaPanel } from "@/components/panels/ExportQaPanel";

const STATIONS: Array<{
  id: StudioStation;
  label: string;
  icon: typeof Layers;
}> = [
  { id: "figma", label: "Figma", icon: Layers },
  { id: "data", label: "Veri", icon: Database },
  { id: "editor", label: "Editör", icon: PenTool },
  { id: "timeline", label: "Video", icon: Film },
  { id: "export", label: "Üret", icon: Rocket },
];

export function StudioApp() {
  const { activeStation, toastMessage, setActiveStation, fetchHealth } = useStudioStore();

  useEffect(() => {
    void fetchHealth();
  }, [fetchHealth]);

  return (
    <div className="h-screen w-screen flex flex-col overflow-hidden">
      <StudioHeader />

      <div className="flex-1 flex min-h-0 overflow-hidden">
        {/* Left Activity Rail */}
        <nav
          className="w-16 shrink-0 border-r py-3 flex flex-col items-center gap-2 z-20"
          style={{
            backgroundColor: "var(--studio-rail)",
            borderColor: "var(--studio-border)",
          }}
        >
          {STATIONS.map((station) => {
            const Icon = station.icon;
            const active = activeStation === station.id;
            return (
              <button
                key={station.id}
                type="button"
                onClick={() => setActiveStation(station.id)}
                className={`w-12 py-2 rounded-xl flex flex-col items-center gap-1 text-[10px] font-bold transition ${
                  active
                    ? "bg-blue-600/20 text-blue-400 ring-1 ring-blue-500/40"
                    : "opacity-65 hover:opacity-100"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{station.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Contextual Inspector Drawer */}
        <aside
          className="w-80 lg:w-96 shrink-0 border-r overflow-y-auto p-3.5 studio-surface"
          style={{ borderColor: "var(--studio-border)" }}
        >
          {activeStation === "figma" && <FigmaPanel />}
          {activeStation === "data" && <DataPanel />}
          {activeStation === "editor" && <MiniFigmaPanel />}
          {activeStation === "timeline" && <TimelinePanel />}
          {activeStation === "export" && <ExportQaPanel />}
        </aside>

        {/* Center Hyper-Scale Virtual Stage */}
        <VirtualStage />
      </div>

      <CommandPalette />

      {/* Toast Notification */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 px-4 py-2.5 rounded-xl bg-zinc-950/95 border border-blue-500/40 text-zinc-100 text-xs font-medium shadow-2xl backdrop-blur-md max-w-md">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
