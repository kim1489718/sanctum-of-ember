import math
import os
from collections import deque
from PIL import Image, ImageDraw

RAW_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/b4162154-cd46-43bd-a9b3-7ac44954e9d5"
OUT_DIR = "/home/antigravity/gothic-anime-arpg/public/assets/sprites"
QA_PATH = "/tmp/sprites_qa_preview.png"

SPRITES = [
    ("aoi", f"{RAW_DIR}/sprite_aoi_raw_1797899958136.jpg", 340),
    ("edel", f"{RAW_DIR}/sprite_edel_raw_1797899959516.jpg", 340),
    ("skeleton_warrior", f"{RAW_DIR}/sprite_skeleton_warrior_raw_1797899960000.jpg", 340),
    ("skeleton_mage", f"{RAW_DIR}/sprite_skeleton_mage_raw_1797899961406.jpg", 340),
    ("hell_demon", f"{RAW_DIR}/sprite_hell_demon_raw_1797899961852.jpg", 370),
    ("boss_belial", f"{RAW_DIR}/sprite_boss_belial_raw_1797899960801.jpg", 440),
    ("scarlet", f"{RAW_DIR}/sprite_scarlet_raw_1797918089641.jpg", 340),
    ("sylvia", f"{RAW_DIR}/sprite_sylvia_raw_1797918085997.jpg", 340),
    ("boss_wood", f"{RAW_DIR}/sprite_boss_wood_raw_1797936275175.jpg", 420),
    ("boss_water", f"{RAW_DIR}/sprite_boss_water_raw_1797936272954.jpg", 420),
    ("boss_earth", f"{RAW_DIR}/sprite_boss_earth_raw_1797936278584.jpg", 420),
    ("boss_fire", f"{RAW_DIR}/sprite_boss_fire_raw_1797936337117.jpg", 420),
]

WORK_SIZE = 640


def clamp(v: float, lo: float = 0.0, hi: float = 255.0) -> int:
    return int(max(lo, min(hi, round(v))))


