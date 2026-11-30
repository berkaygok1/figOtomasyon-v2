"use client";

import { useState } from "react";
import {
  CheckCircle2,
  Cloud,
  Download,
  Rocket,
  ShieldAlert,
  Webhook,
  Wrench,
} from "lucide-react";
import type {
  ExportNamingPattern,
  RenderJobProgress,
  RenderOutputFormat,
} from "@figotomasyon/creative-schema";
import { useStudioStore } from "@/stores/studio-store";
import { renderFrameToBlobBrowser } from "@/lib/browser-render-engine";

export function ExportQaPanel() {
  const {
    scene,
    dataset,
    selectedFrameIds,
    timelines,
    qaReport,
    exportFormat,
    exportScale,
    exportQuality,
    namingPattern,
    webhookUrl,
    activeJob,
    health,
    runQaScan,
    autoFixQa,
    setExportConfig,
    setActiveJob,
    notify,
  } = useStudioStore();

  const [running, setRunning] = useState(false);

  async function pollCloudJob(jobId: string) {
    for (let attempt = 0; attempt < 180; attempt++) {
      await new Promise((r) => setTimeout(r, 1500));
      const res = await fetch(`/api/jobs/render/${encodeURIComponent(jobId)}`, {
        cache: "no-store",
      });
      if (!res.ok) break;
      const data = (await res.json()) as { ok?: boolean; job?: RenderJobProgress };
      if (!data.job) break;
      setActiveJob(data.job);
      if (data.job.status === "completed" || data.job.status === "failed") {
        notify(
          data.job.status === "completed"
            ? `Bulut FFmpeg/Playwright üretimi tamamlandı (${data.job.completedItems} dosya)!`
            : `Render hatası: ${data.job.error || "Bilinmeyen hata"}`,
        );
        break;
      }
    }
  }

  async function handleStartRender() {
    const enabledRows = dataset.rows.filter((r) => r.enabled);
    if (enabledRows.length === 0 || selectedFrameIds.length === 0) {
      notify("En az 1 ölçü ve 1 aktif satır seçili olmalıdır.");
      return;
    }

    setRunning(true);
    try {
      const payload = {
        jobName: scene.name.slice(0, 48),
        scene,
        frameIds: selectedFrameIds,
        rows: enabledRows,
        multiImageMode: dataset.multiImageMode,
        format: exportFormat,
        scale: exportScale,
        quality: exportQuality,
        namingPattern,
        timelineByFrame: timelines,
        webhookUrl: webhookUrl.trim() || undefined,
      };

      const res = await fetch("/api/jobs/render", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        fallbackToBrowser?: boolean;
        job?: RenderJobProgress;
        error?: string;
      };

      // Tier 2: Cloud FFmpeg Render Farm accepted the job!
      if (res.ok && data.job && !data.fallbackToBrowser) {
        setActiveJob(data.job);
        notify("İş Bulut FFmpeg Render Farm kuyruğuna gönderildi!");
        await pollCloudJob(data.job.jobId);
        return;
      }

      // Tier 1 Fallback: Browser Turbo Canvas Engine (works 100% standalone on Vercel!)
      if (exportFormat === "mp4" || exportFormat === "webm") {
        notify(
          "Toplu MP4/WebM video üretimi için services/render-engine Docker servisini (RENDER_ENGINE_URL) bağlayın; şu an JPG/PNG modunda yerel Canvas ile anında üretim alabilirsiniz.",
        );
        return;
      }

      const activeFrames = scene.frames.filter((f) => selectedFrameIds.includes(f.id));
      const total = activeFrames.length * enabledRows.length;
      const now = new Date().toISOString();
      let done = 0;

      setActiveJob({
        jobId: `local_${Date.now().toString(36)}`,
        status: "rendering",
        engine: "browser-worker",
        totalItems: total,
        completedItems: 0,
        failedItems: 0,
        percent: 0,
        message: "Yerel Canvas 2D motoru ile yüksek çözünürlüklü görseller üretiliyor...",
        createdAt: now,
        updatedAt: now,
      });

      for (const frame of activeFrames) {
        for (const row of enabledRows) {
          const blob = await renderFrameToBlobBrowser({
            frame,
            row,
            format: exportFormat,
            scale: exportScale,
            quality: exportQuality / 100,
          });
          const hotel = (row.values["Otel Adı"] || row.id).replace(/[^a-zA-Z0-9_-]+/g, "_");
          const fName = frame.name.replace(/[^a-zA-Z0-9_-]+/g, "_");
          const url = URL.createObjectURL(blob);
          const a = document.createElement("a");
          a.href = url;
          a.download = `${hotel}_${fName}.${exportFormat}`;
          a.click();
          URL.revokeObjectURL(url);

          done += 1;
          setActiveJob({
            jobId: `local_${Date.now().toString(36)}`,
            status: done === total ? "completed" : "rendering",
            engine: "browser-worker",
            totalItems: total,
            completedItems: done,
            failedItems: 0,
            percent: Math.round((done / total) * 100),
            message: `${done}/${total} görsel indirildi.`,
            createdAt: now,
            updatedAt: new Date().toISOString(),
          });
        }
      }

      if (webhookUrl.trim()) {
        await fetch("/api/webhooks/dispatch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            url: webhookUrl.trim(),
            payload: { event: "render.browser.completed", total, format: exportFormat },
          }),
        });
      }

      notify(`${done} görsel başarıyla üretildi ve indirildi!`);
    } catch (err) {
      notify(err instanceof Error ? err.message : "Üretim sırasında hata oluştu.");
    } finally {
      setRunning(false);
    }
  }

  return (
    <div className="space-y-4 text-xs">
      {/* Pre-Flight QA */}
      <section className="rounded-xl border p-3 space-y-2.5 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold flex items-center gap-1.5">
            <ShieldAlert className="w-3.5 h-3.5 text-emerald-400" />
            Pre-Flight QA Denetimi
          </h3>
          {qaReport && (
            <span className="font-mono font-bold text-emerald-400">%{qaReport.score}</span>
          )}
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => {
              const rep = runQaScan();
              notify(`QA Tarandı: ${rep.checkedCards} kart, ${rep.issues.length} bulgu.`);
            }}
            className="flex-1 py-1.5 rounded-lg border hover:border-blue-500/60 font-semibold"
            style={{ borderColor: "var(--studio-border)" }}
          >
            Kartları Tara
          </button>
          <button
            type="button"
            onClick={() => {
              const fixed = autoFixQa();
              notify(fixed > 0 ? `${fixed} taşma riski otomatik düzeltildi!` : "Otomatik düzeltilecek sorun bulunmadı.");
            }}
            className="px-2.5 py-1.5 rounded-lg bg-emerald-600/20 text-emerald-300 border border-emerald-500/35 flex items-center gap-1"
          >
            <Wrench className="w-3 h-3" /> Auto-Fix
          </button>
        </div>

        {qaReport && qaReport.issues.length > 0 && (
          <div className="max-h-28 overflow-y-auto space-y-1 pt-1">
            {qaReport.issues.slice(0, 8).map((issue) => (
              <div
                key={issue.id}
                className={`p-1.5 rounded text-[10px] border ${
                  issue.severity === "error"
                    ? "bg-rose-500/10 border-rose-500/30 text-rose-300"
                    : "bg-amber-500/10 border-amber-500/30 text-amber-300"
                }`}
              >
                {issue.message}
              </div>
            ))}
          </div>
        )}
      </section>

      {/* Hybrid Render Config */}
      <section className="rounded-xl border p-3 space-y-2.5 studio-card">
        <div className="flex items-center justify-between">
          <h3 className="font-bold flex items-center gap-1.5">
            <Cloud className="w-3.5 h-3.5 text-blue-400" />
            Hibrit Üretim Motoru
          </h3>
          <span
            className={`text-[10px] font-mono px-1.5 py-0.5 rounded ${
              health.renderFarmOnline
                ? "bg-emerald-500/15 text-emerald-400"
                : "bg-blue-500/15 text-blue-400"
            }`}
          >
            {health.renderFarmOnline ? "CLOUD FFMPEG" : "BROWSER CANVAS"}
          </span>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <label className="space-y-1">
            <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
              Çıktı Formatı
            </span>
            <select
              value={exportFormat}
              onChange={(e) =>
                setExportConfig({ exportFormat: e.target.value as RenderOutputFormat })
              }
              className="w-full px-2 py-1.5 rounded-lg border bg-zinc-900/50"
              style={{ borderColor: "var(--studio-border)" }}
            >
              <option value="jpg">JPG (Hızlı)</option>
              <option value="png">PNG (Kayıpsız)</option>
              <option value="mp4">MP4 Video (FFmpeg)</option>
              <option value="webm">WebM Video (FFmpeg)</option>
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
              Ölçek (Retina)
            </span>
            <select
              value={exportScale}
              onChange={(e) =>
                setExportConfig({ exportScale: Number(e.target.value) as 1 | 2 | 3 })
              }
              className="w-full px-2 py-1.5 rounded-lg border bg-zinc-900/50 font-mono"
              style={{ borderColor: "var(--studio-border)" }}
            >
              <option value={1}>1x (Standart)</option>
              <option value={2}>2x (Retina Pro)</option>
              <option value={3}>3x (Ultra Print)</option>
            </select>
          </label>
        </div>

        <label className="block space-y-1">
          <span className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
            Dosya &amp; Klasör İsimlendirme
          </span>
          <select
            value={namingPattern}
            onChange={(e) =>
              setExportConfig({ namingPattern: e.target.value as ExportNamingPattern })
            }
            className="w-full px-2 py-1.5 rounded-lg border bg-zinc-900/50 font-mono text-[11px]"
            style={{ borderColor: "var(--studio-border)" }}
          >
            <option value="{olcu}/{otel}">{"{olcu}/{otel}"} (Ölçü Klasörlü)</option>
            <option value="{otel}/{olcu}">{"{otel}/{olcu}"} (Otel Klasörlü)</option>
            <option value="{otel}_{olcu}">{"{otel}_{olcu}"} (Düz Dosya)</option>
            <option value="{otel}_{olcu}_{tarih}">{"{otel}_{olcu}_{tarih}"}</option>
          </select>
        </label>

        <label className="block space-y-1">
          <span className="text-[10px] flex items-center gap-1" style={{ color: "var(--studio-muted)" }}>
            <Webhook className="w-3 h-3" /> Sunucu Webhook URL (Sıfır CORS)
          </span>
          <input
            value={webhookUrl}
            onChange={(e) => setExportConfig({ webhookUrl: e.target.value })}
            placeholder="https://api.etstur.com/creative-webhook"
            className="w-full px-2 py-1.5 rounded-lg border bg-transparent text-[11px]"
            style={{ borderColor: "var(--studio-border)" }}
          />
        </label>

        <button
          type="button"
          disabled={running}
          onClick={() => void handleStartRender()}
          className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#E5252A] to-rose-600 hover:opacity-95 text-white font-bold flex items-center justify-center gap-2 shadow-lg shadow-rose-600/25 disabled:opacity-50"
        >
          <Rocket className="w-4 h-4" />
          {running ? "Üretim Devam Ediyor..." : "Toplu Üretimi Başlat"}
        </button>
      </section>

      {/* Live Job Telemetry */}
      {activeJob && (
        <section className="rounded-xl border p-3 space-y-2 studio-card">
          <div className="flex items-center justify-between text-[11px]">
            <span className="font-bold flex items-center gap-1">
              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
              {activeJob.status.toUpperCase()} ({activeJob.percent}%)
            </span>
            <span className="font-mono text-[10px]">{activeJob.engine}</span>
          </div>
          <div className="h-2 rounded-full bg-white/10 overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-blue-500 to-emerald-400 transition-all"
              style={{ width: `${activeJob.percent}%` }}
            />
          </div>
          {activeJob.message && (
            <p className="text-[10px]" style={{ color: "var(--studio-muted)" }}>
              {activeJob.message}
            </p>
          )}
          {activeJob.status === "completed" && activeJob.engine === "cloud-farm" && (
            <a
              href={`/api/jobs/render/${encodeURIComponent(activeJob.jobId)}?download=1`}
              className="w-full py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold flex items-center justify-center gap-1.5"
            >
              <Download className="w-3.5 h-3.5" />
              ZIP Paketini İndir
            </a>
          )}
        </section>
      )}
    </div>
  );
}
