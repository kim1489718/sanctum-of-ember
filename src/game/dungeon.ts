import type {
  DungeonMap,
  DungeonProp,
  DungeonTheme,
  ElementTheme,
  Monster,
  MonsterKind,
  TileKind,
} from '../types/game';
import { canStandAt, dist2D } from './iso';

export const MAP_SIZE = 60; // 1.5x expanded from 40x40
export const MAX_STAGES = 22;

export interface BossDef {
  kind: MonsterKind;
  name: string;
  title: string;
  enName: string;
  bossElement: DungeonTheme;
  portraitUrl: string;
  cutinUrl: string;
  baseHp: number;
  baseAtk: number;
  baseDef: number;
  speed: number;
  attackRange: number;
  attackCooldown: number;
  radius: number;
  xpValue: number;
}

export const BOSS_DEFS: Partial<Record<MonsterKind, BossDef>> = {
  boss_wood: {
    kind: 'boss_wood',
    name: '쏜',
    title: '고대 수림의 가시여왕',
    enName: 'THORN // BRIAR QUEEN',
    bossElement: 'wood',
    portraitUrl: 'assets/boss_wood_portrait.jpg',
    cutinUrl: 'assets/boss_wood_cutin.jpg',
    baseHp: 820,
    baseAtk: 28,
    baseDef: 8,
    speed: 2.35,
    attackRange: 2.2,
    attackCooldown: 1.5,
    radius: 0.56,
    xpValue: 360,
  },
  boss_water: {
    kind: 'boss_water',
    name: '어비스',
    title: '빙결 심해의 사냥꾼',
    enName: 'ABYSS // DEEP SOVEREIGN',
    bossElement: 'water',
    portraitUrl: 'assets/boss_water_portrait.jpg',
    cutinUrl: 'assets/boss_water_cutin.jpg',
    baseHp: 780,
    baseAtk: 29,
    baseDef: 7,
    speed: 2.25,
    attackRange: 4.6,
    attackCooldown: 1.65,
    radius: 0.55,
    xpValue: 380,
  },
  boss_earth: {
    kind: 'boss_earth',
    name: '테라',
    title: '황금 수정의 파괴자',
    enName: 'TERRA // GOLDEN CRAG',
    bossElement: 'earth',
    portraitUrl: 'assets/boss_earth_portrait.jpg',
    cutinUrl: 'assets/boss_earth_cutin.jpg',
    baseHp: 940,
    baseAtk: 31,
    baseDef: 11,
    speed: 2.15,
    attackRange: 1.9,
    attackCooldown: 1.55,
    radius: 0.58,
    xpValue: 400,
  },
  boss_fire: {
    kind: 'boss_fire',
    name: '이그니스',
    title: '화염 쌍검의 폭군',
    enName: 'IGNIS // INFERNO TYRANT',
    bossElement: 'fire',
    portraitUrl: 'assets/boss_fire_portrait.jpg',
    cutinUrl: 'assets/boss_fire_cutin.jpg',
    baseHp: 880,
    baseAtk: 32,
    baseDef: 9,
    speed: 2.5,
    attackRange: 1.95,
    attackCooldown: 1.35,
    radius: 0.56,
    xpValue: 410,
  },
  boss_belial: {
    kind: 'boss_belial',
    name: '타락한 심문관 벨리알',
    title: '성당 최심부 군주',
    enName: 'BELIAL // FALLEN INQUISITOR',
    bossElement: 'abyss',
    portraitUrl: 'assets/boss_belial_portrait.jpg',
    cutinUrl: 'assets/boss_belial_cutin.jpg',
    baseHp: 1320,
    baseAtk: 38,
    baseDef: 13,
    speed: 2.35,
    attackRange: 2.1,
    attackCooldown: 1.4,
    radius: 0.6,
    xpValue: 680,
  },
};

export interface ThemeMeta {
  id: DungeonTheme;
  label: string;
  hint: string;
  torchColor: string;
  accentHex: string;
  mobPrefix: string;
  eliteName: string;
  shrineLabel: string;
  bossKind: MonsterKind;
}

