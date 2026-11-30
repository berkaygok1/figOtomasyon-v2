"use client";

import { useMemo, useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Download,
  Maximize2,
  SlidersHorizontal,
  X,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import type { DatasetRow, SceneFrame } from "@figotomasyon/creative-schema";
import { useStudioStore } from "@/stores/studio-store";
import { ArtboardRenderer } from "@/components/ArtboardRenderer";
import { renderFrameToBlobBrowser } from "@/lib/browser-render-engine";

interface VirtualCardItem {
  key: string;
  frame: SceneFrame;
  row: DatasetRow;
  overrideImageUrl?: string;
  label: string;
}

export function VirtualStage() {
  const {
    scene,
    dataset,
    selectedFrameIds,
    activeStation,
    activeFrameId,
    activeRowId,
    selectedLayerId,
    stageZoom,
    stagePage,
    pageSize,
    lightboxTarget,
    setStageZoom,
    setStagePage,
    setActiveFrameId,
    setActiveRowId,
    setSelectedLayerId,
    setActiveStation,
    setLightboxTarget,
    notify,
  } = useStudioStore();

  const [downloadingKey, setDownloadingKey] = useState<string | null>(null);

  const cards = useMemo<VirtualCardItem[]>(() => {
    const activeFrames = scene.frames.filter((f) => selectedFrameIds.includes(f.id));
    const enabledRows = dataset.rows.filter((r) => r.enabled !== false);
    const items: VirtualCardItem[] = [];

    for (const frame of activeFrames) {
      for (const row of enabledRows) {
        const hotelLabel =
          row.values["Otel Adı"] ||
          row.values["OTEL_ADI"] ||
          Object.values(row.values)[0] ||
          row.id;

        if (dataset.multiImageMode === "explode_cards" && row.extraImages.length > 0) {
          row.extraImages.slice(0, dataset.maxExtraImages).forEach((imgUrl, idx) => {
            items.push({
              key: `${frame.id}_${row.id}_img${idx}`,
              frame,
              row,
              overrideImageUrl: imgUrl,
              label: `${hotelLabel} (#${idx + 1})`,
            });
          });
        } else {
          items.push({
            key: `${frame.id}_${row.id}`,
            frame,
            row,
            label: hotelLabel,
          });
        }
      }
    }
    return items;
  }, [scene.frames, selectedFrameIds, dataset]);

  const totalPages = Math.max(1, Math.ceil(cards.length / pageSize));
  const safePage = Math.min(stagePage, totalPages);
  const pageCards = cards.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeFrame =
    scene.frames.find((f) => f.id === activeFrameId) ?? scene.frames[0];
  const activeRow =
    dataset.rows.find((r) => r.id === activeRowId) ?? dataset.rows[0];

  async function handleQuickDownload(card: VirtualCardItem) {
    setDownloadingKey(card.key);
    try {
      const blob = await renderFrameToBlobBrowser({
        frame: card.frame,
        row: card.row,
        format: "png",
        scale: 2,
        overrideImageUrl: card.overrideImageUrl,
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${card.label.replace(/[^a-zA-Z0-9_-]+/g, "_")}_${card.frame.name.replace(/[^a-zA-Z0-9_-]+/g, "_")}.png`;
      a.click();
      URL.revokeObjectURL(url);
      notify(`"${card.label}" 2x PNG olarak indirildi.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Görsel indirilemedi.");
    } finally {
      setDownloadingKey(null);
    }
  }

  // Interactive Mini-Figma Mode focuses on the active frame with clickable layers
  const isMiniFigma = activeStation === "editor" && activeFrame && activeRow;

  const lightboxCard = lightboxTarget
    ? cards.find(
        (c) => c.frame.id === lightboxTarget.frameId && c.row.id === lightboxTarget.rowId,
      )
    : null;

  return (
    <main className="flex-1 flex flex-col min-w-0 relative studio-stage-dots overflow-hidden">
      {/* Top Virtual Stage Bar */}
      <div
        className="h-11 shrink-0 border-b px-4 flex items-center justify-between text-xs z-10 backdrop-blur-md"
        style={{
          borderColor: "var(--studio-border)",
          backgroundColor: "var(--studio-card)",
        }}
      >
        <div className="flex items-center gap-3">
          <span className="font-bold">
            {isMiniFigma ? `Mini-Figma Editör — ${activeFrame.name}` : "Hyper-Scale Sanal Sahne"}
          </span>
          <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-blue-500/15 text-blue-400">
            {cards.length.toLocaleString("tr-TR")} Kart
          </span>
          {!isMiniFigma && totalPages > 1 && (
            <div className="flex items-center gap-1">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setStagePage(safePage - 1)}
                className="p-1 rounded border disabled:opacity-35"
                style={{ borderColor: "var(--studio-border)" }}
              >
                <ChevronLeft className="w-3.5 h-3.5" />
              </button>
              <span className="font-mono text-[11px] px-1">
                {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setStagePage(safePage + 1)}
                className="p-1 rounded border disabled:opacity-35"
                style={{ borderColor: "var(--studio-border)" }}
              >
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setStageZoom(stageZoom - 0.04)}
            className="p-1.5 rounded-md border hover:border-blue-500/50"
            style={{ borderColor: "var(--studio-border)" }}
            title="Uzaklaştır"
          >
            <ZoomOut className="w-3.5 h-3.5" />
          </button>
          <span className="w-12 text-center font-mono text-[11px]">
            {Math.round(stageZoom * 100)}%
          </span>
          <button
            type="button"
            onClick={() => setStageZoom(stageZoom + 0.04)}
            className="p-1.5 rounded-md border hover:border-blue-500/50"
            style={{ borderColor: "var(--studio-border)" }}
            title="Yakınlaştır"
          >
            <ZoomIn className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Stage Viewport */}
      <div className="flex-1 overflow-auto p-6">
        {isMiniFigma ? (
          <div className="min-h-full flex flex-col items-center justify-center gap-3">
            <div className="text-[11px] font-mono px-3 py-1 rounded-full border bg-blue-500/10 text-blue-400 border-blue-500/30">
              Düzenlemek istediğiniz katmana doğrudan tuval üzerinden tıklayın (#0D99FF)
            </div>
            <div className="rounded-xl shadow-2xl ring-1 ring-white/15 overflow-hidden">
              <ArtboardRenderer
                frame={activeFrame}
                row={activeRow}
                scale={Math.max(0.28, Math.min(0.45, stageZoom * 1.4))}
                interactive
                selectedLayerId={selectedLayerId}
                onSelectLayer={setSelectedLayerId}
              />
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap items-start gap-6">
            {pageCards.map((card) => (
              <div
                key={card.key}
                className="group rounded-xl border p-2.5 shadow-lg transition hover:border-blue-500/50"
                style={{
                  borderColor: "var(--studio-border)",
                  backgroundColor: "var(--studio-card)",
                }}
              >
                <div className="flex items-center justify-between gap-2 mb-2 text-[11px]">
                  <div className="min-w-0">
                    <div className="font-bold truncate max-w-[200px]">{card.label}</div>
                    <div className="font-mono text-[10px]" style={{ color: "var(--studio-muted)" }}>
                      {card.frame.name} • {card.frame.width}×{card.frame.height}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 opacity-80 group-hover:opacity-100">
                    <button
                      type="button"
                      title="Mini-Figma'da Düzenle"
                      onClick={() => {
                        setActiveFrameId(card.frame.id);
                        setActiveRowId(card.row.id);
                        setActiveStation("editor");
                      }}
                      className="p-1.5 rounded-md border hover:border-blue-500/50"
                      style={{ borderColor: "var(--studio-border)" }}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="1:1 Lightbox İncele"
                      onClick={() =>
                        setLightboxTarget({ frameId: card.frame.id, rowId: card.row.id })
                      }
                      className="p-1.5 rounded-md border hover:border-blue-500/50"
                      style={{ borderColor: "var(--studio-border)" }}
                    >
                      <Maximize2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      title="Hızlı 2x PNG İndir (Canvas Engine)"
                      disabled={downloadingKey === card.key}
                      onClick={() => void handleQuickDownload(card)}
                      className="p-1.5 rounded-md bg-blue-600 text-white hover:bg-blue-500 disabled:opacity-50"
                    >
                      <Download className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="rounded-lg overflow-hidden ring-1 ring-black/20">
                  <ArtboardRenderer
                    frame={card.frame}
                    row={card.row}
                    scale={stageZoom}
                    overrideImageUrl={card.overrideImageUrl}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 1:1 Lightbox Modal */}
      {lightboxCard && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-6"
          onClick={() => setLightboxTarget(null)}
        >
          <div
            className="relative max-h-[92vh] overflow-auto rounded-2xl border p-4 bg-zinc-950 border-white/15 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <h3 className="font-bold text-sm text-white">{lightboxCard.label}</h3>
                <p className="text-[11px] font-mono text-zinc-400">
                  {lightboxCard.frame.name} ({lightboxCard.frame.width}×{lightboxCard.frame.height})
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLightboxTarget(null)}
                className="p-1.5 rounded-lg bg-white/10 text-white hover:bg-white/20"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ArtboardRenderer
              frame={lightboxCard.frame}
              row={lightboxCard.row}
              scale={Math.min(0.48, 760 / Math.max(lightboxCard.frame.width, lightboxCard.frame.height))}
              overrideImageUrl={lightboxCard.overrideImageUrl}
            />
          </div>
        </div>
      )}
    </main>
  );
}
