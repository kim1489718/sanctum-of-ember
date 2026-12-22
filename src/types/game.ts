export type CharacterId = 'aoi' | 'edel' | 'scarlet' | 'sylvia';

export type Rarity = 'normal' | 'magic' | 'rare' | 'unique';

export type EquipSlot =
  | 'weapon'
  | 'armor'
  | 'helm'
  | 'boots'
  | 'ring'
  | 'amulet';

export type AffixKey =
  | 'atk'
  | 'def'
  | 'maxHp'
  | 'maxMp'
  | 'critRate'
  | 'lifeOnHit'
  | 'moveSpeedPct';

export interface ItemAffix {
  key: AffixKey;
  label: string;
  value: number;
  suffix?: string;
}

export interface EquipItem {
  id: string;
  name: string;
  baseName: string;
  slot: EquipSlot;
  rarity: Rarity;
  level: number;
  atk: number;
  def: number;
  affixes: ItemAffix[];
  flavorText?: string;
  sellValue: number;
  powerScore: number;
  iconKey: EquipSlot;
  isNew?: boolean;
}

export type ElementTheme = 'wood' | 'water' | 'earth' | 'fire';
export type DungeonTheme = ElementTheme | 'abyss';

export type DropKind = 'gold' | 'item';

export interface ScreenRect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface GroundDrop {
  id: string;
  kind: DropKind;
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  z: number;
  vz: number;
  bounces: number;
  age: number;
  goldAmount?: number;
  item?: EquipItem;
  label: string;
  screenX?: number;
  screenY?: number;
  screenRect?: ScreenRect;
  hovered?: boolean;
}

export type MonsterKind =
  | 'skeleton_warrior'
  | 'skeleton_mage'
  | 'hell_demon'
  | 'boss_belial'
  | 'boss_wood'
  | 'boss_water'
  | 'boss_earth'
  | 'boss_fire';

export interface Monster {
  id: string;
  kind: MonsterKind;
  name: string;
  title?: string;
  enName?: string;
  bossElement?: DungeonTheme;
  portraitUrl?: string;
  cutinUrl?: string;
  isElite?: boolean;
  isBoss?: boolean;
  wx: number;
  wy: number;
  spawnWx: number;
  spawnWy: number;
  facing: number;
  radius: number;
  hp: number;
  maxHp: number;
  atk: number;
  def: number;
  speed: number;
  aggroRange: number;
  attackRange: number;
  attackCooldown: number;
  attackTimer: number;
  windupTimer: number;
  hasStruckThisSwing: boolean;
  hitFlash: number;
  burnTimer: number;
  burnTickTimer: number;
  burnDps: number;
  bleedTimer: number;
  bleedTickTimer: number;
  bleedDps: number;
  slowTimer: number;
  provokedTimer?: number;
  skillCd1?: number;
  skillCd2?: number;
  skillCd3?: number;
  dashTimer?: number;
  dashVx?: number;
  dashVy?: number;
  dashHitCd?: number;
  introShown?: boolean;
  stepDustTimer?: number;
  walkTime?: number;
  animTime: number;
  dead: boolean;
  deathTimer: number;
  xpValue: number;
  level: number;
  knockVx: number;
  knockVy: number;
  isMoving?: boolean;
}

export interface BossHazardZone {
  id: string;
  kind: 'vine_snare' | 'water_vortex' | 'crystal_fall' | 'lava_pool' | 'hellfire_nova';
  wx: number;
  wy: number;
  radius: number;
  age: number;
  telegraphDuration: number;
  activeDuration: number;
  tickTimer: number;
  damage: number;
  hasBurst?: boolean;
}

export interface Projectile {
  id: string;
  fromPlayer: boolean;
  kind?: 'orb' | 'arrow' | 'pierce_arrow' | 'spore' | 'blade_wave';
  wx: number;
  wy: number;
  vx: number;
  vy: number;
  radius: number;
  damage: number;
  color: string;
  coreColor: string;
  life: number;
  maxLife: number;
  pierceLeft?: number;
  hitMonsterIds?: string[];
  critBonus?: number;
  mpOnHit?: number;
  applySlow?: number;
  applyPoison?: number;
  hasHitPlayer?: boolean;
}

export interface SlashVfx {
  id: string;
  characterId: CharacterId;
  style?: 'crescent' | 'cross' | 'thrust' | 'whirl';
  wx: number;
  wy: number;
  angle: number;
  radius: number;
  arc: number;
  age: number;
  duration: number;
  comboStep: number;
}

export interface AoeVfx {
  id: string;
  characterId: CharacterId;
  wx: number;
  wy: number;
  radius: number;
  age: number;
  duration: number;
  hitsTriggered: number;
  maxHits: number;
  nextHitAt: number;
  damagePerHit: number;
}

export interface Afterimage {
  spriteKey: CharacterId;
  wx: number;
  wy: number;
  dirX: number;
  tilt: number;
  scaleX: number;
  scaleY: number;
  hopY: number;
  color: string;
  age: number;
  maxAge: number;
  drawSize: number;
  attackSwing?: number;
  walkFrame?: number;
}

export interface GroundCrack {
  id: string;
  wx: number;
  wy: number;
  radius: number;
  color: string;
  coreColor: string;
  age: number;
  maxAge: number;
  seed: number;
}

export interface ImpactFlash {
  wx: number;
  wy: number;
  z: number;
  color: string;
  size: number;
  age: number;
  maxAge: number;
}

