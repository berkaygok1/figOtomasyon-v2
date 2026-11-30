"use client";

import type { DatasetRow, LayerNode, SceneFrame } from "@figotomasyon/creative-schema";

interface ArtboardRendererProps {
  frame: SceneFrame;
  row: DatasetRow;
  scale: number;
  overrideImageUrl?: string;
  interactive?: boolean;
  selectedLayerId?: string | null;
  onSelectLayer?: (layerId: string) => void;
}

function resolveBinding(row: DatasetRow, key?: string): string | undefined {
  if (!key) return undefined;
  if (key in row.values) return row.values[key];
  const lower = key.toLowerCase();
  const matched = Object.keys(row.values).find((k) => k.toLowerCase() === lower);
  return matched ? row.values[matched] : undefined;
}

function getShadowStyle(preset?: string): string | undefined {
  switch (preset) {
    case "soft":
      return "0 10px 28px rgba(0,0,0,0.32)";
    case "strong":
      return "0 20px 50px rgba(0,0,0,0.58)";
    case "glow":
      return "0 0 28px rgba(59,130,246,0.65)";
    case "gold":
      return "0 0 28px rgba(245,158,11,0.55)";
    case "crimson":
      return "0 0 28px rgba(229,37,42,0.55)";
    default:
      return undefined;
  }
}

