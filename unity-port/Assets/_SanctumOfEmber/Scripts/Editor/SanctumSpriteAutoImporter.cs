using System.Collections.Generic;
using System.IO;
using UnityEditor;
using UnityEngine;
#if SANCTUM_HAS_2D_SPRITE
using UnityEditor.U2D.Sprites;
#endif

namespace SanctumOfEmber.Editor
{
    /// <summary>
    /// Automatically configures Unity TextureImporter settings for all Sanctum of Ember assets:
    /// - UI art (Portraits, CutIns, FullIllustrations, Backgrounds): Sprite (Single), PPU = 100.
    /// - In-game idle sprites (*_idle.png): Sprite (Single), PPU = 256, foot pivot (0.5, 0.07).
    /// - In-game 4-frame walk sheets (*_walk.png): Sprite (Multiple), PPU = 256, sliced into
    ///   4 square cells (340/370/420/440px automatically detected from texture height) with foot pivot (0.5, 0.07).
    /// </summary>
    public class SanctumSpriteAutoImporter : AssetPostprocessor
    {
        private const string ArtRoot = "Assets/_SanctumOfEmber/Art/";
        private const string SpritesRoot = "Assets/_SanctumOfEmber/Art/Sprites/";
        private const string UiRoot = "Assets/_SanctumOfEmber/Art/UI/";

        // 256 PPU maps 340px hero -> 1.33 tiles, 370px demon -> 1.45 tiles,
        // 420px elemental boss -> 1.64 tiles, 440px Belial -> 1.72 tiles on a 1.0x0.5 Iso Grid.
        public const float CharacterPixelsPerUnit = 256f;
        public const float UiPixelsPerUnit = 100f;

        // Foot baseline was baked at 93% from top in Python -> 0.07 from bottom in Unity UV space.
        public static readonly Vector2 FootPivot = new Vector2(0.5f, 0.07f);

        private void OnPreprocessTexture()
        {
            if (!assetPath.StartsWith(ArtRoot)) return;
            if (!(assetImporter is TextureImporter importer)) return;

            if (assetPath.StartsWith(UiRoot))
            {
                ConfigureUiTexture(importer);
                return;
            }

            if (assetPath.StartsWith(SpritesRoot))
            {
                bool isWalkSheet = assetPath.EndsWith("_walk.png", System.StringComparison.OrdinalIgnoreCase);
                ConfigureCharacterSpriteTexture(importer, isWalkSheet);
            }
        }

        private static void ConfigureUiTexture(TextureImporter importer)
        {
            importer.textureType = TextureImporterType.Sprite;
            importer.spriteImportMode = SpriteImportMode.Single;
            importer.spritePixelsPerUnit = UiPixelsPerUnit;
            importer.mipmapEnabled = false;
            importer.alphaIsTransparency = true;
            importer.wrapMode = TextureWrapMode.Clamp;
            importer.filterMode = FilterMode.Bilinear;
            importer.maxTextureSize = 2048;
            importer.textureCompression = TextureImporterCompression.CompressedHQ;
        }

        private static void ConfigureCharacterSpriteTexture(TextureImporter importer, bool isWalkSheet)
        {
            importer.textureType = TextureImporterType.Sprite;
            importer.spriteImportMode = isWalkSheet ? SpriteImportMode.Multiple : SpriteImportMode.Single;
            importer.spritePixelsPerUnit = CharacterPixelsPerUnit;
            importer.mipmapEnabled = false;
            importer.alphaIsTransparency = true;
            importer.wrapMode = TextureWrapMode.Clamp;
            importer.filterMode = FilterMode.Bilinear;
            importer.maxTextureSize = 2048;
            importer.textureCompression = TextureImporterCompression.Uncompressed;

            var settings = new TextureImporterSettings();
            importer.ReadTextureSettings(settings);
            settings.spriteMeshType = SpriteMeshType.Tight;
            settings.spriteAlignment = (int)SpriteAlignment.Custom;
            settings.spritePivot = FootPivot;
            importer.SetTextureSettings(settings);
        }

