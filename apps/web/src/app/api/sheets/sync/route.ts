import { NextRequest, NextResponse } from "next/server";
import { extractGoogleSheetExportUrl, parseCsvText } from "@/lib/csv-parser";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string };
    const exportUrl = extractGoogleSheetExportUrl(body.url || "");
    if (!exportUrl) {
      return NextResponse.json(
        { ok: false, error: "Geçerli bir Google Sheets bağlantısı girin." },
        { status: 400 },
      );
    }

    const res = await fetch(exportUrl, {
      headers: { "User-Agent": "ETSTUR-CreativeOS-SheetsSync/2.0" },
      signal: AbortSignal.timeout(15_000),
      cache: "no-store",
    });

    if (!res.ok) {
      return NextResponse.json(
        {
          ok: false,
          error: `Google Sheets okunamadı (${res.status}). Tablonun "Bağlantıya sahip olan herkes görüntüleyebilir" olarak paylaşıldığından emin olun.`,
        },
        { status: res.status },
      );
    }

    const csvText = await res.text();
    const parsed = parseCsvText(csvText);

    return NextResponse.json({
      ok: true,
      columns: parsed.columns,
      rows: parsed.rows,
      syncedAt: new Date().toISOString(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Sheets senkronizasyonu başarısız." },
      { status: 500 },
    );
  }
}
