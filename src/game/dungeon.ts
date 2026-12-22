import type { DungeonMap, Monster, MonsterKind, TileKind } from '../types/game';
import { canStandAt, dist2D } from './iso';

const MAP_SIZE = 40;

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
  opts?: { isElite?: boolean; name?: string; title?: string }
): Monster {
  const isElite = Boolean(opts?.isElite);
  const isBoss = kind === 'boss_belial';
  const scale = 1 + Math.max(0, level - 1) * 0.22;

  let baseHp = 90;
  let baseAtk = 14;
  let baseDef = 3;
  let speed = 2.05;
  let aggroRange = 8.2;
  let attackRange = 1.45;
  let attackCooldown = 1.35;
  let radius = 0.34;
  let xpValue = 45;
  let defaultName = '해골 전사';

  if (kind === 'skeleton_mage') {
    baseHp = 78;
    baseAtk = 18;
    baseDef = 2;
    speed = 1.75;
    aggroRange = 9.2;
    attackRange = 6.2;
    attackCooldown = 2.25;
    radius = 0.32;
    xpValue = 58;
    defaultName = '해골 술사';
  } else if (kind === 'hell_demon') {
    baseHp = 165;
    baseAtk = 23;
    baseDef = 6;
    speed = 2.35;
    aggroRange = 8.8;
    attackRange = 1.65;
    attackCooldown = 1.25;
    radius = 0.42;
    xpValue = 88;
    defaultName = '심연의 악마';
  } else if (kind === 'boss_belial') {
    baseHp = 920;
    baseAtk = 34;
    baseDef = 10;
    speed = 2.2;
    aggroRange = 10.5;
    attackRange = 2.15;
    attackCooldown = 1.45;
    radius = 0.56;
    xpValue = 420;
    defaultName = '타락한 심문관 벨리알';
  }

  if (isElite) {
    baseHp *= 2.1;
    baseAtk *= 1.3;
    baseDef += 4;
    xpValue = Math.round(xpValue * 2.2);
    radius *= 1.15;
  }

  const maxHp = Math.round(baseHp * scale);
  return {
    id: `mon_${monsterSeq++}`,
    kind,
    name: opts?.name ?? defaultName,
    title: opts?.title ?? (isBoss ? '성당 최심부 군주' : isElite ? '정예 우두머리' : undefined),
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
    attackTimer: 0.4 + Math.random() * 0.5,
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
    stepDustTimer: 0,
    walkTime: Math.random() * 4,
    animTime: Math.random() * 10,
    dead: false,
    deathTimer: 0,
    xpValue: Math.round(xpValue * (0.9 + level * 0.12)),
    level,
    knockVx: 0,
    knockVy: 0,
    isMoving: false,
  };
}