        [MenuItem("Sanctum of Ember/1. Reimport & Auto-Slice All Sprites", priority = 10)]
        public static void ReimportAndSliceAllSprites()
        {
            if (!AssetDatabase.IsValidFolder("Assets/_SanctumOfEmber/Art"))
            {
                EditorUtility.DisplayDialog(
                    "Sanctum of Ember",
                    "Assets/_SanctumOfEmber/Art 폴더를 찾을 수 없습니다.\nunity-port/Assets/_SanctumOfEmber 폴더를 프로젝트의 Assets/ 아래로 복사해 주세요.",
                    "확인"
                );
                return;
            }

            string[] guids = AssetDatabase.FindAssets("t:Texture2D", new[] { "Assets/_SanctumOfEmber/Art" });
            int slicedCount = 0;
            int totalProcessed = 0;

            AssetDatabase.StartAssetEditing();
            try
            {
                foreach (string guid in guids)
                {
                    string path = AssetDatabase.GUIDToAssetPath(guid);
                    if (!(AssetImporter.GetAtPath(path) is TextureImporter importer)) continue;

                    if (path.StartsWith(UiRoot))
                    {
                        ConfigureUiTexture(importer);
                        importer.SaveAndReimport();
                        totalProcessed++;
                    }
                    else if (path.StartsWith(SpritesRoot))
                    {
                        bool isWalkSheet = path.EndsWith("_walk.png", System.StringComparison.OrdinalIgnoreCase);
                        ConfigureCharacterSpriteTexture(importer, isWalkSheet);

                        if (isWalkSheet && SliceWalkSheet(importer, path))
                        {
                            slicedCount++;
                        }

                        importer.SaveAndReimport();
                        totalProcessed++;
                    }
                }
            }
            finally
            {
                AssetDatabase.StopAssetEditing();
                AssetDatabase.Refresh();
            }

            Debug.Log($"[Sanctum of Ember] Reimported {totalProcessed} textures and auto-sliced {slicedCount} 4-frame walk sheets.");
        }

        public static bool SliceWalkSheet(TextureImporter importer, string assetPath)
        {
            importer.GetSourceTextureWidthAndHeight(out int texW, out int texH);
            if (texH <= 0 || texW < texH * 2) return false;

            int cellSize = texH;
            int frameCount = texW / cellSize;
            string baseName = Path.GetFileNameWithoutExtension(assetPath);

#if SANCTUM_HAS_2D_SPRITE
            var factory = new SpriteDataProviderFactories();
            factory.Init();
            ISpriteEditorDataProvider dataProvider = factory.GetSpriteEditorDataProviderFromObject(importer);
            if (dataProvider != null)
            {
                dataProvider.InitSpriteEditorDataProvider();
                var rects = new List<SpriteRect>(frameCount);
                for (int i = 0; i < frameCount; i++)
                {
                    rects.Add(new SpriteRect
                    {
                        name = $"{baseName}_{i}",
                        spriteID = GUID.Generate(),
                        rect = new Rect(i * cellSize, 0, cellSize, cellSize),
                        alignment = SpriteAlignment.Custom,
                        pivot = FootPivot,
                        border = Vector4.zero
                    });
                }

                dataProvider.SetSpriteRects(rects.ToArray());
                dataProvider.Apply();
                return true;
            }
#endif

#pragma warning disable CS0618
            var legacyMetas = new SpriteMetaData[frameCount];
            for (int i = 0; i < frameCount; i++)
            {
                legacyMetas[i] = new SpriteMetaData
                {
                    name = $"{baseName}_{i}",
                    rect = new Rect(i * cellSize, 0, cellSize, cellSize),
                    alignment = (int)SpriteAlignment.Custom,
                    pivot = FootPivot
                };
            }
            importer.spritesheet = legacyMetas;
#pragma warning restore CS0618
            return true;
        }
    }
}
