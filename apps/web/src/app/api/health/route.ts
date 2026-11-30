import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

async function pingOptionalService(url?: string): Promise<boolean> {
  if (!url) return false;
  try {
    const clean = url.replace(/\/$/, "");
    const res = await fetch(`${clean}/health`, {
      signal: AbortSignal.timeout(2500),
      cache: "no-store",
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function GET() {
  const renderUrl = (process.env.RENDER_ENGINE_URL || "").trim();
  const visionUrl = (process.env.AI_VISION_URL || "").trim();

  const [renderOnline, visionOnline] = await Promise.all([
    pingOptionalService(renderUrl),
    pingOptionalService(visionUrl),
  ]);

  const llmProvider = process.env.GEMINI_API_KEY
    ? "gemini"
    : process.env.OPENAI_API_KEY
      ? "openai"
      : "fallback";

  return NextResponse.json({
    ok: true,
    platform: "ETSTUR Creative OS 2.0",
    runtime: "vercel-nextjs-bff",
    engines: {
      bffProxy: true,
      figmaServerToken: Boolean(process.env.FIGMA_API_TOKEN),
      llmProvider,
      aiVisionPython: {
        configured: Boolean(visionUrl),
        online: visionOnline,
      },
      renderFarmFfmpeg: {
        configured: Boolean(renderUrl),
        online: renderOnline,
      },
      teamSyncFirebase: Boolean(
        process.env.FIREBASE_RTDB_URL || "https://figotomasyon-default-rtdb.firebaseio.com",
      ),
    },
    timestamp: new Date().toISOString(),
  });
}