export const THEME_META: Record<DungeonTheme, ThemeMeta> = {
  wood: {
    id: 'wood',
    label: '어두운 정글 · 고대 숲',
    hint: '이끼 낀 돌바닥과 초록 반딧불이... 5층마다 가시덩굴의 기운이 다가옵니다.',
    torchColor: '#66e85a',
    accentHex: '#5ce05a',
    mobPrefix: '고대 숲',
    eliteName: '덩굴 해골 파수장',
    shrineLabel: '이끼 낀 성물함',
    bossKind: 'boss_wood',
  },
  water: {
    id: 'water',
    label: '심해 신전 · 얼음 동굴',
    hint: '서늘한 수면 반사와 물거품... 얼음 활의 사냥꾼이 기다리는 심해 영역입니다.',
    torchColor: '#38d2f5',
    accentHex: '#38d2f5',
    mobPrefix: '심해 빙결',
    eliteName: '빙결 해골 집행장',
    shrineLabel: '산호 유물 상자',
    bossKind: 'boss_water',
  },
  earth: {
    id: 'earth',
    label: '황금 수정 협곡 · 폐광',
    hint: '갈라진 암석과 황금 크리스탈... 쌍도끼의 파괴자가 지키는 광맥입니다.',
    torchColor: '#f5b822',
    accentHex: '#f5b822',
    mobPrefix: '황금 협곡',
    eliteName: '수정 광산 지휘관',
    shrineLabel: '황금 광부 상자',
    bossKind: 'boss_earth',
  },
  fire: {
    id: 'fire',
    label: '용암 대성당 · 화산 지대',
    hint: '검은 현무암과 용암 균열... 화염 쌍검의 폭군이 숨 쉬는 화산 회랑입니다.',
    torchColor: '#ff6a14',
    accentHex: '#ff6a14',
    mobPrefix: '화산 흑요석',
    eliteName: '용암 해골 선봉장',
    shrineLabel: '불꽃 성물 상자',
    bossKind: 'boss_fire',
  },
  abyss: {
    id: 'abyss',
    label: '창염의 최심부 성당',
    hint: '4대 속성 군주를 모두 격파한 끝자락, 타락한 심문관 벨리알의 영역입니다.',
    torchColor: '#ff7b18',
    accentHex: '#ff8a24',
    mobPrefix: '타락한 성당',
    eliteName: '심문관 친위대장',
    shrineLabel: '피의 봉인 제단',
    bossKind: 'boss_belial',
  },
};

