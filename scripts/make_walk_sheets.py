import math
import os
from collections import deque
from PIL import Image, ImageChops, ImageDraw, ImageStat

RAW_DIR = "/home/antigravity/.gemini/jetski/brain/v1/default/jetski_remote_agents_3p_devbox/b4162154-cd46-43bd-a9b3-7ac44954e9d5"
OUT_DIR = "/home/antigravity/gothic-anime-arpg/public/assets/sprites"
QA_PATH = "/tmp/walk_sheets_qa.png"

WALK_SPECS = [
    ("aoi", f"{RAW_DIR}/walk_aoi_raw_1797920503195.jpg", 340),
    ("edel", f"{RAW_DIR}/walk_edel_raw_1797920524494.jpg", 340),
    ("scarlet", f"{RAW_DIR}/walk_scarlet_raw_1797920508552.jpg", 340),
    ("sylvia", f"{RAW_DIR}/walk_sylvia_raw_1797920520039.jpg", 340),
    ("skeleton_warrior", f"{RAW_DIR}/walk_skeleton_warrior_raw_1797920566907.jpg", 340),
    ("skeleton_mage", f"{RAW_DIR}/walk_skeleton_mage_raw_1797920569092.jpg", 340),
    ("hell_demon", f"{RAW_DIR}/walk_hell_demon_raw_1797920579177.jpg", 370),
    ("boss_belial", f"{RAW_DIR}/walk_boss_belial_raw_1797920581916.jpg", 440),
    ("boss_wood", f"{RAW_DIR}/walk_boss_wood_raw_1797936377882.jpg", 420),
    ("boss_water", f"{RAW_DIR}/walk_boss_water_raw_1797936379355.jpg", 420),
    ("boss_earth", f"{RAW_DIR}/walk_boss_earth_raw_1797936380338.jpg", 420),
    ("boss_fire", "", 420),
]

# Actors listed here bypass AI strip and use anatomical part separation fallback
FORCE_PART_FALLBACK = {"boss_fire"}


def clamp(v: float, lo: float = 0.0, hi: float = 255.0) -> int:
    return int(max(lo, min(hi, round(v))))


