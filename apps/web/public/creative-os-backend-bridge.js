/**
 * ETSTUR Creative OS 2.0 — Multi-Language Backend Supercharger Bridge
 * Preserves 100% of the battle-tested V65 Creative OS UI & workflow while
 * upgrading its HTML bottlenecks to our real Vercel BFF + Python AI Vision + FFmpeg Render Farm:
 *   1. Zero-CORS Vercel Edge Image Proxy (/api/proxy/image) — replaces rate-limited public proxies
 *   2. Zero-CORS Vercel Google Sheets Sync (/api/sheets/sync)
 *   3. Real Gemini / OpenAI LLM Copywriting (/api/ai/copy) — upgrades window.MockAPI.generateText
 *   4. Real Python rembg/BiRefNet Background Removal (/api/ai/vision) — upgrades window.MockAPI.removeBackground
 *   5. Real Server-Side Webhook Dispatch (/api/webhooks/dispatch) — replaces simulated webhook
 *   6. Live Multi-Engine Telemetry Badge (BFF / LLM / Python Vision / FFmpeg Render Farm)
 */
(function initCreativeOsBackendBridge() {
  if (typeof window === "undefined" || window.__CREATIVE_OS_V2_BRIDGE__) return;
  window.__CREATIVE_OS_V2_BRIDGE__ = true;

  const state = {
    health: null,
    proxyHits: 0,
    aiCalls: 0,
    visionCalls: 0,
  };

  function isExternalHttp(url) {
    return typeof url === "string" && /^https?:\/\//i.test(url.trim());
  }

  function toBffImageProxy(url) {
    return "/api/proxy/image?url=" + encodeURIComponent(url.trim());
  }

  function sniffMimeFromHead(buf) {
    if (!buf || buf.length < 4) return "image/jpeg";
    if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return "image/png";
    if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "image/jpeg";
    if (buf[0] === 0x52 && buf[1] === 0x49 && buf[2] === 0x46 && buf[3] === 0x46) return "image/webp";
    if (buf[0] === 0x47 && buf[1] === 0x49 && buf[2] === 0x46) return "image/gif";
    try {
      const headText = new TextDecoder().decode(buf).trim().toLowerCase();
      if (headText.startsWith("<svg") || headText.startsWith("<?xml")) return "image/svg+xml";
    } catch (_) {}
    return "image/jpeg";
  }

  // ---------------------------------------------------------------------------
  // 1. UPGRADE window.MockAPI -> Real LLM + Python Vision + Real Webhook
  // ---------------------------------------------------------------------------
  const origMock = window.MockAPI || {};
  const origGenerateText = origMock.generateText;
  const origRemoveBg = origMock.removeBackground;
  const origSendWebhook = origMock.sendWebhook;

  window.MockAPI = {
    ...origMock,

    generateText: async function (context, type = "marketing", fieldName = "") {
      try {
        const res = await fetch("/api/ai/copy", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fieldName: fieldName || "",
            currentText: String(context || ""),
            hotelContext: String(context || ""),
            tone: type || "campaign",
          }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok && Array.isArray(data.suggestions) && data.suggestions.length > 0) {
            state.aiCalls += 1;
            const pick = data.suggestions[Math.floor(Math.random() * data.suggestions.length)];
            if (typeof window.showToast === "function" && data.provider && data.provider !== "etstur-smart-fallback") {
              window.showToast(`AI (${data.provider}) metin üretti.`, "success");
            }
            return pick;
          }
        }
      } catch (_) {}
      if (typeof origGenerateText === "function") {
        return origGenerateText.call(origMock, context, type, fieldName);
      }
      return String(context || "");
    },

    removeBackground: async function (base64OrUrl) {
      // Try Python FastAPI rembg/BiRefNet studio cutout first if online
      if (state.health?.engines?.aiVisionPython?.online) {
        try {
          const payload = isExternalHttp(base64OrUrl)
            ? { imageUrl: base64OrUrl }
            : { imageBase64: base64OrUrl };
          const res = await fetch("/api/ai/vision", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ action: "remove-bg", payload }),
          });
          if (res.ok) {
            const data = await res.json();
            if (data && data.ok && data.dataUrl) {
              state.visionCalls += 1;
              if (typeof window.showToast === "function") {
                window.showToast(`Python AI (${data.engine || "rembg"}) ile arka plan temizlendi!`, "success");
              }
              return data.dataUrl;
            }
          }
        } catch (_) {}
      }
      if (typeof origRemoveBg === "function") {
        return origRemoveBg.call(origMock, base64OrUrl);
      }
      return base64OrUrl;
    },

    sendWebhook: async function (url, payload) {
      if (!url || !url.includes("http")) throw new Error("Geçersiz Webhook URL");
      try {
        const res = await fetch("/api/webhooks/dispatch", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url, payload }),
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          return { success: true, status: data.status, serverDispatched: true, message: data.message };
        }
      } catch (_) {}
      if (typeof origSendWebhook === "function") {
        return origSendWebhook.call(origMock, url, payload);
      }
      return { success: false };
    },
  };

  // ---------------------------------------------------------------------------
  // 2. UPGRADE Image Fetchers -> Zero-CORS Vercel Edge /api/proxy/image First!
  // ---------------------------------------------------------------------------
  if (window.StageThumbPool && typeof window.StageThumbPool.fetchRawImageBlob === "function") {
    const origThumbFetch = window.StageThumbPool.fetchRawImageBlob.bind(window.StageThumbPool);
    window.StageThumbPool.fetchRawImageBlob = async function (cleanUrl) {
      if (isExternalHttp(cleanUrl)) {
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 8500);
          const resp = await fetch(toBffImageProxy(cleanUrl), {
            signal: ctrl.signal,
            cache: "force-cache",
          });
          clearTimeout(timer);
          if (resp.ok) {
            const blob = await resp.blob();
            if (blob && blob.size >= 64) {
              state.proxyHits += 1;
              return blob;
            }
          }
        } catch (_) {}
      }
      return origThumbFetch(cleanUrl);
    };
  }

  if (typeof window.fetchImageAsBase64 === "function") {
    const origFetchB64 = window.fetchImageAsBase64;
    window.fetchImageAsBase64 = async function (url, cacheObj) {
      const cleanUrl = typeof url === "string" ? url.trim() : "";
      if (isExternalHttp(cleanUrl)) {
        if (cacheObj && cacheObj[cleanUrl]) return cacheObj[cleanUrl];
        try {
          const ctrl = new AbortController();
          const timer = setTimeout(() => ctrl.abort(), 11000);
          const resp = await fetch(toBffImageProxy(cleanUrl), {
            signal: ctrl.signal,
            cache: "force-cache",
          });
          clearTimeout(timer);
          if (resp.ok) {
            let blob = await resp.blob();
            if (blob && blob.size >= 64) {
              if (!blob.type || !blob.type.startsWith("image/")) {
                const head = new Uint8Array(await blob.slice(0, 24).arrayBuffer());
                blob = new Blob([blob], { type: sniffMimeFromHead(head) });
              }
              const b64 = await new Promise((resolve, reject) => {
                const reader = new FileReader();
                reader.onloadend = () => resolve(reader.result);
                reader.onerror = reject;
                reader.readAsDataURL(blob);
              });
              if (typeof b64 === "string" && b64.startsWith("data:")) {
                state.proxyHits += 1;
                if (cacheObj) cacheObj[cleanUrl] = b64;
                return b64;
              }
            }
          }
        } catch (_) {}
      }
      return origFetchB64(url, cacheObj);
    };
  }

  // ---------------------------------------------------------------------------
  // 3. UPGRADE Google Sheets Fetcher -> Zero-CORS Vercel /api/sheets/sync First!
  // ---------------------------------------------------------------------------
  if (typeof window.fetchGoogleSheetData === "function") {
    const origFetchSheets = window.fetchGoogleSheetData;
    window.fetchGoogleSheetData = async function (rawUrl, customTabOrGid = "") {
      try {
        const info =
          typeof window.parseGoogleSheetsUrl === "function"
            ? window.parseGoogleSheetsUrl(rawUrl, customTabOrGid)
            : { rawUrl };
        const res = await fetch("/api/sheets/sync", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ url: rawUrl, tab: customTabOrGid }),
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ok && Array.isArray(data.rawRows) && data.rawRows.length > 0) {
            return {
              rows: data.rawRows,
              info,
              method: "Vercel BFF (0-CORS)",
              source: "Google Sheets (Vercel BFF)",
            };
          }
        }
      } catch (_) {}
      return origFetchSheets(rawUrl, customTabOrGid);
    };
  }

  // ---------------------------------------------------------------------------
  // 4. MULTI-ENGINE LIVE STATUS PILL & DIAGNOSTIC POPOVER (Zero Layout Impact)
  // ---------------------------------------------------------------------------
  function mountEngineBadge() {
    if (document.getElementById("cos-v2-engine-pill")) return;

    const pill = document.createElement("button");
    pill.id = "cos-v2-engine-pill";
    pill.type = "button";
    pill.style.cssText = [
      "position:fixed",
      "bottom:14px",
      "left:76px",
      "z-index:9999",
      "display:inline-flex",
      "align-items:center",
      "gap:8px",
      "padding:6px 12px",
      "border-radius:999px",
      "border:1px solid rgba(59,130,246,0.38)",
      "background:rgba(10,12,18,0.88)",
      "backdrop-filter:blur(14px)",
      "color:#e2e8f0",
      "font:600 11px/1 'JetBrains Mono', monospace",
      "cursor:pointer",
      "box-shadow:0 8px 24px rgba(0,0,0,0.35)",
    ].join(";");
    pill.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:#10b981;display:inline-block;"></span><span>2.0 ENGINE</span>`;

    const drawer = document.createElement("div");
    drawer.id = "cos-v2-engine-drawer";
    drawer.style.cssText = [
      "position:fixed",
      "bottom:52px",
      "left:76px",
      "z-index:9999",
      "width:320px",
      "padding:14px",
      "border-radius:14px",
      "border:1px solid rgba(255,255,255,0.14)",
      "background:rgba(10,12,18,0.96)",
      "backdrop-filter:blur(20px)",
      "color:#f1f5f9",
      "font-family:'Plus Jakarta Sans', system-ui, sans-serif",
      "font-size:12px",
      "box-shadow:0 18px 48px rgba(0,0,0,0.55)",
      "display:none",
    ].join(";");

    function renderDrawer() {
      const e = state.health?.engines || {};
      const llm = e.llmProvider || "fallback";
      const pyOnline = Boolean(e.aiVisionPython?.online);
      const ffOnline = Boolean(e.renderFarmFfmpeg?.online);

      drawer.innerHTML = `
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;">
          <strong style="font-size:12px;letter-spacing:0.02em;">⚡ Creative OS 2.0 Motor Köprüsü</strong>
          <span style="font:700 10px 'JetBrains Mono',monospace;color:#10b981;">AKTİF</span>
        </div>
        <div style="display:grid;gap:6px;font-size:11px;">
          <div style="display:flex;justify-content:space-between;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,0.05);">
            <span>Vercel BFF Proxy (0-CORS)</span>
            <strong style="color:#10b981;">ON (${state.proxyHits})</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,0.05);">
            <span>Gerçek AI Metin (LLM)</span>
            <strong style="color:${llm !== "fallback" ? "#38bdf8" : "#f59e0b"};">${llm.toUpperCase()}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,0.05);">
            <span>Python AI Vision (rembg)</span>
            <strong style="color:${pyOnline ? "#10b981" : "#94a3b8"};">${pyOnline ? "ONLINE" : "DOCKER HAZIR"}</strong>
          </div>
          <div style="display:flex;justify-content:space-between;padding:6px 8px;border-radius:8px;background:rgba(255,255,255,0.05);">
            <span>FFmpeg Render Farm</span>
            <strong style="color:${ffOnline ? "#10b981" : "#94a3b8"};">${ffOnline ? "FARM ONLINE" : "YEREL / DOCKER"}</strong>
          </div>
        </div>
        <div style="margin-top:10px;padding-top:10px;border-top:1px solid rgba(255,255,255,0.1);display:flex;justify-content:space-between;align-items:center;font-size:10px;color:#94a3b8;">
          <span>Mevcut V65 arayüz + 2.0 sunucu gücü</span>
          <a href="/v2-preview" target="_blank" style="color:#60a5fa;text-decoration:none;font-weight:700;">Modüler Lab ↗</a>
        </div>
      `;
    }

    pill.addEventListener("click", () => {
      const open = drawer.style.display === "block";
      drawer.style.display = open ? "none" : "block";
      if (!open) renderDrawer();
    });

    document.body.appendChild(pill);
    document.body.appendChild(drawer);

    fetch("/api/health", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        if (!data) return;
        state.health = data;
        const e = data.engines || {};
        const badges = ["BFF"];
        if (e.llmProvider && e.llmProvider !== "fallback") badges.push(e.llmProvider.toUpperCase());
        if (e.aiVisionPython?.online) badges.push("PyAI");
        if (e.renderFarmFfmpeg?.online) badges.push("FFmpeg");
        pill.innerHTML = `<span style="width:7px;height:7px;border-radius:50%;background:#10b981;display:inline-block;"></span><span>2.0 ${badges.join(" • ")}</span>`;
        if (drawer.style.display === "block") renderDrawer();
      })
      .catch(() => {});
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountEngineBadge);
  } else {
    mountEngineBadge();
  }
})();
