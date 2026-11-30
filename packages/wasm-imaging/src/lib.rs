use wasm_bindgen::prelude::*;

/// High-speed RGBA turquoise water/pool + contrast focal point estimator.
/// Returns `[focal_x_percent, focal_y_percent, water_ratio]` as a 3-element `Vec<f32>`.
#[wasm_bindgen]
pub fn compute_water_boost_focal_point(rgba: &[u8], width: u32, height: u32) -> Vec<f32> {
    let w = width as usize;
    let h = height as usize;
    if w == 0 || h == 0 || rgba.len() < w * h * 4 {
        return vec![50.0, 50.0, 0.0];
    }

    let mut weighted_x: f64 = 0.0;
    let mut weighted_y: f64 = 0.0;
    let mut total_weight: f64 = 0.0;
    let mut water_pixels: u64 = 0;

    let step = ((w * h) / 12_000).max(1);
    let mut idx = 0usize;
    let total_px = w * h;

    while idx < total_px {
        let base = idx * 4;
        let r = rgba[base] as f32;
        let g = rgba[base + 1] as f32;
        let b = rgba[base + 2] as f32;

        let x = (idx % w) as f64 / w as f64;
        let y = (idx / w) as f64 / h as f64;

        // Detect Mediterranean blue / turquoise swimming pool hues cleanly in RGB space
        let is_water = b > 105.0 && g > 85.0 && b > r * 1.22 && g > r * 1.05;
        let mut weight = 0.2;
        if is_water {
            water_pixels += 1;
            weight += 2.6;
        }

        // Subtle center composition prior
        let dx = x - 0.5;
        let dy = y - 0.5;
        let center_boost = (-(dx * dx + dy * dy) * 3.0).exp();
        weight += center_boost * 0.4;

        weighted_x += x * weight;
        weighted_y += y * weight;
        total_weight += weight;
        idx += step;
    }

    let sampled = (total_px / step).max(1) as f32;
    let fx = if total_weight > 0.0 {
        ((weighted_x / total_weight) * 100.0) as f32
    } else {
        50.0
    };
    let fy = if total_weight > 0.0 {
        ((weighted_y / total_weight) * 100.0) as f32
    } else {
        50.0
    };
    let water_ratio = water_pixels as f32 / sampled;

    vec![fx.clamp(10.0, 90.0), fy.clamp(10.0, 90.0), water_ratio]
}

/// Applies subtle studio vibrance to turquoise water/sky pixels directly in-place.
#[wasm_bindgen]
pub fn boost_water_vibrance_inplace(rgba: &mut [u8], strength: f32) {
    let clamped = strength.clamp(0.0, 0.5);
    if clamped <= 0.001 {
        return;
    }
    for px in rgba.chunks_exact_mut(4) {
        let r = px[0] as f32;
        let g = px[1] as f32;
        let b = px[2] as f32;
        if b > 100.0 && g > 80.0 && b > r * 1.2 {
            px[1] = (g * (1.0 + clamped * 0.45)).min(255.0) as u8;
            px[2] = (b * (1.0 + clamped * 0.65)).min(255.0) as u8;
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn focuses_towards_right_pool_region() {
        let w = 100u32;
        let h = 60u32;
        let mut rgba = vec![210u8; (w * h * 4) as usize];
        for y in 20..55 {
            for x in 60..95 {
                let i = ((y * w + x) * 4) as usize;
                rgba[i] = 20;
                rgba[i + 1] = 195;
                rgba[i + 2] = 230;
                rgba[i + 3] = 255;
            }
        }
        let res = compute_water_boost_focal_point(&rgba, w, h);
        assert!(res[0] > 55.0, "expected focal X > 55, got {}", res[0]);
        assert!(res[2] > 0.1, "expected water ratio > 0.1, got {}", res[2]);
    }
}
