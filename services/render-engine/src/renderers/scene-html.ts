import type { DatasetRow, LayerNode, SceneFrame } from "@figotomasyon/creative-schema";

function escapeHtml(raw: string): string {
  return String(raw)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function resolveRowValue(row: DatasetRow, key?: string): string | undefined {
  if (!key) return undefined;
  if (key in row.values) return row.values[key];
  const lower = key.toLowerCase();
  const matched = Object.keys(row.values).find((k) => k.toLowerCase() === lower);
  return matched ? row.values[matched] : undefined;
}

function getShadowCss(preset?: string): string {
  switch (preset) {
    case "soft":
      return "0 10px 28px rgba(0,0,0,0.28)";
    case "strong":
      return "0 20px 50px rgba(0,0,0,0.55)";
    case "glow":
      return "0 0 28px rgba(59,130,246,0.65)";
    case "gold":
      return "0 0 28px rgba(245,158,11,0.55)";
    case "crimson":
      return "0 0 28px rgba(229,37,42,0.55)";
    default:
      return "none";
  }
}

function renderLayerHtml(layer: LayerNode, row: DatasetRow, overrideImageUrl?: string): string {
  if (!layer.visible) return "";

  if (layer.bindingKind === "visible_toggle" || layer.bindingKind === "top_visible_toggle") {
    const val = resolveRowValue(row, layer.bindingKey);
    if (val !== undefined) {
      const normalized = val.trim().toLowerCase();
      if (normalized === "" || normalized === "0" || normalized === "false" || normalized === "hayır" || normalized === "yok") {
        return "";
      }
    }
  }

  let fillCss = "transparent";
  let imageHtml = "";
  const fill = layer.fill;

  if (layer.bindingKind === "editable_image" || layer.type === "IMAGE") {
    const boundImg = overrideImageUrl || resolveRowValue(row, layer.bindingKey) || fill?.imageUrl;
    if (boundImg) {
      const fit = fill?.scaleMode ?? "cover";
      imageHtml = `<img src="${escapeHtml(boundImg)}" style="width:100%;height:100%;object-fit:${fit};display:block;" />`;
    }
  } else if (fill?.type === "solid" && fill.color) {
    fillCss = fill.color;
  } else if (fill?.type === "linear-gradient" && fill.gradientCss) {
    fillCss = fill.gradientCss;
  }

  let contentHtml = imageHtml;
  if (layer.type === "TEXT" || layer.type === "BADGE") {
    const boundText =
      layer.bindingKind === "editable_text"
        ? resolveRowValue(row, layer.bindingKey) ?? layer.text ?? ""
        : layer.text ?? "";
    const ts = layer.textStyle;
    const textStyleCss = [
      `font-family:'${escapeHtml(ts?.fontFamily || "Plus Jakarta Sans")}', sans-serif`,
      `font-size:${ts?.fontSize ?? 28}px`,
      `font-weight:${ts?.fontWeight ?? 700}`,
      `color:${ts?.color ?? "#FFFFFF"}`,
      `text-align:${ts?.textAlign ?? "left"}`,
      ts?.lineHeight ? `line-height:${ts.lineHeight}` : "line-height:1.18",
      ts?.letterSpacing ? `letter-spacing:${ts.letterSpacing}px` : "",
      ts?.textTransform && ts.textTransform !== "none" ? `text-transform:${ts.textTransform}` : "",
      ts?.strikethrough ? "text-decoration:line-through" : "",
    ]
      .filter(Boolean)
      .join(";");

    contentHtml = `<div style="width:100%;height:100%;display:flex;align-items:center;justify-content:${
      ts?.textAlign === "center" ? "center" : ts?.textAlign === "right" ? "flex-end" : "flex-start"
    };padding:${layer.type === "BADGE" ? "6px 14px" : "0"};box-sizing:border-box;${textStyleCss}">${escapeHtml(boundText)}</div>`;
  }

  const fx = layer.effects;
  const filters = [
    fx?.blurPx ? `blur(${fx.blurPx}px)` : "",
    fx && fx.brightness !== 1 ? `brightness(${fx.brightness})` : "",
    fx && fx.contrast !== 1 ? `contrast(${fx.contrast})` : "",
    fx && fx.saturate !== 1 ? `saturate(${fx.saturate})` : "",
    fx?.sepia ? `sepia(${fx.sepia})` : "",
  ]
    .filter(Boolean)
    .join(" ");

  const transforms = [
    layer.rotation ? `rotate(${layer.rotation}deg)` : "",
    fx?.flipX ? "scaleX(-1)" : "",
    fx?.flipY ? "scaleY(-1)" : "",
  ]
    .filter(Boolean)
    .join(" ");

  const borderCss =
    layer.strokeWidth > 0 && layer.strokeColor
      ? `border:${layer.strokeWidth}px ${layer.strokeStyle} ${layer.strokeColor};`
      : "";

  const childrenHtml = (layer.children ?? [])
    .map((child) => renderLayerHtml(child, row, overrideImageUrl))
    .join("\n");

  const boxStyle = [
    "position:absolute",
    `left:${layer.x}px`,
    `top:${layer.y}px`,
    `width:${layer.width}px`,
    `height:${layer.height}px`,
    `opacity:${layer.opacity}`,
    `z-index:${layer.zIndex}`,
    `border-radius:${layer.borderRadius}px`,
    `background:${fillCss}`,
    "overflow:hidden",
    "box-sizing:border-box",
    borderCss,
    fx?.shadowPreset && fx.shadowPreset !== "none" ? `box-shadow:${getShadowCss(fx.shadowPreset)}` : "",
    filters ? `filter:${filters}` : "",
    transforms ? `transform:${transforms}` : "",
  ]
    .filter(Boolean)
    .join(";");

  return `<div style="${boxStyle}">${contentHtml}${childrenHtml}</div>`;
}

export function compileFrameToHtml(
  frame: SceneFrame,
  row: DatasetRow,
  overrideImageUrl?: string,
): string {
  const layersHtml = frame.layers
    .map((layer) => renderLayerHtml(layer, row, overrideImageUrl))
    .join("\n");

  return `<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8" />
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Bebas+Neue&family=Inter:wght@400;600;700;800&family=Montserrat:wght@500;700;800;900&family=Outfit:wght@500;700;800&family=Playfair+Display:wght@600;700;800&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&family=Poppins:wght@500;600;700;800&display=swap" rel="stylesheet" />
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    html, body { width: ${frame.width}px; height: ${frame.height}px; overflow: hidden; background: ${escapeHtml(frame.backgroundColor)}; }
    #stage { position: relative; width: ${frame.width}px; height: ${frame.height}px; overflow: hidden; background: ${escapeHtml(frame.backgroundColor)}; }
  </style>
</head>
<body>
  <div id="stage">${layersHtml}</div>
</body>
</html>`;
}
