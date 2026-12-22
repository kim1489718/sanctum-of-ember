using System;

namespace SanctumOfEmber.Data
{
    [Serializable]
    public class MonsterLevelScalingData
    {
        public float hpAndAtkPerLevel = 0.21f;
        public float defScaleWeight = 0.15f;
        public float eliteHpMult = 2.05f;
        public float eliteAtkMult = 1.28f;
        public int eliteDefAdd = 4;
        public float eliteXpMult = 2.15f;
        public float eliteRadiusMult = 1.14f;
    }

    [Serializable]
    public class MonsterJsonEntry
    {
        public string kind;
        public string name;
        public string title;
        public string enName;
        public bool isBoss;
        public string bossElement;
        public int baseHp;
        public int baseAtk;
        public int baseDef;
        public float speed;
        public float aggroRange;
        public float attackRange;
        public float attackCooldown;
        public float radius;
        public int xpValue;
        public string idleSpritePath;
        public string walkSheetPath;
        public string portraitPath;
        public string cutinPath;
        public string[] patterns;
    }

    [Serializable]
    public class MonsterTableJson
    {
        public MonsterLevelScalingData levelScaling;
        public MonsterJsonEntry[] monsters;
    }
}