def median(vals):
    s = sorted(vals)
    return s[len(s) // 2]


def process_sprite(name: str, src_path: str, out_size: int) -> Image.Image:
    im = Image.open(src_path).convert("RGB").resize((WORK_SIZE, WORK_SIZE), Image.Resampling.LANCZOS)
    px = im.load()
    w, h = im.size

    # Sample border median color as reference background
    br, bg, bb = [], [], []
    for x in range(0, w, 4):
        for y in (2, h - 3):
            r, g, b = px[x, y]
            br.append(r); bg.append(g); bb.append(b)
    for y in range(0, h, 4):
        for x in (2, w - 3):
            r, g, b = px[x, y]
            br.append(r); bg.append(g); bb.append(b)
    bg_r, bg_g, bg_b = median(br), median(bg), median(bb)
    is_green_bg = bg_g > bg_r + 60 and bg_g > bg_b + 60

    def bg_dist(r, g, b):
        return math.sqrt((r - bg_r) ** 2 + (g - bg_g) ** 2 + (b - bg_b) ** 2)

    def mag_dom(r, g, b):
        return min(r, b) - g

    def green_dom(r, g, b):
        return g - max(r, b)

    def is_exterior_bg(r, g, b):
        d = bg_dist(r, g, b)
        if is_green_bg:
            gd = green_dom(r, g, b)
            if d < 95:
                return True
            if g > 130 and gd > 48:
                return True
            return False
        mag = mag_dom(r, g, b)
        if d < 88:
            return True
        if r > 135 and b > 120 and mag > 52:
            return True
        # Special case: soft pinkish glow spilled onto magenta around bright fire crystal
        if name == "skeleton_mage" and b > g + 35 and r > 190 and b > 120 and g < 185:
            return True
        return False

    # 1. Exterior 8-connected BFS flood fill from all 4 borders
    bg_mask = [[False] * w for _ in range(h)]
    q = deque()
    for x in range(w):
        for y in (0, h - 1):
            if not bg_mask[y][x] and is_exterior_bg(*px[x, y]):
                bg_mask[y][x] = True
                q.append((x, y))
    for y in range(h):
        for x in (0, w - 1):
            if not bg_mask[y][x] and is_exterior_bg(*px[x, y]):
                bg_mask[y][x] = True
                q.append((x, y))

    dirs = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)]
    while q:
        cx, cy = q.popleft()
        for dx, dy in dirs:
            nx, ny = cx + dx, cy + dy
            if 0 <= nx < w and 0 <= ny < h and not bg_mask[ny][nx]:
                if is_exterior_bg(*px[nx, ny]):
                    bg_mask[ny][nx] = True
                    q.append((nx, ny))

    # 2. Clear enclosed interior chroma pockets (between legs, arms, twin-tails, bowstring, wings, ribs)
    for y in range(h):
        for x in range(w):
            if not bg_mask[y][x]:
                r, g, b = px[x, y]
                if is_green_bg:
                    if (g > 130 and green_dom(r, g, b) > 68) or bg_dist(r, g, b) < 70:
                        bg_mask[y][x] = True
                else:
                    mag = mag_dom(r, g, b)
                    if (r > 150 and b > 140 and mag > 72) or bg_dist(r, g, b) < 62:
                        bg_mask[y][x] = True

    # 3. Build RGBA buffer + compute distance-2 boundary band for anti-alias despill
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    near_bg = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if bg_mask[y][x]:
                continue
            found = False
            for dy in (-2, -1, 0, 1, 2):
                ny = y + dy
                if ny < 0 or ny >= h:
                    continue
                for dx in (-2, -1, 0, 1, 2):
                    nx = x + dx
                    if 0 <= nx < w and bg_mask[ny][nx]:
                        found = True
                        break
                if found:
                    break
            near_bg[y][x] = found

    for y in range(h):
        for x in range(w):
            if bg_mask[y][x]:
                opx[x, y] = (0, 0, 0, 0)
                continue
            r, g, b = px[x, y]
            a = 255
            if near_bg[y][x]:
                if is_green_bg:
                    gd = green_dom(r, g, b)
                    if gd > 16:
                        a = clamp(255 * (1.0 - (gd - 16) / 88.0), 0, 255)
                        g = min(g, max(r, b) + 18)
                else:
                    mag = mag_dom(r, g, b)
                    if mag > 16:
                        a = clamp(255 * (1.0 - (mag - 16) / 88.0), 0, 255)
                        # Despill magenta contamination without touching warm orange/red or cobalt blue
                        if r > g and b > g:
                            cap = g + 22
                            r = min(r, cap)
                            b = min(b, cap)
                    # Remove faint purple-pink fringe from fire glow edge
                    elif name == "skeleton_mage" and b > g + 22 and r > 155 and b > 95:
                        a = clamp(255 * (1.0 - (b - g - 22) / 55.0), 0, 255)
                        b = min(b, g + 10)
                    # Also soften harsh magenta bleed onto dark outer ink pixels
                    elif b > g + 30 and r > g + 30 and max(r, b) < 185:
                        avg = int((g + min(r, b) * 0.25) * 0.8)
                        r = min(r, avg)
                        b = min(b, avg)
            opx[x, y] = (r, g, b, a)

    # 4. Connected-component denoise (remove stray detached specks < 65 pixels)
    visited = [[False] * w for _ in range(h)]
    keep_mask = [[False] * w for _ in range(h)]
    for y in range(h):
        for x in range(w):
            if not visited[y][x] and opx[x, y][3] > 24:
                comp = []
                cq = deque([(x, y)])
                visited[y][x] = True
                while cq:
                    cx, cy = cq.popleft()
                    comp.append((cx, cy))
                    for dx, dy in dirs:
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and opx[nx, ny][3] > 24:
                            visited[ny][nx] = True
                            cq.append((nx, ny))
                if len(comp) >= 65:
                    for cx, cy in comp:
                        keep_mask[cy][cx] = True

    x0, y0, x1, y1 = w, h, -1, -1
    for y in range(h):
        for x in range(w):
            if not keep_mask[y][x]:
                if opx[x, y][3] > 0:
                    opx[x, y] = (0, 0, 0, 0)
            else:
                if x < x0: x0 = x
                if y < y0: y0 = y
                if x > x1: x1 = x
                if y > y1: y1 = y

    # 5. Trim & foot-anchor into consistent square RGBA canvas (feet at 93% height)
    crop = out.crop((x0, y0, x1 + 1, y1 + 1))
    cw, ch = crop.size
    max_h = out_size * 0.86
    max_w = out_size * 0.90
    scale = min(max_h / ch, max_w / cw)
    nw, nh = max(1, int(round(cw * scale))), max(1, int(round(ch * scale)))
    resized = crop.resize((nw, nh), Image.Resampling.LANCZOS)

    final_img = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    px_off = (out_size - nw) // 2
    py_off = int(round(out_size * 0.93)) - nh
    final_img.paste(resized, (px_off, max(4, py_off)), resized)

    dest_path = os.path.join(OUT_DIR, f"{name}.png")
    final_img.save(dest_path, "PNG", optimize=True)
    # Quantize gently only if larger than 175KB
    size_kb = os.path.getsize(dest_path) / 1024
    if size_kb > 175:
        q_img = final_img.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
        q_img.save(dest_path, "PNG", optimize=True)
        size_kb = os.path.getsize(dest_path) / 1024
    print(f"{name}.png -> {out_size}x{out_size}, bbox=({cw}x{ch}), size={size_kb:.1f} KB")
    return final_img


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    rendered = []
    for name, path, size in SPRITES:
        rendered.append((name, process_sprite(name, path, size)))

    # Compose 4x2 dark stone QA preview sheet with foot baseline markers
    cell = 320
    cols = 4
    rows = (len(rendered) + cols - 1) // cols
    sheet = Image.new("RGBA", (cell * cols, cell * rows), (29, 24, 20, 255))
    draw = ImageDraw.Draw(sheet)
    for idx, (name, img) in enumerate(rendered):
        col = idx % cols
        row = idx // cols
        ox = col * cell
        oy = row * cell
        # Checkerboard subtle dungeon stone backdrop to prove alpha transparency
        for gy in range(0, cell, 20):
            for gx in range(0, cell, 20):
                shade = (36, 30, 25, 255) if ((gx // 20 + gy // 20) % 2 == 0) else (24, 20, 17, 255)
                draw.rectangle([ox + gx, oy + gy, ox + gx + 19, oy + gy + 19], fill=shade)
        fit = img.resize((cell - 20, cell - 20), Image.Resampling.LANCZOS)
        sheet.paste(fit, (ox + 10, oy + 10), fit)
        # Foot anchor guideline (93%)
        fy = oy + 10 + int((cell - 20) * 0.93)
        draw.line([(ox + 16, fy), (ox + cell - 16, fy)], fill=(255, 132, 32, 200), width=2)
        draw.text((ox + 12, oy + 8), name, fill=(240, 224, 185, 255))

    sheet.convert("RGB").save(QA_PATH, "PNG")
    print(f"QA sheet saved to {QA_PATH}")


if __name__ == "__main__":
    main()
