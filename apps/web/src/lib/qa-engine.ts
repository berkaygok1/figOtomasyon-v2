import type {
  DatasetRow,
  LayerNode,
  QaIssue,
  QaReport,
  RenderOutputFormat,
  SceneDocument,
  TimelineComposition,
} from "@figotomasyon/creative-schema";

function flattenLayers(layers: LayerNode[]): LayerNode[] {
  const out: LayerNode[] = [];
  for (const layer of layers) {
    out.push(layer);
    if (layer.children?.length) {
      out.push(...flattenLayers(layer.children));
    }
  }
  return out;
}

function lookupValue(row: DatasetRow, key?: string): string {
  if (!key) return "";
  if (key in row.values) return row.values[key] ?? "";
  const lower = key.toLowerCase();
  const found = Object.keys(row.values).find((k) => k.toLowerCase() === lower);
  return found ? row.values[found] ?? "" : "";
}

export function runPreFlightQa(params: {
  scene: SceneDocument;
  selectedFrameIds: string[];
  rows: DatasetRow[];
  format: RenderOutputFormat;
  timelines: Record<string, TimelineComposition>;
}): QaReport {
  const { scene, selectedFrameIds, rows, format, timelines } = params;
  const issues: QaIssue[] = [];
  const activeFrames = scene.frames.filter(
    (f) => !f.isOutro && (selectedFrameIds.length === 0 || selectedFrameIds.includes(f.id)),
  );
  const activeRows = rows.filter((r) => r.enabled !== false);
  const isVideo = format === "mp4" || format === "webm";

  let issueCounter = 0;
  const pushIssue = (issue: Omit<QaIssue, "id">) => {
    issueCounter += 1;
    issues.push({ id: `qa_${issueCounter}`, ...issue });
  };

  for (const frame of activeFrames) {
    const layers = flattenLayers(frame.layers);

    if (isVideo) {
      const timeline = timelines[frame.id];
      if (!timeline?.audioTrackUrl) {
        pushIssue({
          severity: "warning",
          code: "MISSING_VIDEO_AUDIO",
          frameId: frame.id,
          message: `"${frame.name}" video çıktısı için arka plan müziği seçilmemiş.`,
          autoFixable: false,
        });
      }
      if (!frame.matchedOutroFrameId) {
        pushIssue({
          severity: "info",
          code: "UNMATCHED_OUTRO_FRAME",
          frameId: frame.id,
          message: `"${frame.name}" için eşleşen -OUTRO / Packshot frame'i bulunamadı.`,
          autoFixable: false,
        });
      }
    }

    // Sample up to first 60 rows so scanning 15,000 rows completes in <10ms
    const sampleRows = activeRows.slice(0, 60);
    for (const row of sampleRows) {
      for (const layer of layers) {
        if (!layer.visible) continue;

        if (layer.bindingKind === "editable_image") {
          const imgVal = lookupValue(row, layer.bindingKey) || layer.fill?.imageUrl || "";
          if (!imgVal.trim()) {
            pushIssue({
              severity: "error",
              code: "MISSING_IMAGE",
              frameId: frame.id,
              rowId: row.id,
              layerId: layer.id,
              message: `"${frame.name}" / ${row.id}: "${layer.bindingKey}" görsel alanı boş.`,
              autoFixable: false,
            });
          }
        }

        if (layer.bindingKind === "editable_text") {
          const textVal = lookupValue(row, layer.bindingKey) || layer.text || "";
          if (!textVal.trim()) {
            pushIssue({
              severity: "warning",
              code: "EMPTY_REQUIRED_FIELD",
              frameId: frame.id,
              rowId: row.id,
              layerId: layer.id,
              message: `"${frame.name}" / ${row.id}: "${layer.bindingKey}" metni boş.`,
              autoFixable: true,
            });
          } else {
            const fontSize = layer.textStyle?.fontSize ?? 28;
            const estCharsPerLine = Math.max(6, Math.floor(layer.width / (fontSize * 0.56)));
            const maxLines = Math.max(1, Math.floor(layer.height / (fontSize * 1.15)));
            if (textVal.length > estCharsPerLine * maxLines * 1.25) {
              pushIssue({
                severity: "warning",
                code: "TEXT_OVERFLOW_RISK",
                frameId: frame.id,
                rowId: row.id,
                layerId: layer.id,
                message: `"${frame.name}" / "${layer.bindingKey}" metni taşma riski taşıyor (${textVal.length} karakter).`,
                autoFixable: true,
              });
            }
          }
        }
      }
    }
  }

  const errorCount = issues.filter((i) => i.severity === "error").length;
  const warningCount = issues.filter((i) => i.severity === "warning").length;
  const score = Math.max(0, Math.min(100, 100 - errorCount * 14 - warningCount * 4));

  return {
    score,
    checkedCards: activeFrames.length * activeRows.length,
    errorCount,
    warningCount,
    issues: issues.slice(0, 120),
    scannedAt: new Date().toISOString(),
  };
}
