using UnityEngine;
using SanctumOfEmber.Data;

namespace SanctumOfEmber.ScriptableObjects
{
    [CreateAssetMenu(menuName = "Sanctum of Ember/Character Definition", fileName = "Char_New")]
    public class CharacterDefinitionSO : ScriptableObject
    {
        [Header("Identity")]
        public CharacterId characterId;
        public string displayName;
        public string title;
        public string enName;
        public string weaponName;
        public string combatRole;
        public AttackMotionType attackMotion;

        [Header("Unity Art References")]
        public Sprite portraitSprite;
        public Sprite cutInSprite;
        public Sprite fullIllustrationSprite;
        public Sprite idleSprite;
        public Sprite[] walkFrames;
        public AnimationClip walkClip;

        [Header("Palette & Stats")]
        public CharacterPaletteData palette;
        public CharacterBaseStatsData baseStats;

        [Header("Combat Kit")]
        public CharacterBasicAttackData basicAttack;
        public CharacterSkillData skill1;
        public CharacterSkillData skill2;
    }
}
