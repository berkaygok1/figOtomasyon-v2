# ETSTUR Creative OS 2.0 (`figOtomasyon`)

Tek dosya `index.html` (V60–V65) sınırlarını aşmak üzere sıfırdan tasarlanmış, **GitHub + Vercel (`figotomasyon.vercel.app`)** uyumlu çok dilli (**TypeScript + Python + FFmpeg + Rust/WASM**) profesyonel tasarım, görsel ve video otomasyon platformu.

> Eski 31.741 satırlık tek dosya stüdyo hiçbir kayıp olmadan [`legacy/index.html`](./legacy/index.html) altında arşivlenmiştir ve **V60–V65 JSON İçe Aktarıcı** ile eski projelerinizi yeni sisteme taşıyabilirsiniz.

---

## Mimari & Çok Dilli Güç Katmanları

| Katman | Teknoloji | Çözdüğü Sorun |
| :--- | :--- | :--- |
| **`apps/web`** | **Next.js 15 + React 19 + TypeScript + Tailwind + Zustand** | 31k satırlık monolit yerine modüler, 7 temalı Mini-Figma, AE Timeline, 15.000+ kartlık Sanal Sahne ve **Vercel Server BFF** (sıfır 3. parti CORS proxy, sunucu tarafı güvenli Figma token, gerçek Gemini/OpenAI LLM reklam metni, güvenli Webhook). |
| **`packages/creative-schema`** | **TypeScript + Zod** | Frontend, BFF, Render Farm ve Legacy V60–V65 migrator arasında tek doğruluk kaynağı (Türkçe uyumlu `-OUTRO` Packshot eşleştirici dahil). |
| **`services/render-engine`** | **Node.js + Playwright Chromium + FFmpeg + Fastify (Docker)** | Tarayıcı RAM ve tek-thread sınırını aşar. Paralel 1x/2x/3x JPG/PNG + H.264 MP4 / VP9 WebM, Ken Burns `zoompan`, 48 kHz ses normalizasyonu ve `-OUTRO` `xfade` geçişleri üretir, ZIP olarak sunar. |
| **`services/ai-vision`** | **Python 3.12 + FastAPI + rembg (BiRefNet/u2net) + OpenCV** | Basit 4-köşe chroma-key yerine derin öğrenme arka plan silme, otel/havuz/deniz odaklı akıllı kadraj (Smart Crop) ve fotoğraf iyileştirme/upscale. |
| **`packages/wasm-imaging`** | **Rust → WebAssembly (`wasm-bindgen`)** | İstemci tarafında ultra hızlı RGBA turkuaz su/havuz odak analizi ve renk güçlendirme çekirdeği. |

---

## GitHub & Vercel (`figotomasyon.vercel.app`) Yayınlama Adımları

### 1. Mevcut GitHub Reponuza Gönderme
```bash
git init
git remote add origin https://github.com/berkaygok1/figOtomasyon.git
git checkout -b v2-platform
git add .
git commit -m "feat: ETSTUR Creative OS 2.0 multi-language monorepo"
git push -u origin v2-platform
```
> Push sonrası **GitHub Actions** (`.github/workflows/ci.yml`) bulutta otomatik olarak TypeScript tip kontrolü, ESLint, Next.js build, Render Engine build, Python `pytest` ve Rust `cargo test` doğrulamalarını çalıştırır.

### 2. Vercel Ayarları (`figotomasyon.vercel.app`)
1. Vercel Dashboard → `figotomasyon` projesinde **Settings → General → Root Directory** alanını **`apps/web`** olarak ayarlayın (Vercel monorepoyu ve `pnpm` workspace'i otomatik algılar).
2. **Settings → Environment Variables** kısmına istediğiniz anahtarları ekleyin (bkz. [`.env.example`](./.env.example)):
   - `FIGMA_API_TOKEN` — Ekibin tek merkezden güvenli Figma erişimi için (zorunlu değil, panelden geçici token de girilebilir).
   - `GEMINI_API_KEY` veya `OPENAI_API_KEY` — Gerçek AI reklam metni & QA için.
   - `RENDER_ENGINE_URL` & `RENDER_ENGINE_API_KEY` — *(Opsiyonel)* Bulut FFmpeg Render Farm bağlamak için.
   - `AI_VISION_URL` & `AI_VISION_API_KEY` — *(Opsiyonel)* Python `rembg`/OpenCV AI Vision servisini bağlamak için.

> **Önemli:** `RENDER_ENGINE_URL` ve `AI_VISION_URL` henüz bağlanmamış olsa bile **Vercel tek başına çalışır** — sıfır CORS proxy, Google Sheets canlı senkronizasyon, Figma canlı çekim, gerçek LLM metin üretimi ve yerel Canvas 2D 2x/3x PNG/JPG dışa aktarımı anında aktiftir!

### 3. Ağır Render Farm & Python AI Vision'ı Buluta Alma (Tek Komut / Railway / Cloud Run)
Docker destekli herhangi bir sunucuda (Railway, Render, Fly.io, Google Cloud Run veya şirket Linux sunucusu):
```bash
docker compose up --build -d
```
Ardından oluşan adresleri Vercel'deki `RENDER_ENGINE_URL` (`:8002`) ve `AI_VISION_URL` (`:8001`) değişkenlerine yapıştırmanız yeterlidir; stüdyo üst çubuktaki **PyAI** ve **FFmpeg** göstergeleri otomatik olarak **ONLINE / FARM** moduna geçer.

---

## Kurumsal Mac'te Yerel Doğrulama
Node.js kurulu olmasa bile stok `python3` ile repo bütünlüğünü her zaman doğrulayabilirsiniz:
```bash
python3 scripts/verify_repo.py
```
