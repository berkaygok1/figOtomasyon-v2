import { NextRequest, NextResponse } from "next/server";
import { RenderJobSpecSchema } from "@figotomasyon/creative-schema";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  const rawBody = (await req.json()) as unknown;
  const parsed = RenderJobSpecSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { ok: false, error: "Geçersiz render isteği.", details: parsed.error.flatten() },
      { status: 400 },
    );
  }

  const renderUrl = (process.env.RENDER_ENGINE_URL || "").trim().replace(/\/$/, "");
  if (!renderUrl) {
    return NextResponse.json(
      {
        ok: true,
        fallbackToBrowser: true,
        engine: "browser-worker",
        message:
          "Bulut FFmpeg Render Farm (RENDER_ENGINE_URL) tanımlı değil; yerel Tarayıcı Turbo Canvas motoru kullanılacak.",
      },
      { status: 200 },
    );
  }

  try {
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    const apiKey = (process.env.RENDER_ENGINE_API_KEY || "").trim();
    if (apiKey) headers["Authorization"] = `Bearer ${apiKey}`;

    const upstream = await fetch(`${renderUrl}/v1/jobs`, {
      method: "POST",
      headers,
      body: JSON.stringify(parsed.data),
      signal: AbortSignal.timeout(20_000),
    });

    const data = (await upstream.json()) as Record<string, unknown>;
    return NextResponse.json(data, { status: upstream.status });
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Render Farm bağlantısı kurulamadı.",
      },
      { status: 502 },
    );
  }
}
