using UnityEngine;
using SanctumOfEmber.Data;

namespace SanctumOfEmber.ScriptableObjects
{
    [CreateAssetMenu(menuName = "Sanctum of Ember/Dungeon Theme", fileName = "Theme_New")]
    public class DungeonThemeSO : ScriptableObject
    {
        [Header("Theme Identity")]
        public DungeonTheme themeId;
        public string label;
        [TextArea] public string hint;
        public string mobPrefix;
        public string eliteName;
        public string shrineLabel;
        public MonsterKind bossKind;

        [Header("2D URP Lighting & Palette")]
        public Color torchLightColor = Color.white;
        public Color accentColor = Color.white;
        public Color floorTint = Color.gray;
        public Color ornateTint = Color.gray;
        public Color wallCapColor = Color.black;
        public Color backgroundAbyssColor = Color.black;
        public Color brazierOuterColor = Color.red;
        public Color brazierMidColor = Color.yellow;
        public Color brazierCoreColor = Color.white;

        [Header("Environment VFX & Props")]
        public string ambientParticleKind;
        public string[] propKinds;
    }
}