export interface Particle {
  wx: number;
  wy: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
  color: string;
  outline?: string;
  age: number;
  maxAge: number;
  gravity: number;
  kind:
    | 'ember'
    | 'spark'
    | 'bone'
    | 'ring'
    | 'blood'
    | 'coin'
    | 'flame'
    | 'glow_spark'
    | 'shockring'
    | 'dust'
    | 'lightning'
    | 'firefly'
    | 'bubble'
    | 'sand';
}

export interface FloatingText {
  id: string;
  wx: number;
  wy: number;
  z: number;
  text: string;
  color: string;
  size: number;
  age: number;
  maxAge: number;
  isCrit?: boolean;
  isLoot?: boolean;
}

export interface ClickRipple {
  wx: number;
  wy: number;
  age: number;
  maxAge: number;
  color: string;
}

export interface ComputedStats {
  maxHp: number;
  maxMp: number;
  atk: number;
  def: number;
  critRate: number;
  lifeOnHit: number;
  moveSpeed: number;
}

export interface CharacterPalette {
  hairMain: string;
  hairLight: string;
  hairDark: string;
  eye: string;
  eyeGlow: string;
  coatMain: string;
  coatShadow: string;
  coatLining: string;
  dressMain: string;
  dressShadow: string;
  capMain: string;
  capBand: string;
  capCord: string;
  accent: string;
  stockings: string;
  ribbon: string;
  slashPrimary: string;
  slashSecondary: string;
  slashSpark: string;
}

export interface CharacterBasicAttackInfo {
  name: string;
  shortDesc: string;
  cooldown: number;
  engageRange: number;
}

export interface CharacterSkillInfo {
  id: 'skill1' | 'skill2';
  hotkey: string;
  name: string;
  shortDesc: string;
  manaCost: number;
  cooldown: number;
}

export interface CharacterConfig {
  id: CharacterId;
  name: string;
  title: string;
  enName: string;
  weaponName: string;
  combatRole: string;
  attackMotion: 'sword' | 'spear' | 'bow';
  portraitUrl: string;
  cutinUrl: string;
  fullUrl: string;
  palette: CharacterPalette;
  baseStats: {
    maxHp: number;
    maxMp: number;
    atk: number;
    def: number;
    critRate: number;
    moveSpeed: number;
  };
  basicAttack: CharacterBasicAttackInfo;
  skills: {
    skill1: CharacterSkillInfo;
    skill2: CharacterSkillInfo;
  };
}

export type TileKind = 'void' | 'wall' | 'floor' | 'floor_ornate' | 'pillar' | 'blood_altar';

export interface TorchLight {
  wx: number;
  wy: number;
  radius: number;
  phase: number;
  color: string;
}

export interface DungeonShrine {
  id: string;
  wx: number;
  wy: number;
  used: boolean;
  label: string;
}

export interface DungeonProp {
  kind:
    | 'vine_cluster'
    | 'moss_shroom'
    | 'ice_crystal'
    | 'coral_fan'
    | 'gold_crystal'
    | 'canyon_rock'
    | 'lava_vent'
    | 'obsidian_spire';
  wx: number;
  wy: number;
  scale: number;
  seed: number;
}

export interface StagePortal {
  wx: number;
  wy: number;
  targetStage: number;
  age: number;
  label: string;
}

export interface DungeonMap {
  width: number;
  height: number;
  theme: DungeonTheme;
  tiles: TileKind[][];
  explored: boolean[][];
  torches: TorchLight[];
  shrines: DungeonShrine[];
  props: DungeonProp[];
  playerSpawn: { wx: number; wy: number };
  zoneNames: { name: string; cx: number; cy: number; radius: number }[];
}

export interface ToastNotice {
  id: string;
  text: string;
  color: string;
}

export interface CutInState {
  kind: 'skill' | 'boss';
  themeKey: string;
  imageUrl: string;
  subtitle: string;
  skillName: string;
  active: boolean;
  key: number;
}

export interface HudState {
  characterId: CharacterId;
  level: number;
  xp: number;
  xpToNext: number;
  hp: number;
  maxHp: number;
  mp: number;
  maxMp: number;
  gold: number;
  kills: number;
  stage: number;
  maxStages: number;
  stageTheme: DungeonTheme;
  portalOpen: boolean;
  gameCleared: boolean;
  stats: ComputedStats;
  basicAtkCd: number;
  basicAtkMaxCd: number;
  skill1Cd: number;
  skill1MaxCd: number;
  skill2Cd: number;
  skill2MaxCd: number;
  dashCd: number;
  dashMaxCd: number;
  hpPotionCd: number;
  hpPotionMaxCd: number;
  mpPotionCd: number;
  mpPotionMaxCd: number;
  lowManaFlash: number;
  zoneName: string;
  monstersAlive: number;
  bossAlive: boolean;
  inventory: EquipItem[];
  equipped: Partial<Record<EquipSlot, EquipItem>>;
  unseenLootCount: number;
  autoEquipEnabled: boolean;
  autoSalvageEnabled: boolean;
  salvageRarities: Record<'normal' | 'magic' | 'rare', boolean>;
  showLootLabels: boolean;
  showMinimap: boolean;
  muted: boolean;
  inventoryOpen: boolean;
  targetMonster: {
    id: string;
    name: string;
    title?: string;
    portraitUrl?: string;
    bossElement?: DungeonTheme;
    hp: number;
    maxHp: number;
    level: number;
    isElite?: boolean;
    isBoss?: boolean;
  } | null;
  playerDead: boolean;
  bossDefeated: boolean;
  toasts: ToastNotice[];
  cutIn: CutInState | null;
  nearbyLootCount: number;
  nearestLootLabel: string | null;
}