export function generateDungeon(): { map: DungeonMap; monsters: Monster[] } {
  const tiles: TileKind[][] = Array.from({ length: MAP_SIZE }, () =>
    Array.from({ length: MAP_SIZE }, () => 'void' as TileKind)
  );
  const explored: boolean[][] = Array.from({ length: MAP_SIZE }, () =>
    Array.from({ length: MAP_SIZE }, () => false)
  );

  // Chamber 1: Entry Sanctum (top-left)
  carveRect(tiles, 4, 4, 13, 13, 'floor');
  carveRect(tiles, 6, 6, 11, 11, 'floor_ornate');

  // Chamber 2A: North-East Cloister
  carveRect(tiles, 18, 4, 27, 13, 'floor');
  carveRect(tiles, 20, 6, 25, 11, 'floor_ornate');

  // Chamber 2B: South-West Cloister
  carveRect(tiles, 4, 18, 13, 27, 'floor');
  carveRect(tiles, 6, 20, 11, 25, 'floor_ornate');

  // Chamber 3: Blood Altar Chamber (center)
  carveRect(tiles, 16, 16, 26, 26, 'floor');
  carveRect(tiles, 18, 18, 24, 24, 'floor_ornate');
  tiles[21][21] = 'blood_altar';

  // Chamber 4: Fallen Inner Sanctum (boss arena bottom-right)
  carveRect(tiles, 28, 28, 36, 36, 'floor');
  carveRect(tiles, 30, 30, 34, 34, 'floor_ornate');
  tiles[32][32] = 'blood_altar';

  // Wide 5-tile connecting corridors
  carveRect(tiles, 13, 7, 18, 11, 'floor'); // Entry -> NE
  carveRect(tiles, 7, 13, 11, 18, 'floor'); // Entry -> SW
  carveRect(tiles, 20, 13, 24, 16, 'floor'); // NE -> Blood Altar
  carveRect(tiles, 13, 20, 16, 24, 'floor'); // SW -> Blood Altar
  carveRect(tiles, 25, 22, 33, 26, 'floor'); // Blood Altar -> East Approach
  carveRect(tiles, 29, 25, 34, 29, 'floor'); // East Approach -> Boss Arena
  carveRect(tiles, 12, 12, 17, 17, 'floor'); // Diagonal grand staircase shortcut

  // Pillars for gothic silhouette (kept clear of spawn/corridor centers)
  const pillars: [number, number][] = [
    [5, 5],
    [12, 5],
    [5, 12],
    [19, 5],
    [26, 5],
    [19, 12],
    [26, 12],
    [5, 19],
    [12, 19],
    [5, 26],
    [12, 26],
    [17, 17],
    [25, 17],
    [17, 25],
    [25, 25],
    [29, 29],
    [35, 29],
    [29, 35],
    [35, 35],
  ];
  for (const [px, py] of pillars) {
    tiles[py][px] = 'pillar';
  }

  addWallBorder(tiles);

  const torches = [
    // Entry Sanctum braziers
    { wx: 6.2, wy: 6.2, radius: 5.5, phase: 0.2, color: '#ff8c24' },
    { wx: 11.8, wy: 6.2, radius: 5.5, phase: 1.5, color: '#ff8c24' },
    { wx: 6.2, wy: 11.8, radius: 5.5, phase: 2.7, color: '#ff8c24' },
    { wx: 11.8, wy: 11.8, radius: 5.5, phase: 3.9, color: '#ff7a14' },
    // NE Cloister
    { wx: 20.5, wy: 5.8, radius: 5.2, phase: 0.9, color: '#ff8c24' },
    { wx: 25.5, wy: 5.8, radius: 5.2, phase: 2.2, color: '#ff8c24' },
    { wx: 22.8, wy: 11.4, radius: 5.4, phase: 4.1, color: '#ff7b18' },
    // SW Cloister
    { wx: 5.8, wy: 20.5, radius: 5.2, phase: 1.1, color: '#ff8c24' },
    { wx: 11.4, wy: 22.8, radius: 5.2, phase: 3.2, color: '#ff8c24' },
    // Blood Altar
    { wx: 18.4, wy: 18.4, radius: 6.2, phase: 0.4, color: '#ff6614' },
    { wx: 24.4, wy: 18.4, radius: 6.2, phase: 1.8, color: '#ff6614' },
    { wx: 18.4, wy: 24.4, radius: 6.2, phase: 3.1, color: '#ff4818' },
    { wx: 24.4, wy: 24.4, radius: 6.2, phase: 4.6, color: '#ff4818' },
    // Boss Arena
    { wx: 30.2, wy: 30.2, radius: 6.8, phase: 0.6, color: '#ff5212' },
    { wx: 34.8, wy: 30.2, radius: 6.8, phase: 1.9, color: '#ff5212' },
    { wx: 30.2, wy: 34.8, radius: 6.8, phase: 2.8, color: '#ff7818' },
    { wx: 34.8, wy: 34.8, radius: 6.8, phase: 4.2, color: '#ff7818' },
  ];

  const shrines = [
    { id: 'shrine_1', wx: 9.6, wy: 6.2, used: false, label: '고대 성물 상자' },
    { id: 'shrine_2', wx: 21.5, wy: 20.0, used: false, label: '피의 봉인 제단' },
  ];

  const zoneNames = [
    { name: '시작의 성소', cx: 8.5, cy: 8.5, radius: 7.2 },
    { name: '동북 망자의 회랑', cx: 22.5, cy: 8.5, radius: 7.0 },
    { name: '서남 망자의 회랑', cx: 8.5, cy: 22.5, radius: 7.0 },
    { name: '피의 제단실', cx: 21.0, cy: 21.0, radius: 7.5 },
    { name: '타락한 내성소', cx: 32.0, cy: 32.0, radius: 7.5 },
  ];

  const map: DungeonMap = {
    width: MAP_SIZE,
    height: MAP_SIZE,
    tiles,
    explored,
    torches,
    shrines,
    playerSpawn: { wx: 7.6, wy: 7.6 },
    zoneNames,
  };

  // Monsters placed for immediate action right out of spawn + full dungeon loop
  const monsters: Monster[] = [
    // Entry Sanctum vanguard — visible on first screen within 2 seconds of walking/fighting
    createMonster('skeleton_warrior', 10.6, 9.6, 1),
    createMonster('skeleton_warrior', 11.4, 8.2, 1),
    createMonster('skeleton_warrior', 9.2, 11.4, 1),
    createMonster('skeleton_mage', 12.2, 10.8, 1),

    // NE Cloister
    createMonster('skeleton_warrior', 19.5, 8.5, 1),
    createMonster('skeleton_warrior', 21.8, 7.6, 2),
    createMonster('skeleton_mage', 23.8, 8.8, 2),
    createMonster('hell_demon', 22.6, 10.6, 2),

    // SW Cloister
    createMonster('skeleton_warrior', 8.5, 19.5, 1),
    createMonster('skeleton_warrior', 7.4, 22.4, 2),
    createMonster('skeleton_mage', 10.8, 23.0, 2),
    createMonster('hell_demon', 9.6, 24.4, 2),

    // Blood Altar (Elite + Abyssal Hellfiends)
    createMonster('hell_demon', 19.6, 21.5, 2),
    createMonster('hell_demon', 23.0, 20.6, 2),
    createMonster('skeleton_mage', 19.8, 18.8, 2),
    createMonster('skeleton_warrior', 21.4, 23.2, 2, {
      isElite: true,
      name: '저주받은 해골 지휘관',
      title: '피의 제단 수호자',
    }),

    // Fallen Inner Sanctum (Boss Belial + escorts)
    createMonster('hell_demon', 30.2, 31.4, 3),
    createMonster('hell_demon', 33.8, 30.8, 3),
    createMonster('skeleton_mage', 30.6, 33.8, 3),
    createMonster('boss_belial', 32.5, 32.5, 3),
  ];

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
  const specs: { kind: MonsterKind; isElite?: boolean; name?: string }[] = [
    { kind: 'skeleton_warrior' },
    { kind: 'skeleton_warrior' },
    { kind: 'skeleton_mage' },
    { kind: 'hell_demon' },
    { kind: 'skeleton_warrior', isElite: true, name: '재앙의 해골 기사' },
  ];

  const baseAngle = Math.random() * Math.PI * 2;
  specs.forEach((spec, idx) => {
    let placed = false;
    for (let attempt = 0; attempt < 24 && !placed; attempt++) {
      const dist = attempt < 12 ? 3.8 + Math.random() * 2.4 : 2.6 + Math.random() * 4.5;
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
  return '지하 대성당 회랑';
}
