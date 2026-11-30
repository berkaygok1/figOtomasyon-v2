import { NextRequest, NextResponse } from "next/server";
import { extractGoogleSheetExportUrl, parseCsvText } from "@/lib/csv-parser";

export const dynamic = "force-dynamic";

function buildSheetUrls(rawUrl: string, customTabOrGid?: string): string[] {
  const trimmed = rawUrl.trim();
  const urls: string[] = [];
  const docMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);

  if (docMatch) {
    const docId = docMatch[1];
    const tab = (customTabOrGid || "").trim();
    const gidMatch = trimmed.match(/[?#&]gid=(\d+)/);
    const gid = /^\d+$/.test(tab) ? tab : gidMatch ? gidMatch[1] : "0";

    if (tab && !/^\d+$/.test(tab)) {
      urls.push(
        `https://docs.google.com/spreadsheets/d/${docId}/gviz/tq?tqx=out:csv&sheet=${encodeURIComponent(tab)}`,
      );
    }
    urls.push(
      `https://docs.google.com/spreadsheets/d/${docId}/export?format=csv&gid=${encodeURIComponent(gid)}`,
    );
    urls.push(
      `https://docs.google.com/spreadsheets/d/${docId}/gviz/tq?tqx=out:csv&gid=${encodeURIComponent(gid)}`,
    );
  } else {
    const fallback = extractGoogleSheetExportUrl(trimmed);
    if (fallback) urls.push(fallback);
    else if (trimmed.startsWith("https://") || trimmed.startsWith("http://")) {
      urls.push(trimmed);
    }
  }

  return urls;
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string; tab?: string };
    const candidateUrls = buildSheetUrls(body.url || "", body.tab);
    if (candidateUrls.length === 0) {
      return NextResponse.json(
        { ok: false, error: "Geçerli bir Google Sheets veya CSV bağlantısı girin." },
        { status: 400 },
      );
    }

    let lastStatus = 502;
    for (const targetUrl of candidateUrls) {
      try {
        const res = await fetch(targetUrl, {
          headers: { "User-Agent": "ETSTUR-CreativeOS-SheetsSync/2.0" },
          signal: AbortSignal.timeout(15_000),
          cache: "no-store",
        });
        lastStatus = res.status;
        if (!res.ok) continue;

        const csvText = await res.text();
        const lowerHead = csvText.trim().slice(0, 350).toLowerCase();
        if (
          lowerHead.startsWith("<!doctype") ||
          lowerHead.startsWith("<html") ||
          lowerHead.includes("accounts.google.com")
        ) {
          continue;
        }

        const parsed = parseCsvText(csvText);
        if (parsed.rows.length > 0) {
          return NextResponse.json({
            ok: true,
            columns: parsed.columns,
            rows: parsed.rows,
            rawRows: parsed.rows.map((r) => r.values),
            syncedAt: new Date().toISOString(),
          });
        }
      } catch {
        // Try next candidate URL
      }
    }

    return NextResponse.json(
      {
        ok: false,
        error: `Google Sheets okunamadı (${lastStatus}). Tablonun "Bağlantıya sahip olan herkes görüntüleyebilir" olarak paylaşıldığından emin olun.`,
      },
      { status: lastStatus >= 400 ? lastStatus : 502 },
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Sheets senkronizasyonu başarısız." },
      { status: 500 },
    );
  }
}
