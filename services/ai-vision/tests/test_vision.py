from __future__ import annotations

import base64
import io

import numpy as np
from fastapi.testclient import TestClient
from PIL import Image

from app.main import app


def _make_sample_hotel_image_b64() -> str:
    """Generates a synthetic resort photo with a bright turquoise pool on the right side."""
    arr = np.full((180, 320, 3), (220, 210, 195), dtype=np.uint8)
    # Turquoise swimming pool block on the right-lower side
    arr[70:160, 190:305] = (20, 190, 220)
    # Crisp architectural lines
    arr[20:65, 200:300] = (245, 245, 250)
    buf = io.BytesIO()
    Image.fromarray(arr, mode="RGB").save(buf, format="PNG")
    return "data:image/png;base64," + base64.b64encode(buf.getvalue()).decode("ascii")


def test_health():
    client = TestClient(app)
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert "smart-crop" in body["capabilities"]


def test_smart_crop_focuses_on_pool():
    client = TestClient(app)
    payload = {
        "imageBase64": _make_sample_hotel_image_b64(),
        "targetWidth": 1080,
        "targetHeight": 1920,
        "boostWater": True,
    }
    resp = client.post("/v1/smart-crop", json=payload)
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["waterDetectedRatio"] > 0.1
    assert body["focalPoint"]["xPercent"] > 50.0


def test_enhance_hotel_photo():
    client = TestClient(app)
    payload = {
        "imageBase64": _make_sample_hotel_image_b64(),
        "upscale": 1.25,
        "waterVibrance": 1.2,
    }
    resp = client.post("/v1/enhance", json=payload)
    assert resp.status_code == 200
    body = resp.json()
    assert body["ok"] is True
    assert body["dataUrl"].startswith("data:image/jpeg;base64,")
