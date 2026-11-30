import type { SceneFrame } from "./scene";

/**
 * Turkish-aware Figma Packshot / Outro frame matching engine
 * Ported cleanly from ETSTUR Creative OS V60-V65.
 * Examples:
 *  - "YATAY" -> "YATAY-OUTRO"
 *  - "DİKEY" -> "DİKEY-OUTRO" / "DIKEY_PACKSHOT"
 *  - "1080x1920" -> "1080x1920-OUTRO"
 */
export function isOutroFrameName(name: string): boolean {
  const raw = String(name || "")
    .trim()
    .replace(/\s*\(kopya[^)]*\)\s*$/i, "")
    .trim();
  if (!raw) return false;
  return (
    /^(?:outro|packshot)$/i.test(raw) ||
    /[\s_/\-([]+(?:outro|packshot)[)\]]*$/i.test(raw) ||
    /^(?:outro|packshot)[\s_/\-([]+/i.test(raw) ||
    /(?:outro|packshot)$/i.test(raw)
  );
}

export function getOutroTargetStem(outroName: string): string {
  const raw = String(outroName || "")
    .trim()
    .replace(/\s*\(kopya[^)]*\)\s*$/i, "")
    .trim();
  if (!raw || /^(?:outro|packshot)$/i.test(raw)) return "";
  if (/[\s_/\-([]+(?:outro|packshot)[)\]]*$/i.test(raw)) {
    return raw.replace(/[\s_/\-([]+(?:outro|packshot)[)\]]*$/i, "").trim();
  }
  if (/^(?:outro|packshot)[\s_/\-([]+/i.test(raw)) {
    return raw
      .replace(/^(?:outro|packshot)[\s_/\-([]+/i, "")
      .replace(/[)\]]+$/g, "")
      .trim();
  }
  if (/(?:outro|packshot)$/i.test(raw)) {
    return raw.replace(/(?:outro|packshot)$/i, "").trim();
  }
  return raw;
}

export function normalizeOutroMatchKey(name: string): string {
  return String(name || "")
    .trim()
    .replace(/\s*\(kopya[^)]*\)\s*$/i, "")
    .trim()
    .replace(/[İIı]/g, "i")
    .replace(/[Şş]/g, "s")
    .replace(/[Ğğ]/g, "g")
    .replace(/[Üü]/g, "u")
    .replace(/[Öö]/g, "o")
    .replace(/[Çç]/g, "c")
    .toLowerCase()
    .replace(/[×*]/g, "x")
    .replace(/[\s_-]+/g, "");
}

export function findMatchingOutroFrame(
  frames: SceneFrame[],
  mainFrame: SceneFrame,
): SceneFrame | undefined {
  if (isOutroFrameName(mainFrame.name)) return undefined;
  const outroCandidates = frames.filter((f) => f.id !== mainFrame.id && isOutroFrameName(f.name));
  if (outroCandidates.length === 0) return undefined;

  const targetKey = normalizeOutroMatchKey(mainFrame.name);

  // 1. Exact stem match (e.g. "DİKEY" === stem("DİKEY-OUTRO"))
  const exactStem = outroCandidates.find(
    (c) => normalizeOutroMatchKey(getOutroTargetStem(c.name)) === targetKey,
  );
  if (exactStem) return exactStem;

  // 2. Dimension match (same width x height or exact aspect ratio)
  const exactDims = outroCandidates.find(
    (c) => Math.abs(c.width - mainFrame.width) <= 2 && Math.abs(c.height - mainFrame.height) <= 2,
  );
  if (exactDims) return exactDims;

  const mainRatio = mainFrame.width / Math.max(1, mainFrame.height);
  const ratioMatch = outroCandidates.find((c) => {
    const r = c.width / Math.max(1, c.height);
    return Math.abs(r - mainRatio) < 0.04;
  });
  if (ratioMatch) return ratioMatch;

  // 3. Generic single OUTRO fallback
  if (outroCandidates.length === 1 && getOutroTargetStem(outroCandidates[0].name) === "") {
    return outroCandidates[0];
  }

  return undefined;
}
