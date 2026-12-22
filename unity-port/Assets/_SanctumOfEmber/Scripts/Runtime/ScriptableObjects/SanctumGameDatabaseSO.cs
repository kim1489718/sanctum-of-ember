using System.Collections.Generic;
using UnityEngine;
using SanctumOfEmber.Data;

namespace SanctumOfEmber.ScriptableObjects
{
    [CreateAssetMenu(menuName = "Sanctum of Ember/Game Database (Root)", fileName = "SanctumGameDatabase")]
    public class SanctumGameDatabaseSO : ScriptableObject
    {
        [Header("Global Rules")]
        public GameplayConfigJson gameplayConfig;
        public MonsterLevelScalingData monsterScaling;
        public int[] elementBossStages = { 5, 10, 15, 20 };
        public int eliteWaveStage = 21;
        public int finalBossStage = 22;

        [Header("Master Tables")]
        public List<CharacterDefinitionSO> characters = new List<CharacterDefinitionSO>();
        public List<MonsterDefinitionSO> monsters = new List<MonsterDefinitionSO>();
        public List<DungeonThemeSO> dungeonThemes = new List<DungeonThemeSO>();
        public LootDatabaseSO lootDatabase;

        public CharacterDefinitionSO GetCharacter(CharacterId id)
        {
            return characters.Find(c => c != null && c.characterId == id);
        }

        public MonsterDefinitionSO GetMonster(MonsterKind kind)
        {
            return monsters.Find(m => m != null && m.kind == kind);
        }

        public DungeonThemeSO GetTheme(DungeonTheme theme)
        {
            return dungeonThemes.Find(t => t != null && t.themeId == theme);
        }
    }
}
