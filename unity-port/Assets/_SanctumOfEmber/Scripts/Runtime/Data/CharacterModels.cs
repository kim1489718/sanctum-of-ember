using System;
using UnityEngine;

namespace SanctumOfEmber.Data
{
    [Serializable]
    public class CharacterPaletteData
    {
        public string hairMain;
        public string hairLight;
        public string hairDark;
        public string eye;
        public string eyeGlow;
        public string coatMain;
        public string coatShadow;
        public string coatLining;
        public string dressMain;
        public string dressShadow;
        public string accent;
        public string slashPrimary;
        public string slashSecondary;
        public string slashSpark;

        public Color GetSlashPrimaryColor() => ColorUtility.TryParseHtmlString(slashPrimary, out var c) ? c : Color.white;
        public Color GetSlashSecondaryColor() => ColorUtility.TryParseHtmlString(slashSecondary, out var c) ? c : Color.white;
        public Color GetSlashSparkColor() => ColorUtility.TryParseHtmlString(slashSpark, out var c) ? c : Color.white;
    }

    [Serializable]
    public class CharacterBaseStatsData
    {
        public int maxHp;
        public int maxMp;
        public int atk;
        public int def;
        public float critRate;
        public float moveSpeed;
    }

    [Serializable]
    public class CharacterBasicAttackData
    {
        public string name;
        public string shortDesc;
        public float cooldown;
        public float engageRange;
        public int mpGainOnHit;
    }

    [Serializable]
    public class CharacterSkillData
    {
        public string id;
        public string hotkey;
        public string name;
        public string shortDesc;
        public int manaCost;
        public float cooldown;
    }

    [Serializable]
    public class CharacterJsonEntry
    {
        public string id;
        public string name;
        public string title;
        public string enName;
        public string weaponName;
        public string combatRole;
        public string attackMotion;
        public string portraitPath;
        public string cutinPath;
        public string fullIllustrationPath;
        public string idleSpritePath;
        public string walkSheetPath;
        public CharacterPaletteData palette;
        public CharacterBaseStatsData baseStats;
        public CharacterBasicAttackData basicAttack;
        public CharacterSkillData skill1;
        public CharacterSkillData skill2;
    }

    [Serializable]
    public class CharacterTableJson
    {
        public CharacterJsonEntry[] characters;
    }
}
