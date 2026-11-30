from __future__ import annotations

import io
import os
from typing import Tuple

import cv2
import numpy as np
from PIL import Image

try:
    from rembg import new_session, remove  # type: ignore

    _REMBG_AVAILABLE = True
except Exception:  # pragma: no cover - optional in lightweight test env
    new_session = None
    remove = None
    _REMBG_AVAILABLE = False

_SESSION = None


def _get_rembg_session():
    global _SESSION
    if not _REMBG_AVAILABLE or new_session is None:
        return None
    if _SESSION is None:
        model_name = os.getenv("REMBG_MODEL", "u2net")
        _SESSION = new_session(model_name)
    return _SESSION


def remove_background_bytes(image_bytes: bytes) -> Tuple[bytes, str]:
    """
    Studio-grade background removal.
    Uses deep-learning rembg (BiRefNet / u2net ONNX) when installed,
    and falls back to OpenCV GrabCut segmentation in minimal environments.
    """
    if _REMBG_AVAILABLE and remove is not None:
        session = _get_rembg_session()
        output = remove(image_bytes, session=session, alpha_matting=True)
        return bytes(output), f"rembg:{os.getenv('REMBG_MODEL', 'u2net')}"

    # Fallback: OpenCV GrabCut foreground extraction
    pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    rgb = np.array(pil_img)
    h, w = rgb.shape[:2]

    mask = np.zeros((h, w), np.uint8)
    bgd_model = np.zeros((1, 65), np.float64)
    fgd_model = np.zeros((1, 65), np.float64)

    margin_x = max(2, int(w * 0.08))
    margin_y = max(2, int(h * 0.08))
    rect = (margin_x, margin_y, max(1, w - 2 * margin_x), max(1, h - 2 * margin_y))

    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)
    cv2.grabCut(bgr, mask, rect, bgd_model, fgd_model, 3, cv2.GC_INIT_WITH_RECT)

    fg_mask = np.where((mask == 2) | (mask == 0), 0, 255).astype("uint8")
    fg_mask = cv2.GaussianBlur(fg_mask, (5, 5), 0)

    rgba = np.dstack((rgb, fg_mask))
    out_buf = io.BytesIO()
    Image.fromarray(rgba, mode="RGBA").save(out_buf, format="PNG")
    return out_buf.getvalue(), "opencv:grabcut-fallback"
