#!/usr/bin/env python3
"""
Organizes all Sanctum of Ember web art/sprite assets into a drop-in Unity 2D URP
Assets/_SanctumOfEmber/Art/ folder structure, normalizing all PNG sprites to
32-bit RGBA (removing indexed-palette 'P' quirks for Unity's TextureImporter).
"""

import json
import os
import shutil
from pathlib import Path
from PIL import Image

REPO_ROOT = Path(__file__).resolve().parent.parent
PUBLIC_ASSETS = REPO_ROOT / "public" / "assets"
UNITY_ROOT = REPO_ROOT / "unity-port" / "Assets" / "_SanctumOfEmber"
UNITY_ART = UNITY_ROOT / "Art"

# (src_relative_to_public_assets, dst_relative_to_unity_art, category, entity_id)
ASSET_MAP = [
    # --- Hero Sprites (340x340 idle, 1360x340 4-frame walk) ---
    ("sprites/aoi.png", "Sprites/Heroes/Aoi/aoi_idle.png", "hero_idle", "aoi"),
    ("sprites/aoi_walk.png", "Sprites/Heroes/Aoi/aoi_walk.png", "hero_walk", "aoi"),
    ("sprites/edel.png", "Sprites/Heroes/Edel/edel_idle.png", "hero_idle", "edel"),
    ("sprites/edel_walk.png", "Sprites/Heroes/Edel/edel_walk.png", "hero_walk", "edel"),
    ("sprites/scarlet.png", "Sprites/Heroes/Scarlet/scarlet_idle.png", "hero_idle", "scarlet"),
    ("sprites/scarlet_walk.png", "Sprites/Heroes/Scarlet/scarlet_walk.png", "hero_walk", "scarlet"),
    ("sprites/sylvia.png", "Sprites/Heroes/Sylvia/sylvia_idle.png", "hero_idle", "sylvia"),
    ("sprites/sylvia_walk.png", "Sprites/Heroes/Sylvia/sylvia_walk.png", "hero_walk", "sylvia"),

    # --- Monster Sprites ---
    ("sprites/skeleton_warrior.png", "Sprites/Monsters/SkeletonWarrior/skeleton_warrior_idle.png", "monster_idle", "skeleton_warrior"),
    ("sprites/skeleton_warrior_walk.png", "Sprites/Monsters/SkeletonWarrior/skeleton_warrior_walk.png", "monster_walk", "skeleton_warrior"),
    ("sprites/skeleton_mage.png", "Sprites/Monsters/SkeletonMage/skeleton_mage_idle.png", "monster_idle", "skeleton_mage"),
    ("sprites/skeleton_mage_walk.png", "Sprites/Monsters/SkeletonMage/skeleton_mage_walk.png", "monster_walk", "skeleton_mage"),
    ("sprites/hell_demon.png", "Sprites/Monsters/HellDemon/hell_demon_idle.png", "monster_idle", "hell_demon"),
    ("sprites/hell_demon_walk.png", "Sprites/Monsters/HellDemon/hell_demon_walk.png", "monster_walk", "hell_demon"),

    # --- Boss Sprites (420x420 / 440x440 idle, 4-frame walk) ---
    ("sprites/boss_wood.png", "Sprites/Bosses/Wood_Thorn/boss_wood_idle.png", "boss_idle", "boss_wood"),
    ("sprites/boss_wood_walk.png", "Sprites/Bosses/Wood_Thorn/boss_wood_walk.png", "boss_walk", "boss_wood"),
    ("sprites/boss_water.png", "Sprites/Bosses/Water_Abyss/boss_water_idle.png", "boss_idle", "boss_water"),
    ("sprites/boss_water_walk.png", "Sprites/Bosses/Water_Abyss/boss_water_walk.png", "boss_walk", "boss_water"),
    ("sprites/boss_earth.png", "Sprites/Bosses/Earth_Terra/boss_earth_idle.png", "boss_idle", "boss_earth"),
    ("sprites/boss_earth_walk.png", "Sprites/Bosses/Earth_Terra/boss_earth_walk.png", "boss_walk", "boss_earth"),
    ("sprites/boss_fire.png", "Sprites/Bosses/Fire_Ignis/boss_fire_idle.png", "boss_idle", "boss_fire"),
    ("sprites/boss_fire_walk.png", "Sprites/Bosses/Fire_Ignis/boss_fire_walk.png", "boss_walk", "boss_fire"),
    ("sprites/boss_belial.png", "Sprites/Bosses/Abyss_Belial/boss_belial_idle.png", "boss_idle", "boss_belial"),
    ("sprites/boss_belial_walk.png", "Sprites/Bosses/Abyss_Belial/boss_belial_walk.png", "boss_walk", "boss_belial"),

    # --- UI Portraits (300x300) ---
    ("aoi_portrait.jpg", "UI/Portraits/hero_aoi_portrait.jpg", "portrait", "aoi"),
    ("edel_portrait.jpg", "UI/Portraits/hero_edel_portrait.jpg", "portrait", "edel"),
    ("scarlet_portrait.jpg", "UI/Portraits/hero_scarlet_portrait.jpg", "portrait", "scarlet"),
    ("sylvia_portrait.jpg", "UI/Portraits/hero_sylvia_portrait.jpg", "portrait", "sylvia"),
    ("boss_wood_portrait.jpg", "UI/Portraits/boss_wood_portrait.jpg", "portrait", "boss_wood"),
    ("boss_water_portrait.jpg", "UI/Portraits/boss_water_portrait.jpg", "portrait", "boss_water"),
    ("boss_earth_portrait.jpg", "UI/Portraits/boss_earth_portrait.jpg", "portrait", "boss_earth"),
    ("boss_fire_portrait.jpg", "UI/Portraits/boss_fire_portrait.jpg", "portrait", "boss_fire"),
    ("boss_belial_portrait.jpg", "UI/Portraits/boss_belial_portrait.jpg", "portrait", "boss_belial"),

    # --- UI Full Illustrations (540x720) ---
    ("aoi_full.jpg", "UI/FullIllustrations/hero_aoi_full.jpg", "full_illustration", "aoi"),
    ("edel_full.jpg", "UI/FullIllustrations/hero_edel_full.jpg", "full_illustration", "edel"),
    ("scarlet_full.jpg", "UI/FullIllustrations/hero_scarlet_full.jpg", "full_illustration", "scarlet"),
    ("sylvia_full.jpg", "UI/FullIllustrations/hero_sylvia_full.jpg", "full_illustration", "sylvia"),

    # --- UI Skill & Boss Cut-Ins (720x240) ---
    ("aoi_cutin.jpg", "UI/CutIns/hero_aoi_cutin.jpg", "cutin", "aoi"),
    ("edel_cutin.jpg", "UI/CutIns/hero_edel_cutin.jpg", "cutin", "edel"),
    ("scarlet_cutin.jpg", "UI/CutIns/hero_scarlet_cutin.jpg", "cutin", "scarlet"),
    ("sylvia_cutin.jpg", "UI/CutIns/hero_sylvia_cutin.jpg", "cutin", "sylvia"),
    ("boss_wood_cutin.jpg", "UI/CutIns/boss_wood_cutin.jpg", "cutin", "boss_wood"),
    ("boss_water_cutin.jpg", "UI/CutIns/boss_water_cutin.jpg", "cutin", "boss_water"),
    ("boss_earth_cutin.jpg", "UI/CutIns/boss_earth_cutin.jpg", "cutin", "boss_earth"),
    ("boss_fire_cutin.jpg", "UI/CutIns/boss_fire_cutin.jpg", "cutin", "boss_fire"),
    ("boss_belial_cutin.jpg", "UI/CutIns/boss_belial_cutin.jpg", "cutin", "boss_belial"),

    # --- UI Backgrounds (1280x720) ---
    ("title_cathedral_bg.jpg", "UI/Backgrounds/title_cathedral_bg.jpg", "background", "title"),
]

