"use client";

import { useState } from "react";
import { FileSpreadsheet, RefreshCw, Replace, Upload } from "lucide-react";
import type { MultiImageMode } from "@figotomasyon/creative-schema";
import { useStudioStore } from "@/stores/studio-store";
import { parseCsvText } from "@/lib/csv-parser";

export function DataPanel() {
  const {
    dataset,
    scene,
    selectedFrameIds,
    setDataset,
    updateRowCell,
    toggleRowEnabled,
    setMultiImageMode,
    replaceInDataset,
    notify,
  } = useStudioStore();

  const [sheetUrl, setSheetUrl] = useState(dataset.sheetUrl || "");
  const [syncing, setSyncing] = useState(false);
  const [findText, setFindText] = useState("");
  const [replaceText, setReplaceText] = useState("");

  async function handleSheetsSync() {
    if (!sheetUrl.trim()) {
      notify("Lütfen bir Google Sheets bağlantısı girin.");
      return;
    }
    setSyncing(true);
    try {
      const res = await fetch("/api/sheets/sync", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sheetUrl }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        columns?: string[];
        rows?: typeof dataset.rows;
        syncedAt?: string;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.rows || !data.columns) {
        notify(data.error || "Google Sheets okunamadı.");
        return;
      }
      setDataset({
        ...dataset,
        type: "google-sheets",
        name: "Google Sheets Canlı Veri",
        sheetUrl,
        lastSyncedAt: data.syncedAt,
        columns: data.columns,
        rows: data.rows,
      });
      notify(`Google Sheets senkronize edildi: ${data.rows.length} satır yüklendi.`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Sheets bağlantı hatası.");
    } finally {
      setSyncing(false);
    }
  }

  async function handleCsvUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    const parsed = parseCsvText(text);
    if (parsed.rows.length === 0) {
      notify("CSV dosyasında geçerli satır bulunamadı.");
      return;
    }
    setDataset({
      ...dataset,
      type: "csv",
      name: file.name,
      columns: parsed.columns,
      rows: parsed.rows,
      lastSyncedAt: new Date().toISOString(),
    });
    notify(`${file.name} yüklendi: ${parsed.rows.length} otel satırı.`);
  }

  const enabledCount = dataset.rows.filter((r) => r.enabled).length;
  const activeFramesCount = scene.frames.filter((f) => selectedFrameIds.includes(f.id)).length;
  const estimatedCards =
    dataset.multiImageMode === "explode_cards"
      ? dataset.rows
          .filter((r) => r.enabled)
          .reduce(
            (sum, r) =>
              sum + Math.max(1, Math.min(dataset.maxExtraImages, r.extraImages.length)) * activeFramesCount,
            0,
          )
      : enabledCount * activeFramesCount;

  return (
    <div className="space-y-4 text-xs">
      {/* Live Google Sheets + CSV */}
      <section className="rounded-xl border p-3 space-y-2.5 studio-card">
        <h3 className="font-bold flex items-center gap-1.5">
          <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-400" />
          Google Sheets (Sıfır CORS) &amp; CSV
        </h3>
        <input
          value={sheetUrl}
          onChange={(e) => setSheetUrl(e.target.value)}
          placeholder="https://docs.google.com/spreadsheets/d/..."
          className="w-full px-2.5 py-2 rounded-lg border bg-transparent outline-none focus:border-emerald-500 text-xs"
          style={{ borderColor: "var(--studio-border)" }}
        />
        <div className="flex gap-2">
          <button
            type="button"
            disabled={syncing}
            onClick={() => void handleSheetsSync()}
            className="flex-1 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-semibold flex items-center justify-center gap-1.5 disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? "animate-spin" : ""}`} />
            {syncing ? "Çekiliyor..." : "Sheets Senkronize Et"}
          </button>
          <label
            className="px-3 py-2 rounded-lg border cursor-pointer hover:border-blue-500/50 flex items-center gap-1.5"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>CSV</span>
            <input
              type="file"
              accept=".csv,text/csv"
              onChange={(e) => void handleCsvUpload(e)}
              className="hidden"
            />
          </label>
        </div>
      </section>

      {/* Multi-Image Matrix Calculator */}
      <section className="rounded-xl border p-3 space-y-2 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Çoklu Görsel Modu</h3>
          <span className="font-mono text-[11px] text-blue-400">
            ≈ {estimatedCards.toLocaleString("tr-TR")} Çıktı
          </span>
        </div>
        <select
          value={dataset.multiImageMode}
          onChange={(e) => setMultiImageMode(e.target.value as MultiImageMode)}
          className="w-full px-2.5 py-2 rounded-lg border bg-zinc-900/50 text-xs outline-none"
          style={{ borderColor: "var(--studio-border)" }}
        >
          <option value="single_card">Tek Kart Modu (1 Otel × Ölçüler)</option>
          <option value="explode_cards">Çoklu Görsel Patlat (Otel × Görseller × Ölçüler)</option>
          <option value="video_slideshow">Video Slayt Modu (Görsellerden Tek Video)</option>
        </select>
      </section>

      {/* Bulk Find & Replace */}
      <section className="rounded-xl border p-3 space-y-2 studio-card">
        <h3 className="font-bold flex items-center gap-1.5">
          <Replace className="w-3.5 h-3.5 text-amber-400" />
          Toplu Bul &amp; Değiştir
        </h3>
        <div className="grid grid-cols-2 gap-1.5">
          <input
            value={findText}
            onChange={(e) => setFindText(e.target.value)}
            placeholder="Bul (örn: 9 Taksit)"
            className="px-2 py-1.5 rounded-lg border bg-transparent text-[11px]"
            style={{ borderColor: "var(--studio-border)" }}
          />
          <input
            value={replaceText}
            onChange={(e) => setReplaceText(e.target.value)}
            placeholder="Değiştir (örn: 12 Taksit)"
            className="px-2 py-1.5 rounded-lg border bg-transparent text-[11px]"
            style={{ borderColor: "var(--studio-border)" }}
          />
        </div>
        <button
          type="button"
          onClick={() => {
            const count = replaceInDataset("__ALL__", findText, replaceText);
            notify(`${count} hücre topluca güncellendi.`);
          }}
          className="w-full py-1.5 rounded-lg border hover:border-amber-500/60 font-semibold text-[11px]"
          style={{ borderColor: "var(--studio-border)" }}
        >
          Tüm Satırlarda Değiştir
        </button>
      </section>

      {/* Quick Row Editor */}
      <section className="rounded-xl border p-3 space-y-2 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold">Aktif Satırlar ({enabledCount}/{dataset.rows.length})</h3>
        </div>
        <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
          {dataset.rows.slice(0, 50).map((row) => (
            <div
              key={row.id}
              className="p-2 rounded-lg border space-y-1.5"
              style={{ borderColor: "var(--studio-border)" }}
            >
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 font-semibold cursor-pointer truncate">
                  <input
                    type="checkbox"
                    checked={row.enabled}
                    onChange={() => toggleRowEnabled(row.id)}
                  />
                  <span className="truncate">
                    {row.values["Otel Adı"] || Object.values(row.values)[0] || row.id}
                  </span>
                </label>
                <span className="text-[10px] font-mono" style={{ color: "var(--studio-muted)" }}>
                  {row.values["Fiyat"] || ""}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1">
                {dataset.columns.slice(0, 4).map((col) => (
                  <input
                    key={col}
                    value={row.values[col] || ""}
                    onChange={(e) => updateRowCell(row.id, col, e.target.value)}
                    placeholder={col}
                    className="px-1.5 py-1 rounded border bg-transparent text-[10px]"
                    style={{ borderColor: "var(--studio-border)" }}
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