function LayerView({
  layer,
  row,
  overrideImageUrl,
  interactive,
  selectedLayerId,
  onSelectLayer,
}: {
  layer: LayerNode;
  row: DatasetRow;
  overrideImageUrl?: string;
  interactive?: boolean;
  selectedLayerId?: string | null;
  onSelectLayer?: (layerId: string) => void;
}) {
  if (!layer.visible) return null;

  if (layer.bindingKind === "visible_toggle" || layer.bindingKind === "top_visible_toggle") {
    const val = (resolveBinding(row, layer.bindingKey) ?? "").trim().toLowerCase();
    if (val === "0" || val === "false" || val === "hayır" || val === "yok") {
      return null;
    }
  }

  const isSelected = interactive && selectedLayerId === layer.id;
  const fill = layer.fill;

  let background: string | undefined;
  let imageSrc: string | undefined;

  if (layer.bindingKind === "editable_image" || layer.type === "IMAGE") {
    const rawUrl = overrideImageUrl || resolveBinding(row, layer.bindingKey) || fill?.imageUrl;
    if (rawUrl) {
      imageSrc = rawUrl.startsWith("http")
        ? `/api/proxy/image?url=${encodeURIComponent(rawUrl)}`
        : rawUrl;
    }
  } else if (fill?.type === "solid" && fill.color) {
    background = fill.color;
  } else if (fill?.type === "linear-gradient" && fill.gradientCss) {
    background = fill.gradientCss;
  }

  const boundText =
    layer.type === "TEXT" || layer.type === "BADGE"
      ? layer.bindingKind === "editable_text"
        ? resolveBinding(row, layer.bindingKey) ?? layer.text ?? ""
        : layer.text ?? ""
      : "";

  const ts = layer.textStyle;
  const fx = layer.effects;
  const filterParts = [
    fx?.blurPx ? `blur(${fx.blurPx}px)` : "",
    fx && fx.brightness !== 1 ? `brightness(${fx.brightness})` : "",
    fx && fx.contrast !== 1 ? `contrast(${fx.contrast})` : "",
    fx && fx.saturate !== 1 ? `saturate(${fx.saturate})` : "",
    fx?.sepia ? `sepia(${fx.sepia})` : "",
  ].filter(Boolean);

  const transformParts = [
    layer.rotation ? `rotate(${layer.rotation}deg)` : "",
    fx?.flipX ? "scaleX(-1)" : "",
    fx?.flipY ? "scaleY(-1)" : "",
  ].filter(Boolean);

  return (
    <div
      onClick={(e) => {
        if (!interactive || !onSelectLayer) return;
        e.stopPropagation();
        onSelectLayer(layer.id);
      }}
      style={{
        position: "absolute",
        left: layer.x,
        top: layer.y,
        width: layer.width,
        height: layer.height,
        opacity: layer.opacity,
        zIndex: layer.zIndex,
        borderRadius: layer.borderRadius,
        background,
        overflow: "hidden",
        boxSizing: "border-box",
        border:
          layer.strokeWidth > 0 && layer.strokeColor
            ? `${layer.strokeWidth}px ${layer.strokeStyle} ${layer.strokeColor}`
            : undefined,
        boxShadow: getShadowStyle(fx?.shadowPreset),
        filter: filterParts.length > 0 ? filterParts.join(" ") : undefined,
        transform: transformParts.length > 0 ? transformParts.join(" ") : undefined,
        outline: isSelected ? "4px solid #0D99FF" : undefined,
        outlineOffset: isSelected ? "2px" : undefined,
        cursor: interactive ? "pointer" : "default",
      }}
    >
      {imageSrc && (
        <img
          src={imageSrc}
          alt={layer.name}
          style={{
            width: "100%",
            height: "100%",
            objectFit: fill?.scaleMode ?? "cover",
            display: "block",
            pointerEvents: "none",
          }}
        />
      )}

      {layer.type === "QR" && (
        <div className="w-full h-full bg-white p-3 flex flex-col items-center justify-center text-slate-900 font-mono text-center">
          <div className="w-full h-full border-4 border-slate-900 grid grid-cols-5 grid-rows-5 gap-1 p-1.5">
            {Array.from({ length: 25 }).map((_, i) => (
              <div
                key={i}
                className={i % 2 === 0 || i < 5 || i % 5 === 0 ? "bg-slate-900" : "bg-transparent"}
              />
            ))}
          </div>
        </div>
      )}

      {(layer.type === "TEXT" || layer.type === "BADGE") && boundText && (
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent:
              ts?.textAlign === "center"
                ? "center"
                : ts?.textAlign === "right"
                  ? "flex-end"
                  : "flex-start",
            padding: layer.type === "BADGE" ? "6px 18px" : "0",
            fontFamily: ts?.fontFamily || "Plus Jakarta Sans, sans-serif",
            fontSize: ts?.fontSize ?? 28,
            fontWeight: ts?.fontWeight ?? 700,
            lineHeight: ts?.lineHeight ?? 1.15,
            letterSpacing: ts?.letterSpacing ? `${ts.letterSpacing}px` : undefined,
            color: ts?.color ?? "#FFFFFF",
            textAlign: ts?.textAlign ?? "left",
            textTransform: ts?.textTransform ?? "none",
            textDecoration: ts?.strikethrough ? "line-through" : undefined,
          }}
        >
          {boundText}
        </div>
      )}

      {layer.children?.map((child) => (
        <LayerView
          key={child.id}
          layer={child}
          row={row}
          overrideImageUrl={overrideImageUrl}
          interactive={interactive}
          selectedLayerId={selectedLayerId}
          onSelectLayer={onSelectLayer}
        />
      ))}
    </div>
  );
}

export function ArtboardRenderer({
  frame,
  row,
  scale,
  overrideImageUrl,
  interactive = false,
  selectedLayerId,
  onSelectLayer,
}: ArtboardRendererProps) {
  const scaledW = Math.round(frame.width * scale);
  const scaledH = Math.round(frame.height * scale);
  const sortedLayers = [...frame.layers].sort((a, b) => a.zIndex - b.zIndex);

  return (
    <div
      style={{
        width: scaledW,
        height: scaledH,
        position: "relative",
        overflow: "hidden",
        flexShrink: 0,
      }}
    >
      <div
        style={{
          width: frame.width,
          height: frame.height,
          backgroundColor: frame.backgroundColor || "#0F172A",
          position: "relative",
          transform: `scale(${scale})`,
          transformOrigin: "top left",
          overflow: "hidden",
        }}
      >
        {sortedLayers.map((layer) => (
          <LayerView
            key={layer.id}
            layer={layer}
            row={row}
            overrideImageUrl={overrideImageUrl}
            interactive={interactive}
            selectedLayerId={selectedLayerId}
            onSelectLayer={onSelectLayer}
          />
        ))}
      </div>
    </div>
  );
}
