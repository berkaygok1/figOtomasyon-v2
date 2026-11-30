import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> },
) {
  const { jobId } = await context.params;
  const renderUrl = (process.env.RENDER_ENGINE_URL || "").trim().replace(/\/$/, "");
  if (!renderUrl) {
    return NextResponse.json({ ok: false, error: "Render Farm bağlı değil." }, { status: 503 });
  }

  const headers: Record<string, string> = {};
  const apiKey = (process.env.RENDER_ENGINE_API_KEY || "").trim();
  if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

  const download = req.nextUrl.searchParams.get("download") === "1";

  try {
    if (download) {
      const zipRes = await fetch(`${renderUrl}/v1/jobs/${encodeURIComponent(jobId)}/download`, {
        headers,
      });
      if (!zipRes.ok) {
        return NextResponse.json({ ok: false, error: "Arşiv henüz hazır değil." }, { status: zipRes.status });
      }
      const buf = await zipRes.arrayBuffer();
      return new NextResponse(buf, {
        status: 200,
        headers: {
          "Content-Type": "application/zip",
          "Content-Disposition": `attachment; filename="ETSTUR_Render_${jobId}.zip"`,
        },
      });
    }

    const res = await fetch(`${renderUrl}/v1/jobs/${encodeURIComponent(jobId)}`, {
      headers,
      cache: "no-store",
    });
    const data = (await res.json()) as Record<string, unknown>;
    return NextResponse.json(data, { status: res.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Job sorgusu başarısız." },
      { status: 502 },
    );
  }
}
