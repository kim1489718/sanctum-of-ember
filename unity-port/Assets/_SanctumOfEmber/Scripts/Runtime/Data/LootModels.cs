using System;
using System.Collections.Generic;
using UnityEngine;

namespace SanctumOfEmber.Data
{
    [Serializable]
    public class RarityRollThresholdsData
    {
        public float uniqueMax = 0.10f;
        public float rareMax = 0.32f;
        public float magicMax = 0.68f;
    }

    [Serializable]
    public class RarityMetaData
    {
        public string id;
        public string label;
        public string colorHex;
        public float powerMult = 1.0f;
        public int sellBase = 16;

        public Color GetColor() => ColorUtility.TryParseHtmlString(colorHex, out var c) ? c : Color.white;
    }

    [Serializable]
    public class EquipSlotPoolData
    {
        public string slot;
        public string label;
        public string[] baseNames;
    }

    [Serializable]
    public class AffixPoolEntryData
    {
        public string key;
        public string label;
        public int min;
        public int max;
        public string suffix;
    }

    [Serializable]
    public class ItemAffixData
    {
        public string key;
        public string label;
        public int value;
        public string suffix;
    }

    [Serializable]
    public class UniqueItemDefinitionData
    {
        public string name;
        public string slot;
        public string baseName;
        public int atk;
        public int def;
        public ItemAffixData[] affixes;
        public string flavorText;
    }

    [Serializable]
    public class LootTableJson
    {
        public bool dropPotionItems;
        public float normalMobEquipDropChance = 0.72f;
        public RarityRollThresholdsData rarityRollThresholds;
        public RarityMetaData[] rarities;
        public EquipSlotPoolData[] slots;
        public string[] magicPrefixes;
        public string[] magicSuffixes;
        public string[] rareFirstNames;
        public string[] rareSecondNames;
        public AffixPoolEntryData[] affixes;
        public UniqueItemDefinitionData[] uniques;
    }

    /// <summary>
    /// Runtime equipment instance matching src/game/loot.ts powerScore formula
    /// for auto-equip comparison and batch/auto-salvage filtering.
    /// </summary>
    [Serializable]
    public class EquipItemInstance
    {
        public string id;
        public string name;
        public string baseName;
        public EquipSlot slot;
        public Rarity rarity;
        public int level;
        public int atk;
        public int def;
        public List<ItemAffixData> affixes = new List<ItemAffixData>();
        public string flavorText;
        public int sellValue;
        public int powerScore;
        public bool isNew;

        public int RecalculatePowerScore()
        {
            float score = atk * 3.1f + def * 2.2f;
            if (affixes != null)
            {
                foreach (var a in affixes)
                {
                    switch (SanctumEnumParser.ParseAffixKey(a.key))
                    {
                        case AffixKey.Atk: score += a.value * 3.0f; break;
                        case AffixKey.Def: score += a.value * 2.0f; break;
                        case AffixKey.CritRate: score += a.value * 3.4f; break;
                        case AffixKey.LifeOnHit: score += a.value * 3.8f; break;
                        case AffixKey.MaxHp: score += a.value * 0.45f; break;
                        case AffixKey.MaxMp: score += a.value * 0.40f; break;
                        case AffixKey.MoveSpeedPct: score += a.value * 1.9f; break;
                    }
                }
            }

            float mult = rarity switch
            {
                Rarity.Unique => 1.20f,
                Rarity.Rare => 1.08f,
                Rarity.Magic => 1.02f,
                _ => 1.00f
            };
            powerScore = Mathf.RoundToInt(score * mult);
            return powerScore;
        }
    }
}
