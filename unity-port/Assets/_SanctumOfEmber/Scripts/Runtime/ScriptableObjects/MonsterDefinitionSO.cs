using UnityEngine;
using SanctumOfEmber.Data;

namespace SanctumOfEmber.ScriptableObjects
{
    [CreateAssetMenu(menuName = "Sanctum of Ember/Monster Definition", fileName = "Mon_New")]
    public class MonsterDefinitionSO : ScriptableObject
    {
        [Header("Identity")]
        public MonsterKind kind;
        public string displayName;
        public string title;
        public string enName;
        public bool isBoss;
        public DungeonTheme bossElement;

        [Header("Combat & Aggro")]
        public int baseHp;
        public int baseAtk;
        public int baseDef;
        public float moveSpeed;
        public float aggroRange;
        public float attackRange;
        public float attackCooldown;
        public float colliderRadius;
        public int xpValue;
        public string[] attackPatterns;

        [Header("Unity Art References")]
        public Sprite idleSprite;
        public Sprite[] walkFrames;
        public AnimationClip walkClip;
        public Sprite bossPortraitSprite;
        public Sprite bossCutInSprite;
    }
}
