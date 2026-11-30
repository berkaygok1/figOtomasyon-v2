"use client";

import { useState } from "react";
import {
  CheckSquare,
  DownloadCloud,
  FileUp,
  Film,
  Layers,
  Sparkles,
  Square,
} from "lucide-react";
import { migrateLegacyProjectJson, type SceneDocument } from "@figotomasyon/creative-schema";
import { useStudioStore } from "@/stores/studio-store";

export function FigmaPanel() {
  const {
    scene,
    selectedFrameIds,
    activeFrameId,
    activeRowId,
    dataset,
    health,
    loadScene,
    toggleFrameSelection,
    setActiveFrameId,
    setSelectedLayerId,
    setActiveStation,
    updateRowCell,
    notify,
  } = useStudioStore();

  const [figmaInput, setFigmaInput] = useState(scene.figmaFileKey || "");
  const [tempToken, setTempToken] = useState("");
  const [loading, setLoading] = useState(false);
  const [aiBusyKey, setAiBusyKey] = useState<string | null>(null);

  async function handleFetchFigma() {
    const clean = figmaInput.trim();
    if (!clean) {
      notify("Lütfen bir Figma File ID veya Figma linki girin.");
      return;
    }
    setLoading(true);
    try {
      const headers: Record<string, string> = {};
      if (tempToken.trim()) headers["x-figma-token"] = tempToken.trim();
      const res = await fetch(`/api/figma/file/${encodeURIComponent(clean)}`, { headers });
      const data = (await res.json()) as {
        ok?: boolean;
        scene?: SceneDocument;
        error?: string;
        stats?: { mainFrames: number; outroFrames: number };
      };
      if (!res.ok || !data.ok || !data.scene) {
        notify(data.error || "Figma dosyası yüklenemedi.");
        return;
      }
      loadScene(data.scene);
      notify(
        `Figma yüklendi: ${data.stats?.mainFrames ?? data.scene.frames.length} ana ölçü, ${data.stats?.outroFrames ?? 0} -OUTRO packshot.`,
      );
    } catch (err) {
      notify(err instanceof Error ? err.message : "Figma bağlantı hatası.");
    } finally {
      setLoading(false);
    }
  }

  async function handleLegacyJsonUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as unknown;
      const migrated = migrateLegacyProjectJson(parsed);
      loadScene(migrated.scene);
      notify(
        `V60–V65 projesi aktarıldı (${migrated.scene.frames.length} ölçü).${migrated.warnings.length ? " " + migrated.warnings[0] : ""}`,
      );
    } catch {
      notify("Geçerli bir V60–V65 proje JSON dosyası seçin.");
    }
  }

  async function handleAiCopy(fieldKey: string) {
    const activeRow = dataset.rows.find((r) => r.id === activeRowId) ?? dataset.rows[0];
    if (!activeRow) return;
    setAiBusyKey(fieldKey);
    try {
      const res = await fetch("/api/ai/copy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fieldName: fieldKey,
          currentText: activeRow.values[fieldKey] || "",
          hotelContext: activeRow.values["Otel Adı"] || activeRow.values["Bölge"] || "ETSTUR Resort",
          tone: "campaign",
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        provider?: string;
        suggestions?: string[];
      };
      const first = data.suggestions?.[0];
      if (first) {
        updateRowCell(activeRow.id, fieldKey, first);
        notify(`AI (${data.provider}) "${fieldKey}" alanını güncelledi.`);
      }
    } catch {
      notify("AI metin üretimi başarısız oldu.");
    } finally {
      setAiBusyKey(null);
    }
  }

  const activeFrame = scene.frames.find((f) => f.id === activeFrameId) ?? scene.frames[0];

  return (
    <div className="space-y-4 text-xs">
      {/* Figma Live Connector */}
      <section className="rounded-xl border p-3 space-y-2.5 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold flex items-center gap-1.5">
            <DownloadCloud className="w-3.5 h-3.5 text-blue-400" />
            Figma Canlı Bağlantı (BFF)
          </h3>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
              health.figmaServerToken
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-amber-500/15 text-amber-400"
            }`}
          >
            {health.figmaServerToken ? "SERVER TOKEN" : "MANUEL TOKEN"}
          </span>
        </div>

        <input
          value={figmaInput}
          onChange={(e) => setFigmaInput(e.target.value)}
          placeholder="Figma File ID veya https://figma.com/design/..."
          className="w-full px-2.5 py-2 rounded-lg border bg-transparent outline-none focus:border-blue-500 text-xs"
          style={{ borderColor: "var(--studio-border)" }}
        />

        {!health.figmaServerToken && (
          <input
            type="password"
            value={tempToken}
            onChange={(e) => setTempToken(e.target.value)}
            placeholder="Figma Personal Token (opsiyonel — Vercel ENV yoksa)"
            className="w-full px-2.5 py-1.5 rounded-lg border bg-transparent outline-none focus:border-blue-500 text-[11px]"
            style={{ borderColor: "var(--studio-border)" }}
          />
        )}

        <div className="flex gap-2">
          <button
            type="button"
            disabled={loading}
            onClick={() => void handleFetchFigma()}
            className="flex-1 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white font-semibold transition disabled:opacity-50"
          >
            {loading ? "Figma Çekiliyor..." : "Figma Tasarımını Çek"}
          </button>
          <label
            title="Eski V60–V65 HTML proje JSON dosyasını içe aktar"
            className="px-2.5 py-2 rounded-lg border cursor-pointer hover:border-blue-500/50 flex items-center gap-1"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <FileUp className="w-3.5 h-3.5" />
            <span>V60 JSON</span>
            <input
              type="file"
              accept=".json,application/json"
              onChange={(e) => void handleLegacyJsonUpload(e)}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Frames & -OUTRO Pairing */}
      <section className="rounded-xl border p-3 space-y-2 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-rose-400" />
            Ölçüler &amp; -OUTRO Eşleşmeleri ({scene.frames.length})
          </h3>
        </div>
        <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
          {scene.frames.map((frame) => {
            const checked = selectedFrameIds.includes(frame.id);
            return (
              <div
                key={frame.id}
                className={`flex items-center justify-between gap-2 p-2 rounded-lg border transition cursor-pointer ${
                  activeFrameId === frame.id ? "border-blue-500/60 bg-blue-500/10" : ""
                }`}
                style={{
                  borderColor: activeFrameId === frame.id ? undefined : "var(--studio-border)",
                }}
                onClick={() => setActiveFrameId(frame.id)}
              >
                <div className="flex items-center gap-2 min-w-0">
                  {!frame.isOutro && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleFrameSelection(frame.id);
                      }}
                      className="text-blue-400"
                    >
                      {checked ? <CheckSquare className="w-4 h-4" /> : <Square className="w-4 h-4" />}
                    </button>
                  )}
                  <div className="min-w-0">
                    <div className="font-semibold truncate">{frame.name}</div>
                    <div className="text-[10px] font-mono" style={{ color: "var(--studio-muted)" }}>
                      {frame.width}×{frame.height} • {frame.layers.length} katman
                    </div>
                  </div>
                </div>
                {frame.isOutro ? (
                  <span className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-rose-500/20 text-rose-400">
                    OUTRO
                  </span>
                ) : frame.matchedOutroFrameId ? (
                  <span
                    title="Otomatik eşleşen -OUTRO Packshot bulundu"
                    className="px-1.5 py-0.5 text-[10px] font-mono rounded bg-emerald-500/15 text-emerald-400 flex items-center gap-1"
                  >
                    <Film className="w-3 h-3" />
                    OUTRO
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      </section>

      {/* Active Frame Dynamic Variables + AI Copywriting */}
      {activeFrame && (
        <section className="rounded-xl border p-3 space-y-2 studio-card">
          <h3 className="font-bold">Katmanlar &amp; AI Reklam Metni</h3>
          <div className="space-y-1.5 max-h-64 overflow-y-auto pr-1">
            {activeFrame.layers.map((layer) => (
              <div
                key={layer.id}
                className="flex items-center justify-between gap-2 px-2 py-1.5 rounded-lg border text-[11px]"
                style={{ borderColor: "var(--studio-border)" }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setSelectedLayerId(layer.id);
                    setActiveStation("editor");
                  }}
                  className="text-left min-w-0 flex-1 hover:text-blue-400 transition"
                >
                  <div className="font-medium truncate">{layer.name}</div>
                  <div className="text-[10px] font-mono" style={{ color: "var(--studio-muted)" }}>
                    {layer.type}
                    {layer.bindingKey ? ` • {{${layer.bindingKey}}}` : ""}
                  </div>
                </button>
                {layer.bindingKind === "editable_text" && layer.bindingKey && (
                  <button
                    type="button"
                    disabled={aiBusyKey === layer.bindingKey}
                    onClick={() => {
                      if (layer.bindingKey) void handleAiCopy(layer.bindingKey);
                    }}
                    className="px-2 py-1 rounded-md bg-gradient-to-r from-violet-600 to-fuchsia-600 text-white text-[10px] font-bold flex items-center gap-1 hover:opacity-90 disabled:opacity-50"
                  >
                    <Sparkles className="w-3 h-3" />
                    {aiBusyKey === layer.bindingKey ? "..." : "AI Yaz"}
                  </button>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
