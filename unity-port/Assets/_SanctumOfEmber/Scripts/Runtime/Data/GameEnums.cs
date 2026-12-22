using System;

namespace SanctumOfEmber.Data
{
    public enum CharacterId
    {
        Aoi,
        Edel,
        Scarlet,
        Sylvia
    }

    public enum AttackMotionType
    {
        Sword,
        Spear,
        Bow
    }

    public enum Rarity
    {
        Normal,
        Magic,
        Rare,
        Unique
    }

    public enum EquipSlot
    {
        Weapon,
        Armor,
        Helm,
        Boots,
        Ring,
        Amulet
    }

    public enum AffixKey
    {
        Atk,
        Def,
        MaxHp,
        MaxMp,
        CritRate,
        LifeOnHit,
        MoveSpeedPct
    }

    public enum DungeonTheme
    {
        Wood,
        Water,
        Earth,
        Fire,
        Abyss
    }

    public enum MonsterKind
    {
        SkeletonWarrior,
        SkeletonMage,
        HellDemon,
        BossWood,
        BossWater,
        BossEarth,
        BossFire,
        BossBelial
    }

    public enum BossHazardKind
    {
        VineSnare,
        WaterVortex,
        CrystalFall,
        LavaPool,
        HellfireNova
    }

    public enum TileKind
    {
        Void,
        Wall,
        Floor,
        FloorOrnate,
        Pillar,
        BloodAltar
    }

    public static class SanctumEnumParser
    {
        public static CharacterId ParseCharacterId(string raw) => raw?.ToLowerInvariant() switch
        {
            "aoi" => CharacterId.Aoi,
            "edel" => CharacterId.Edel,
            "scarlet" => CharacterId.Scarlet,
            "sylvia" => CharacterId.Sylvia,
            _ => CharacterId.Aoi
        };

        public static AttackMotionType ParseAttackMotion(string raw) => raw?.ToLowerInvariant() switch
        {
            "spear" => AttackMotionType.Spear,
            "bow" => AttackMotionType.Bow,
            _ => AttackMotionType.Sword
        };

        public static Rarity ParseRarity(string raw) => raw?.ToLowerInvariant() switch
        {
            "magic" => Rarity.Magic,
            "rare" => Rarity.Rare,
            "unique" => Rarity.Unique,
            _ => Rarity.Normal
        };

        public static EquipSlot ParseEquipSlot(string raw) => raw?.ToLowerInvariant() switch
        {
            "armor" => EquipSlot.Armor,
            "helm" => EquipSlot.Helm,
            "boots" => EquipSlot.Boots,
            "ring" => EquipSlot.Ring,
            "amulet" => EquipSlot.Amulet,
            _ => EquipSlot.Weapon
        };

        public static AffixKey ParseAffixKey(string raw) => raw switch
        {
            "def" => AffixKey.Def,
            "maxHp" => AffixKey.MaxHp,
            "maxMp" => AffixKey.MaxMp,
            "critRate" => AffixKey.CritRate,
            "lifeOnHit" => AffixKey.LifeOnHit,
            "moveSpeedPct" => AffixKey.MoveSpeedPct,
            _ => AffixKey.Atk
        };

        public static DungeonTheme ParseDungeonTheme(string raw) => raw?.ToLowerInvariant() switch
        {
            "wood" => DungeonTheme.Wood,
            "water" => DungeonTheme.Water,
            "earth" => DungeonTheme.Earth,
            "fire" => DungeonTheme.Fire,
            _ => DungeonTheme.Abyss
        };

        public static MonsterKind ParseMonsterKind(string raw) => raw?.ToLowerInvariant() switch
        {
            "skeleton_mage" => MonsterKind.SkeletonMage,
            "hell_demon" => MonsterKind.HellDemon,
            "boss_wood" => MonsterKind.BossWood,
            "boss_water" => MonsterKind.BossWater,
            "boss_earth" => MonsterKind.BossEarth,
            "boss_fire" => MonsterKind.BossFire,
            "boss_belial" => MonsterKind.BossBelial,
            _ => MonsterKind.SkeletonWarrior
        };
    }
}
