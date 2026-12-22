using System;
using UnityEngine;

namespace SanctumOfEmber.Data
{
    [Serializable]
    public class DungeonThemeJsonEntry
    {
        public string id;
        public string label;
        public string hint;
        public string torchColor;
        public string accentHex;
        public string mobPrefix;
        public string eliteName;
        public string shrineLabel;
        public string bossKind;
        public string ambientParticle;
        public string[] propKinds;
        public string floorTintHex;
        public string ornateTintHex;
        public string wallCapHex;
        public string bgAbyssHex;
        public string brazierOuterHex;
        public string brazierMidHex;
        public string brazierCoreHex;

        public Color ParseColorOrDefault(string hex, Color fallback)
        {
            return ColorUtility.TryParseHtmlString(hex, out var parsed) ? parsed : fallback;
        }
    }

    [Serializable]
    public class DungeonThemeTableJson
    {
        public int mapSize = 60;
        public int maxStages = 22;
        public int stagesPerElementBlock = 5;
        public int[] elementBossStages;
        public int eliteWaveStage = 21;
        public int finalBossStage = 22;
        public string[] randomizableElements;
        public DungeonThemeJsonEntry[] themes;
    }

    [Serializable]
    public class IsometricConfigData
    {
        public int tilePixelWidth = 96;
        public int tilePixelHeight = 48;
        public int recommendedPixelsPerUnit = 96;
        public float unityGridCellSizeX = 1.0f;
        public float unityGridCellSizeY = 0.5f;
        public float spriteFootPivotX = 0.5f;
        public float spriteFootPivotY = 0.07f;
        public int walkSheetFrameCount = 4;
        public int walkClipSampleRate = 8;
    }

    [Serializable]
    public class ProgressionConfigData
    {
        public int maxStages = 22;
        public int mapSize = 60;
        public int maxInventorySlots = 24;
        public int startingGold = 60;
        public int initialXpToNext = 120;
        public float xpGrowthMultiplier = 1.42f;
        public int levelUpHpBonus = 32;
        public int levelUpMpBonus = 14;
        public int levelUpAtkBonus = 5;
        public int levelUpDefBonus = 2;
        public float maxCritRate = 0.85f;
    }

    [Serializable]
    public class PotionConfigData
    {
        public bool infiniteUses = true;
        public float cooldownSeconds = 5.0f;
        public float hpRestoreRatio = 0.48f;
        public float mpRestoreRatio = 0.55f;
    }

    [Serializable]
    public class LootQolConfigData
    {
        public float magneticPullRadius = 3.8f;
        public float autoCollectRadius = 0.95f;
        public bool defaultAutoEquipEnabled = true;
        public bool defaultAutoSalvageEnabled = true;
        public bool defaultSalvageNormal = true;
        public bool defaultSalvageMagic = true;
        public bool defaultSalvageRare = false;
    }

    [Serializable]
    public class CombatFeelConfigData
    {
        public float hitStopSeconds = 0.04f;
        public float portalAutoEnterRadius = 1.15f;
        public float portalSpawnGraceSeconds = 0.85f;
        public float bossCutInDurationSeconds = 1.65f;
        public float skillCutInDurationSeconds = 0.72f;
    }

    [Serializable]
    public class GameplayConfigJson
    {
        public IsometricConfigData isometric;
        public ProgressionConfigData progression;
        public PotionConfigData potions;
        public LootQolConfigData lootQol;
        public CombatFeelConfigData combatFeel;
    }
}