export function shuffleElements(): ElementTheme[] {
  const arr: ElementTheme[] = ['wood', 'water', 'earth', 'fire'];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

export function getStageTheme(stage: number, elementOrder: ElementTheme[]): DungeonTheme {
  if (stage >= 21) return 'abyss';
  const blockIdx = Math.min(3, Math.max(0, Math.floor((stage - 1) / 5)));
  return elementOrder[blockIdx] ?? 'fire';
}

export function isBossStage(stage: number): boolean {
  return stage === 5 || stage === 10 || stage === 15 || stage === 20 || stage === 22;
}

let monsterSeq = 1;

function carveRect(tiles: TileKind[][], x1: number, y1: number, x2: number, y2: number, kind: TileKind = 'floor'): void {
  for (let y = y1; y <= y2; y++) {
    for (let x = x1; x <= x2; x++) {
      if (y > 0 && y < MAP_SIZE - 1 && x > 0 && x < MAP_SIZE - 1) {
        tiles[y][x] = kind;
      }
    }
  }
}

function addWallBorder(tiles: TileKind[][]): void {
  for (let y = 0; y < MAP_SIZE; y++) {
    for (let x = 0; x < MAP_SIZE; x++) {
      if (tiles[y][x] !== 'void') continue;
      let touchesFloor = false;
      for (let dy = -1; dy <= 1 && !touchesFloor; dy++) {
        for (let dx = -1; dx <= 1 && !touchesFloor; dx++) {
          const ny = y + dy;
          const nx = x + dx;
          if (ny >= 0 && ny < MAP_SIZE && nx >= 0 && nx < MAP_SIZE) {
            const nt = tiles[ny][nx];
            if (nt === 'floor' || nt === 'floor_ornate' || nt === 'blood_altar') {
              touchesFloor = true;
            }
          }
        }
      }
      if (touchesFloor) tiles[y][x] = 'wall';
    }
  }
}

export function createMonster(
  kind: MonsterKind,
  wx: number,
  wy: number,
  level: number,
  opts?: { isElite?: boolean; name?: string; title?: string; theme?: DungeonTheme }
): Monster {
  const bossDef = BOSS_DEFS[kind];
  const isBoss = Boolean(bossDef);
  const isElite = Boolean(opts?.isElite) && !isBoss;
  const scale = 1 + Math.max(0, level - 1) * 0.21;

  let baseHp = 84;
  let baseAtk = 13;
  let baseDef = 3;
  let speed = 2.0;
  // Drastically reduced aggro & attack ranges so enemies only engage up close
  let aggroRange = 4.2;
  let attackRange = 1.15;
  let attackCooldown = 1.38;
  let radius = 0.34;
  let xpValue = 44;
  const prefix = opts?.theme ? `${THEME_META[opts.theme].mobPrefix} ` : '';
  let defaultName = `${prefix}해골 전사`;

  if (kind === 'skeleton_mage') {
    baseHp = 72;
    baseAtk = 16;
    baseDef = 2;
    speed = 1.72;
    aggroRange = 4.6;
    attackRange = 3.4;
    attackCooldown = 2.3;
    radius = 0.32;
    xpValue = 56;
    defaultName = `${prefix}해골 술사`;
  } else if (kind === 'hell_demon') {
    baseHp = 152;
    baseAtk = 21;
    baseDef = 5;
    speed = 2.28;
    aggroRange = 4.4;
    attackRange = 1.3;
    attackCooldown = 1.28;
    radius = 0.42;
    xpValue = 86;
    defaultName = `${prefix}심연의 악마`;
  } else if (bossDef) {
    baseHp = bossDef.baseHp;
    baseAtk = bossDef.baseAtk;
    baseDef = bossDef.baseDef;
    speed = bossDef.speed;
    aggroRange = 6.6;
    attackRange = bossDef.attackRange;
    attackCooldown = bossDef.attackCooldown;
    radius = bossDef.radius;
    xpValue = bossDef.xpValue;
    defaultName = bossDef.name;
  }

  if (isElite) {
    baseHp *= 2.05;
    baseAtk *= 1.28;
    baseDef += 4;
    xpValue = Math.round(xpValue * 2.15);
    radius *= 1.14;
  }

  const maxHp = Math.round(baseHp * scale);
  return {
    id: `mon_${monsterSeq++}`,
    kind,
    name: opts?.name ?? defaultName,
    title: opts?.title ?? (bossDef ? bossDef.title : isElite ? '정예 우두머리' : undefined),
    enName: bossDef?.enName,
    bossElement: bossDef?.bossElement,
    portraitUrl: bossDef?.portraitUrl,
    cutinUrl: bossDef?.cutinUrl,
    isElite,
    isBoss,
    wx,
    wy,
    spawnWx: wx,
    spawnWy: wy,
    facing: Math.PI * 0.75,
    radius,
    hp: maxHp,
    maxHp,
    atk: Math.round(baseAtk * scale),
    def: Math.round(baseDef * (0.85 + scale * 0.15)),
    speed,
    aggroRange,
    attackRange,
    attackCooldown,
    attackTimer: 0.45 + Math.random() * 0.45,
    windupTimer: 0,
    hasStruckThisSwing: false,
    hitFlash: 0,
    burnTimer: 0,
    burnTickTimer: 0,
    burnDps: 0,
    bleedTimer: 0,
    bleedTickTimer: 0,
    bleedDps: 0,
    slowTimer: 0,
    provokedTimer: 0,
    skillCd1: isBoss ? 2.6 : 0,
    skillCd2: isBoss ? 4.4 : 0,
    skillCd3: isBoss ? 6.0 : 0,
    dashTimer: 0,
    dashVx: 0,
    dashVy: 0,
    dashHitCd: 0,
    introShown: false,
    stepDustTimer: 0,
    walkTime: Math.random() * 4,
    animTime: Math.random() * 10,
    dead: false,
    deathTimer: 0,
    xpValue: Math.round(xpValue * (0.9 + level * 0.1)),
    level,
    knockVx: 0,
    knockVy: 0,
    isMoving: false,
  };
}

function getThemePropKinds(theme: DungeonTheme): [DungeonProp['kind'], DungeonProp['kind']] {
  if (theme === 'wood') return ['vine_cluster', 'moss_shroom'];
  if (theme === 'water') return ['ice_crystal', 'coral_fan'];
  if (theme === 'earth') return ['gold_crystal', 'canyon_rock'];
  if (theme === 'fire') return ['lava_vent', 'obsidian_spire'];
  return ['obsidian_spire', 'lava_vent'];
}

function scatterThemeProps(
  tiles: TileKind[][],
  theme: DungeonTheme,
  seed: number,
  torches: { wx: number; wy: number }[],
  playerSpawn: { wx: number; wy: number }
): DungeonProp[] {
  const [pA, pB] = getThemePropKinds(theme);
  const props: DungeonProp[] = [];
  let s = (seed * 7919 + 131) >>> 0;
  const rand = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };

  let attempts = 0;
  while (props.length < 28 && attempts < 520) {
    attempts++;
    const x = 4 + Math.floor(rand() * (MAP_SIZE - 8));
    const y = 4 + Math.floor(rand() * (MAP_SIZE - 8));
    const t = tiles[y][x];
    if (t !== 'floor' && t !== 'floor_ornate') continue;
    // Prefer tiles adjacent to a wall or pillar so center walking paths stay open
    let nearWall = false;
    for (let dy = -1; dy <= 1 && !nearWall; dy++) {
      for (let dx = -1; dx <= 1 && !nearWall; dx++) {
        const nt = tiles[y + dy]?.[x + dx];
        if (nt === 'wall' || nt === 'pillar') nearWall = true;
      }
    }
    if (!nearWall) continue;
    const wx = x + 0.5 + (rand() - 0.5) * 0.25;
    const wy = y + 0.5 + (rand() - 0.5) * 0.25;
    if (dist2D(wx, wy, playerSpawn.wx, playerSpawn.wy) < 3.0) continue;
    if (torches.some((tc) => dist2D(wx, wy, tc.wx, tc.wy) < 1.8)) continue;
    if (props.some((pr) => dist2D(wx, wy, pr.wx, pr.wy) < 3.2)) continue;

    props.push({
      kind: rand() < 0.58 ? pA : pB,
      wx,
      wy,
      scale: 0.88 + rand() * 0.34,
      seed: Math.floor(rand() * 10000),
    });
  }
  return props;
}

