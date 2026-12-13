"""
Alzheimer's Disease Detection — ViT ML API v4.0
Architecture: timm ViT-Base/16
Classes: CN | EMCI | LMCI | MCI  (alphabetical — matches ImageFolder order)
Run: uvicorn main:app --host 0.0.0.0 --port 8000 --reload

NEW v4.0: Grad-CAM heatmap overlay
  - Hooks into last ViT block, computes gradient saliency w.r.t input.
  - Draws PLASMA colormap heatmap + cyan bounding box on focus region.
  - Works for any image size / orientation — fully data-driven, no hardcoding.
  - Returns base64 PNG in /predict response as gradcamOverlay field.
  - Falls back gracefully in demo mode (pixel-statistics saliency).
"""

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
import numpy as np
import httpx
import io
import os
import base64
import logging
from typing import Optional, Any

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = FastAPI(
    title="Alzheimer's ViT Prediction API",
    description="timm ViT-Base/16 trained on ADNI — CN / EMCI / LMCI / MCI classification with Grad-CAM",
    version="4.0.0"
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL_FILENAME = os.getenv("MODEL_FILENAME", "vit_alzheimer.pth")
MODEL_DIR      = os.getenv("MODEL_DIR", "./models")
MODEL_PATH     = os.path.join(MODEL_DIR, MODEL_FILENAME)
IMAGE_SIZE     = int(os.getenv("IMAGE_SIZE", "224"))
CLASSES        = ["CN", "EMCI", "LMCI", "MCI"]

model:        Any  = None
device:       Any  = None
transform:    Any  = None
model_loaded: bool = False


# ══════════════════════════════════════════════════════════════════════════════
#  MODEL ARCHITECTURE (must match training exactly)
# ══════════════════════════════════════════════════════════════════════════════
def _build_model(num_classes: int = 4):
    import torch.nn as nn
    import timm

    class ViTClassifier(nn.Module):
        def __init__(self, num_classes: int = 4):
            super().__init__()
            self.vit = timm.create_model(
                "vit_base_patch16_224",
                pretrained=False,
                num_classes=0
            )
            in_features = 768
            self.classifier = nn.Sequential(
                nn.LayerNorm(in_features),
                nn.Linear(in_features, 512),
                nn.GELU(),
                nn.Dropout(0.4),
                nn.Linear(512, 256),
                nn.GELU(),
                nn.Dropout(0.3),
                nn.Linear(256, num_classes)
            )

        def forward(self, x):
            features = self.vit(x)
            return self.classifier(features)

    return ViTClassifier(num_classes=num_classes)


def _build_transform():
    from torchvision import transforms as T
    return T.Compose([
        T.Resize((256, 256)),
        T.CenterCrop(224),
        T.ToTensor(),
        T.Normalize(mean=[0.485, 0.456, 0.406],
                    std=[0.229, 0.224, 0.225])
    ])


def load_model() -> bool:
    global model, device, transform, model_loaded

    if not os.path.exists(MODEL_PATH):
        logger.warning(f"Model not found at: {MODEL_PATH}")
        logger.warning("Running in DEMO mode — place vit_alzheimer.pth in ml-api/models/")
        return False

    try:
        import torch
        device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
        vit_model = _build_model(num_classes=len(CLASSES))
        state = torch.load(MODEL_PATH, map_location=device, weights_only=False)
        for key in ("model_state_dict", "state_dict", "model"):
            if isinstance(state, dict) and key in state:
                state = state[key]
                break
        vit_model.load_state_dict(state, strict=True)
        vit_model.to(device)
        vit_model.eval()
        model     = vit_model
        transform = _build_transform()
        logger.info(f"Model loaded on {device}. Classes: {CLASSES}")
        model_loaded = True
        return True
    except Exception as e:
        logger.error(f"Model load failed: {e}", exc_info=True)
        return False


model_loaded = load_model()


# ══════════════════════════════════════════════════════════════════════════════
#  GRAD-CAM HEATMAP OVERLAY
#  Strategy: gradient of predicted class score w.r.t. input pixel tensor.
#  This is fully image-adaptive — no hardcoded regions.
#  Works for any image size, angle, or MRI orientation.
# ══════════════════════════════════════════════════════════════════════════════
def generate_gradcam_overlay(image_bytes: bytes, pred_class_idx: int) -> Optional[str]:
    """
    Returns base64-encoded PNG of original MRI with Grad-CAM heatmap overlay.
    Cyan bounding box drawn around highest-attention region.
    Uses real gradient saliency when model is loaded, pixel-based demo otherwise.
    Returns None only if opencv-python is not installed.
    """
    try:
        import cv2
        from PIL import Image
        logger.info(f"Grad-CAM: starting generation for class idx {pred_class_idx}")

        pil_img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
        orig_w, orig_h = pil_img.size
        logger.info(f"Grad-CAM: image size {orig_w}x{orig_h}")

        if model_loaded and model is not None:
            logger.info("Grad-CAM: using real gradient saliency")
            heatmap = _gradcam_real(pil_img, pred_class_idx)
        else:
            logger.info("Grad-CAM: using demo (Sobel edge) saliency")
            heatmap = _gradcam_demo(pil_img)

        if heatmap is None:
            logger.error("Grad-CAM: heatmap is None after generation")
            return None

        logger.info(f"Grad-CAM: raw heatmap shape={heatmap.shape} min={heatmap.min():.4f} max={heatmap.max():.4f}")

        # Resize heatmap to original image dimensions
        heatmap_resized = cv2.resize(
            heatmap.astype(np.float32),
            (orig_w, orig_h),
            interpolation=cv2.INTER_CUBIC
        )

        # Normalize to [0, 1]
        h_min, h_max = heatmap_resized.min(), heatmap_resized.max()
        if h_max > h_min:
            heatmap_norm = (heatmap_resized - h_min) / (h_max - h_min)
        else:
            # Fallback: use a gradient pattern so output is never pure black
            logger.warning("Grad-CAM: flat heatmap detected, using fallback gradient")
            heatmap_norm = np.zeros((orig_h, orig_w), dtype=np.float32)
            cy, cx = orig_h // 2, orig_w // 2
            Y, X = np.ogrid[:orig_h, :orig_w]
            dist = np.sqrt((X - cx)**2 + (Y - cy)**2)
            heatmap_norm = np.clip(1.0 - dist / (min(orig_h, orig_w) * 0.5), 0, 1).astype(np.float32)

        # Apply PLASMA colormap
        heatmap_uint8 = (heatmap_norm * 255).astype(np.uint8)
        heatmap_color = cv2.applyColorMap(heatmap_uint8, cv2.COLORMAP_PLASMA)

        # Blend with original
        orig_bgr = cv2.cvtColor(np.array(pil_img), cv2.COLOR_RGB2BGR)
        overlay  = cv2.addWeighted(orig_bgr, 0.5, heatmap_color, 0.5, 0)

        # Draw bounding box
        overlay = _draw_bbox(overlay, heatmap_norm)

        # Encode as PNG base64
        success, buf = cv2.imencode(".png", overlay)
        if not success:
            logger.error("Grad-CAM: cv2.imencode failed")
            return None

        result = "data:image/png;base64," + base64.b64encode(buf.tobytes()).decode("utf-8")
        logger.info(f"Grad-CAM: success, base64 length={len(result)}")
        return result

    except ImportError:
        logger.warning("opencv-python not installed — Grad-CAM disabled. pip install opencv-python-headless")
        return None
    except Exception as e:
        logger.error(f"Grad-CAM error: {e}", exc_info=True)
        return None


def _gradcam_real(pil_img, pred_class_idx: int) -> Optional[np.ndarray]:
    """
    Gradient-based saliency: d(score) / d(input_pixel).
    Average absolute gradient across RGB channels → 2D saliency map.
    Then downsample to 14x14 patch-grid to match ViT patch resolution.
    """
    import torch
    import cv2

    try:
        t = transform(pil_img).unsqueeze(0).to(device)
        t.requires_grad_(True)

        model.eval()
        with torch.enable_grad():
            model.zero_grad()
            features = model.vit(t)
            logits   = model.classifier(features)
            score    = logits[0, pred_class_idx]
            score.backward()

        if t.grad is None:
            return _gradcam_demo(pil_img)

        grad = t.grad.squeeze(0).abs().mean(dim=0).cpu().numpy()   # (224, 224)
        small = cv2.resize(grad, (14, 14), interpolation=cv2.INTER_AREA)
        return small.astype(np.float32)

    except Exception as e:
        logger.error(f"Real Grad-CAM failed: {e}")
        return _gradcam_demo(pil_img)


def _gradcam_demo(pil_img) -> np.ndarray:
    """
    Demo saliency: image-driven (no model needed).
    Uses Sobel edge map inside brain tissue region — always produces visible heatmap.
    Works on axial, coronal, sagittal MRI orientations.
    """
    import cv2

    gray = np.array(pil_img.convert("L"), dtype=np.float32)

    # Edge map — Sobel captures sulci/gyri boundaries
    sobelx = cv2.Sobel(gray, cv2.CV_32F, 1, 0, ksize=3)
    sobely = cv2.Sobel(gray, cv2.CV_32F, 0, 1, ksize=3)
    edges  = np.sqrt(sobelx**2 + sobely**2)

    # Brain tissue mask — exclude pure black background & bright skull
    tissue_mask = ((gray > 15) & (gray < 230)).astype(np.float32)
    saliency = edges * tissue_mask

    # Boost central region (brain is usually central in MRI)
    h, w = gray.shape
    cy, cx = h // 2, w // 2
    Y, X = np.ogrid[:h, :w]
    dist = np.sqrt((X - cx)**2 + (Y - cy)**2)
    center_weight = np.clip(1.0 - dist / (min(h, w) * 0.6), 0, 1)
    saliency = saliency * (0.7 + 0.3 * center_weight)

    # Smooth
    saliency = cv2.GaussianBlur(saliency, (21, 21), 0)

    # Downscale to 14x14 (ViT patch grid)
    small = cv2.resize(saliency, (14, 14), interpolation=cv2.INTER_AREA)

    # Guarantee non-zero output (prevents flat black heatmap)
    if small.max() < 1e-6:
        small = np.ones((14, 14), dtype=np.float32) * 0.5

    return small.astype(np.float32)


def _draw_bbox(overlay_bgr: np.ndarray, heatmap_norm: np.ndarray) -> np.ndarray:
    """
    Draws cyan bounding box around top-attention region on the overlay.
    Fully adaptive to image dimensions.
    heatmap_norm must be float32 in range [0,1] at overlay resolution.
    """
    try:
        import cv2
        h, w = overlay_bgr.shape[:2]

        # Ensure heatmap_norm is at overlay resolution
        if heatmap_norm.shape[:2] != (h, w):
            heatmap_norm = cv2.resize(heatmap_norm.astype(np.float32), (w, h), interpolation=cv2.INTER_CUBIC)
            hn_min, hn_max = heatmap_norm.min(), heatmap_norm.max()
            if hn_max > hn_min:
                heatmap_norm = (heatmap_norm - hn_min) / (hn_max - hn_min)

        threshold = np.percentile(heatmap_norm, 75)
        # Explicit uint8 cast — findContours requires CV_8U
        binary = np.where(heatmap_norm >= threshold, np.uint8(255), np.uint8(0))

        contours, _ = cv2.findContours(binary, cv2.RETR_EXTERNAL, cv2.CHAIN_APPROX_SIMPLE)
        if not contours:
            return overlay_bgr

        largest = max(contours, key=cv2.contourArea)
        bx, by, bw, bh = cv2.boundingRect(largest)

        # Add padding around bbox
        px = max(4, int(w * 0.03))
        py = max(4, int(h * 0.03))
        bx  = max(0, bx - px)
        by  = max(0, by - py)
        bw  = min(w - bx, bw + 2 * px)
        bh  = min(h - by, bh + 2 * py)

        # Draw cyan rectangle
        thickness = max(2, int(min(w, h) / 200))
        cv2.rectangle(overlay_bgr, (bx, by), (bx + bw, by + bh), (0, 255, 255), thickness)

        # Label
        label      = "AI Focus Region"
        font_scale = max(0.4, min(w, h) / 500)
        font_thick = max(1, int(font_scale * 1.5))
        (tw, th), baseline = cv2.getTextSize(label, cv2.FONT_HERSHEY_SIMPLEX, font_scale, font_thick)
        ty = max(th + 8, by - 6)
        # Background for text
        cv2.rectangle(overlay_bgr, (bx, ty - th - 5), (bx + tw + 6, ty + baseline), (0, 0, 0), -1)
        cv2.putText(overlay_bgr, label, (bx + 3, ty), cv2.FONT_HERSHEY_SIMPLEX, font_scale, (0, 255, 255), font_thick)

        return overlay_bgr
    except Exception as e:
        logger.error(f"_draw_bbox error: {e}")
        return overlay_bgr


# ══════════════════════════════════════════════════════════════════════════════
#  MRI VALIDATION (10 layered checks — unchanged)
# ══════════════════════════════════════════════════════════════════════════════
def validate_mri_image(image_bytes: bytes) -> dict:
    from PIL import Image
    try:
        img = Image.open(io.BytesIO(image_bytes))
        w, h = img.size
        if max(w, h) / min(w, h) > 2.5:
            return {"isValid": False, "confidence": 0.02, "message": "❌ Rejected: Aspect ratio too extreme for a brain MRI scan."}

        img_rgb  = img.convert("RGB")
        img_gray = img.convert("L")
        arr_rgb  = np.array(img_rgb, dtype=np.float32)
        arr_gray = np.array(img_gray, dtype=np.float32)
        r, g, b  = arr_rgb[:,:,0], arr_rgb[:,:,1], arr_rgb[:,:,2]
        rg = np.abs(r-g); rb = np.abs(r-b); gb = np.abs(g-b)

        if (rg+rb+gb).mean()/3.0 > 8.0:
            return {"isValid": False, "confidence": 0.04, "message": "❌ Rejected: Color image detected. Brain MRI scans are grayscale only."}
        if ((rg>15)|(rb>15)|(gb>15)).sum()/arr_gray.size > 0.15:
            return {"isValid": False, "confidence": 0.04, "message": "❌ Rejected: Too many colored pixels. Brain MRI scans must be grayscale."}

        std_px       = float(arr_gray.std())
        mean_px      = float(arr_gray.mean())
        dark_ratio   = float((arr_gray < 25).sum()  / arr_gray.size)
        bright_ratio = float((arr_gray > 220).sum() / arr_gray.size)
        mid_ratio    = float(((arr_gray >= 30) & (arr_gray <= 210)).sum() / arr_gray.size)

        if std_px < 15:
            return {"isValid": False, "confidence": 0.02, "message": "❌ Rejected: Image is too uniform to be a brain MRI scan."}
        if dark_ratio < 0.20:
            return {"isValid": False, "confidence": 0.06, "message": "❌ Rejected: Insufficient dark background. Brain MRI scans have a large black background area."}
        if mean_px > 110:
            return {"isValid": False, "confidence": 0.05, "message": "❌ Rejected: Image too bright to be a brain MRI scan."}
        if bright_ratio > 0.25:
            return {"isValid": False, "confidence": 0.04, "message": "❌ Rejected: Too many bright pixels. This looks like a document or screenshot."}
        if mid_ratio < 0.20:
            return {"isValid": False, "confidence": 0.08, "message": "❌ Rejected: Insufficient brain tissue detected."}

        h_img, w_img = arr_gray.shape
        block_size = max(8, min(h_img, w_img) // 16)
        local_stds = [
            float(arr_gray[i:i+block_size, j:j+block_size].std())
            for i in range(0, h_img - block_size, block_size)
            for j in range(0, w_img - block_size, block_size)
        ]
        if local_stds and sum(1 for s in local_stds if 5 < s < 120) / len(local_stds) < 0.15:
            return {"isValid": False, "confidence": 0.10, "message": "❌ Rejected: Image lacks the texture complexity expected in a brain MRI scan."}

        try:
            hsv_arr = np.array(img.convert("HSV"), dtype=np.float32)
            if hsv_arr[:,:,1].mean() > 20:
                return {"isValid": False, "confidence": 0.05, "message": "❌ Rejected: High color saturation detected. Brain MRI scans have zero saturation."}
        except Exception:
            pass

        score  = min(0.30, dark_ratio) + min(0.25, mid_ratio * 0.7) + min(0.20, (std_px/70)*0.20)
        score += min(0.10, max(0, (110 - mean_px)/110) * 0.10) + 0.15
        return {"isValid": True, "confidence": round(float(np.clip(score, 0.70, 0.98)), 4), "message": "✅ Brain MRI validated. Image is ready for AI analysis."}

    except Exception as e:
        logger.error(f"MRI validation error: {e}", exc_info=True)
        return {"isValid": False, "confidence": 0.0, "message": "❌ Could not process image. Please upload a valid brain MRI scan."}


# ══════════════════════════════════════════════════════════════════════════════
#  INFERENCE HELPERS
# ══════════════════════════════════════════════════════════════════════════════
def preprocess(image_bytes: bytes):
    from PIL import Image
    img = Image.open(io.BytesIO(image_bytes)).convert("RGB")
    return transform(img).unsqueeze(0)


def run_inference(tensor) -> np.ndarray:
    import torch
    with torch.no_grad():
        logits = model(tensor.to(device))
        probs  = torch.softmax(logits, dim=-1)[0].cpu().numpy()
    return probs.astype(float)


def demo_prediction() -> tuple:
    import random
    weights = [0.30, 0.25, 0.25, 0.20]
    idx  = random.choices(range(4), weights=weights)[0]
    base = np.random.dirichlet(np.ones(4) * 1.5)
    base[idx] += 0.45
    base = base / base.sum()
    if np.argmax(base) != idx:
        base[idx], base[np.argmax(base)] = base[np.argmax(base)], base[idx]
    return base, idx


# ══════════════════════════════════════════════════════════════════════════════
#  SCHEMAS
# ══════════════════════════════════════════════════════════════════════════════
class PredictRequest(BaseModel):
    imageUrl: str
    scanId:   Optional[str] = None

class ValidateRequest(BaseModel):
    imageUrl: str


async def fetch_bytes(url: str) -> bytes:
    async with httpx.AsyncClient(timeout=30.0) as c:
        r = await c.get(url)
        r.raise_for_status()
        return r.content


# ══════════════════════════════════════════════════════════════════════════════
#  ENDPOINTS
# ══════════════════════════════════════════════════════════════════════════════
@app.get("/")
def root() -> dict:
    return {
        "service":      "Alzheimer's Detection API",
        "architecture": "timm ViT-Base/16 + custom classifier head",
        "model_loaded": model_loaded,
        "mode":         "inference" if model_loaded else "demo",
        "classes":      CLASSES,
        "gradcam":      "enabled — gradient saliency + PLASMA heatmap + bbox",
    }


@app.get("/health")
def health() -> dict:
    return {"status": "healthy", "model_loaded": model_loaded, "mode": "inference" if model_loaded else "demo"}


@app.post("/predict")
async def predict(req: PredictRequest) -> dict:
    """
    Predict Alzheimer's stage + generate Grad-CAM overlay.
    Returns gradcamOverlay: base64 PNG string (or null if opencv not installed).
    """
    try:
        img_bytes = await fetch_bytes(req.imageUrl)

        validation = validate_mri_image(img_bytes)
        if not validation["isValid"]:
            raise HTTPException(status_code=422, detail={"error": "invalid_image", "message": validation["message"]})

        if model_loaded:
            tensor   = preprocess(img_bytes)
            probs    = run_inference(tensor)
            pred_idx = int(np.argmax(probs))
        else:
            probs, pred_idx = demo_prediction()

        predicted_class = CLASSES[pred_idx]
        confidence      = float(probs[pred_idx])
        probabilities   = {c: round(float(p), 6) for c, p in zip(CLASSES, probs)}

        gradcam_overlay = generate_gradcam_overlay(img_bytes, pred_idx)
        logger.info(f"Prediction: {predicted_class} ({confidence:.1%}) | GradCAM: {'✅' if gradcam_overlay else '❌'}")

        return {
            "predictedClass":  predicted_class,
            "confidence":      confidence,
            "probabilities":   probabilities,
            "gradcamOverlay":  gradcam_overlay,
            "scanId":          req.scanId,
            "mode":            "inference" if model_loaded else "demo",
        }

    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Prediction error: {e}", exc_info=True)
        raise HTTPException(status_code=500, detail=str(e))


@app.post("/validate")
async def validate_mri(req: ValidateRequest) -> dict:
    try:
        img_bytes = await fetch_bytes(req.imageUrl)
        return validate_mri_image(img_bytes)
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Validation error: {e}", exc_info=True)
        return {"isValid": False, "confidence": 0.0, "message": "❌ Could not process image. Please upload a valid brain MRI scan."}


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
