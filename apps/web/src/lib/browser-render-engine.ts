import type { DatasetRow, LayerNode, SceneFrame } from "@figotomasyon/creative-schema";

function resolveRowVal(row: DatasetRow, key?: string): string | undefined {
  if (!key) return undefined;
  if (key in row.values) return row.values[key];
  const lower = key.toLowerCase();
  const matched = Object.keys(row.values).find((k) => k.toLowerCase() === lower);
  return matched ? row.values[matched] : undefined;
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    // Route external URLs through our zero-CORS Vercel BFF proxy!
    const safeSrc = url.startsWith("http")
      ? `/api/proxy/image?url=${encodeURIComponent(url)}`
      : url;
    img.src = safeSrc;
  });
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const test = current ? `${current} ${word}` : word;
    if (ctx.measureText(test).width > maxWidth && current) {
      lines.push(current);
      current = word;
    } else {
      current = test;
    }
  }
  if (current) lines.push(current);
  return lines;
}

async function drawLayer(
  ctx: CanvasRenderingContext2D,
  layer: LayerNode,
  row: DatasetRow,
  overrideImageUrl?: string,
) {
  if (!layer.visible) return;
  if (layer.bindingKind === "visible_toggle" || layer.bindingKind === "top_visible_toggle") {
    const v = (resolveRowVal(row, layer.bindingKey) ?? "").trim().toLowerCase();
    if (v === "0" || v === "false" || v === "hayır" || v === "yok") return;
  }

  ctx.save();
  ctx.globalAlpha = layer.opacity;

  if (layer.rotation) {
    const cx = layer.x + layer.width / 2;
    const cy = layer.y + layer.height / 2;
    ctx.translate(cx, cy);
    ctx.rotate((layer.rotation * Math.PI) / 180);
    ctx.translate(-cx, -cy);
  }

  drawRoundedRect(ctx, layer.x, layer.y, layer.width, layer.height, layer.borderRadius);

  if (layer.bindingKind === "editable_image" || layer.type === "IMAGE") {
    const src = overrideImageUrl || resolveRowVal(row, layer.bindingKey) || layer.fill?.imageUrl;
    if (src) {
      const img = await loadCorsImage(src);
      if (img) {
        ctx.save();
        ctx.clip();
        const scale = Math.max(layer.width / img.width, layer.height / img.height);
        const dw = img.width * scale;
        const dh = img.height * scale;
        const dx = layer.x + (layer.width - dw) / 2;
        const dy = layer.y + (layer.height - dh) / 2;
        ctx.drawImage(img, dx, dy, dw, dh);
        ctx.restore();
      }
    }
  } else if (layer.fill?.type === "solid" && layer.fill.color) {
    ctx.fillStyle = layer.fill.color;
    ctx.fill();
  } else if (layer.fill?.type === "linear-gradient") {
    const grad = ctx.createLinearGradient(layer.x, layer.y, layer.x, layer.y + layer.height);
    if (layer.type === "SCRIM") {
      grad.addColorStop(0, "rgba(6,10,20,0)");
      grad.addColorStop(0.55, "rgba(6,10,20,0.72)");
      grad.addColorStop(1, "rgba(6,10,20,0.96)");
    } else {
      grad.addColorStop(0, "#E5252A");
      grad.addColorStop(1, "#FF2A54");
    }
    ctx.fillStyle = grad;
    ctx.fill();
  }

  if (layer.strokeWidth > 0 && layer.strokeColor) {
    ctx.strokeStyle = layer.strokeColor;
    ctx.lineWidth = layer.strokeWidth;
    ctx.stroke();
  }

  if (layer.type === "TEXT" || layer.type === "BADGE") {
    const rawText =
      layer.bindingKind === "editable_text"
        ? resolveRowVal(row, layer.bindingKey) ?? layer.text ?? ""
        : layer.text ?? "";
    const ts = layer.textStyle;
    const text =
      ts?.textTransform === "uppercase"
        ? rawText.toUpperCase()
        : ts?.textTransform === "lowercase"
          ? rawText.toLowerCase()
          : rawText;

    if (text) {
      const fontSize = ts?.fontSize ?? 28;
      const fontWeight = ts?.fontWeight ?? 700;
      const fontFamily = ts?.fontFamily || "Plus Jakarta Sans";
      ctx.font = `${fontWeight} ${fontSize}px "${fontFamily}", system-ui, sans-serif`;
      ctx.fillStyle = ts?.color ?? "#FFFFFF";
      ctx.textBaseline = "middle";

      const pad = layer.type === "BADGE" ? 16 : 0;
      const lines = wrapTextLines(ctx, text, Math.max(20, layer.width - pad * 2));
      const lineHeightPx = fontSize * (ts?.lineHeight ?? 1.15);
      const totalH = lines.length * lineHeightPx;
      const startY = layer.y + (layer.height - totalH) / 2 + lineHeightPx / 2;

      const align = ts?.textAlign ?? "left";
      ctx.textAlign = align;
      const anchorX =
        align === "center"
          ? layer.x + layer.width / 2
          : align === "right"
            ? layer.x + layer.width - pad
            : layer.x + pad;

      lines.forEach((line, i) => {
        ctx.fillText(line, anchorX, startY + i * lineHeightPx);
      });
    }
  }

  ctx.restore();
}

/**
 * Pure Canvas 2D renderer (replaces brittle DOM html-to-image!)
 * Uses our zero-CORS /api/proxy/image BFF so images never taint the canvas.
 */
export async function renderFrameToBlobBrowser(params: {
  frame: SceneFrame;
  row: DatasetRow;
  format: "jpg" | "png";
  scale: number;
  quality?: number;
  overrideImageUrl?: string;
}): Promise<Blob> {
  const { frame, row, format, scale, quality = 0.92, overrideImageUrl } = params;
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(frame.width * scale);
  canvas.height = Math.round(frame.height * scale);

  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas 2D context unavailable");

  ctx.scale(scale, scale);
  ctx.fillStyle = frame.backgroundColor || "#0F172A";
  ctx.fillRect(0, 0, frame.width, frame.height);

  const sorted = [...frame.layers].sort((a, b) => a.zIndex - b.zIndex);
  for (const layer of sorted) {
    await drawLayer(ctx, layer, row, overrideImageUrl);
  }

  const mime = format === "png" ? "image/png" : "image/jpeg";
  return new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Canvas toBlob returned null"));
      },
      mime,
      format === "jpg" ? quality : undefined,
    );
  });
}
