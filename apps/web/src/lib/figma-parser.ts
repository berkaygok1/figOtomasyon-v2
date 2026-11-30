import {
  findMatchingOutroFrame,
  isOutroFrameName,
  type FillStyle,
  type LayerBindingKind,
  type LayerNode,
  type LayerNodeType,
  type SceneDocument,
  type SceneFrame,
  type TextStyle,
} from "@figotomasyon/creative-schema";

interface FigmaColor {
  r: number;
  g: number;
  b: number;
  a?: number;
}

interface FigmaPaint {
  type: string;
  visible?: boolean;
  opacity?: number;
  color?: FigmaColor;
  imageRef?: string;
  scaleMode?: string;
  gradientStops?: Array<{ position: number; color: FigmaColor }>;
}

interface FigmaNode {
  id: string;
  name: string;
  type: string;
  visible?: boolean;
  opacity?: number;
  rotation?: number;
  cornerRadius?: number;
  characters?: string;
  fills?: FigmaPaint[];
  strokes?: FigmaPaint[];
  strokeWeight?: number;
  absoluteBoundingBox?: { x: number; y: number; width: number; height: number };
  style?: {
    fontFamily?: string;
    fontSize?: number;
    fontWeight?: number;
    lineHeightPx?: number;
    letterSpacing?: number;
    textAlignHorizontal?: string;
    textCase?: string;
    textDecoration?: string;
  };
  children?: FigmaNode[];
}

export interface FigmaFileResponse {
  name: string;
  lastModified?: string;
  document: FigmaNode;
}

function rgbaToCss(color: FigmaColor, extraOpacity = 1): string {
  const r = Math.round((color.r ?? 0) * 255);
  const g = Math.round((color.g ?? 0) * 255);
  const b = Math.round((color.b ?? 0) * 255);
  const a = Number(((color.a ?? 1) * extraOpacity).toFixed(3));
  return `rgba(${r}, ${g}, ${b}, ${a})`;
}

function extractBinding(name: string): { kind: LayerBindingKind; key?: string } {
  if (name.includes("[EDITABLE_IMG]")) {
    const clean = name.replace("[EDITABLE_IMG]", "").trim() || "Gorsel";
    return { kind: "editable_image", key: clean };
  }
  if (name.includes("[EDITABLE]")) {
    const clean = name.replace("[EDITABLE]", "").trim() || "Metin";
    return { kind: "editable_text", key: clean };
  }
  if (name.includes("[TOP VISIBLE]")) {
    const clean = name.replace("[TOP VISIBLE]", "").trim() || "UstRozet";
    return { kind: "top_visible_toggle", key: clean };
  }
  if (name.includes("[VISIBLE]")) {
    const clean = name.replace("[VISIBLE]", "").trim() || "Rozet";
    return { kind: "visible_toggle", key: clean };
  }
  return { kind: "none" };
}

function parseFill(
  fills: FigmaPaint[] | undefined,
  imageUrlMap: Record<string, string>,
): FillStyle | undefined {
  if (!Array.isArray(fills) || fills.length === 0) return undefined;
  const visibleFills = fills.filter((f) => f.visible !== false);
  if (visibleFills.length === 0) return undefined;

  const paint = visibleFills[visibleFills.length - 1];
  const opacity = paint.opacity ?? 1;

  if (paint.type === "IMAGE" && paint.imageRef) {
    const resolved = imageUrlMap[paint.imageRef];
    return {
      type: "image",
      imageUrl: resolved,
      scaleMode: paint.scaleMode === "FIT" ? "contain" : "cover",
      opacity,
    };
  }

  if (paint.type === "GRADIENT_LINEAR" && Array.isArray(paint.gradientStops) && paint.gradientStops.length >= 2) {
    const stops = paint.gradientStops
      .map((s) => `${rgbaToCss(s.color, opacity)} ${Math.round(s.position * 100)}%`)
      .join(", ");
    return {
      type: "linear-gradient",
      gradientCss: `linear-gradient(180deg, ${stops})`,
      scaleMode: "cover",
      opacity,
    };
  }

  if (paint.type === "SOLID" && paint.color) {
    return {
      type: "solid",
      color: rgbaToCss(paint.color, opacity),
      scaleMode: "cover",
      opacity,
    };
  }

  return undefined;
}

function mapNodeType(figmaType: string, fill?: FillStyle, bindingKind?: LayerBindingKind): LayerNodeType {
  if (bindingKind === "editable_image" || fill?.type === "image") return "IMAGE";
  if (figmaType === "TEXT") return "TEXT";
  if (figmaType === "FRAME" || figmaType === "COMPONENT" || figmaType === "INSTANCE") return "FRAME";
  if (figmaType === "GROUP") return "GROUP";
  if (figmaType === "VECTOR" || figmaType === "BOOLEAN_OPERATION") return "VECTOR";
  return "SHAPE";
}

