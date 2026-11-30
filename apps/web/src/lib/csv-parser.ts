import type { DatasetRow } from "@figotomasyon/creative-schema";

export interface ParsedCsvResult {
  columns: string[];
  rows: DatasetRow[];
}

/**
 * Fast, dependency-free RFC-4180 CSV parser supporting UTF-8 BOM,
 * quoted commas, escaped quotes, and automatic extra-image column discovery.
 */
export function parseCsvText(rawText: string): ParsedCsvResult {
  const text = rawText.replace(/^\uFEFF/, "").replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      currentRow.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      currentRow.push(field.trim());
      if (currentRow.some((cell) => cell !== "")) {
        matrix.push(currentRow);
      }
      currentRow = [];
      field = "";
    } else {
      field += ch;
    }
  }

  if (field !== "" || currentRow.length > 0) {
    currentRow.push(field.trim());
    if (currentRow.some((cell) => cell !== "")) {
      matrix.push(currentRow);
    }
  }

  if (matrix.length === 0) {
    return { columns: [], rows: [] };
  }

  const columns = matrix[0].map((col, idx) => col || `Sutun_${idx + 1}`);
  const rows: DatasetRow[] = [];

  for (let r = 1; r < matrix.length; r++) {
    const line = matrix[r];
    const values: Record<string, string> = {};
    const extraImages: string[] = [];

    columns.forEach((col, cIdx) => {
      const val = line[cIdx] ?? "";
      values[col] = val;
      if (
        val.startsWith("http") &&
        /(gorsel|görsel|image|photo|img|foto|resim)/i.test(col) &&
        !extraImages.includes(val)
      ) {
        extraImages.push(val);
      }
    });

    rows.push({
      id: `row_${r}`,
      enabled: true,
      values,
      extraImages,
    });
  }

  return { columns, rows };
}

export function extractGoogleSheetExportUrl(inputUrl: string): string | null {
  const trimmed = inputUrl.trim();
  if (!trimmed) return null;

  // Already a published CSV URL
  if (trimmed.includes("output=csv") || trimmed.includes("format=csv")) {
    return trimmed;
  }

  const docMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!docMatch) return null;

  const docId = docMatch[1];
  const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);
  const gid = gidMatch ? gidMatch[1] : "0";
  return `https://docs.google.com/spreadsheets/d/${docId}/export?format=csv&gid=${gid}`;
}
