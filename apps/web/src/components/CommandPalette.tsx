"use client";

import { useEffect, useState } from "react";
import { Search, X } from "lucide-react";
import { useStudioStore } from "@/stores/studio-store";

export function CommandPalette() {
  const {
    commandPaletteOpen,
    setCommandPaletteOpen,
    setActiveStation,
    setSkin,
    toggleDarkMode,
    runQaScan,
    notify,
  } = useStudioStore();
  const [query, setQuery] = useState("");

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setCommandPaletteOpen(!commandPaletteOpen);
      } else if (e.key === "Escape" && commandPaletteOpen) {
        setCommandPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [commandPaletteOpen, setCommandPaletteOpen]);

  if (!commandPaletteOpen) return null;

  const actions = [
    { label: "Figma Şablon & Katman Stüdyosu", run: () => setActiveStation("figma") },
    { label: "Veri, CSV & Google Sheets Motoru", run: () => setActiveStation("data") },
    { label: "Mini-Figma Etkileşimli Tuval Editörü", run: () => setActiveStation("editor") },
    { label: "After Effects Multi-Track Timeline", run: () => setActiveStation("timeline") },
    { label: "QA Denetimi & Toplu FFmpeg Export", run: () => setActiveStation("export") },
    {
      label: "Pre-Flight QA Taramasını Çalıştır",
      run: () => {
        const rep = runQaScan();
        setActiveStation("export");
        notify(`QA tamamlandı: %${rep.score} (${rep.errorCount} hata, ${rep.warningCount} uyarı)`);
      },
    },
    { label: "Tema: ETSTUR Crimson Titanium", run: () => setSkin("crimson") },
    { label: "Tema: Obsidian Pro", run: () => setSkin("obsidian") },
    { label: "Tema: Midnight Aurora", run: () => setSkin("aurora") },
    { label: "Koyu / Açık Arayüz Modunu Değiştir", run: () => toggleDarkMode() },
  ].filter((a) => a.label.toLowerCase().includes(query.toLowerCase()));

  return (
    <div
      className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-start justify-center pt-24 px-4"
      onClick={() => setCommandPaletteOpen(false)}
    >
      <div
        className="w-full max-w-lg rounded-2xl border shadow-2xl overflow-hidden bg-zinc-950 border-white/15 text-zinc-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-2 px-4 py-3 border-b border-white/10">
          <Search className="w-4 h-4 text-zinc-400" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Bir istasyon, tema veya işlem arayın..."
            className="flex-1 bg-transparent text-sm outline-none placeholder:text-zinc-500"
          />
          <button
            type="button"
            onClick={() => setCommandPaletteOpen(false)}
            className="p-1 text-zinc-400 hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        <div className="max-h-72 overflow-y-auto p-2 space-y-1">
          {actions.map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={() => {
                item.run();
                setCommandPaletteOpen(false);
                setQuery("");
              }}
              className="w-full text-left px-3 py-2 rounded-lg text-xs font-medium hover:bg-blue-600/25 hover:text-blue-200 transition"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
