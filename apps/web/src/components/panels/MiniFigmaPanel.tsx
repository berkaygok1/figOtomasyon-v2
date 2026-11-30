"use client";

import { useState } from "react";
import {
  Crop,
  Plus,
  QrCode,
  Redo2,
  Scissors,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";
import type { LayerNode } from "@figotomasyon/creative-schema";
import { useStudioStore } from "@/stores/studio-store";

export function MiniFigmaPanel() {
  const {
    scene,
    activeFrameId,
    selectedLayerId,
    pastScenes,
    futureScenes,
    setSelectedLayerId,
    updateLayer,
    addLayer,
    deleteLayer,
    undoScene,
    redoScene,
    notify,
  } = useStudioStore();

  const [visionBusy, setVisionBusy] = useState(false);

  const frame = scene.frames.find((f) => f.id === activeFrameId) ?? scene.frames[0];
  const layer = frame?.layers.find((l) => l.id === selectedLayerId) ?? frame?.layers[0];

  function createQuickLayer(kind: "BADGE" | "TEXT" | "QR" | "SCRIM") {
    if (!frame) return;
    const id = `custom_${kind.toLowerCase()}_${Date.now().toString(36)}`;
    const maxZ = frame.layers.reduce((m, l) => Math.max(m, l.zIndex), 0) + 1;

    const base: LayerNode = {
      id,
      name:
        kind === "BADGE"
          ? "Kampanya Rozeti"
          : kind === "QR"
            ? "QR Kod"
            : kind === "SCRIM"
              ? "Alt Karartma"
              : "Yeni Metin",
      type: kind,
      x: 80,
      y: Math.round(frame.height * 0.25),
      width: kind === "QR" ? 180 : kind === "SCRIM" ? frame.width : 360,
      height: kind === "QR" ? 180 : kind === "SCRIM" ? 420 : 80,
      rotation: 0,
      opacity: 1,
      visible: true,
      locked: false,
      borderRadius: kind === "BADGE" ? 999 : kind === "QR" ? 16 : 0,
      strokeWidth: 0,
      strokeStyle: "solid",
      bindingKind: "none",
      text: kind === "BADGE" ? "SON FIRSAT" : kind === "TEXT" ? "Yeni Başlık" : undefined,
      qrPayload: kind === "QR" ? "https://www.etstur.com/erken-rezervasyon" : undefined,
      fill:
        kind === "BADGE"
          ? { type: "solid", color: "#E5252A", scaleMode: "cover", opacity: 1 }
          : kind === "SCRIM"
            ? {
                type: "linear-gradient",
                gradientCss: "linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,0.85) 100%)",
                scaleMode: "cover",
                opacity: 1,
              }
            : undefined,
      textStyle:
        kind === "BADGE" || kind === "TEXT"
          ? {
              fontFamily: "Plus Jakarta Sans",
              fontSize: 34,
              fontWeight: 800,
              color: "#FFFFFF",
              textAlign: "center",
              textTransform: kind === "BADGE" ? "uppercase" : "none",
              strikethrough: false,
            }
          : undefined,
      zIndex: maxZ,
    };
    addLayer(frame.id, base);
    notify(`${base.name} tuvale eklendi.`);
  }

  async function runPythonVision(action: "remove-bg" | "smart-crop") {
    if (!frame || !layer) return;
    const imgUrl = layer.fill?.imageUrl;
    if (!imgUrl) {
      notify("Bu katmanda işlenecek görsel URL bulunamadı.");
      return;
    }
    setVisionBusy(true);
    try {
      const res = await fetch("/api/ai/vision", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          payload:
            action === "smart-crop"
              ? { imageUrl: imgUrl, targetWidth: frame.width, targetHeight: frame.height, boostWater: true }
              : { imageUrl: imgUrl },
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        dataUrl?: string;
        objectPositionCss?: string;
        waterDetectedRatio?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        notify(data.error || "Python AI Vision servisi yanıt vermedi.");
        return;
      }
      if (action === "remove-bg" && data.dataUrl) {
        updateLayer(frame.id, layer.id, {
          fill: {
            type: "image",
            imageUrl: data.dataUrl,
            scaleMode: layer.fill?.scaleMode ?? "cover",
            opacity: layer.fill?.opacity ?? 1,
          },
        });
        notify("Python rembg ile arka plan stüdyo kalitesinde silindi.");
      } else if (action === "smart-crop") {
        notify(
          `Akıllı Havuz/Kadraj noktası bulundu: ${data.objectPositionCss} (Su oranı: %${Math.round((data.waterDetectedRatio ?? 0) * 100)})`,
        );
      }
    } catch {
      notify("Python AI Vision bağlantısı kurulamadı.");
    } finally {
      setVisionBusy(false);
    }
  }

  if (!frame) return null;

  return (
    <div className="space-y-4 text-xs">
      {/* Toolbar: Undo/Redo + Quick Create */}
      <section className="rounded-xl border p-3 space-y-2.5 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Mini-Figma Oluşturma</h3>
          <div className="flex items-center gap-1">
            <button
              type="button"
              disabled={pastScenes.length === 0}
              onClick={undoScene}
              title="Geri Al (Undo)"
              className="p-1.5 rounded-md border disabled:opacity-35"
              style={{ borderColor: "var(--studio-border)" }}
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              disabled={futureScenes.length === 0}
              onClick={redoScene}
              title="İleri Al (Redo)"
              className="p-1.5 rounded-md border disabled:opacity-35"
              style={{ borderColor: "var(--studio-border)" }}
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => createQuickLayer("TEXT")}
            className="py-1.5 px-2 rounded-lg border hover:border-blue-500/60 flex items-center justify-center gap-1"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <Type className="w-3.5 h-3.5" /> + Metin
          </button>
          <button
            type="button"
            onClick={() => createQuickLayer("BADGE")}
            className="py-1.5 px-2 rounded-lg border hover:border-rose-500/60 flex items-center justify-center gap-1"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <Plus className="w-3.5 h-3.5" /> + Rozet
          </button>
          <button
            type="button"
            onClick={() => createQuickLayer("QR")}
            className="py-1.5 px-2 rounded-lg border hover:border-emerald-500/60 flex items-center justify-center gap-1"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <QrCode className="w-3.5 h-3.5" /> + QR Kod
          </button>
          <button
            type="button"
            onClick={() => createQuickLayer("SCRIM")}
            className="py-1.5 px-2 rounded-lg border hover:border-amber-500/60 flex items-center justify-center gap-1"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <Plus className="w-3.5 h-3.5" /> + Karartma
          </button>
        </div>
      </section>

      {/* Layer Selector */}
      <section className="rounded-xl border p-3 space-y-2 studio-card">
        <h3 className="font-bold">Katman Ağacı ({frame.name})</h3>
        <div className="space-y-1 max-h-36 overflow-y-auto pr-1">
          {frame.layers.map((l) => (
            <button
              key={l.id}
              type="button"
              onClick={() => setSelectedLayerId(l.id)}
              className={`w-full text-left px-2 py-1.5 rounded-lg border text-[11px] flex items-center justify-between ${
                layer?.id === l.id ? "border-blue-500 bg-blue-500/15 text-blue-300" : ""
              }`}
              style={{ borderColor: layer?.id === l.id ? undefined : "var(--studio-border)" }}
            >
              <span className="truncate font-medium">{l.name}</span>
              <span className="font-mono text-[10px] opacity-65">{l.type}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Selected Layer Inspector */}
      {layer && (
        <section className="rounded-xl border p-3 space-y-3 studio-card">
          <div className="flex items-center justify-between">
            <h3 className="font-bold truncate">{layer.name}</h3>
            <button
              type="button"
              onClick={() => deleteLayer(frame.id, layer.id)}
              title="Katmanı Sil"
              className="p-1 rounded text-rose-400 hover:bg-rose-500/15"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ["X", "x"],
                ["Y", "y"],
                ["Genişlik", "width"],
                ["Yükseklik", "height"],
                ["Açı (°)", "rotation"],
                ["Köşe (px)", "borderRadius"],
              ] as const
            ).map(([label, prop]) => (
              <label key={prop} className="space-y-1">
                <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
                  {label}
                </span>
                <input
                  type="number"
                  value={layer[prop]}
                  onChange={(e) =>
                    updateLayer(frame.id, layer.id, {
                      [prop]: Number(e.target.value) || 0,
                    } as Partial<LayerNode>)
                  }
                  className="w-full px-2 py-1 rounded border bg-transparent font-mono text-[11px]"
                  style={{ borderColor: "var(--studio-border)" }}
                />
              </label>
            ))}
          </div>

          <label className="block space-y-1">
            <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
              Opaklık ({Math.round(layer.opacity * 100)}%)
            </span>
            <input
              type="range"
              min={0}
              max={1}
              step={0.05}
              value={layer.opacity}
              onChange={(e) =>
                updateLayer(frame.id, layer.id, { opacity: Number(e.target.value) })
              }
              className="w-full"
            />
          </label>

          {(layer.type === "TEXT" || layer.type === "BADGE") && layer.textStyle && (
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--studio-border)" }}>
              <label className="block space-y-1">
                <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
                  Metin İçeriği
                </span>
                <input
                  value={layer.text ?? ""}
                  onChange={(e) => updateLayer(frame.id, layer.id, { text: e.target.value })}
                  className="w-full px-2 py-1.5 rounded border bg-transparent text-xs"
                  style={{ borderColor: "var(--studio-border)" }}
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
                    Punto (px)
                  </span>
                  <input
                    type="number"
                    value={layer.textStyle.fontSize}
                    onChange={(e) => {
                      if (!layer.textStyle) return;
                      updateLayer(frame.id, layer.id, {
                        textStyle: {
                          ...layer.textStyle,
                          fontSize: Math.max(10, Number(e.target.value) || 24),
                        },
                      });
                    }}
                    className="w-full px-2 py-1 rounded border bg-transparent font-mono text-[11px]"
                    style={{ borderColor: "var(--studio-border)" }}
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
                    Metin Rengi
                  </span>
                  <input
                    type="color"
                    value={layer.textStyle.color.startsWith("#") ? layer.textStyle.color : "#ffffff"}
                    onChange={(e) => {
                      if (!layer.textStyle) return;
                      updateLayer(frame.id, layer.id, {
                        textStyle: { ...layer.textStyle, color: e.target.value },
                      });
                    }}
                    className="w-full h-7 rounded border bg-transparent cursor-pointer"
                    style={{ borderColor: "var(--studio-border)" }}
                  />
                </label>
              </div>
            </div>
          )}

          {layer.type === "IMAGE" && (
            <div className="space-y-2 pt-2 border-t" style={{ borderColor: "var(--studio-border)" }}>
              <div className="text-[10px] font-bold text-cyan-400">
                Python AI Vision (rembg / OpenCV)
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  disabled={visionBusy}
                  onClick={() => void runPythonVision("remove-bg")}
                  className="py-1.5 px-2 rounded-lg bg-cyan-600/20 text-cyan-300 border border-cyan-500/35 hover:bg-cyan-600/30 flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <Scissors className="w-3.5 h-3.5" />
                  Arka Plan Sil
                </button>
                <button
                  type="button"
                  disabled={visionBusy}
                  onClick={() => void runPythonVision("smart-crop")}
                  className="py-1.5 px-2 rounded-lg bg-blue-600/20 text-blue-300 border border-blue-500/35 hover:bg-blue-600/30 flex items-center justify-center gap-1 disabled:opacity-50"
                >
                  <Crop className="w-3.5 h-3.5" />
                  Havuz Kadrajı
                </button>
              </div>
            </div>
          )}
        </section>
      )}
    </div>
  );
}
