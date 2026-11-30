import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const visionUrl = (process.env.AI_VISION_URL || "").trim().replace(/\/$/, "");
  if (!visionUrl) {
    return NextResponse.json(
      {
        ok: false,
        code: "VISION_SERVICE_NOT_CONFIGURED",
        error:
          "Python AI Vision servisi (AI_VISION_URL) henüz bağlı değil. services/ai-vision Docker konteynerini Railway/Cloud Run üzerine deploy edip AI_VISION_URL ortam değişkenini Vercel'e ekleyin.",
      },
      { status: 503 },
    );
  }

  try {
    const body = (await req.json()) as {
      action: "remove-bg" | "smart-crop" | "enhance";
      payload: Record<string, unknown>;
    };

    const allowedActions = new Set(["remove-bg", "smart-crop", "enhance"]);
    if (!allowedActions.has(body.action)) {
      return NextResponse.json({ ok: false, error: "Geçersiz Vision işlemi." }, { status: 400 });
    }

    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const key = (process.env.AI_VISION_API_KEY || "").trim();
    if (key) headers["Authorization"] = `Bearer ${key}`;

    const upstream = await fetch(`${visionUrl}/v1/${body.action}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body.payload ?? {}),
      signal: AbortSignal.timeout(45_000),
    });

    const data = (await upstream.json()) as Record<string, unknown>;
    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "AI Vision bağlantı hatası" },
      { status: 502 },
    );
  }
}
