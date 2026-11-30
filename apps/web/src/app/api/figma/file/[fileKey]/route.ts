import { NextRequest, NextResponse } from "next/server";
import { parseFigmaFileToScene, type FigmaFileResponse } from "@/lib/figma-parser";

export const dynamic = "force-dynamic";

function extractFileKey(raw: string): string {
  const cleaned = decodeURIComponent(raw).trim();
  const urlMatch = cleaned.match(/figma\.com\/(?:file|design)\/([a-zA-Z0-9]+)/);
  return urlMatch ? urlMatch[1] : cleaned;
}

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileKey: string }> },
) {
  const { fileKey: rawKey } = await context.params;
  const fileKey = extractFileKey(rawKey);
  if (!fileKey || !/^[a-zA-Z0-9_-]{8,64}$/.test(fileKey)) {
    return NextResponse.json(
      { ok: false, error: "Geçersiz Figma File ID." },
      { status: 400 },
    );
  }

  const token =
    req.headers.get("x-figma-token")?.trim() ||
    (process.env.FIGMA_API_TOKEN || "").trim();

  if (!token) {
    return NextResponse.json(
      {
        ok: false,
        error:
          "Figma API Token bulunamadı. Vercel ortam değişkenlerine FIGMA_API_TOKEN ekleyin veya panelden geçici token girin.",
      },
      { status: 401 },
    );
  }

  try {
    const headers = { "X-Figma-Token": token };

    const [fileRes, imagesRes] = await Promise.all([
      fetch(`https://api.figma.com/v1/files/${fileKey}`, {
        headers,
        next: { revalidate: 60 },
      }),
      fetch(`https://api.figma.com/v1/files/${fileKey}/images`, {
        headers,
        next: { revalidate: 60 },
      }).catch(() => null),
    ]);

    if (!fileRes.ok) {
      const errText = await fileRes.text();
      return NextResponse.json(
        {
          ok: false,
          error: `Figma API hatası (${fileRes.status})`,
          details: errText.slice(0, 300),
        },
        { status: fileRes.status },
      );
    }

    const fileJson = (await fileRes.json()) as FigmaFileResponse;
    let imageUrlMap: Record<string, string> = {};
    if (imagesRes && imagesRes.ok) {
      const imgJson = (await imagesRes.json()) as {
        meta?: { images?: Record<string, string> };
      };
      imageUrlMap = imgJson.meta?.images ?? {};
    }

    const scene = parseFigmaFileToScene(fileKey, fileJson, imageUrlMap);

    return NextResponse.json(
      {
        ok: true,
        scene,
        stats: {
          totalFrames: scene.frames.length,
          mainFrames: scene.frames.filter((f) => !f.isOutro).length,
          outroFrames: scene.frames.filter((f) => f.isOutro).length,
          editableFields: scene.discoveredFields.length,
        },
      },
      {
        headers: {
          "Cache-Control": "private, max-age=30, stale-while-revalidate=120",
        },
      },
    );
  } catch (err) {
    return NextResponse.json(
      {
        ok: false,
        error: err instanceof Error ? err.message : "Figma dosyası okunamadı.",
      },
      { status: 500 },
    );
  }
}
