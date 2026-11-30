import { NextRequest, NextResponse } from "next/server";

interface CopyRequest {
  fieldName?: string;
  currentText?: string;
  hotelContext?: string;
  tone?: "luxury" | "campaign" | "summer" | "winter" | "editorial";
}

function smartTurkishFallback(req: CopyRequest): string[] {
  const fn = (req.fieldName || "").toLowerCase();
  if (fn.includes("indirim") || fn.includes("oran")) {
    return [
      "%45'E VARAN ERKEN REZERVASYON",
      "%40'A VARAN YAZ FIRSATI",
      "%35 + %10 EK İNDİRİM",
    ];
  }
  if (fn.includes("fiyat") || fn.includes("tutar")) {
    return ["6.490 ₺'den Başlayan Fiyatlarla", "7.890 ₺", "8.950 ₺"];
  }
  if (fn.includes("taksit") || fn.includes("kampanya")) {
    return [
      "Peşin Fiyatına 9 Taksit | 72 Saate Kadar Ücretsiz İptal",
      "Maximum'a Özel %10 Ek İndirim & 12 Taksit",
      "Şimdi Al, Tatiline 4 Ay Kala Öde",
    ];
  }
  return [
    "Akdeniz'in En Özel Koylarında Unutulmaz Bir Yaz",
    "Ultra Her Şey Dahil Lüks ve Konfor Bir Arada",
    "Hayalinizdeki Tatil Etstur Güvencesiyle Başlıyor",
  ];
}

export async function POST(req: NextRequest) {
  const body = (await req.json()) as CopyRequest;
  const fieldName = body.fieldName || "Başlık";
  const tone = body.tone || "campaign";

  const prompt = [
    "Sen ETSTUR performans pazarlama ve kreatif reklam yazarısın.",
    `Alan: ${fieldName}`,
    `Mevcut metin: ${body.currentText || "(boş)"}`,
    `Otel/Kampanya bağlamı: ${body.hotelContext || "Türkiye lüks resort tatil kampanyası"}`,
    `Ton: ${tone}`,
    "Kurallar: Kısa, vurucu, reklam bannerına sığacak Türkçe 3 alternatif üret. Sadece JSON dizi döndür: [\"...\", \"...\", \"...\"]",
  ].join("\n");

  const geminiKey = (process.env.GEMINI_API_KEY || "").trim();
  if (geminiKey) {
    try {
      const model = process.env.GEMINI_MODEL || "gemini-2.0-flash";
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.7 },
          }),
          signal: AbortSignal.timeout(12_000),
        },
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text || "[]";
        const suggestions = JSON.parse(rawText) as string[];
        if (Array.isArray(suggestions) && suggestions.length > 0) {
          return NextResponse.json({ ok: true, provider: `gemini:${model}`, suggestions });
        }
      }
    } catch {
      // Fall through to OpenAI or smart fallback
    }
  }

  const openaiKey = (process.env.OPENAI_API_KEY || "").trim();
  if (openaiKey) {
    try {
      const model = process.env.OPENAI_MODEL || "gpt-4o-mini";
      const resp = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${openaiKey}`,
        },
        body: JSON.stringify({
          model,
          temperature: 0.7,
          messages: [
            { role: "system", content: "Sadece JSON string dizisi döndür." },
            { role: "user", content: prompt },
          ],
        }),
        signal: AbortSignal.timeout(12_000),
      });
      if (resp.ok) {
        const data = (await resp.json()) as {
          choices?: Array<{ message?: { content?: string } }>;
        };
        const rawText = data.choices?.[0]?.message?.content || "[]";
        const match = rawText.match(/\[[\s\S]*\]/);
        const suggestions = JSON.parse(match ? match[0] : "[]") as string[];
        if (Array.isArray(suggestions) && suggestions.length > 0) {
          return NextResponse.json({ ok: true, provider: `openai:${model}`, suggestions });
        }
      }
    } catch {
      // Fall through to smart fallback
    }
  }

  return NextResponse.json({
    ok: true,
    provider: "etstur-smart-fallback",
    suggestions: smartTurkishFallback(body),
  });
}
