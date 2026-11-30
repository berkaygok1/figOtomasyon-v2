from __future__ import annotations

import base64
import os
from typing import Optional

import httpx
from fastapi import Depends, FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from app.services.bg_remove import remove_background_bytes
from app.services.enhance import enhance_hotel_photo
from app.services.smart_crop import compute_smart_crop

app = FastAPI(
    title="ETSTUR Creative OS 2.0 — AI Vision Service",
    version="2.0.0",
    description="Deep-learning background removal, hotel/pool smart cropping & photo enhancement.",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


def verify_api_key(authorization: Optional[str] = Header(default=None)) -> None:
    expected = (os.getenv("AI_VISION_API_KEY") or "").strip()
    if not expected:
        return
    token = (authorization or "").replace("Bearer ", "").strip()
    if token != expected:
        raise HTTPException(status_code=401, detail="Invalid AI Vision API key")


class ImageSourceRequest(BaseModel):
    imageUrl: Optional[str] = None
    imageBase64: Optional[str] = None


class SmartCropRequest(ImageSourceRequest):
    targetWidth: int = Field(default=1080, ge=64, le=8192)
    targetHeight: int = Field(default=1920, ge=64, le=8192)
    boostWater: bool = True


class EnhanceRequest(ImageSourceRequest):
    upscale: float = Field(default=1.0, ge=1.0, le=2.0)
    waterVibrance: float = Field(default=1.18, ge=1.0, le=1.5)
    sharpen: float = Field(default=0.25, ge=0.0, le=0.8)


async def _load_image_bytes(req: ImageSourceRequest) -> bytes:
    if req.imageBase64:
        raw = req.imageBase64
        if "," in raw:
            raw = raw.split(",", 1)[1]
        return base64.b64decode(raw)
    if req.imageUrl:
        if not req.imageUrl.startswith(("http://", "https://")):
            raise HTTPException(status_code=400, detail="Only http/https image URLs are allowed")
        async with httpx.AsyncClient(timeout=20.0, follow_redirects=True) as client:
            resp = await client.get(req.imageUrl)
            if resp.status_code >= 400:
                raise HTTPException(status_code=502, detail=f"Image fetch failed ({resp.status_code})")
            return resp.content
    raise HTTPException(status_code=400, detail="Provide either imageUrl or imageBase64")


@app.get("/health")
async def health():
    return {
        "ok": True,
        "service": "ai-vision",
        "version": "2.0.0",
        "capabilities": ["remove-bg", "smart-crop", "enhance"],
    }


@app.post("/v1/remove-bg", dependencies=[Depends(verify_api_key)])
async def api_remove_bg(req: ImageSourceRequest):
    raw_bytes = await _load_image_bytes(req)
    out_bytes, engine = remove_background_bytes(raw_bytes)
    b64 = base64.b64encode(out_bytes).decode("ascii")
    return {
        "ok": True,
        "engine": engine,
        "mimeType": "image/png",
        "dataUrl": f"data:image/png;base64,{b64}",
    }


@app.post("/v1/smart-crop", dependencies=[Depends(verify_api_key)])
async def api_smart_crop(req: SmartCropRequest):
    raw_bytes = await _load_image_bytes(req)
    result = compute_smart_crop(
        raw_bytes,
        target_width=req.targetWidth,
        target_height=req.targetHeight,
        boost_water=req.boostWater,
    )
    return {"ok": True, **result}


@app.post("/v1/enhance", dependencies=[Depends(verify_api_key)])
async def api_enhance(req: EnhanceRequest):
    raw_bytes = await _load_image_bytes(req)
    out_bytes = enhance_hotel_photo(
        raw_bytes,
        upscale=req.upscale,
        water_vibrance=req.waterVibrance,
        sharpen=req.sharpen,
    )
    b64 = base64.b64encode(out_bytes).decode("ascii")
    return {
        "ok": True,
        "mimeType": "image/jpeg",
        "dataUrl": f"data:image/jpeg;base64,{b64}",
    }
