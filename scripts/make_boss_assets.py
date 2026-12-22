import os
from PIL import Image, ImageDraw

RAW_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/b4162154-cd46-43bd-a9b3-7ac44954e9d5"
OUT_DIR = "/home/antigravity/gothic-anime-arpg/public/assets"
QA_PATH = "/tmp/boss_art_qa.png"

# (key, src_path, portrait_cx_frac, portrait_cy_frac, portrait_span_h_frac, cutin_cy_frac, cutin_span_w_frac)
SPECS = [
    ("boss_wood", f"{RAW_DIR}/boss_wood_gothic_art_1797936211915.jpg", 0.54, 0.34, 0.58, 0.36, 0.72),
    ("boss_earth", f"{RAW_DIR}/boss_earth_gothic_art_1797936218986.jpg", 0.55, 0.28, 0.56, 0.31, 0.72),
    ("boss_water", f"{RAW_DIR}/boss_water_gothic_art_1797936233839.jpg", 0.62, 0.31, 0.56, 0.33, 0.74),
    ("boss_fire", f"{RAW_DIR}/boss_fire_gothic_art_1797936230459.jpg", 0.61, 0.31, 0.56, 0.33, 0.74),
    ("boss_belial", f"{RAW_DIR}/boss_belial_gothic_art_1797936219318.jpg", 0.56, 0.27, 0.54, 0.29, 0.72),
]


def clamp(v: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, v))


def crop_center(im: Image.Image, cx_f: float, cy_f: float, crop_w: float, crop_h: float) -> Image.Image:
    w, h = im.size
    cw = min(w, crop_w)
    ch = min(h, crop_h)
    x0 = clamp(w * cx_f - cw * 0.5, 0, w - cw)
    y0 = clamp(h * cy_f - ch * 0.5, 0, h - ch)
    return im.crop((int(round(x0)), int(round(y0)), int(round(x0 + cw)), int(round(y0 + ch))))


def main() -> None:
    os.makedirs(OUT_DIR, exist_ok=True)
    qa_w = 300 + 16 + 720 + 24
    qa_h = len(SPECS) * 260 + 20
    qa = Image.new("RGB", (qa_w, qa_h), (18, 15, 13))
    draw = ImageDraw.Draw(qa)

    for idx, (key, src_path, pcx, pcy, pspan_h, ccy, cspan_w) in enumerate(SPECS):
        im = Image.open(src_path).convert("RGB")
        w, h = im.size

        # Square 300x300 portrait
        p_side = h * pspan_h
        portrait = crop_center(im, pcx, pcy, p_side, p_side).resize((300, 300), Image.Resampling.LANCZOS)
        p_out = os.path.join(OUT_DIR, f"{key}_portrait.jpg")
        portrait.save(p_out, "JPEG", quality=86, optimize=True)

        # Wide 3:1 (720x240) cut-in banner
        c_w = w * cspan_w
        c_h = c_w / 3.0
        if c_h > h:
            c_h = h
            c_w = c_h * 3.0
        # Bias horizontally toward face/action slightly
        c_cx = clamp(pcx, 0.48, 0.62)
        cutin = crop_center(im, c_cx, ccy, c_w, c_h).resize((720, 240), Image.Resampling.LANCZOS)
        c_out = os.path.join(OUT_DIR, f"{key}_cutin.jpg")
        cutin.save(c_out, "JPEG", quality=86, optimize=True)

        pkb = os.path.getsize(p_out) / 1024
        ckb = os.path.getsize(c_out) / 1024
        print(f"{key}: portrait={pkb:.1f} KB, cutin={ckb:.1f} KB")

        oy = 10 + idx * 260
        qa.paste(portrait.resize((240, 240), Image.Resampling.LANCZOS), (12, oy + 10))
        qa.paste(cutin, (272, oy + 10))
        draw.text((16, oy + 12), f"{key}_portrait", fill=(255, 224, 150))
        draw.text((278, oy + 12), f"{key}_cutin", fill=(255, 224, 150))

    qa.save(QA_PATH, "PNG")
    print(f"QA saved to {QA_PATH}")


if __name__ == "__main__":
    main()
