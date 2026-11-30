import { NextRequest, NextResponse } from "next/server";

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { url?: string; payload?: Record<string, unknown> };
    const target = (body.url || "").trim();
    if (!target.startsWith("https://") && !target.startsWith("http://")) {
      return NextResponse.json({ ok: false, error: "Geçersiz Webhook URL." }, { status: 400 });
    }

    const res = await fetch(target, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-Creative-OS-Version": "2.0",
      },
      body: JSON.stringify({
        ...(body.payload ?? {}),
        source: "ETSTUR_Creative_OS_2.0",
        dispatchedAt: new Date().toISOString(),
      }),
      signal: AbortSignal.timeout(15_000),
    });

    return NextResponse.json({
      ok: res.ok,
      status: res.status,
      message: res.ok ? "Webhook sunucuya başarıyla iletildi." : `Webhook HTTP ${res.status} döndü.`,
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Webhook iletilemedi." },
      { status: 502 },
    );
  }
}
