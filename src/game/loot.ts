import type {
  AffixKey,
  CharacterConfig,
  CharacterId,
  ComputedStats,
  EquipItem,
  EquipSlot,
  GroundDrop,
  ItemAffix,
  Monster,
  Rarity,
} from '../types/game';

export const RARITY_COLOR: Record<Rarity, string> = {
  normal: '#e8e4dc',
  magic: '#5299ff',
  rare: '#f5d442',
  unique: '#ff8a24',
};

export const RARITY_LABEL: Record<Rarity, string> = {
  normal: '일반',
  magic: '매직',
  rare: '레어',
  unique: '유니크',
};

export const SLOT_LABEL: Record<EquipSlot, string> = {
  weapon: '무기',
  armor: '제복',
  helm: '군모',
  boots: '군화',
  ring: '반지',
  amulet: '목걸이',
};

const BASE_ITEMS: Record<EquipSlot, string[]> = {
  weapon: ['강철 장검', '성당 대검', '처형인의 도', '창염 세이버', '흑철 랜스', '십자 할버드', '창공 전술궁'],
  armor: ['장교 외투', '흑철 코트', '심문관 롱코트', '성전사 전투복', '황혼의 케이프'],
  helm: ['철제 군모', '근위병 제모', '성당 모자', '집행관 정모', '흑철 관'],
  boots: ['가죽 군화', '강철 전투화', '추격자 부츠', '성당 장화', '백색 그리브'],
  ring: ['황동 반지', '청옥 인장', '고딕 반지', '불꽃의 서약', '심판의 고리'],
  amulet: ['리본 초커', '성당 목걸이', '십자 메달', '화염 팬던트', '흑요석 브로치'],
};

const MAGIC_PREFIXES = ['날카로운', '불꽃의', '창염의', '견고한', '성스러운', '황혼의', '신속한', '피의'];
const MAGIC_SUFFIXES = ['결의', '파멸', '수호', '섬광', '응징', '기백', '철벽', '불멸'];

const RARE_FIRST = ['지옥불', '적월', '타락한', '고결한', '찬란한', '서약의', '심판자', '창공의'];
const RARE_SECOND = ['단죄자', '눈물', '송곳니', '날개', '왕관', '맹세', '심장', '유산'];

interface UniqueDef {
  name: string;
  slot: EquipSlot;
  baseName: string;
  atk: number;
  def: number;
  affixes: ItemAffix[];
  flavorText: string;
}

