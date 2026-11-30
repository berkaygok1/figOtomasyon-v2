import { NextRequest, NextResponse } from "next/server";

const PRIVATE_HOST_REGEX =
  /^(localhost|127\.|10\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.0\.0\.0|\[::1\])/i;

function isAllowedTarget(url: URL): boolean {
  if (url.protocol !== "https:" && url.protocol !== "http:") return false;
  if (PRIVATE_HOST_REGEX.test(url.hostname)) return false;

  const allowList = (process.env.IMAGE_PROXY_ALLOWED_DOMAINS || "*").trim();
  if (allowList === "*") return true;

  const suffixes = allowList
    .split(",")
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
  const host = url.hostname.toLowerCase();
  return suffixes.some((suffix) => host === suffix || host.endsWith(`.${suffix}`));
}

/**
 * Zero-CORS, SSRF-safe Vercel Edge-cached image proxy.
 * Eliminates third-party public proxies (wsrv.nl, corsproxy.io, allorigins.win)
 * so 10+ concurrent office designers never hit 429 rate limits.
 */
export async function GET(req: NextRequest) {
  const rawUrl = req.nextUrl.searchParams.get("url");
  if (!rawUrl) {
    return NextResponse.json({ ok: false, error: "url parametresi zorunludur." }, { status: 400 });
  }

  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return NextResponse.json({ ok: false, error: "Geçersiz görsel URL." }, { status: 400 });
  }

  if (!isAllowedTarget(parsed)) {
    return NextResponse.json({ ok: false, error: "İzin verilmeyen görsel kaynağı." }, { status: 403 });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        "User-Agent": "ETSTUR-CreativeOS-Proxy/2.0",
        Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
      },
      signal: AbortSignal.timeout(15_000),
    });

    if (!upstream.ok) {
      return NextResponse.json(
        { ok: false, error: `Kaynak görsel alınamadı (${upstream.status})` },
        { status: upstream.status },
      );
    }

    const contentType = upstream.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/") && !contentType.includes("octet-stream")) {
      return NextResponse.json({ ok: false, error: "Dönen içerik görsel değil." }, { status: 415 });
    }

    const buffer = await upstream.arrayBuffer();
    return new NextResponse(buffer, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Access-Control-Allow-Origin": "*",
        "Cache-Control": "public, s-maxage=86400, stale-while-revalidate=604800",
      },
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Görsel proxy hatası" },
      { status: 502 },
    );
  }
}