def median(vals):
    s = sorted(vals)
    return s[len(s) // 2]


def chroma_key_image(name: str, src_path: str) -> Image.Image:
    im = Image.open(src_path).convert("RGB")
    w, h = im.size
    px = im.load()

    br, bg, bb = [], [], []
    for x in range(0, w, 6):
        for y in (2, h - 3):
            r, g, b = px[x, y]
            br.append(r); bg.append(g); bb.append(b)
    for y in range(0, h, 6):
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
            if d < 98:
                return True
            if g > 125 and gd > 46:
                return True
            # Soft neon-green glow spilled onto warm orange flame crystal
            if name == "skeleton_mage" and g > 130 and g > b + 55 and g > r - 15 and r > 110 and b < 145:
                return True
            return False
        mag = mag_dom(r, g, b)
        if d < 88:
            return True
        if r > 135 and b > 120 and mag > 52:
            return True
        return False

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

    # Clear enclosed interior chroma pockets
    for y in range(h):
        for x in range(w):
            if not bg_mask[y][x]:
                r, g, b = px[x, y]
                if is_green_bg:
                    if (g > 128 and green_dom(r, g, b) > 64) or bg_dist(r, g, b) < 72:
                        bg_mask[y][x] = True
                else:
                    if (r > 148 and b > 138 and mag_dom(r, g, b) > 68) or bg_dist(r, g, b) < 64:
                        bg_mask[y][x] = True

    # Build 2px boundary band for anti-alias despill
    near_bg = [[False] * w for _ in range(h)]
    for y in range(h):
        row_bg = bg_mask[y]
        for x in range(w):
            if row_bg[x]:
                continue
            found = False
            for dy in (-2, -1, 0, 1, 2):
                ny = y + dy
                if 0 <= ny < h:
                    nb_row = bg_mask[ny]
                    for dx in (-2, -1, 0, 1, 2):
                        nx = x + dx
                        if 0 <= nx < w and nb_row[nx]:
                            found = True
                            break
                if found:
                    break
            near_bg[y][x] = found

    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    opx = out.load()
    for y in range(h):
        for x in range(w):
            if bg_mask[y][x]:
                continue
            r, g, b = px[x, y]
            a = 255
            if near_bg[y][x]:
                if is_green_bg:
                    gd = green_dom(r, g, b)
                    if gd > 14:
                        a = clamp(255 * (1.0 - (gd - 14) / 86.0), 0, 255)
                        g = min(g, max(r, b) + 14)
                    elif name == "skeleton_mage" and g > b + 48 and g > r - 25 and r > 120:
                        a = clamp(255 * (1.0 - (g - max(b + 48, r - 25)) / 50.0), 0, 255)
                        g = min(g, r + 6)
                    # Soften green bleed on dark ink outlines
                    elif g > r + 16 and g > b + 16 and max(r, g, b) < 160:
                        g = min(g, max(r, b))
                else:
                    mag = mag_dom(r, g, b)
                    if mag > 16:
                        a = clamp(255 * (1.0 - (mag - 16) / 84.0), 0, 255)
                        if r > g and b > g:
                            cap = g + 20
                            r = min(r, cap)
                            b = min(b, cap)
                    elif b > g + 28 and r > g + 28 and max(r, b) < 185:
                        avg = int((g + min(r, b) * 0.25) * 0.8)
                        r = min(r, avg)
                        b = min(b, avg)
            opx[x, y] = (r, g, b, a)

    # Connected-component denoise (remove detached specks < 75 px)
    visited = [[False] * w for _ in range(h)]
    keep = [[False] * w for _ in range(h)]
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
                if len(comp) >= 75:
                    for cx, cy in comp:
                        keep[cy][cx] = True

    for y in range(h):
        for x in range(w):
            if not keep[y][x] and opx[x, y][3] > 0:
                opx[x, y] = (0, 0, 0, 0)

    return out


def extract_4_frames(rgba: Image.Image):
    w, h = rgba.size
    apx = rgba.getchannel("A").load()
    dirs = [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, -1), (-1, 1), (1, 1)]

    # Primary path: find the 4 major connected character silhouettes on the full un-cut sheet.
    # This avoids vertical-cut clipping/bleed on diagonal swords (edel), robes (skeleton_mage),
    # and wide wings/capes (boss_belial).
    visited = [[False] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if not visited[y][x] and apx[x, y] > 24:
                q = deque([(x, y)])
                visited[y][x] = True
                pixels = []
                sx = 0.0
                x0 = x1 = x
                y0 = y1 = y
                while q:
                    cx, cy = q.popleft()
                    pixels.append((cx, cy))
                    sx += cx
                    if cx < x0:
                        x0 = cx
                    if cx > x1:
                        x1 = cx
                    if cy < y0:
                        y0 = cy
                    if cy > y1:
                        y1 = cy
                    for dx, dy in dirs:
                        nx, ny = cx + dx, cy + dy
                        if 0 <= nx < w and 0 <= ny < h and not visited[ny][nx] and apx[nx, ny] > 24:
                            visited[ny][nx] = True
                            q.append((nx, ny))
                comps.append((len(pixels), sx / len(pixels), (x0, y0, x1, y1), pixels))

    comps.sort(key=lambda c: c[0], reverse=True)
    if len(comps) >= 4 and comps[3][0] >= comps[0][0] * 0.35:
        major = sorted(comps[:4], key=lambda c: c[1])
        src_px = rgba.load()
        frames = []
        for idx, (_cnt, _cx, (x0, y0, x1, y1), pixels) in enumerate(major):
            fw = x1 - x0 + 1
            fh = y1 - y0 + 1
            sub = Image.new("RGBA", (fw, fh), (0, 0, 0, 0))
            spx = sub.load()
            for px_x, px_y in pixels:
                spx[px_x - x0, px_y - y0] = src_px[px_x, px_y]
            frames.append(sub)
        return frames

    # Secondary path (if two characters touched slightly): column-density split + per-frame island cleanup
    col_counts = [0] * w
    for x in range(w):
        cnt = 0
        for y in range(h):
            if apx[x, y] > 32:
                cnt += 1
        col_counts[x] = cnt

    raw_islands = []
    in_seg = False
    s = 0
    for x in range(w):
        if col_counts[x] > 0:
            if not in_seg:
                in_seg = True
                s = x
        elif in_seg:
            in_seg = False
            raw_islands.append([s, x - 1])
    if in_seg:
        raw_islands.append([s, w - 1])

    merged = []
    for seg in raw_islands:
        if merged and seg[0] - merged[-1][1] <= 10:
            merged[-1][1] = seg[1]
        else:
            merged.append(seg)

    islands = [seg for seg in merged if (seg[1] - seg[0] + 1) >= int(w * 0.04)]
    if len(islands) != 4:
        cuts = [0]
        for frac in (0.25, 0.50, 0.75):
            lo = max(1, int(w * (frac - 0.08)))
            hi = min(w - 2, int(w * (frac + 0.08)))
            best_x = min(range(lo, hi + 1), key=lambda xx: col_counts[xx])
            cuts.append(best_x)
        cuts.append(w)
        islands = [[cuts[i], cuts[i + 1] - 1] for i in range(4)]

    frames = []
    for x0, x1 in islands:
        sub = rgba.crop((x0, 0, x1 + 1, h))
        sw, sh = sub.size
        sapx = sub.getchannel("A").load()
        svis = [[False] * sw for _ in range(sh)]
        scomps = []
        for y in range(sh):
            for x in range(sw):
                if not svis[y][x] and sapx[x, y] > 24:
                    q = deque([(x, y)])
                    svis[y][x] = True
                    pts = []
                    while q:
                        cx, cy = q.popleft()
                        pts.append((cx, cy))
                        for dx, dy in dirs:
                            nx, ny = cx + dx, cy + dy
                            if 0 <= nx < sw and 0 <= ny < sh and not svis[ny][nx] and sapx[nx, ny] > 24:
                                svis[ny][nx] = True
                                q.append((nx, ny))
                    scomps.append(pts)
        if not scomps:
            return None
        scomps.sort(key=len, reverse=True)
        main_cnt = len(scomps[0])
        keep_mask = [[False] * sw for _ in range(sh)]
        for pts in scomps:
            if len(pts) >= main_cnt * 0.08:
                for cx, cy in pts:
                    keep_mask[cy][cx] = True
        sub_px = sub.load()
        for y in range(sh):
            for x in range(sw):
                if not keep_mask[y][x] and sub_px[x, y][3] > 0:
                    sub_px[x, y] = (0, 0, 0, 0)
        bbox = sub.getbbox()
        if not bbox:
            return None
        frames.append(sub.crop(bbox))
    return frames


def alpha_centroid_x(img: Image.Image, y_lo_frac: float, y_hi_frac: float) -> float:
    w, h = img.size
    a = img.getchannel("A").load()
    y0 = max(0, int(h * y_lo_frac))
    y1 = min(h, int(h * y_hi_frac))
    sx = 0.0
    sw = 0.0
    for y in range(y0, y1):
        for x in range(w):
            v = a[x, y]
            if v > 40:
                sx += x * v
                sw += v
    return (sx / sw) if sw > 0 else w * 0.5


def region_diff(img_a: Image.Image, img_b: Image.Image, box, bg=(28, 22, 18)) -> float:
    ca = img_a.crop(box)
    cb = img_b.crop(box)
    bg_a = Image.new("RGB", ca.size, bg)
    bg_a.paste(ca, (0, 0), ca)
    bg_b = Image.new("RGB", cb.size, bg)
    bg_b.paste(cb, (0, 0), cb)
    diff = ImageChops.difference(bg_a, bg_b)
    stat = ImageStat.Stat(diff)
    return sum(stat.mean) / 3.0


def alpha_region_diff(img_a: Image.Image, img_b: Image.Image, box) -> float:
    aa = img_a.crop(box).getchannel("A")
    ab = img_b.crop(box).getchannel("A")
    diff = ImageChops.difference(aa, ab)
    return ImageStat.Stat(diff).mean[0]


def align_and_validate_ai_sheet(name: str, frames, out_size: int):
    if not frames or len(frames) != 4:
        return None, {"reason": "not_4_frames"}

    hs = [f.size[1] for f in frames]
    ws = [f.size[0] for f in frames]
    h_ratio = max(hs) / max(1, min(hs))
    w_ratio = max(ws) / max(1, min(ws))
    if h_ratio > 1.24 or w_ratio > 1.40:
        return None, {"reason": f"size_ratio h={h_ratio:.2f} w={w_ratio:.2f}"}

    target_h = out_size * 0.86
    max_w = out_size * 0.94
    foot_y = int(round(out_size * 0.93))

    # First pass: normalize height uniformly across all 4 frames
    scaled_frames = []
    # Keep slightly smaller uniform scale if any frame would exceed max_w
    scale_cap = min(max_w / max(1, f.size[0]) for f in frames)
    for f in frames:
        cw, ch = f.size
        s = min(target_h / max(1, ch), scale_cap)
        nw = max(1, int(round(cw * s)))
        nh = max(1, int(round(ch * s)))
        scaled_frames.append(f.resize((nw, nh), Image.Resampling.LANCZOS))

    # Place Frame 0 using blended spine + lower-boot balance center
    f0 = scaled_frames[0]
    cx_lower0 = alpha_centroid_x(f0, 0.72, 1.0)
    cx_spine0 = alpha_centroid_x(f0, 0.15, 0.65)
    cx0 = cx_lower0 * 0.55 + cx_spine0 * 0.45

    canvas0 = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    px0 = clamp(out_size * 0.5 - cx0, 2, out_size - f0.size[0] - 2)
    py0 = max(2, foot_y - f0.size[1])
    canvas0.paste(f0, (px0, py0), f0)

    aligned = [canvas0]
    head_box = (0, int(out_size * 0.05), out_size, int(out_size * 0.50))
    leg_box = (0, int(out_size * 0.68), out_size, out_size)
    head_diffs = []

    for idx in range(1, 4):
        fi = scaled_frames[idx]
        cxi = alpha_centroid_x(fi, 0.72, 1.0) * 0.55 + alpha_centroid_x(fi, 0.15, 0.65) * 0.45
        base_px = int(round(out_size * 0.5 - cxi))
        pyi = max(2, foot_y - fi.size[1])

        best_score = 1e9
        best_diff = 1e9
        best_canvas = None
        for dx in range(-26, 27, 2):
            pxi = base_px + dx
            if pxi < -12 or pxi + fi.size[0] > out_size + 12:
                continue
            cand = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
            cand.paste(fi, (pxi, pyi), fi)
            hd = region_diff(canvas0, cand, head_box)
            # Gentle bottom-center regularization so head lock never drifts wildly
            score = hd + abs(dx) * 0.08
            if score < best_score:
                best_score = score
                best_diff = hd
                best_canvas = cand

        if best_canvas is None:
            return None, {"reason": f"align_fail_f{idx}"}

        aligned.append(best_canvas)
        head_diffs.append(round(best_diff, 1))

    max_head_diff = max(head_diffs)
    leg_diffs = [
        round(region_diff(aligned[0], aligned[1], leg_box, bg=(210, 210, 210)), 1),
        round(region_diff(aligned[0], aligned[2], leg_box, bg=(210, 210, 210)), 1),
        round(region_diff(aligned[1], aligned[3], leg_box, bg=(210, 210, 210)), 1),
    ]
    leg_alpha_diffs = [
        round(alpha_region_diff(aligned[0], aligned[1], leg_box), 1),
        round(alpha_region_diff(aligned[0], aligned[2], leg_box), 1),
        round(alpha_region_diff(aligned[1], aligned[3], leg_box), 1),
    ]
    max_leg_diff = max(leg_diffs)
    max_alpha_diff = max(leg_alpha_diffs)

    metrics = {
        "h_ratio": round(h_ratio, 2),
        "w_ratio": round(w_ratio, 2),
        "head_diffs": head_diffs,
        "leg_diffs": leg_diffs,
        "leg_alpha": leg_alpha_diffs,
        "source": "ai_4frame",
    }

    if max_head_diff >= 46.0:
        return None, {**metrics, "reason": f"high_head_diff={max_head_diff}"}
    if max_leg_diff <= 7.5 and max_alpha_diff <= 10.0:
        return None, {**metrics, "reason": f"low_leg_motion={max_leg_diff}/a={max_alpha_diff}"}

    sheet = Image.new("RGBA", (out_size * 4, out_size), (0, 0, 0, 0))
    for i, c in enumerate(aligned):
        sheet.paste(c, (i * out_size, 0), c)
    return sheet, metrics


def build_part_walk_sheet(name: str, out_size: int) -> Image.Image:
    """Anatomical part-separation fallback from existing idle sprite."""
    src_path = os.path.join(OUT_DIR, f"{name}.png")
    base = Image.open(src_path).convert("RGBA").resize((out_size, out_size), Image.Resampling.LANCZOS)
    apx = base.getchannel("A").load()

    y_hip = int(out_size * 0.69)
    y_boot_lo = int(out_size * 0.85)
    y_boot_hi = int(out_size * 0.94)
    center_x = out_size // 2

    # Find inter-leg transparent gap in y: 0.72..0.93 within center corridor
    lo_x = int(out_size * 0.34)
    hi_x = int(out_size * 0.66)
    col_hits = []
    for x in range(lo_x, hi_x):
        hits = sum(1 for y in range(int(out_size * 0.74), int(out_size * 0.93)) if apx[x, y] > 40)
        col_hits.append((hits, x))
    gap_x = min(col_hits)[1]

    # Locate left & right boot centers
    def find_leg_cx(x_start, x_end):
        sx = sw = 0
        for y in range(y_boot_lo, y_boot_hi):
            for x in range(x_start, x_end):
                v = apx[x, y]
                if v > 40:
                    sx += x * v
                    sw += v
        return (sx / sw) if sw > 0 else (x_start + x_end) * 0.5

    l_cx = find_leg_cx(int(out_size * 0.18), gap_x)
    r_cx = find_leg_cx(gap_x, int(out_size * 0.82))
    half_shaft = int(out_size * 0.105)

    # Carve left_leg, right_leg (tucked 5px upward under torso), and upper_body
    left_leg = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    right_leg = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
    upper_body = base.copy()
    bpx = base.load()
    lpx = left_leg.load()
    rpx = right_leg.load()
    upx = upper_body.load()

    for y in range(max(0, y_hip - 5), out_size):
        for x in range(out_size):
            if bpx[x, y][3] <= 10:
                continue
            in_left = (x < gap_x) and abs(x - l_cx) <= half_shaft
            in_right = (x >= gap_x) and abs(x - r_cx) <= half_shaft
            if in_left:
                lpx[x, y] = bpx[x, y]
                if y >= y_hip + 3:
                    upx[x, y] = (0, 0, 0, 0)
            elif in_right:
                rpx[x, y] = bpx[x, y]
                if y >= y_hip + 3:
                    upx[x, y] = (0, 0, 0, 0)

    is_mage = name == "skeleton_mage"
    # Poses: (front_leg_is_left, l_dx, l_dy, l_deg, r_dx, r_dy, r_deg, body_dy)
    if is_mage:
        poses = [
            (True, 3, -1, -5, -3, 0, 5, 0),
            (True, 0, 0, 0, 0, -2, 0, -1),
            (False, -3, 0, 5, 3, -1, -5, 0),
            (False, 0, -2, 0, 0, 0, 0, -1),
        ]
    else:
        poses = [
            (True, 9, -1, -17, -9, -1, 15, 0),
            (True, 0, 0, 0, -6, -5, 5, -2),
            (False, -9, -1, 15, 9, -1, -17, 0),
            (False, -6, -5, 5, 0, 0, 0, -2),
        ]

    # Recenter both hip pivots closer to center_x so legs actually cross!
    l_target_hip_x = center_x - int(out_size * 0.035)
    r_target_hip_x = center_x + int(out_size * 0.035)
    l_hip_shift = int(round(l_target_hip_x - l_cx))
    r_hip_shift = int(round(r_target_hip_x - r_cx))

    def render_leg(leg_img, pivot_x, hip_shift, dx, dy, deg):
        rot = leg_img.rotate(deg, resample=Image.Resampling.BICUBIC, center=(pivot_x, y_hip))
        tmp = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        tmp.paste(rot, (hip_shift + dx, dy), rot)
        return tmp

    sheet = Image.new("RGBA", (out_size * 4, out_size), (0, 0, 0, 0))
    for i, (left_front, ldx, ldy, ldeg, rdx, rdy, rdeg, bdy) in enumerate(poses):
        frame = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        ll = render_leg(left_leg, l_cx, l_hip_shift, ldx, ldy, ldeg)
        rl = render_leg(right_leg, r_cx, r_hip_shift, rdx, rdy, rdeg)
        if left_front:
            frame = Image.alpha_composite(frame, rl)
            frame = Image.alpha_composite(frame, ll)
        else:
            frame = Image.alpha_composite(frame, ll)
            frame = Image.alpha_composite(frame, rl)
        body_layer = Image.new("RGBA", (out_size, out_size), (0, 0, 0, 0))
        body_layer.paste(upper_body, (0, bdy), upper_body)
        frame = Image.alpha_composite(frame, body_layer)
        sheet.paste(frame, (i * out_size, 0), frame)

    return sheet


def save_walk_png(sheet: Image.Image, dest_path: str):
    sheet.save(dest_path, "PNG", optimize=True)
    size_kb = os.path.getsize(dest_path) / 1024
    if size_kb > 240:
        q = sheet.quantize(colors=256, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.FLOYDSTEINBERG)
        q.save(dest_path, "PNG", optimize=True)
        size_kb = os.path.getsize(dest_path) / 1024
    return size_kb


def main():
    os.makedirs(OUT_DIR, exist_ok=True)
    rows = []

    for name, src_path, out_size in WALK_SPECS:
        sheet = None
        metrics = {}
        if name not in FORCE_PART_FALLBACK and os.path.exists(src_path):
            rgba = chroma_key_image(name, src_path)
            frames = extract_4_frames(rgba)
            sheet, metrics = align_and_validate_ai_sheet(name, frames, out_size)
        if sheet is None:
            reason = metrics.get("reason", "forced_part_fallback")
            print(f"[FALLBACK] {name}: using anatomical part separation ({reason})")
            sheet = build_part_walk_sheet(name, out_size)
            metrics = {**metrics, "source": "part_fallback"}

        dest = os.path.join(OUT_DIR, f"{name}_walk.png")
        kb = save_walk_png(sheet, dest)
        print(f"{name}_walk.png -> {sheet.size}, {kb:.1f} KB, {metrics}")
        rows.append((name, out_size, sheet, metrics["source"]))

    # Compose 8x5 QA sheet: Col 0 = Idle, Cols 1-4 = Walk 0,1,2,3
    cell = 180
    qa = Image.new("RGBA", (cell * 5, cell * len(rows)), (24, 20, 17, 255))
    draw = ImageDraw.Draw(qa)

    for r_idx, (name, out_size, sheet, src) in enumerate(rows):
        oy = r_idx * cell
        idle = Image.open(os.path.join(OUT_DIR, f"{name}.png")).convert("RGBA")
        imgs = [idle] + [sheet.crop((i * out_size, 0, (i + 1) * out_size, out_size)) for i in range(4)]

        for c_idx, im in enumerate(imgs):
            ox = c_idx * cell
            for gy in range(0, cell, 18):
                for gx in range(0, cell, 18):
                    shade = (36, 30, 25, 255) if ((gx // 18 + gy // 18) % 2 == 0) else (24, 20, 17, 255)
                    draw.rectangle([ox + gx, oy + gy, ox + gx + 17, oy + gy + 17], fill=shade)
            fit = im.resize((cell - 12, cell - 12), Image.Resampling.LANCZOS)
            qa.paste(fit, (ox + 6, oy + 6), fit)
            # Centerline (cyan) and 93% foot anchor line (orange)
            cx = ox + cell // 2
            fy = oy + 6 + int((cell - 12) * 0.93)
            draw.line([(cx, oy + 8), (cx, oy + cell - 6)], fill=(56, 210, 245, 95), width=1)
            draw.line([(ox + 8, fy), (ox + cell - 8, fy)], fill=(255, 132, 32, 190), width=2)
            if c_idx == 0:
                draw.text((ox + 6, oy + 4), f"{name} [IDLE]", fill=(240, 224, 185, 255))
            else:
                tag = f"F{c_idx-1}" + ("*" if src != "ai_4frame" else "")
                draw.text((ox + 6, oy + 4), tag, fill=(255, 214, 120, 255))

    qa.convert("RGB").save(QA_PATH, "PNG")
    print(f"QA sheet saved to {QA_PATH}")


if __name__ == "__main__":
    main()
