using System;
using System.Collections.Generic;
using System.IO;
using System.Linq;
using UnityEditor;
using UnityEngine;
using SanctumOfEmber.Data;
using SanctumOfEmber.ScriptableObjects;

namespace SanctumOfEmber.Editor
{
    /// <summary>
    /// One-click Unity Editor tool that reads the exported JSON tables under
    /// Assets/_SanctumOfEmber/Data/Json/, generates/updates all ScriptableObjects,
    /// binds sliced Sprite references, and builds 4-frame looping Walk AnimationClips.
    /// </summary>
    public static class SanctumDataSyncTool
    {
        private const string JsonDir = "Assets/_SanctumOfEmber/Data/Json";
        private const string SoDir = "Assets/_SanctumOfEmber/Data/ScriptableObjects";
        private const string AnimDir = "Assets/_SanctumOfEmber/Art/Animations";

        [MenuItem("Sanctum of Ember/2. Import JSON Data to ScriptableObjects & Walk Clips", priority = 20)]
        public static void ImportAllData()
        {
            if (!Directory.Exists(JsonDir))
            {
                EditorUtility.DisplayDialog(
                    "Sanctum of Ember",
                    $"{JsonDir} 폴더를 찾을 수 없습니다.\nunity-port/Assets/_SanctumOfEmber 폴더를 먼저 Assets/로 복사해 주세요.",
                    "확인"
                );
                return;
            }

            EnsureFolder(SoDir);
            EnsureFolder($"{SoDir}/Characters");
            EnsureFolder($"{SoDir}/Monsters");
            EnsureFolder($"{SoDir}/Themes");
            EnsureFolder(AnimDir);

            // Step 1: Ensure walk sheets are sliced before binding sprites & clips
            SanctumSpriteAutoImporter.ReimportAndSliceAllSprites();

            var gameplayCfg = LoadJson<GameplayConfigJson>($"{JsonDir}/gameplay_config.json");
            var charTable = LoadJson<CharacterTableJson>($"{JsonDir}/characters.json");
            var monsterTable = LoadJson<MonsterTableJson>($"{JsonDir}/monsters_and_bosses.json");
            var themeTable = LoadJson<DungeonThemeTableJson>($"{JsonDir}/dungeon_themes.json");
            var lootTable = LoadJson<LootTableJson>($"{JsonDir}/loot_tables.json");

            int sampleRate = gameplayCfg?.isometric?.walkClipSampleRate > 0
                ? gameplayCfg.isometric.walkClipSampleRate
                : 8;

            var rootDb = LoadOrCreateAsset<SanctumGameDatabaseSO>($"{SoDir}/SanctumGameDatabase.asset");
            rootDb.gameplayConfig = gameplayCfg;
            rootDb.monsterScaling = monsterTable?.levelScaling;
            if (themeTable != null)
            {
                rootDb.elementBossStages = themeTable.elementBossStages;
                rootDb.eliteWaveStage = themeTable.eliteWaveStage;
                rootDb.finalBossStage = themeTable.finalBossStage;
            }

            // Characters
            rootDb.characters.Clear();
            if (charTable?.characters != null)
            {
                foreach (var entry in charTable.characters)
                {
                    var so = LoadOrCreateAsset<CharacterDefinitionSO>($"{SoDir}/Characters/Char_{Capitalize(entry.id)}.asset");
                    so.characterId = SanctumEnumParser.ParseCharacterId(entry.id);
                    so.displayName = entry.name;
                    so.title = entry.title;
                    so.enName = entry.enName;
                    so.weaponName = entry.weaponName;
                    so.combatRole = entry.combatRole;
                    so.attackMotion = SanctumEnumParser.ParseAttackMotion(entry.attackMotion);
                    so.palette = entry.palette;
                    so.baseStats = entry.baseStats;
                    so.basicAttack = entry.basicAttack;
                    so.skill1 = entry.skill1;
                    so.skill2 = entry.skill2;

                    so.portraitSprite = LoadSingleSprite(entry.portraitPath);
                    so.cutInSprite = LoadSingleSprite(entry.cutinPath);
                    so.fullIllustrationSprite = LoadSingleSprite(entry.fullIllustrationPath);
                    so.idleSprite = LoadSingleSprite(entry.idleSpritePath);
                    so.walkFrames = LoadSlicedSprites(entry.walkSheetPath);
                    so.walkClip = BuildOrUpdateWalkClip($"{AnimDir}/{entry.id}_walk.anim", so.walkFrames, sampleRate);

                    EditorUtility.SetDirty(so);
                    rootDb.characters.Add(so);
                }
            }

            // Monsters & Bosses
            rootDb.monsters.Clear();
            if (monsterTable?.monsters != null)
            {
                foreach (var entry in monsterTable.monsters)
                {
                    var kindEnum = SanctumEnumParser.ParseMonsterKind(entry.kind);
                    var so = LoadOrCreateAsset<MonsterDefinitionSO>($"{SoDir}/Monsters/Mon_{kindEnum}.asset");
                    so.kind = kindEnum;
                    so.displayName = entry.name;
                    so.title = entry.title;
                    so.enName = entry.enName;
                    so.isBoss = entry.isBoss;
                    so.bossElement = SanctumEnumParser.ParseDungeonTheme(entry.bossElement);
                    so.baseHp = entry.baseHp;
                    so.baseAtk = entry.baseAtk;
                    so.baseDef = entry.baseDef;
                    so.moveSpeed = entry.speed;
                    so.aggroRange = entry.aggroRange;
                    so.attackRange = entry.attackRange;
                    so.attackCooldown = entry.attackCooldown;
                    so.colliderRadius = entry.radius;
                    so.xpValue = entry.xpValue;
                    so.attackPatterns = entry.patterns;

                    so.idleSprite = LoadSingleSprite(entry.idleSpritePath);
                    so.walkFrames = LoadSlicedSprites(entry.walkSheetPath);
                    so.walkClip = BuildOrUpdateWalkClip($"{AnimDir}/{entry.kind}_walk.anim", so.walkFrames, sampleRate);
                    so.bossPortraitSprite = LoadSingleSprite(entry.portraitPath);
                    so.bossCutInSprite = LoadSingleSprite(entry.cutinPath);

                    EditorUtility.SetDirty(so);
                    rootDb.monsters.Add(so);
                }
            }

            // Dungeon Themes
            rootDb.dungeonThemes.Clear();
            if (themeTable?.themes != null)
            {
                foreach (var entry in themeTable.themes)
                {
                    var themeEnum = SanctumEnumParser.ParseDungeonTheme(entry.id);
                    var so = LoadOrCreateAsset<DungeonThemeSO>($"{SoDir}/Themes/Theme_{themeEnum}.asset");
                    so.themeId = themeEnum;
                    so.label = entry.label;
                    so.hint = entry.hint;
                    so.mobPrefix = entry.mobPrefix;
                    so.eliteName = entry.eliteName;
                    so.shrineLabel = entry.shrineLabel;
                    so.bossKind = SanctumEnumParser.ParseMonsterKind(entry.bossKind);
                    so.torchLightColor = entry.ParseColorOrDefault(entry.torchColor, Color.white);
                    so.accentColor = entry.ParseColorOrDefault(entry.accentHex, Color.white);
                    so.floorTint = entry.ParseColorOrDefault(entry.floorTintHex, Color.gray);
                    so.ornateTint = entry.ParseColorOrDefault(entry.ornateTintHex, Color.gray);
                    so.wallCapColor = entry.ParseColorOrDefault(entry.wallCapHex, Color.black);
                    so.backgroundAbyssColor = entry.ParseColorOrDefault(entry.bgAbyssHex, Color.black);
                    so.brazierOuterColor = entry.ParseColorOrDefault(entry.brazierOuterHex, Color.red);
                    so.brazierMidColor = entry.ParseColorOrDefault(entry.brazierMidHex, Color.yellow);
                    so.brazierCoreColor = entry.ParseColorOrDefault(entry.brazierCoreHex, Color.white);
                    so.ambientParticleKind = entry.ambientParticle;
                    so.propKinds = entry.propKinds;

                    EditorUtility.SetDirty(so);
                    rootDb.dungeonThemes.Add(so);
                }
            }

            // Loot Database
            if (lootTable != null)
            {
                var lootSo = LoadOrCreateAsset<LootDatabaseSO>($"{SoDir}/LootDatabase.asset");
                lootSo.dropPotionItems = lootTable.dropPotionItems;
                lootSo.normalMobEquipDropChance = lootTable.normalMobEquipDropChance;
                lootSo.rarityRollThresholds = lootTable.rarityRollThresholds;
                lootSo.rarities = lootTable.rarities;
                lootSo.slots = lootTable.slots;
                lootSo.magicPrefixes = lootTable.magicPrefixes;
                lootSo.magicSuffixes = lootTable.magicSuffixes;
                lootSo.rareFirstNames = lootTable.rareFirstNames;
                lootSo.rareSecondNames = lootTable.rareSecondNames;
                lootSo.affixes = lootTable.affixes;
                lootSo.uniques = lootTable.uniques;
                EditorUtility.SetDirty(lootSo);
                rootDb.lootDatabase = lootSo;
            }

            EditorUtility.SetDirty(rootDb);
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            EditorGUIUtility.PingObject(rootDb);

            Debug.Log(
                $"[Sanctum of Ember] Sync complete! Characters={rootDb.characters.Count}, " +
                $"Monsters/Bosses={rootDb.monsters.Count}, Themes={rootDb.dungeonThemes.Count}."
            );
        }