const UNIQUE_POOL: UniqueDef[] = [
  {
    name: '창염의 단두대',
    slot: 'weapon',
    baseName: '처형인의 대검',
    atk: 46,
    def: 0,
    affixes: [
      { key: 'critRate', label: '치명타 확률', value: 14, suffix: '%' },
      { key: 'lifeOnHit', label: '적중 시 생명력 회복', value: 9 },
      { key: 'maxMp', label: '최대 마나', value: 35 },
    ],
    flavorText: '“검신이 푸른 불꽃을 품으면, 성당의 어둠이 두 갈래로 갈라진다.”',
  },
  {
    name: '스칼렛의 홍련 십자창',
    slot: 'weapon',
    baseName: '그랜드 할버드',
    atk: 51,
    def: 2,
    affixes: [
      { key: 'atk', label: '공격력', value: 15 },
      { key: 'maxHp', label: '최대 체력', value: 85 },
      { key: 'lifeOnHit', label: '적중 시 생명력 회복', value: 10 },
    ],
    flavorText: '“황금빛 십자날이 스친 자리마다 붉은 장미처럼 창염이 피어난다.”',
  },
  {
    name: '실비아의 창공 뇌전궁',
    slot: 'weapon',
    baseName: '아크 컴파운드',
    atk: 48,
    def: 0,
    affixes: [
      { key: 'critRate', label: '치명타 확률', value: 17, suffix: '%' },
      { key: 'moveSpeedPct', label: '이동 속도', value: 12, suffix: '%' },
      { key: 'maxMp', label: '최대 마나', value: 50 },
    ],
    flavorText: '“당겨진 시위가 울리면, 성당의 잿빛 천장 아래 푸른 벼락이 내리꽂힌다.”',
  },
  {
    name: '백야의 심문관 코트',
    slot: 'armor',
    baseName: '심문관 롱코트',
    atk: 12,
    def: 34,
    affixes: [
      { key: 'maxHp', label: '최대 체력', value: 110 },
      { key: 'def', label: '방어력', value: 14 },
      { key: 'moveSpeedPct', label: '이동 속도', value: 10, suffix: '%' },
    ],
    flavorText: '“불타는 안감은 악마의 시선을 태워버리기 위해 직조되었다.”',
  },
  {
    name: '아오이의 금장 군모',
    slot: 'helm',
    baseName: '집행관 정모',
    atk: 10,
    def: 20,
    affixes: [
      { key: 'maxMp', label: '최대 마나', value: 55 },
      { key: 'critRate', label: '치명타 확률', value: 10, suffix: '%' },
      { key: 'atk', label: '공격력', value: 8 },
    ],
    flavorText: '“황금빛 매듭 장식은 결코 떨어지지 않는다.”',
  },
  {
    name: '에델의 전술 탄띠 제복',
    slot: 'armor',
    baseName: '장교 전투복',
    atk: 18,
    def: 28,
    affixes: [
      { key: 'critRate', label: '치명타 확률', value: 12, suffix: '%' },
      { key: 'maxHp', label: '최대 체력', value: 90 },
      { key: 'lifeOnHit', label: '적중 시 생명력 회복', value: 7 },
    ],
    flavorText: '“단 한 치의 오차도 허용하지 않는 백야의 규율.”',
  },
  {
    name: '벨리알의 파멸대검',
    slot: 'weapon',
    baseName: '지옥불 대검',
    atk: 54,
    def: 4,
    affixes: [
      { key: 'atk', label: '공격력', value: 18 },
      { key: 'critRate', label: '치명타 확률', value: 11, suffix: '%' },
      { key: 'maxHp', label: '최대 체력', value: 65 },
    ],
    flavorText: '“타락한 심문관이 마지막까지 휘둘렀던 녹아내린 강철.”',
  },
  {
    name: '홍련의 리본 초커',
    slot: 'amulet',
    baseName: '리본 초커',
    atk: 14,
    def: 6,
    affixes: [
      { key: 'maxHp', label: '최대 체력', value: 80 },
      { key: 'maxMp', label: '최대 마나', value: 45 },
      { key: 'critRate', label: '치명타 확률', value: 9, suffix: '%' },
    ],
    flavorText: '“심장박동에 맞춰 희미한 주황빛 맥동이 울린다.”',
  },
  {
    name: '심연보행자 백색 군화',
    slot: 'boots',
    baseName: '백색 전투화',
    atk: 6,
    def: 18,
    affixes: [
      { key: 'moveSpeedPct', label: '이동 속도', value: 18, suffix: '%' },
      { key: 'def', label: '방어력', value: 12 },
      { key: 'maxHp', label: '최대 체력', value: 60 },
    ],
    flavorText: '“핏빛 제단 위를 걸어도 한 점의 얼룩조차 남지 않는다.”',
  },
  {
    name: '타락천사의 불꽃 인장',
    slot: 'ring',
    baseName: '고딕 인장',
    atk: 16,
    def: 6,
    affixes: [
      { key: 'lifeOnHit', label: '적중 시 생명력 회복', value: 11 },
      { key: 'critRate', label: '치명타 확률', value: 10, suffix: '%' },
      { key: 'atk', label: '공격력', value: 10 },
    ],
    flavorText: '“꺼지지 않는 불씨를 품은 고대 집행관의 반지.”',
  },
];

let nextId = 1;
const makeId = (prefix: string) => `${prefix}_${nextId++}_${Math.random().toString(36).slice(2, 6)}`;

function pick<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