export function generateStageDungeon(
  stage: number,
  elementOrder: ElementTheme[]
): { map: DungeonMap; monsters: Monster[] } {
  const theme = getStageTheme(stage, elementOrder);
  const meta = THEME_META[theme];
  const bossStage = isBossStage(stage);
  const stageLevel = Math.max(1, Math.round(1 + (stage - 1) * 0.65));

  const tiles: TileKind[][] = Array.from({ length: MAP_SIZE }, () =>
    Array.from({ length: MAP_SIZE }, () => 'void' as TileKind)
  );
  const explored: boolean[][] = Array.from({ length: MAP_SIZE }, () =>
    Array.from({ length: MAP_SIZE }, () => false)
  );

  const playerSpawn = { wx: 9.5, wy: 9.5 };
  const torches: { wx: number; wy: number; radius: number; phase: number; color: string }[] = [];
  const shrines: { id: string; wx: number; wy: number; used: boolean; label: string }[] = [];
  const zoneNames: { name: string; cx: number; cy: number; radius: number }[] = [];
  const monsters: Monster[] = [];

  const pushTorch = (wx: number, wy: number, radius: number, phase: number) => {
    torches.push({ wx, wy, radius, phase, color: meta.torchColor });
  };

  if (bossStage) {
    // Entry Sanctum (top-left)
    carveRect(tiles, 4, 4, 16, 16, 'floor');
    carveRect(tiles, 6, 6, 14, 14, 'floor_ornate');

    // Grand Antechamber (mid)
    carveRect(tiles, 19, 19, 31, 31, 'floor');
    carveRect(tiles, 21, 21, 29, 29, 'floor_ornate');

    // Wide diagonal & flank approach corridors
    carveRect(tiles, 14, 10, 24, 15, 'floor');
    carveRect(tiles, 21, 13, 27, 21, 'floor');
    carveRect(tiles, 10, 14, 15, 25, 'floor');
    carveRect(tiles, 13, 22, 21, 28, 'floor');

    // Boss Sanctum (22x22 grand arena bottom-right: 33..54, 33..54)
    carveRect(tiles, 33, 33, 54, 54, 'floor');
    carveRect(tiles, 36, 36, 51, 51, 'floor_ornate');
    tiles[44][44] = 'blood_altar';

    // Wide 6-tile entry bridge into boss arena
    carveRect(tiles, 28, 28, 37, 37, 'floor');
    carveRect(tiles, 31, 30, 39, 35, 'floor');

    const pillars: [number, number][] = [
      [6, 6], [14, 6], [6, 14],
      [21, 21], [29, 21], [21, 29],
      [37, 37], [50, 37], [37, 50], [50, 50],
      [41, 37], [46, 37], [41, 50], [46, 50],
    ];
    for (const [px, py] of pillars) tiles[py][px] = 'pillar';

    pushTorch(7.5, 7.5, 6.2, 0.2);
    pushTorch(13.5, 7.5, 6.0, 1.4);
    pushTorch(7.5, 13.5, 6.0, 2.5);
    pushTorch(22.5, 22.5, 6.4, 0.8);
    pushTorch(28.5, 22.5, 6.4, 2.1);
    pushTorch(22.5, 28.5, 6.4, 3.4);
    pushTorch(38.0, 38.0, 7.6, 0.4);
    pushTorch(49.5, 38.0, 7.6, 1.7);
    pushTorch(38.0, 49.5, 7.6, 2.9);
    pushTorch(49.5, 49.5, 7.6, 4.1);
    pushTorch(43.8, 39.0, 6.8, 5.0);
    pushTorch(43.8, 48.8, 6.8, 1.1);

    shrines.push({ id: `shrine_${stage}_1`, wx: 12.2, wy: 8.2, used: false, label: meta.shrineLabel });
    shrines.push({ id: `shrine_${stage}_2`, wx: 25.0, wy: 24.8, used: false, label: meta.shrineLabel });

    zoneNames.push(
      { name: `${meta.label} · 진입 성소`, cx: 10, cy: 10, radius: 9.5 },
      { name: `${meta.label} · 전초 회랑`, cx: 25, cy: 25, radius: 9.5 },
      { name: `${meta.label} · 군주의 내성소`, cx: 44, cy: 44, radius: 13.5 }
    );

    if (stage === 22) {
      // Stage 22: 4 elite royal guards + Final Boss Belial
      monsters.push(
        createMonster('hell_demon', 22.8, 22.5, stageLevel, { isElite: true, name: '심문관의 흑염 수호병', theme }),
        createMonster('skeleton_mage', 27.6, 22.8, stageLevel, { isElite: true, name: '심문관의 저주 술사', theme }),
        createMonster('skeleton_warrior', 23.4, 27.8, stageLevel, { isElite: true, name: '심문관의 철혈 기사', theme }),
        createMonster('hell_demon', 28.0, 27.2, stageLevel, { isElite: true, name: '심연의 근위 악마', theme }),
        createMonster('boss_belial', 44.0, 44.0, stageLevel + 1, { theme })
      );
    } else {
      // Elemental Boss Stage (5, 10, 15, 20): 5 vanguard guards + Elemental Boss
      monsters.push(
        createMonster('skeleton_warrior', 21.8, 23.2, stageLevel, { theme }),
        createMonster('skeleton_warrior', 26.8, 22.2, stageLevel, { theme }),
        createMonster('skeleton_mage', 24.6, 27.6, stageLevel, { theme }),
        createMonster('hell_demon', 27.6, 26.6, stageLevel, { theme }),
        createMonster('skeleton_warrior', 36.2, 36.2, stageLevel, {
          isElite: true,
          name: meta.eliteName,
          theme,
        }),
        createMonster(meta.bossKind, 44.0, 44.0, stageLevel + 1, { theme })
      );
    }
  } else {
    // Spacious 60x60 normal & Stage 21 elite wave dungeons (3 layout variants)
    const variant = stage % 3;

    // Chamber 1: Entry Sanctum (top-left)
    carveRect(tiles, 4, 4, 17, 17, 'floor');
    carveRect(tiles, 6, 6, 15, 15, 'floor_ornate');

    // Chamber 2: North-East Wing
    const neX1 = variant === 1 ? 25 : 27;
    carveRect(tiles, neX1, 4, neX1 + 16, 18, 'floor');
    carveRect(tiles, neX1 + 2, 6, neX1 + 14, 16, 'floor_ornate');

    // Chamber 3: South-West Wing
    const swY1 = variant === 2 ? 25 : 27;
    carveRect(tiles, 4, swY1, 18, swY1 + 16, 'floor');
    carveRect(tiles, 6, swY1 + 2, 16, swY1 + 14, 'floor_ornate');

    // Chamber 4: Central Altar Plaza
    carveRect(tiles, 23, 23, 39, 39, 'floor');
    carveRect(tiles, 26, 26, 36, 36, 'floor_ornate');
    tiles[31][31] = 'blood_altar';

    // Chamber 5: Far South-East Vault (Guardian Chamber)
    carveRect(tiles, 41, 41, 55, 55, 'floor');
    carveRect(tiles, 43, 43, 53, 53, 'floor_ornate');

    // Wide 5-tile corridors connecting all chambers
    carveRect(tiles, 16, 9, neX1 + 2, 14, 'floor'); // Entry -> NE
    carveRect(tiles, 9, 16, 14, swY1 + 2, 'floor'); // Entry -> SW
    carveRect(tiles, 30, 17, 35, 25, 'floor'); // NE -> Center
    carveRect(tiles, 17, 30, 25, 35, 'floor'); // SW -> Center
    carveRect(tiles, 37, 32, 48, 38, 'floor'); // Center -> East Bridge
    carveRect(tiles, 44, 36, 50, 43, 'floor'); // East Bridge -> SE Vault
    if (variant === 0) {
      carveRect(tiles, 16, 16, 25, 25, 'floor'); // Diagonal grand shortcut
    } else if (variant === 1) {
      carveRect(tiles, 36, 17, 46, 24, 'floor');
      carveRect(tiles, 42, 22, 48, 43, 'floor');
    } else {
      carveRect(tiles, 17, 38, 28, 48, 'floor');
      carveRect(tiles, 26, 44, 43, 50, 'floor');
    }

    const pillars: [number, number][] = [
      [6, 6], [15, 6], [6, 15],
      [neX1 + 2, 6], [neX1 + 14, 6], [neX1 + 2, 16], [neX1 + 14, 16],
      [6, swY1 + 2], [16, swY1 + 2], [6, swY1 + 14], [16, swY1 + 14],
      [25, 25], [37, 25], [25, 37], [37, 37],
      [43, 43], [53, 43], [43, 53], [53, 53],
    ];
    for (const [px, py] of pillars) tiles[py][px] = 'pillar';

    pushTorch(7.5, 7.5, 6.0, 0.3);
    pushTorch(14.5, 7.5, 6.0, 1.5);
    pushTorch(7.5, 14.5, 6.0, 2.7);
    pushTorch(neX1 + 4, 8.5, 6.2, 0.9);
    pushTorch(neX1 + 12, 8.5, 6.2, 2.2);
    pushTorch(neX1 + 8, 14.5, 6.4, 3.8);
    pushTorch(8.5, swY1 + 4, 6.2, 1.1);
    pushTorch(14.5, swY1 + 11, 6.4, 3.1);
    pushTorch(26.5, 26.5, 6.8, 0.5);
    pushTorch(35.5, 26.5, 6.8, 1.8);
    pushTorch(26.5, 35.5, 6.8, 3.2);
    pushTorch(35.5, 35.5, 6.8, 4.5);
    pushTorch(44.5, 44.5, 7.0, 0.7);
    pushTorch(51.5, 44.5, 7.0, 2.0);
    pushTorch(44.5, 51.5, 7.0, 3.6);
    pushTorch(51.5, 51.5, 7.0, 4.9);

    shrines.push({ id: `shrine_${stage}_1`, wx: neX1 + 8, wy: 10.5, used: false, label: meta.shrineLabel });
    shrines.push({ id: `shrine_${stage}_2`, wx: 31.0, wy: 29.0, used: false, label: meta.shrineLabel });

    zoneNames.push(
      { name: `${meta.label} · 진입 성소`, cx: 10.5, cy: 10.5, radius: 10.0 },
      { name: `${meta.label} · 동북 회랑`, cx: neX1 + 8, cy: 11, radius: 10.5 },
      { name: `${meta.label} · 서남 회랑`, cx: 11, cy: swY1 + 8, radius: 10.5 },
      { name: `${meta.label} · 중앙 제단실`, cx: 31, cy: 31, radius: 10.5 },
      { name: `${meta.label} · 심층 보물고`, cx: 48, cy: 48, radius: 10.0 }
    );

    if (stage === 21) {
      // Stage 21: Grand Elite Wave (4 named Elite Commanders + dense escort packs)
      monsters.push(
        createMonster('skeleton_warrior', 15.8, 15.2, stageLevel, { isElite: true, name: '선봉 정예 해골 군주', theme }),
        createMonster('hell_demon', neX1 + 5.0, 10.0, stageLevel, { theme }),
        createMonster('skeleton_mage', neX1 + 9.5, 8.2, stageLevel, { theme }),
        createMonster('hell_demon', neX1 + 11.5, 13.0, stageLevel, { isElite: true, name: '동북의 지옥 집행장', theme }),
        createMonster('skeleton_warrior', 9.0, swY1 + 6.0, stageLevel, { theme }),
        createMonster('skeleton_mage', 13.5, swY1 + 9.5, stageLevel, { theme }),
        createMonster('hell_demon', 11.0, swY1 + 12.2, stageLevel, { isElite: true, name: '서남의 혈염 학살자', theme }),
        createMonster('skeleton_warrior', 27.5, 29.0, stageLevel, { theme }),
        createMonster('skeleton_warrior', 33.8, 28.5, stageLevel, { theme }),
        createMonster('skeleton_mage', 29.2, 34.0, stageLevel, { theme }),
        createMonster('hell_demon', 33.8, 33.8, stageLevel, { theme }),
        createMonster('skeleton_warrior', 31.0, 31.6, stageLevel + 1, { isElite: true, name: '제단의 수호 대장', theme }),
        createMonster('hell_demon', 46.2, 46.5, stageLevel, { theme }),
        createMonster('hell_demon', 50.2, 46.0, stageLevel, { theme }),
        createMonster('skeleton_mage', 46.0, 50.5, stageLevel, { theme }),
        createMonster('skeleton_mage', 50.5, 50.0, stageLevel, { theme }),
        createMonster('hell_demon', 48.2, 48.4, stageLevel + 1, { isElite: true, name: '벨리알의 수석 전령', theme }),
        createMonster('skeleton_warrior', 48.0, 44.2, stageLevel, { theme })
      );
    } else {
      // Normal stage (14-18 monsters), kept >= 6.2 tiles from spawn so player chooses when to engage!
      monsters.push(
        // Entry outer edge pack (6.5-8.5 tiles from spawn)
        createMonster('skeleton_warrior', 14.8, 13.8, stageLevel, { theme }),
        createMonster('skeleton_warrior', 15.6, 11.2, stageLevel, { theme }),
        createMonster('skeleton_mage', 13.6, 15.4, stageLevel, { theme }),

        // NE Wing
        createMonster('skeleton_warrior', neX1 + 4.5, 9.5, stageLevel, { theme }),
        createMonster('skeleton_warrior', neX1 + 8.8, 8.2, stageLevel, { theme }),
        createMonster('skeleton_mage', neX1 + 11.6, 10.6, stageLevel, { theme }),
        createMonster('hell_demon', neX1 + 9.2, 13.8, stageLevel, { theme }),

        // SW Wing
        createMonster('skeleton_warrior', 9.2, swY1 + 5.2, stageLevel, { theme }),
        createMonster('skeleton_warrior', 13.2, swY1 + 7.5, stageLevel, { theme }),
        createMonster('skeleton_mage', 8.4, swY1 + 11.8, stageLevel, { theme }),
        createMonster('hell_demon', 13.6, swY1 + 12.2, stageLevel, { theme }),

        // Center Altar Plaza
        createMonster('skeleton_warrior', 27.8, 28.4, stageLevel, { theme }),
        createMonster('skeleton_mage', 34.0, 29.0, stageLevel, { theme }),
        createMonster('hell_demon', 30.8, 34.4, stageLevel, { theme }),

        // SE Guardian Vault
        createMonster('hell_demon', 45.8, 46.8, stageLevel, { theme }),
        createMonster('skeleton_mage', 50.4, 47.4, stageLevel, { theme }),
        createMonster('skeleton_warrior', 48.2, 49.4, stageLevel + 1, {
          isElite: true,
          name: meta.eliteName,
          theme,
        })
      );
      if (stage % 2 === 0) {
        monsters.push(createMonster('hell_demon', 50.5, 51.0, stageLevel, { theme }));
      }
    }
  }

  addWallBorder(tiles);
  const props = scatterThemeProps(tiles, theme, stage * 37 + 19, torches, playerSpawn);

  const map: DungeonMap = {
    width: MAP_SIZE,
    height: MAP_SIZE,
    theme,
    tiles,
    explored,
    torches,
    shrines,
    props,
    playerSpawn,
    zoneNames,
  };

  return { map, monsters };
}

