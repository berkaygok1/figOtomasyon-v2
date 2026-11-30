from __future__ import annotations

import io
import cv2
import numpy as np
from PIL import Image


def enhance_hotel_photo(
    image_bytes: bytes,
    upscale: float = 1.0,
    water_vibrance: float = 1.15,
    sharpen: float = 0.25,
) -> bytes:
    """
    Enhances resort & hotel photography:
      - LAB CLAHE balanced exposure & local contrast
      - Selective turquoise water / sky vibrance boost
      - Subtle unsharp mask for crisp ad rendering
      - Optional Lanczos upscaling up to 2x
    """
    pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    if upscale > 1.01:
        clamped = min(2.0, upscale)
        new_size = (int(pil_img.width * clamped), int(pil_img.height * clamped))
        pil_img = pil_img.resize(new_size, Image.Resampling.LANCZOS)

    rgb = np.array(pil_img)
    bgr = cv2.cvtColor(rgb, cv2.COLOR_RGB2BGR)

    # 1. CLAHE on L channel in LAB color space
    lab = cv2.cvtColor(bgr, cv2.COLOR_BGR2LAB)
    l_ch, a_ch, b_ch = cv2.split(lab)
    clahe = cv2.createCLAHE(clipLimit=1.8, tileGridSize=(8, 8))
    l_enhanced = clahe.apply(l_ch)
    bgr = cv2.cvtColor(cv2.merge((l_enhanced, a_ch, b_ch)), cv2.COLOR_LAB2BGR)

    # 2. Selective turquoise/pool vibrance in HSV
    if water_vibrance > 1.0:
        hsv = cv2.cvtColor(bgr, cv2.COLOR_BGR2HSV).astype(np.float32)
        h_ch = hsv[:, :, 0]
        s_ch = hsv[:, :, 1]
        water_mask = (h_ch >= 78) & (h_ch <= 130) & (s_ch >= 35)
        boost = min(1.5, water_vibrance)
        s_ch[water_mask] = np.clip(s_ch[water_mask] * boost, 0, 255)
        hsv[:, :, 1] = s_ch
        bgr = cv2.cvtColor(hsv.astype(np.uint8), cv2.COLOR_HSV2BGR)

    # 3. Unsharp mask
    if sharpen > 0.01:
        blurred = cv2.GaussianBlur(bgr, (0, 0), 1.4)
        bgr = cv2.addWeighted(bgr, 1.0 + min(0.8, sharpen), blurred, -min(0.8, sharpen), 0)

    out_rgb = cv2.cvtColor(bgr, cv2.COLOR_BGR2RGB)
    buf = io.BytesIO()
    Image.fromarray(out_rgb, mode="RGB").save(buf, format="JPEG", quality=93, optimize=True)
    return buf.getvalue()
