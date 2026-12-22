using UnityEngine;
using SanctumOfEmber.Data;

namespace SanctumOfEmber.ScriptableObjects
{
    [CreateAssetMenu(menuName = "Sanctum of Ember/Loot Database", fileName = "LootDatabase")]
    public class LootDatabaseSO : ScriptableObject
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
}