PLACEHOLDER_DIRS = [
    UNITY_ROOT / "Art" / "Tilemaps",
    UNITY_ROOT / "Audio",
    UNITY_ROOT / "Data" / "ScriptableObjects",
    UNITY_ROOT / "Prefabs",
    UNITY_ROOT / "Scenes",
    UNITY_ROOT / "Settings",
]


def main() -> None:
    manifest_entries = []
    converted_rgba = 0

    for src_rel, dst_rel, category, entity_id in ASSET_MAP:
        src_path = PUBLIC_ASSETS / src_rel
        dst_path = UNITY_ART / dst_rel
        if not src_path.exists():
            raise FileNotFoundError(f"Missing source asset: {src_path}")
        dst_path.parent.mkdir(parents=True, exist_ok=True)

        with Image.open(src_path) as im:
            width, height = im.size
            orig_mode = im.mode
            if dst_path.suffix.lower() == ".png":
                # Always write true 32-bit RGBA PNG for Unity TextureImporter consistency
                rgba = im.convert("RGBA")
                rgba.save(dst_path, format="PNG", optimize=True)
                if orig_mode != "RGBA":
                    converted_rgba += 1
                final_mode = "RGBA"
            else:
                shutil.copy2(src_path, dst_path)
                final_mode = orig_mode

        is_walk = category.endswith("_walk")
        frame_count = (width // height) if (is_walk and height > 0 and width % height == 0) else 1
        if is_walk and frame_count != 4:
            raise ValueError(f"Expected 4-frame walk sheet for {dst_rel}, got {width}x{height}")

        manifest_entries.append({
            "entityId": entity_id,
            "category": category,
            "unityAssetPath": f"Assets/_SanctumOfEmber/Art/{dst_rel}",
            "width": width,
            "height": height,
            "cellSize": height if is_walk else width,
            "frameCount": frame_count,
            "pivotX": 0.5,
            "pivotY": 0.07 if category.endswith(("_idle", "_walk")) else 0.5,
            "mode": final_mode,
        })

    for folder in PLACEHOLDER_DIRS:
        folder.mkdir(parents=True, exist_ok=True)
        gitkeep = folder / ".gitkeep"
        if not gitkeep.exists():
            gitkeep.write_text("", encoding="utf-8")

    manifest_path = UNITY_ROOT / "Data" / "Json" / "asset_manifest.json"
    manifest_path.parent.mkdir(parents=True, exist_ok=True)
    manifest_path.write_text(
        json.dumps({"assets": manifest_entries}, ensure_ascii=False, indent=2) + "\n",
        encoding="utf-8",
    )

    print(f"Exported {len(manifest_entries)} Unity assets ({converted_rgba} PNGs normalized from palette -> 32-bit RGBA).")
    print(f"Wrote manifest: {manifest_path.relative_to(REPO_ROOT)}")


if __name__ == "__main__":
    main()