export function spawnWaveNearPlayer(
  map: DungeonMap,
  playerWx: number,
  playerWy: number,
  playerLevel: number,
  existing: Monster[]
): Monster[] {
  const wave: Monster[] = [];
  const meta = THEME_META[map.theme];
  const specs: { kind: MonsterKind; isElite?: boolean; name?: string }[] = [
    { kind: 'skeleton_warrior' },
    { kind: 'skeleton_warrior' },
    { kind: 'skeleton_mage' },
    { kind: 'hell_demon' },
    { kind: 'skeleton_warrior', isElite: true, name: meta.eliteName },
  ];

  const baseAngle = Math.random() * Math.PI * 2;
  specs.forEach((spec, idx) => {
    let placed = false;
    for (let attempt = 0; attempt < 24 && !placed; attempt++) {
      const dist = attempt < 12 ? 3.8 + Math.random() * 2.2 : 2.6 + Math.random() * 4.5;
      const ang = baseAngle + (idx / specs.length) * Math.PI * 2 + (Math.random() - 0.5) * 0.6;
      const wx = playerWx + Math.cos(ang) * dist;
      const wy = playerWy + Math.sin(ang) * dist;
      if (canStandAt(map, wx, wy, 0.45) && dist2D(wx, wy, playerWx, playerWy) >= 2.2) {
        const tooClose = [...existing, ...wave].some((m) => !m.dead && dist2D(m.wx, m.wy, wx, wy) < 0.85);
        if (!tooClose) {
          wave.push(
            createMonster(spec.kind, wx, wy, Math.max(1, playerLevel), {
              isElite: spec.isElite,
              name: spec.name,
              theme: map.theme,
            })
          );
          placed = true;
        }
      }
    }
  });

  return wave;
}

export function getZoneName(map: DungeonMap, wx: number, wy: number): string {
  for (const z of map.zoneNames) {
    if (dist2D(wx, wy, z.cx, z.cy) <= z.radius) {
      return z.name;
    }
  }
  return THEME_META[map.theme].label;
}