function parseTextStyle(node: FigmaNode): TextStyle | undefined {
  if (node.type !== "TEXT") return undefined;
  const s = node.style;
  const solidFill = (node.fills ?? []).find((f) => f.visible !== false && f.type === "SOLID" && f.color);
  const alignMap: Record<string, "left" | "center" | "right"> = {
    LEFT: "left",
    CENTER: "center",
    RIGHT: "right",
  };
  const caseMap: Record<string, "none" | "uppercase" | "lowercase" | "capitalize"> = {
    UPPER: "uppercase",
    LOWER: "lowercase",
    TITLE: "capitalize",
  };

  return {
    fontFamily: s?.fontFamily || "Plus Jakarta Sans",
    fontSize: s?.fontSize || 28,
    fontWeight: s?.fontWeight || 700,
    lineHeight: s?.lineHeightPx && s?.fontSize ? Number((s.lineHeightPx / s.fontSize).toFixed(2)) : undefined,
    letterSpacing: s?.letterSpacing,
    color: solidFill?.color ? rgbaToCss(solidFill.color, solidFill.opacity ?? 1) : "#FFFFFF",
    textAlign: alignMap[s?.textAlignHorizontal || "LEFT"] || "left",
    textTransform: caseMap[s?.textCase || ""] || "none",
    strikethrough: s?.textDecoration === "STRIKETHROUGH",
  };
}

function convertChildNode(
  node: FigmaNode,
  originX: number,
  originY: number,
  zIndex: number,
  imageUrlMap: Record<string, string>,
  discovered: Map<string, { kind: LayerBindingKind; sampleValue?: string }>,
): LayerNode | null {
  if (node.visible === false) return null;
  const box = node.absoluteBoundingBox;
  if (!box || box.width <= 0 || box.height <= 0) return null;

  const binding = extractBinding(node.name || "");
  if (binding.kind !== "none" && binding.key && !discovered.has(binding.key)) {
    discovered.set(binding.key, {
      kind: binding.kind,
      sampleValue: node.characters?.trim() || undefined,
    });
  }

  const fill = node.type === "TEXT" ? undefined : parseFill(node.fills, imageUrlMap);
  const layerType = mapNodeType(node.type, fill, binding.kind);
  const stroke = (node.strokes ?? []).find((st) => st.visible !== false && st.type === "SOLID" && st.color);

  const children = (node.children ?? [])
    .map((child, idx) => convertChildNode(child, box.x, box.y, idx, imageUrlMap, discovered))
    .filter((c): c is LayerNode => c !== null);

  return {
    id: `layer_${node.id.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
    figmaId: node.id,
    name: node.name || layerType,
    type: layerType,
    x: Math.round(box.x - originX),
    y: Math.round(box.y - originY),
    width: Math.round(box.width),
    height: Math.round(box.height),
    rotation: node.rotation ? Math.round((node.rotation * 180) / Math.PI) : 0,
    opacity: node.opacity ?? 1,
    visible: true,
    locked: false,
    borderRadius: node.cornerRadius ?? 0,
    strokeColor: stroke?.color ? rgbaToCss(stroke.color, stroke.opacity ?? 1) : undefined,
    strokeWidth: stroke && node.strokeWeight ? node.strokeWeight : 0,
    strokeStyle: "solid",
    bindingKind: binding.kind,
    bindingKey: binding.key,
    text: node.type === "TEXT" ? node.characters ?? "" : undefined,
    textStyle: parseTextStyle(node),
    fill,
    zIndex,
    children: children.length > 0 ? children : undefined,
  };
}

export function parseFigmaFileToScene(
  fileKey: string,
  fileData: FigmaFileResponse,
  imageUrlMap: Record<string, string> = {},
): SceneDocument {
  const discovered = new Map<string, { kind: LayerBindingKind; sampleValue?: string }>();
  const frames: SceneFrame[] = [];

  const pages = fileData.document?.children ?? [];
  for (const page of pages) {
    for (const topNode of page.children ?? []) {
      if (topNode.visible === false) continue;
      if (topNode.type !== "FRAME" && topNode.type !== "COMPONENT") continue;
      const box = topNode.absoluteBoundingBox;
      if (!box || box.width < 120 || box.height < 120) continue;

      const bgFill = parseFill(topNode.fills, imageUrlMap);
      const layers = (topNode.children ?? [])
        .map((child, idx) => convertChildNode(child, box.x, box.y, idx, imageUrlMap, discovered))
        .filter((l): l is LayerNode => l !== null);

      frames.push({
        id: `frame_${topNode.id.replace(/[^a-zA-Z0-9_-]/g, "_")}`,
        figmaId: topNode.id,
        name: topNode.name || `Frame ${frames.length + 1}`,
        width: Math.round(box.width),
        height: Math.round(box.height),
        backgroundColor: bgFill?.type === "solid" && bgFill.color ? bgFill.color : "#0F172A",
        isOutro: isOutroFrameName(topNode.name || ""),
        layers,
      });
    }
  }

  // Pair main frames with their matching Turkish-aware -OUTRO / PACKSHOT frames
  for (const frame of frames) {
    if (!frame.isOutro) {
      const matched = findMatchingOutroFrame(frames, frame);
      if (matched) {
        frame.matchedOutroFrameId = matched.id;
      }
    }
  }

  return {
    schemaVersion: "2.0",
    id: `figma_${fileKey}`,
    name: fileData.name || `Figma (${fileKey})`,
    source: "figma",
    figmaFileKey: fileKey,
    lastModified: fileData.lastModified || new Date().toISOString(),
    frames,
    discoveredFields: Array.from(discovered.entries()).map(([key, info]) => ({
      key,
      kind: info.kind,
      sampleValue: info.sampleValue,
    })),
  };
}