const AFFIX_POOL: { key: AffixKey; label: string; min: number; max: number; suffix?: string }[] = [
  { key: 'atk', label: '공격력', min: 4, max: 11 },
  { key: 'def', label: '방어력', min: 3, max: 9 },
  { key: 'maxHp', label: '최대 체력', min: 28, max: 72 },
  { key: 'maxMp', label: '최대 마나', min: 18, max: 46 },
  { key: 'critRate', label: '치명타 확률', min: 3, max: 9, suffix: '%' },
  { key: 'lifeOnHit', label: '적중 시 생명력 회복', min: 3, max: 8 },
  { key: 'moveSpeedPct', label: '이동 속도', min: 4, max: 11, suffix: '%' },
];

export function computeItemPower(item: Pick<EquipItem, 'atk' | 'def' | 'affixes' | 'rarity'>): number {
  let score = item.atk * 3.1 + item.def * 2.2;
  for (const a of item.affixes) {
    if (a.key === 'atk') score += a.value * 3.0;
    else if (a.key === 'def') score += a.value * 2.0;
    else if (a.key === 'critRate') score += a.value * 3.4;
    else if (a.key === 'lifeOnHit') score += a.value * 3.8;
    else if (a.key === 'maxHp') score += a.value * 0.45;
    else if (a.key === 'maxMp') score += a.value * 0.4;
    else if (a.key === 'moveSpeedPct') score += a.value * 1.9;
  }
  const mult =
    item.rarity === 'unique' ? 1.2 : item.rarity === 'rare' ? 1.08 : item.rarity === 'magic' ? 1.02 : 1;
  return Math.round(score * mult);
}

export function generateEquipment(level: number, forcedRarity?: Rarity, forcedSlot?: EquipSlot): EquipItem {
  const rarity: Rarity =
    forcedRarity ??
    (() => {
      const r = Math.random();
      if (r < 0.1) return 'unique';
      if (r < 0.32) return 'rare';
      if (r < 0.68) return 'magic';
      return 'normal';
    })();

  if (rarity === 'unique') {
    const candidates = forcedSlot ? UNIQUE_POOL.filter((u) => u.slot === forcedSlot) : UNIQUE_POOL;
    const def = pick(candidates.length > 0 ? candidates : UNIQUE_POOL);
    const scale = 1 + Math.max(0, level - 1) * 0.1;
    const item: EquipItem = {
      id: makeId('itm'),
      name: def.name,
      baseName: def.baseName,
      slot: def.slot,
      rarity: 'unique',
      level,
      atk: Math.round(def.atk * scale),
      def: Math.round(def.def * scale),
      affixes: def.affixes.map((a) => ({
        ...a,
        value: Math.max(1, Math.round(a.value * (a.key === 'critRate' || a.key === 'moveSpeedPct' ? 1 : scale))),
      })),
      flavorText: def.flavorText,
      sellValue: 180 + level * 45,
      powerScore: 0,
      iconKey: def.slot,
      isNew: true,
    };
    item.powerScore = computeItemPower(item);
    return item;
  }

  const slot: EquipSlot = forcedSlot ?? pick(['weapon', 'armor', 'helm', 'boots', 'ring', 'amulet']);
  const baseName = pick(BASE_ITEMS[slot]);
  const scale = 1 + Math.max(0, level - 1) * 0.12;

  let baseAtk = 0;
  let baseDef = 0;
  if (slot === 'weapon') baseAtk = Math.round(randInt(14, 24) * scale);
  if (slot === 'armor') baseDef = Math.round(randInt(12, 20) * scale);
  if (slot === 'helm') baseDef = Math.round(randInt(7, 13) * scale);
  if (slot === 'boots') baseDef = Math.round(randInt(6, 11) * scale);
  if (slot === 'ring') baseAtk = Math.round(randInt(3, 7) * scale);
  if (slot === 'amulet') {
    baseAtk = Math.round(randInt(3, 6) * scale);
    baseDef = Math.round(randInt(2, 5) * scale);
  }

  if (rarity === 'magic') {
    baseAtk = Math.round(baseAtk * 1.2);
    baseDef = Math.round(baseDef * 1.2);
  } else if (rarity === 'rare') {
    baseAtk = Math.round(baseAtk * 1.45);
    baseDef = Math.round(baseDef * 1.4);
  }

  const affixCount = rarity === 'rare' ? randInt(3, 4) : rarity === 'magic' ? randInt(1, 2) : 0;
  const used = new Set<AffixKey>();
  const affixes: ItemAffix[] = [];
  for (let i = 0; i < affixCount; i++) {
    const avail = AFFIX_POOL.filter((a) => !used.has(a.key));
    if (avail.length === 0) break;
    const def = pick(avail);
    used.add(def.key);
    const valScale = rarity === 'rare' ? 1.25 : 1.0;
    const lvlScale = def.key === 'critRate' || def.key === 'moveSpeedPct' ? 1 : scale;
    affixes.push({
      key: def.key,
      label: def.label,
      value: Math.max(1, Math.round(randInt(def.min, def.max) * valScale * lvlScale)),
      suffix: def.suffix,
    });
  }

  let name = baseName;
  if (rarity === 'magic') {
    name = `${pick(MAGIC_PREFIXES)} ${baseName}`;
    if (affixes.length >= 2) {
      name = `${name} · ${pick(MAGIC_SUFFIXES)}`;
    }
  } else if (rarity === 'rare') {
    name = `${pick(RARE_FIRST)} ${pick(RARE_SECOND)}`;
  }

  const sellBase = rarity === 'rare' ? 85 : rarity === 'magic' ? 38 : 16;
  const item: EquipItem = {
    id: makeId('itm'),
    name,
    baseName,
    slot,
    rarity,
    level,
    atk: baseAtk,
    def: baseDef,
    affixes,
    sellValue: sellBase + level * 14,
    powerScore: 0,
    iconKey: slot,
    isNew: true,
  };
  item.powerScore = computeItemPower(item);
  return item;
}

