import { NextRequest, NextResponse } from "next/server";

export const dynamic = "force-dynamic";

function getFirebaseBase(): string {
  return (
    process.env.FIREBASE_RTDB_URL ||
    "https://figotomasyon-default-rtdb.firebaseio.com"
  ).replace(/\/$/, "");
}

/**
 * Backward-compatible team sync bridge to existing Firebase RTDB
 * (figotomasyon-default-rtdb.firebaseio.com/otomasyon_shared)
 */
export async function GET() {
  try {
    const res = await fetch(`${getFirebaseBase()}/otomasyon_shared/presence.json`, {
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    const presence = res.ok ? ((await res.json()) as Record<string, unknown> | null) : null;
    const activeMembers = presence ? Object.keys(presence).length : 0;
    return NextResponse.json({ ok: true, activeMembers, presence: presence ?? {} });
  } catch {
    return NextResponse.json({ ok: true, activeMembers: 0, presence: {} });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { memberId?: string; name?: string; activeFile?: string };
    const safeId = String(body.memberId || "anon").replace(/[.#$/[\]]/g, "_");
    await fetch(`${getFirebaseBase()}/otomasyon_shared/presence/${safeId}.json`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: body.name || "ETSTUR Üyesi",
        activeFile: body.activeFile || "",
        platform: "v2",
        ts: Date.now(),
      }),
      signal: AbortSignal.timeout(5000),
    });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Presence sync failed" },
      { status: 502 },
    );
  }
}
