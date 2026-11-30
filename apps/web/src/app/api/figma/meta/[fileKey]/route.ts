import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ fileKey: string }> },
) {
  const { fileKey } = await context.params;
  const token =
    req.headers.get("x-figma-token")?.trim() ||
    (process.env.FIGMA_API_TOKEN || "").trim();

  if (!token) {
    return NextResponse.json({ ok: false, error: "Figma token eksik." }, { status: 401 });
  }

  try {
    const res = await fetch(`https://api.figma.com/v1/files/${encodeURIComponent(fileKey)}/meta`, {
      headers: { "X-Figma-Token": token },
      cache: "no-store",
    });
    if (!res.ok) {
      return NextResponse.json({ ok: false, status: res.status }, { status: res.status });
    }
    const meta = (await res.json()) as Record<string, unknown>;
    return NextResponse.json({ ok: true, meta });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Meta check failed" },
      { status: 500 },
    );
  }
}