        private static T LoadJson<T>(string path) where T : class
        {
            if (!File.Exists(path))
            {
                Debug.LogWarning($"[Sanctum of Ember] JSON file not found: {path}");
                return null;
            }
            string raw = File.ReadAllText(path);
            return JsonUtility.FromJson<T>(raw);
        }

        private static T LoadOrCreateAsset<T>(string assetPath) where T : ScriptableObject
        {
            var existing = AssetDatabase.LoadAssetAtPath<T>(assetPath);
            if (existing != null) return existing;

            var created = ScriptableObject.CreateInstance<T>();
            AssetDatabase.CreateAsset(created, assetPath);
            return created;
        }

        private static Sprite LoadSingleSprite(string assetPath)
        {
            if (string.IsNullOrEmpty(assetPath)) return null;
            return AssetDatabase.LoadAssetAtPath<Sprite>(assetPath);
        }

        private static Sprite[] LoadSlicedSprites(string assetPath)
        {
            if (string.IsNullOrEmpty(assetPath)) return Array.Empty<Sprite>();
            return AssetDatabase.LoadAllAssetsAtPath(assetPath)
                .OfType<Sprite>()
                .OrderBy(s => s.name, StringComparer.Ordinal)
                .ToArray();
        }

        private static AnimationClip BuildOrUpdateWalkClip(string clipPath, Sprite[] frames, int sampleRate)
        {
            if (frames == null || frames.Length == 0) return null;

            AnimationClip clip = AssetDatabase.LoadAssetAtPath<AnimationClip>(clipPath);
            if (clip == null)
            {
                clip = new AnimationClip();
                AssetDatabase.CreateAsset(clip, clipPath);
            }

            clip.frameRate = sampleRate;

            var binding = EditorCurveBinding.PPtrCurve(string.Empty, typeof(SpriteRenderer), "m_Sprite");
            var keys = new ObjectReferenceKeyframe[frames.Length + 1];
            float frameDuration = 1f / sampleRate;
            for (int i = 0; i < frames.Length; i++)
            {
                keys[i] = new ObjectReferenceKeyframe
                {
                    time = i * frameDuration,
                    value = frames[i]
                };
            }
            // Hold final frame cleanly until loop wrap
            keys[frames.Length] = new ObjectReferenceKeyframe
            {
                time = frames.Length * frameDuration,
                value = frames[0]
            };

            AnimationUtility.SetObjectReferenceCurve(clip, binding, keys);

            var settings = AnimationUtility.GetAnimationClipSettings(clip);
            settings.loopTime = true;
            AnimationUtility.SetAnimationClipSettings(clip, settings);

            EditorUtility.SetDirty(clip);
            return clip;
        }

        private static void EnsureFolder(string path)
        {
            if (AssetDatabase.IsValidFolder(path)) return;
            string parent = Path.GetDirectoryName(path)?.Replace("\\", "/");
            string name = Path.GetFileName(path);
            if (!string.IsNullOrEmpty(parent) && !AssetDatabase.IsValidFolder(parent))
            {
                EnsureFolder(parent);
            }
            AssetDatabase.CreateFolder(parent, name);
        }

        private static string Capitalize(string s)
        {
            if (string.IsNullOrEmpty(s)) return s;
            return char.ToUpperInvariant(s[0]) + s.Substring(1);
        }
    }
}