export function createStarterEquipment(charId: CharacterId): Partial<Record<EquipSlot, EquipItem>> {
  const weaponNames: Record<CharacterId, { name: string; base: string; atk: number; flavor: string }> = {
    aoi: { name: '제식 창염 세이버', base: '제식 검', atk: 12, flavor: '푸른 불꽃이 깃든 성당 집행관의 표준 장검.' },
    edel: { name: '제식 백야 장검', base: '제식 검', atk: 13, flavor: '백야 심문관에게 지급되는 예리한 표준 검.' },
    scarlet: { name: '제식 홍련 십자창', base: '십자 할버드', atk: 14, flavor: '긴 사거리와 관통력을 겸비한 창기사의 십자창.' },
    sylvia: { name: '제식 창공 전술궁', base: '아크 컴파운드', atk: 12, flavor: '푸른 마력 화살을 쏘아 올리는 저격수의 전술궁.' },
  };
  const armorNames: Record<CharacterId, string> = {
    aoi: '주황빛 장교 외투',
    edel: '흑야의 전술 외투',
    scarlet: '홍련의 지휘관 외투',
    sylvia: '창공의 저격수 망토',
  };
  const w = weaponNames[charId];
  return {
    weapon: {
      id: makeId('start'),
      name: w.name,
      baseName: w.base,
      slot: 'weapon',
      rarity: 'normal',
      level: 1,
      atk: w.atk,
      def: 0,
      affixes: [],
      flavorText: w.flavor,
      sellValue: 15,
      powerScore: Math.round(w.atk * 3.1),
      iconKey: 'weapon',
    },
    armor: {
      id: makeId('start'),
      name: armorNames[charId],
      baseName: '장교 외투',
      slot: 'armor',
      rarity: 'normal',
      level: 1,
      atk: 0,
      def: 9,
      affixes: [],
      flavorText: '어두운 고딕 던전 속에서도 선명히 드러나는 집행관 제복.',
      sellValue: 15,
      powerScore: 20,
      iconKey: 'armor',
    },
  };
}

export function computePlayerStats(
  config: CharacterConfig,
  equipped: Partial<Record<EquipSlot, EquipItem>>,
  level: number
): ComputedStats {
  const lvlBonus = Math.max(0, level - 1);
  let maxHp = config.baseStats.maxHp + lvlBonus * 32;
  let maxMp = config.baseStats.maxMp + lvlBonus * 14;
  let atk = config.baseStats.atk + lvlBonus * 5;
  let def = config.baseStats.def + lvlBonus * 2;
  let critRate = config.baseStats.critRate;
  let lifeOnHit = 0;
  let moveSpeedPct = 0;

  for (const item of Object.values(equipped)) {
    if (!item) continue;
    atk += item.atk;
    def += item.def;
    for (const a of item.affixes) {
      if (a.key === 'atk') atk += a.value;
      else if (a.key === 'def') def += a.value;
      else if (a.key === 'maxHp') maxHp += a.value;
      else if (a.key === 'maxMp') maxMp += a.value;
      else if (a.key === 'critRate') critRate += a.value / 100;
      else if (a.key === 'lifeOnHit') lifeOnHit += a.value;
      else if (a.key === 'moveSpeedPct') moveSpeedPct += a.value;
    }
  }

  return {
    maxHp: Math.round(maxHp),
    maxMp: Math.round(maxMp),
    atk: Math.round(atk),
    def: Math.round(def),
    critRate: Math.min(0.85, critRate),
    lifeOnHit: Math.round(lifeOnHit),
    moveSpeed: config.baseStats.moveSpeed * (1 + moveSpeedPct / 100),
  };
}

function makeDrop(kind: GroundDrop['kind'], wx: number, wy: number, label: string, extra?: Partial<GroundDrop>): GroundDrop {
  const angle = Math.random() * Math.PI * 2;
  const speed = 1.2 + Math.random() * 1.4;
  return {
    id: makeId('drp'),
    kind,
    wx,
    wy,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    z: 18,
    vz: 180 + Math.random() * 90,
    bounces: 0,
    age: 0,
    label,
    ...extra,
  };
}

export function rollMonsterDrops(monster: Monster, playerLevel: number): GroundDrop[] {
  const drops: GroundDrop[] = [];
  const dropLevel = Math.max(playerLevel, monster.level);

  // Always drop gold
  const goldAmt = monster.isBoss
    ? randInt(480, 820)
    : monster.isElite
      ? randInt(120, 260)
      : randInt(22, 95);
  drops.push(makeDrop('gold', monster.wx, monster.wy, `${goldAmt} 골드`, { goldAmount: goldAmt }));

  // Potion chance
  if (monster.isBoss) {
    drops.push(makeDrop('potion_hp', monster.wx, monster.wy, '생명력 물약'));
    drops.push(makeDrop('potion_mp', monster.wx, monster.wy, '마나 물약'));
  } else if (Math.random() < (monster.isElite ? 0.65 : 0.34)) {
    const isHp = Math.random() < 0.58;
    drops.push(makeDrop(isHp ? 'potion_hp' : 'potion_mp', monster.wx, monster.wy, isHp ? '생명력 물약' : '마나 물약'));
  }

  // Equipment drops
  if (monster.isBoss) {
    const u = generateEquipment(dropLevel + 1, 'unique');
    const r = generateEquipment(dropLevel + 1, 'rare');
    const m = generateEquipment(dropLevel, Math.random() < 0.35 ? 'rare' : 'magic');
    [u, r, m].forEach((item) => drops.push(makeDrop('item', monster.wx, monster.wy, item.name, { item })));
  } else if (monster.isElite) {
    const e1 = generateEquipment(dropLevel, Math.random() < 0.25 ? 'unique' : 'rare');
    const e2 = generateEquipment(dropLevel);
    [e1, e2].forEach((item) => drops.push(makeDrop('item', monster.wx, monster.wy, item.name, { item })));
  } else if (Math.random() < 0.72) {
    const item = generateEquipment(dropLevel);
    drops.push(makeDrop('item', monster.wx, monster.wy, item.name, { item }));
  }

  return drops;
}

export function rollShrineDrops(wx: number, wy: number, playerLevel: number): GroundDrop[] {
  const gold = randInt(90, 160);
  const item = generateEquipment(playerLevel, Math.random() < 0.35 ? 'unique' : 'rare');
  return [
    makeDrop('gold', wx, wy, `${gold} 골드`, { goldAmount: gold }),
    makeDrop('potion_hp', wx, wy, '생명력 물약'),
    makeDrop('item', wx, wy, item.name, { item }),
  ];
}
