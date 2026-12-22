import type {
  AoeVfx,
  ClickRipple,
  DungeonMap,
  DungeonProp,
  DungeonShrine,
  DungeonTheme,
  GroundDrop,
  ScreenRect,
  SlashVfx,
  StagePortal,
  TileKind,
} from '../types/game';
import { CHARACTERS } from './characters';
import { HALF_H, HALF_W, TILE_H, TILE_W, worldToIso, worldToScreen } from './iso';
import { RARITY_COLOR } from './loot';

const FLOOR_VARIANTS = 8;
const WALL_VARIANTS = 6;
const PILLAR_VARIANTS = 4;

interface BakedTiles {
  floor: HTMLCanvasElement[];
  ornate: HTMLCanvasElement[];
  wall: HTMLCanvasElement[];
  pillar: HTMLCanvasElement[];
}

interface ThemePalette {
  floorBase: [number, number, number];
  ornateBase: [number, number, number];
  wallLeftTop: string;
  wallLeftMid: string;
  wallRightTop: string;
  wallRightMid: string;
  wallCap: string;
  capRim: string;
  inlayStroke: string;
  inlayInner: string;
  pillarRing: string;
  pillarL: [string, string];
  pillarR: [string, string];
  lightInner: string;
  lightMid: string;
  lightOuter: string;
  lanternInner: string;
  lanternOuter: string;
  hazeInner: string;
  hazeOuter: string;
  brazierOuter: string;
  brazierMid: string;
  brazierCore: string;
  brazierCoal: string;
  bgAbyss: string;
  mapFloor: string;
  mapOrnate: string;
  mapWall: string;
}

const THEME_PALETTES: Record<DungeonTheme, ThemePalette> = {
  wood: {
    floorBase: [28, 39, 25],
    ornateBase: [38, 54, 33],
    wallLeftTop: '#1f2b1c',
    wallLeftMid: '#151e13',
    wallRightTop: '#2e3f27',
    wallRightMid: '#1d2919',
    wallCap: '#0e140d',
    capRim: 'rgba(118, 214, 96, 0.28)',
    inlayStroke: 'rgba(92, 198, 92, 0.26)',
    inlayInner: 'rgba(182, 230, 30, 0.18)',
    pillarRing: '#4e8a42',
    pillarL: ['#243320', '#162114'],
    pillarR: ['#364d2e', '#202e1c'],
    lightInner: 'rgba(118, 238, 92, 0.28)',
    lightMid: 'rgba(56, 178, 72, 0.16)',
    lightOuter: 'rgba(22, 92, 34, 0.065)',
    lanternInner: 'rgba(168, 238, 128, 0.12)',
    lanternOuter: 'rgba(56, 188, 72, 0.05)',
    hazeInner: 'rgba(130, 230, 108, 0.13)',
    hazeOuter: 'rgba(42, 152, 58, 0.05)',
    brazierOuter: '#28c848',
    brazierMid: '#94ec38',
    brazierCore: '#f0ffd0',
    brazierCoal: '#1e8a2e',
    bgAbyss: '#060a06',
    mapFloor: '#1b2618',
    mapOrnate: '#263822',
    mapWall: '#3b5234',
  },
  water: {
    floorBase: [18, 35, 50],
    ornateBase: [25, 49, 68],
    wallLeftTop: '#16293b',
    wallLeftMid: '#0e1c29',
    wallRightTop: '#213f59',
    wallRightMid: '#15293b',
    wallCap: '#09131c',
    capRim: 'rgba(72, 210, 245, 0.34)',
    inlayStroke: 'rgba(56, 204, 240, 0.28)',
    inlayInner: 'rgba(168, 242, 255, 0.22)',
    pillarRing: '#38b8cc',
    pillarL: ['#1a3145', '#0f1f2e'],
    pillarR: ['#284b68', '#172e42'],
    lightInner: 'rgba(72, 224, 255, 0.3)',
    lightMid: 'rgba(28, 132, 218, 0.17)',
    lightOuter: 'rgba(12, 62, 138, 0.07)',
    lanternInner: 'rgba(148, 236, 255, 0.13)',
    lanternOuter: 'rgba(38, 168, 235, 0.055)',
    hazeInner: 'rgba(92, 224, 255, 0.14)',
    hazeOuter: 'rgba(26, 128, 208, 0.05)',
    brazierOuter: '#1c96e0',
    brazierMid: '#5ee6ff',
    brazierCore: '#e8fcff',
    brazierCoal: '#1c7cc4',
    bgAbyss: '#04080e',
    mapFloor: '#142636',
    mapOrnate: '#1e3950',
    mapWall: '#2f5878',
  },
  earth: {
    floorBase: [46, 35, 22],
    ornateBase: [60, 46, 28],
    wallLeftTop: '#332617',
    wallLeftMid: '#21180e',
    wallRightTop: '#4a3820',
    wallRightMid: '#302414',
    wallCap: '#16100a',
    capRim: 'rgba(245, 198, 66, 0.32)',
    inlayStroke: 'rgba(245, 184, 34, 0.28)',
    inlayInner: 'rgba(255, 226, 118, 0.2)',
    pillarRing: '#d9a428',
    pillarL: ['#3a2c1a', '#21180e'],
    pillarR: ['#544026', '#332616'],
    lightInner: 'rgba(255, 210, 72, 0.32)',
    lightMid: 'rgba(218, 148, 24, 0.17)',
    lightOuter: 'rgba(138, 84, 12, 0.07)',
    lanternInner: 'rgba(255, 222, 132, 0.14)',
    lanternOuter: 'rgba(214, 152, 32, 0.06)',
    hazeInner: 'rgba(255, 206, 92, 0.13)',
    hazeOuter: 'rgba(198, 132, 24, 0.05)',
    brazierOuter: '#d98a10',
    brazierMid: '#ffd04d',
    brazierCore: '#fff9d6',
    brazierCoal: '#c9780a',
    bgAbyss: '#0a0805',
    mapFloor: '#2b2114',
    mapOrnate: '#3d2f1c',
    mapWall: '#634d2c',
  },
  fire: {
    floorBase: [30, 21, 18],
    ornateBase: [40, 25, 20],
    wallLeftTop: '#241815',
    wallLeftMid: '#170f0d',
    wallRightTop: '#36211c',
    wallRightMid: '#211411',
    wallCap: '#100a08',
    capRim: 'rgba(255, 108, 32, 0.34)',
    inlayStroke: 'rgba(255, 86, 20, 0.32)',
    inlayInner: 'rgba(255, 198, 66, 0.2)',
    pillarRing: '#e05818',
    pillarL: ['#291b17', '#140c0a'],
    pillarR: ['#42261e', '#241410'],
    lightInner: 'rgba(255, 122, 32, 0.36)',
    lightMid: 'rgba(232, 58, 14, 0.2)',
    lightOuter: 'rgba(148, 22, 8, 0.08)',
    lanternInner: 'rgba(255, 168, 92, 0.15)',
    lanternOuter: 'rgba(235, 76, 18, 0.065)',
    hazeInner: 'rgba(255, 128, 42, 0.15)',
    hazeOuter: 'rgba(214, 52, 16, 0.06)',
    brazierOuter: '#ff4800',
    brazierMid: '#ffae24',
    brazierCore: '#fff2b0',
    brazierCoal: '#e03800',
    bgAbyss: '#090504',
    mapFloor: '#241814',
    mapOrnate: '#361e18',
    mapWall: '#59362c',
  },
  abyss: {
    floorBase: [36, 31, 26],
    ornateBase: [46, 38, 31],
    wallLeftTop: '#27201b',
    wallLeftMid: '#1d1814',
    wallRightTop: '#382f27',
    wallRightMid: '#27201a',
    wallCap: '#120f0d',
    capRim: 'rgba(218, 174, 98, 0.22)',
    inlayStroke: 'rgba(186, 140, 68, 0.22)',
    inlayInner: 'rgba(218, 168, 82, 0.16)',
    pillarRing: '#c4964a',
    pillarL: ['#2e2720', '#120f0c'],
    pillarR: ['#44382c', '#1a1511'],
    lightInner: 'rgba(255, 168, 62, 0.34)',
    lightMid: 'rgba(255, 114, 24, 0.18)',
    lightOuter: 'rgba(186, 62, 10, 0.075)',
    lanternInner: 'rgba(255, 198, 128, 0.14)',
    lanternOuter: 'rgba(255, 132, 42, 0.06)',
    hazeInner: 'rgba(255, 192, 118, 0.14)',
    hazeOuter: 'rgba(255, 128, 36, 0.05)',
    brazierOuter: '#ff6a00',
    brazierMid: '#ffb82e',
    brazierCore: '#fff3b8',
    brazierCoal: '#ff5a00',
    bgAbyss: '#090807',
    mapFloor: '#221c16',
    mapOrnate: '#2d261e',
    mapWall: '#4e4234',
  },
};

export function getThemeAbyssBg(theme: DungeonTheme): string {
  return THEME_PALETTES[theme].bgAbyss;
}

const cachedTilesByTheme = new Map<DungeonTheme, BakedTiles>();

function pseudoRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function drawDiamondPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, hw: number, hh: number): void {
  ctx.beginPath();
  ctx.moveTo(cx, cy - hh);
  ctx.lineTo(cx + hw, cy);
  ctx.lineTo(cx, cy + hh);
  ctx.lineTo(cx - hw, cy);
  ctx.closePath();
}

function applyStoneNoise(
  ctx: CanvasRenderingContext2D,
  w: number,
  h: number,
  seed: number,
  strength: number
): void {
  const img = ctx.getImageData(0, 0, w, h);
  const d = img.data;
  const rand = pseudoRand(seed);
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 16) continue;
    const x = (i / 4) % w;
    const y = Math.floor(i / 4 / w);
    const wave =
      Math.sin((x + seed) * 0.21) * Math.cos((y + seed * 0.7) * 0.23) * 0.45 +
      (rand() - 0.5) * 1.1;
    const delta = wave * strength;
    d[i] = Math.max(0, Math.min(255, d[i] + delta * 1.04));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta * 0.98));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta * 0.92));
  }
  ctx.putImageData(img, 0, 0);
}

function drawBranchingCrack(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rand: () => number,
  segs: number,
  len: number,
  theme: DungeonTheme
): void {
  const pts: [number, number][] = [[sx, sy]];
  let x = sx;
  let y = sy;
  let ang = rand() * Math.PI * 2;
  for (let i = 0; i < segs; i++) {
    ang += (rand() - 0.5) * 1.15;
    x += Math.cos(ang) * (len * (0.6 + rand() * 0.65));
    y += Math.sin(ang) * (len * 0.55 * (0.6 + rand() * 0.65));
    pts.push([x, y]);
  }
  ctx.strokeStyle =
    theme === 'fire'
      ? 'rgba(255, 118, 22, 0.55)'
      : theme === 'earth'
        ? 'rgba(245, 198, 62, 0.26)'
        : theme === 'water'
          ? 'rgba(118, 232, 255, 0.22)'
          : theme === 'wood'
            ? 'rgba(72, 168, 68, 0.25)'
            : 'rgba(255, 214, 158, 0.1)';
  ctx.lineWidth = theme === 'fire' ? 2.1 : 1.1;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px + 0.8, py + 0.8) : ctx.lineTo(px + 0.8, py + 0.8)));
  ctx.stroke();

  ctx.strokeStyle = theme === 'fire' ? 'rgba(255, 210, 92, 0.42)' : 'rgba(4, 3, 2, 0.78)';
  ctx.lineWidth = theme === 'fire' ? 0.9 : 1.15;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();
}

function bakeFloorTile(variant: number, ornate: boolean, theme: DungeonTheme): HTMLCanvasElement {
  const pal = THEME_PALETTES[theme];
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W + 6;
  canvas.height = TILE_H + 18;
  const ctx = canvas.getContext('2d')!;
  const cx = canvas.width / 2;
  const cy = HALF_H + 3;
  const rand = pseudoRand((ornate ? 1400 : 300) + variant * 97 + theme.charCodeAt(0) * 19);

  // Recessed slab thickness lip
  ctx.fillStyle = pal.bgAbyss;
  ctx.beginPath();
  ctx.moveTo(cx - HALF_W, cy);
  ctx.lineTo(cx, cy + HALF_H);
  ctx.lineTo(cx + HALF_W, cy);
  ctx.lineTo(cx + HALF_W, cy + 11);
  ctx.lineTo(cx, cy + HALF_H + 11);
  ctx.lineTo(cx - HALF_W, cy + 11);
  ctx.closePath();
  ctx.fill();

  const toneShift = (rand() - 0.5) * 8;
  const [br, bg, bb] = ornate ? pal.ornateBase : pal.floorBase;
  const rBase = Math.round(br + toneShift);
  const gBase = Math.round(bg + toneShift * 0.9);
  const bBase = Math.round(bb + toneShift * 0.85);
  const grad = ctx.createLinearGradient(cx - HALF_W, cy - HALF_H, cx + HALF_W, cy + HALF_H);
  grad.addColorStop(0, `rgb(${rBase + 11}, ${gBase + 10}, ${bBase + 9})`);
  grad.addColorStop(0.55, `rgb(${rBase}, ${gBase}, ${bBase})`);
  grad.addColorStop(1, `rgb(${Math.max(8, rBase - 12)}, ${Math.max(8, gBase - 11)}, ${Math.max(8, bBase - 10)})`);
  drawDiamondPath(ctx, cx, cy, HALF_W, HALF_H);
  ctx.fillStyle = grad;
  ctx.fill();

  applyStoneNoise(ctx, canvas.width, canvas.height, (ornate ? 5000 : 1200) + variant * 131 + theme.charCodeAt(1) * 7, ornate ? 13 : 17);

  ctx.save();
  drawDiamondPath(ctx, cx, cy, HALF_W - 0.8, HALF_H - 0.5);
  ctx.clip();

  // Theme-specific surface mottling
  for (let i = 0; i < 4; i++) {
    const mx = cx + (rand() - 0.5) * TILE_W * 0.72;
    const my = cy + (rand() - 0.5) * TILE_H * 0.65;
    const mr = 10 + rand() * 14;
    const mg = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
    if (theme === 'wood') {
      mg.addColorStop(0, rand() > 0.35 ? 'rgba(58, 138, 48, 0.28)' : 'rgba(0,0,0,0.22)');
    } else if (theme === 'water') {
      mg.addColorStop(0, rand() > 0.4 ? 'rgba(62, 208, 245, 0.22)' : 'rgba(0,0,0,0.2)');
    } else if (theme === 'earth') {
      mg.addColorStop(0, rand() > 0.45 ? 'rgba(218, 168, 52, 0.2)' : 'rgba(18, 12, 6, 0.24)');
    } else if (theme === 'fire') {
      mg.addColorStop(0, rand() > 0.5 ? 'rgba(235, 68, 14, 0.24)' : 'rgba(0,0,0,0.28)');
    } else {
      mg.addColorStop(0, rand() > 0.45 ? 'rgba(0, 0, 0, 0.24)' : 'rgba(205, 162, 108, 0.08)');
    }
    mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flagstone mortar joints
  ctx.strokeStyle = 'rgba(6, 5, 4, 0.72)';
  ctx.lineWidth = 1.3;
  ctx.beginPath();
  if (variant % 3 === 0) {
    ctx.moveTo(cx - 25, cy - 13);
    ctx.lineTo(cx + 23, cy + 11);
    ctx.moveTo(cx - 10, cy + 20);
    ctx.lineTo(cx + 12, cy - 19);
  } else if (variant % 3 === 1) {
    ctx.moveTo(cx - 29, cy + 8);
    ctx.lineTo(cx + 25, cy - 12);
    ctx.moveTo(cx - 8, cy - 20);
    ctx.lineTo(cx + 7, cy + 20);
  } else {
    ctx.moveTo(cx - 7, cy - 22);
    ctx.lineTo(cx + 3, cy + 22);
    ctx.moveTo(cx - 32, cy + 1);
    ctx.lineTo(cx + 32, cy - 1);
  }
  ctx.stroke();

  // Water caustic shimmer ripples baked softly
  if (theme === 'water') {
    ctx.strokeStyle = 'rgba(130, 236, 255, 0.14)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(cx + (rand() - 0.5) * 18, cy + (rand() - 0.5) * 8, 16 + rand() * 8, 5 + rand() * 3, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Theme-tinted cracks (molten lava veins on fire, golden ore seams on earth, moss roots on wood!)
  const crackCount = theme === 'fire' || theme === 'earth' ? 2 : variant % 2 === 0 ? 2 : 1;
  for (let i = 0; i < crackCount; i++) {
    drawBranchingCrack(
      ctx,
      cx + (rand() - 0.5) * 34,
      cy + (rand() - 0.5) * 16,
      rand,
      3 + (i % 2),
      9 + rand() * 5,
      theme
    );
  }

  if (ornate) {
    drawDiamondPath(ctx, cx, cy, HALF_W - 11, HALF_H - 5.5);
    ctx.strokeStyle = pal.inlayStroke;
    ctx.lineWidth = 1.45;
    ctx.stroke();

    drawDiamondPath(ctx, cx, cy, 20, 10);
    ctx.strokeStyle = pal.inlayInner;
    ctx.lineWidth = 1.05;
    ctx.stroke();

    if (variant % 2 === 0) {
      ctx.fillStyle = pal.inlayInner;
      ctx.beginPath();
      ctx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Mineral / moss / gold speckles
  for (let i = 0; i < 24; i++) {
    const gx = cx + (rand() - 0.5) * TILE_W;
    const gy = cy + (rand() - 0.5) * TILE_H;
    const sz = 1 + rand() * 1.6;
    if (theme === 'earth' && rand() > 0.72) {
      ctx.fillStyle = 'rgba(255, 214, 72, 0.35)';
    } else if (theme === 'wood' && rand() > 0.65) {
      ctx.fillStyle = 'rgba(116, 216, 76, 0.25)';
    } else if (theme === 'water' && rand() > 0.7) {
      ctx.fillStyle = 'rgba(168, 242, 255, 0.25)';
    } else if (theme === 'fire' && rand() > 0.78) {
      ctx.fillStyle = 'rgba(255, 118, 28, 0.3)';
    } else {
      ctx.fillStyle = rand() > 0.55 ? 'rgba(255, 224, 178, 0.08)' : 'rgba(0, 0, 0, 0.32)';
    }
    ctx.fillRect(gx, gy, sz, sz * 0.75);
  }

  ctx.restore();

  drawDiamondPath(ctx, cx, cy, HALF_W - 0.4, HALF_H - 0.4);
  ctx.strokeStyle = 'rgba(6, 6, 5, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - HALF_W + 2, cy);
  ctx.lineTo(cx, cy - HALF_H + 1);
  ctx.lineTo(cx + HALF_W - 2, cy);
  ctx.strokeStyle = ornate ? pal.inlayStroke : 'rgba(255, 232, 198, 0.065)';
  ctx.lineWidth = 1;
  ctx.stroke();

  return canvas;
}

function bakeWallTile(variant: number, theme: DungeonTheme): HTMLCanvasElement {
  const pal = THEME_PALETTES[theme];
  const h = 88;
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W + 8;
  canvas.height = h + TILE_H + 14;
  const ctx = canvas.getContext('2d')!;
  const sx = canvas.width / 2;
  const sy = h + HALF_H + 4;
  const rand = pseudoRand(7700 + variant * 179 + theme.charCodeAt(0) * 13);

  const leftGrad = ctx.createLinearGradient(sx - HALF_W, sy - h, sx, sy + HALF_H);
  leftGrad.addColorStop(0, pal.wallLeftTop);
  leftGrad.addColorStop(0.55, pal.wallLeftMid);
  leftGrad.addColorStop(1, pal.bgAbyss);
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(sx - HALF_W, sy);
  ctx.lineTo(sx, sy + HALF_H);
  ctx.lineTo(sx, sy + HALF_H - h);
  ctx.lineTo(sx - HALF_W, sy - h);
  ctx.closePath();
  ctx.fill();

  const rightGrad = ctx.createLinearGradient(sx, sy - h, sx + HALF_W, sy + HALF_H);
  rightGrad.addColorStop(0, pal.wallRightTop);
  rightGrad.addColorStop(0.6, pal.wallRightMid);
  rightGrad.addColorStop(1, pal.bgAbyss);
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(sx, sy + HALF_H);
  ctx.lineTo(sx + HALF_W, sy);
  ctx.lineTo(sx + HALF_W, sy - h);
  ctx.lineTo(sx, sy + HALF_H - h);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.wallCap;
  drawDiamondPath(ctx, sx, sy - h, HALF_W, HALF_H);
  ctx.fill();

  applyStoneNoise(ctx, canvas.width, canvas.height, 8800 + variant * 211 + theme.charCodeAt(1), 15);

  ctx.strokeStyle = 'rgba(5, 4, 3, 0.7)';
  ctx.lineWidth = 1.3;
  for (let row = 1; row <= 4; row++) {
    const oy = row * 19;
    ctx.beginPath();
    ctx.moveTo(sx - HALF_W, sy - oy);
    ctx.lineTo(sx, sy + HALF_H - oy);
    ctx.lineTo(sx + HALF_W, sy - oy);
    ctx.stroke();

    const offL = row % 2 === 0 ? 0.35 : 0.65;
    const offR = row % 2 === 0 ? 0.62 : 0.32;
    ctx.beginPath();
    ctx.moveTo(sx - HALF_W * offL, sy + HALF_H * (1 - offL) - oy);
    ctx.lineTo(sx - HALF_W * offL, sy + HALF_H * (1 - offL) - oy + 19);
    ctx.moveTo(sx + HALF_W * offR, sy + HALF_H * (1 - offR) - oy);
    ctx.lineTo(sx + HALF_W * offR, sy + HALF_H * (1 - offR) - oy + 19);
    ctx.stroke();
  }

  drawBranchingCrack(ctx, sx - 18 + (rand() - 0.5) * 14, sy - 42 + (rand() - 0.5) * 20, rand, 3, 8, theme);
  drawBranchingCrack(ctx, sx + 22 + (rand() - 0.5) * 14, sy - 34 + (rand() - 0.5) * 22, rand, 2, 7, theme);

  // Subtle thematic ambient weathering across variants
  if (theme === 'wood') {
    const mGrad = ctx.createLinearGradient(0, sy - h, 0, sy - h + 30);
    mGrad.addColorStop(0, 'rgba(42, 108, 36, 0.22)');
    mGrad.addColorStop(1, 'rgba(42, 108, 36, 0)');
    ctx.fillStyle = mGrad;
    ctx.fillRect(sx - HALF_W, sy - h, TILE_W, 30);
    const bGrad = ctx.createLinearGradient(0, sy - 20, 0, sy + HALF_H);
    bGrad.addColorStop(0, 'rgba(38, 92, 32, 0)');
    bGrad.addColorStop(1, 'rgba(38, 92, 32, 0.24)');
    ctx.fillStyle = bGrad;
    ctx.fillRect(sx - HALF_W, sy - 20, TILE_W, HALF_H + 20);
  } else if (theme === 'water') {
    const fGrad = ctx.createLinearGradient(0, sy - h, 0, sy - h + 28);
    fGrad.addColorStop(0, 'rgba(52, 178, 218, 0.16)');
    fGrad.addColorStop(1, 'rgba(52, 178, 218, 0)');
    ctx.fillStyle = fGrad;
    ctx.fillRect(sx - HALF_W, sy - h, TILE_W, 28);
  } else if (theme === 'earth') {
    const dGrad = ctx.createLinearGradient(0, sy - 24, 0, sy + HALF_H);
    dGrad.addColorStop(0, 'rgba(196, 146, 40, 0)');
    dGrad.addColorStop(1, 'rgba(196, 146, 40, 0.15)');
    ctx.fillStyle = dGrad;
    ctx.fillRect(sx - HALF_W, sy - 24, TILE_W, HALF_H + 24);
  } else if (theme === 'fire') {
    const sGrad = ctx.createLinearGradient(0, sy - 28, 0, sy + HALF_H);
    sGrad.addColorStop(0, 'rgba(220, 62, 14, 0)');
    sGrad.addColorStop(1, 'rgba(220, 62, 14, 0.16)');
    ctx.fillStyle = sGrad;
    ctx.fillRect(sx - HALF_W, sy - 28, TILE_W, HALF_H + 28);
  }

  // Clinging ornaments only on a subset of variants (variant % 3 === 2 stays clean masonry)
  const faceMod = variant % 3;
  if (faceMod !== 2) {
    const isLeft = faceMod === 0;
    const ox = isLeft ? sx - 10 - rand() * 18 : sx + 10 + rand() * 18;
    if (theme === 'wood') {
      const segs = 3 + Math.floor(rand() * 2);
      const totalLen = 18 + rand() * 28;
      let vx = ox;
      let vy = sy - h + 8 + rand() * 6;
      const pts: [number, number][] = [[vx, vy]];
      for (let s = 0; s < segs; s++) {
        vx += (rand() - 0.5) * 9;
        vy += totalLen / segs;
        pts.push([vx, vy]);
      }
      ctx.strokeStyle = '#1d471b';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px + 0.6, py + 0.6) : ctx.lineTo(px + 0.6, py + 0.6)));
      ctx.stroke();

      ctx.strokeStyle = '#3a8534';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();

      const leafCount = 2 + (rand() > 0.45 ? 1 : 0);
      for (let li = 0; li < leafCount; li++) {
        const [lx, ly] = pts[Math.min(pts.length - 1, 1 + (li % (pts.length - 1)))];
        const dir = li % 2 === 0 ? 1 : -1;
        ctx.fillStyle = li === 0 ? 'rgba(88, 176, 64, 0.8)' : 'rgba(64, 146, 52, 0.76)';
        ctx.beginPath();
        ctx.ellipse(lx + dir * 3.5, ly - 1, 3.6, 1.9, dir * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (theme === 'water') {
      const shards = rand() > 0.45 ? 2 : 1;
      for (let si = 0; si < shards; si++) {
        const ix = ox + (si === 0 ? 0 : (isLeft ? -6 : 6));
        const iy = sy - h + 14 + rand() * 14;
        const sw = 3.2 + rand() * 2.8;
        const sh = 14 + rand() * 18;
        ctx.fillStyle = 'rgba(95, 216, 246, 0.32)';
        ctx.strokeStyle = 'rgba(205, 248, 255, 0.42)';
        ctx.lineWidth = 0.8;
        ctx.beginPath();
        ctx.moveTo(ix - sw, iy);
        ctx.lineTo(ix + (rand() - 0.5) * 2, iy + sh);
        ctx.lineTo(ix + sw, iy + 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    } else if (theme === 'earth') {
      const cyOre = sy - 22 - rand() * 34;
      ctx.fillStyle = '#8c5e0e';
      ctx.beginPath();
      ctx.moveTo(ox - 6, cyOre + 5);
      ctx.lineTo(ox - 1, cyOre - 8);
      ctx.lineTo(ox + 2, cyOre + 6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#dfa828';
      ctx.beginPath();
      ctx.moveTo(ox - 1, cyOre - 8);
      ctx.lineTo(ox + 6, cyOre - 2);
      ctx.lineTo(ox + 3, cyOre + 7);
      ctx.lineTo(ox - 2, cyOre + 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#fff0a8';
      ctx.fillRect(ox + 1, cyOre - 5, 2, 2);
    } else if (theme === 'fire') {
      let fx = ox;
      let fy = sy - 58 + rand() * 16;
      const pts: [number, number][] = [[fx, fy]];
      for (let s = 0; s < 3; s++) {
        fx += (rand() - 0.5) * 10;
        fy += 11 + rand() * 9;
        pts.push([fx, fy]);
      }
      ctx.strokeStyle = 'rgba(235, 68, 14, 0.48)';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255, 190, 72, 0.52)';
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
      ctx.stroke();
    }
  }

  const ao = ctx.createLinearGradient(0, sy + HALF_H - 22, 0, sy + HALF_H + 2);
  ao.addColorStop(0, 'rgba(0,0,0,0)');
  ao.addColorStop(1, 'rgba(0,0,0,0.58)');
  ctx.fillStyle = ao;
  ctx.beginPath();
  ctx.moveTo(sx - HALF_W, sy - 22);
  ctx.lineTo(sx, sy + HALF_H - 22);
  ctx.lineTo(sx + HALF_W, sy - 22);
  ctx.lineTo(sx + HALF_W, sy);
  ctx.lineTo(sx, sy + HALF_H);
  ctx.lineTo(sx - HALF_W, sy);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = '#090706';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx - HALF_W, sy - h);
  ctx.lineTo(sx - HALF_W, sy);
  ctx.lineTo(sx, sy + HALF_H);
  ctx.lineTo(sx + HALF_W, sy);
  ctx.lineTo(sx + HALF_W, sy - h);
  ctx.stroke();

  drawDiamondPath(ctx, sx, sy - h, HALF_W, HALF_H);
  ctx.strokeStyle = pal.capRim;
  ctx.lineWidth = 1.3;
  ctx.stroke();

  return canvas;
}

function bakePillarTile(variant: number, theme: DungeonTheme): HTMLCanvasElement {
  const pal = THEME_PALETTES[theme];
  const h = 118;
  const pw = 24;
  const ph = 12;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = h + 46;
  const ctx = canvas.getContext('2d')!;
  const sx = canvas.width / 2;
  const sy = h + 20;
  const rand = pseudoRand(9900 + variant * 149 + theme.charCodeAt(0) * 11);

  ctx.fillStyle = pal.pillarL[0];
  ctx.strokeStyle = '#0a0807';
  ctx.lineWidth = 2;
  drawDiamondPath(ctx, sx, sy, pw + 10, ph + 5);
  ctx.fill();
  ctx.stroke();

  const lGrad = ctx.createLinearGradient(sx - pw, sy - h, sx, sy + ph);
  lGrad.addColorStop(0, pal.pillarL[0]);
  lGrad.addColorStop(1, pal.pillarL[1]);
  ctx.fillStyle = lGrad;
  ctx.beginPath();
  ctx.moveTo(sx - pw, sy);
  ctx.lineTo(sx, sy + ph);
  ctx.lineTo(sx, sy + ph - h);
  ctx.lineTo(sx - pw, sy - h);
  ctx.closePath();
  ctx.fill();

  const rGrad = ctx.createLinearGradient(sx, sy - h, sx + pw, sy + ph);
  rGrad.addColorStop(0, pal.pillarR[0]);
  rGrad.addColorStop(1, pal.pillarR[1]);
  ctx.fillStyle = rGrad;
  ctx.beginPath();
  ctx.moveTo(sx, sy + ph);
  ctx.lineTo(sx + pw, sy);
  ctx.lineTo(sx + pw, sy - h);
  ctx.lineTo(sx, sy + ph - h);
  ctx.closePath();
  ctx.fill();

  applyStoneNoise(ctx, canvas.width, canvas.height, 6600 + variant * 97 + theme.charCodeAt(0), 16);

  drawBranchingCrack(ctx, sx - 8, sy - 56 + (rand() - 0.5) * 16, rand, 3, 6, theme);
  drawBranchingCrack(ctx, sx + 9, sy - 38 + (rand() - 0.5) * 16, rand, 2, 6, theme);

  // Thematic spiral / crystal embellishments on pillars
  if (theme === 'wood') {
    ctx.strokeStyle = '#48c848';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(sx - pw, sy - 14);
    ctx.bezierCurveTo(sx + 8, sy - 38, sx - 16, sy - 76, sx + pw, sy - h + 18);
    ctx.stroke();
    ctx.strokeStyle = '#b6e61e';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (theme === 'water') {
    ctx.fillStyle = '#38d2f5';
    ctx.beginPath();
    ctx.moveTo(sx + 6, sy - 18);
    ctx.lineTo(sx + 24, sy - 46);
    ctx.lineTo(sx + 16, sy - 10);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#a8f2ff';
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy - 64);
    ctx.lineTo(sx - 8, sy - 92);
    ctx.lineTo(sx - 6, sy - 58);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'earth') {
    ctx.fillStyle = '#f5b822';
    ctx.beginPath();
    ctx.moveTo(sx - 22, sy - 24);
    ctx.lineTo(sx - 10, sy - 56);
    ctx.lineTo(sx - 4, sy - 20);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe680';
    ctx.beginPath();
    ctx.moveTo(sx + 8, sy - 48);
    ctx.lineTo(sx + 22, sy - 80);
    ctx.lineTo(sx + 22, sy - 40);
    ctx.closePath();
    ctx.fill();
  } else if (theme === 'fire') {
    ctx.strokeStyle = '#ff6a14';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx - 8, sy - 16);
    ctx.lineTo(sx + 4, sy - 52);
    ctx.lineTo(sx - 6, sy - 94);
    ctx.stroke();
  }

  // Ornate rings
  [20, h - 18].forEach((off) => {
    ctx.strokeStyle = '#0d0906';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - pw, sy - h + off);
    ctx.lineTo(sx, sy + ph - h + off);
    ctx.lineTo(sx + pw, sy - h + off);
    ctx.stroke();

    ctx.strokeStyle = pal.pillarRing;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx - pw, sy - h + off);
    ctx.lineTo(sx, sy + ph - h + off);
    ctx.lineTo(sx + pw, sy - h + off);
    ctx.stroke();
  });

  ctx.strokeStyle = '#0a0807';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(sx - pw, sy - h);
  ctx.lineTo(sx - pw, sy);
  ctx.lineTo(sx, sy + ph);
  ctx.lineTo(sx + pw, sy);
  ctx.lineTo(sx + pw, sy - h);
  ctx.stroke();

  ctx.fillStyle = pal.pillarR[0];
  drawDiamondPath(ctx, sx, sy - h, pw + 9, ph + 5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(sx - pw - 6, sy - h);
  ctx.lineTo(sx, sy - h - ph - 3);
  ctx.lineTo(sx + pw + 6, sy - h);
  ctx.strokeStyle = pal.capRim;
  ctx.lineWidth = 1.2;
  ctx.stroke();

  return canvas;
}

function getBakedTiles(theme: DungeonTheme): BakedTiles {
  const existing = cachedTilesByTheme.get(theme);
  if (existing) return existing;
  const built: BakedTiles = {
    floor: Array.from({ length: FLOOR_VARIANTS }, (_, i) => bakeFloorTile(i, false, theme)),
    ornate: Array.from({ length: FLOOR_VARIANTS }, (_, i) => bakeFloorTile(i, true, theme)),
    wall: Array.from({ length: WALL_VARIANTS }, (_, i) => bakeWallTile(i, theme)),
    pillar: Array.from({ length: PILLAR_VARIANTS }, (_, i) => bakePillarTile(i, theme)),
  };
  cachedTilesByTheme.set(theme, built);
  return built;
}

export function renderFloorLayer(
  ctx: CanvasRenderingContext2D,
  map: DungeonMap,
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  const tiles = getBakedTiles(map.theme);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const kind = map.tiles[y][x];
      if (kind !== 'floor' && kind !== 'floor_ornate' && kind !== 'blood_altar') continue;

      const s = worldToScreen(x + 0.5, y + 0.5, camWx, camWy, viewW, viewH);
      if (s.x < -TILE_W || s.x > viewW + TILE_W || s.y < -TILE_H * 2 || s.y > viewH + TILE_H * 2) {
        continue;
      }

      const v = (x * 13 + y * 29) % FLOOR_VARIANTS;
      const img = kind === 'floor_ornate' || kind === 'blood_altar' ? tiles.ornate[v] : tiles.floor[v];
      ctx.drawImage(img, Math.round(s.x - img.width / 2), Math.round(s.y - HALF_H - 3));

      const hasNW = y > 0 && map.tiles[y - 1][x] === 'wall';
      const hasNE = x > 0 && map.tiles[y][x - 1] === 'wall';
      if (hasNW || hasNE) {
        ctx.save();
        drawDiamondPath(ctx, s.x, s.y, HALF_W, HALF_H);
        ctx.clip();
        if (hasNW) {
          const g = ctx.createLinearGradient(s.x + 12, s.y - 16, s.x - 8, s.y + 8);
          g.addColorStop(0, 'rgba(0,0,0,0.52)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(s.x - HALF_W, s.y - HALF_H, TILE_W, TILE_H);
        }
        if (hasNE) {
          const g = ctx.createLinearGradient(s.x - 12, s.y - 16, s.x + 8, s.y + 8);
          g.addColorStop(0, 'rgba(0,0,0,0.52)');
          g.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = g;
          ctx.fillRect(s.x - HALF_W, s.y - HALF_H, TILE_W, TILE_H);
        }
        ctx.restore();
      }

      if (kind === 'blood_altar') {
        renderBloodAltarSigil(ctx, s.x, s.y, time, map.theme);
      }
    }
  }
}

export function renderFloorLightPools(
  ctx: CanvasRenderingContext2D,
  map: DungeonMap,
  camWx: number,
  camWy: number,
  playerWx: number,
  playerWy: number,
  slashes: SlashVfx[],
  aoes: AoeVfx[],
  viewW: number,
  viewH: number,
  time: number
): void {
  const pal = THEME_PALETTES[map.theme];
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  for (const t of map.torches) {
    const ts = worldToScreen(t.wx, t.wy, camWx, camWy, viewW, viewH, 0);
    if (ts.x < -360 || ts.x > viewW + 360 || ts.y < -260 || ts.y > viewH + 260) continue;
    const flick =
      0.92 + Math.sin(time * 7.8 + t.phase) * 0.06 + Math.cos(time * 16.4 + t.phase * 1.9) * 0.035;
    const rx = t.radius * 46 * flick;

    ctx.save();
    ctx.translate(ts.x, ts.y);
    ctx.scale(1, 0.52);
    const g = ctx.createRadialGradient(0, 0, 8, 0, 0, rx);
    g.addColorStop(0, pal.lightInner);
    g.addColorStop(0.28, pal.lightMid);
    g.addColorStop(0.62, pal.lightOuter);
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  const ps = worldToScreen(playerWx, playerWy, camWx, camWy, viewW, viewH, 0);
  ctx.save();
  ctx.translate(ps.x, ps.y);
  ctx.scale(1, 0.52);
  const pg = ctx.createRadialGradient(0, 0, 10, 0, 0, 210);
  pg.addColorStop(0, pal.lanternInner);
  pg.addColorStop(0.5, pal.lanternOuter);
  pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  for (const sl of slashes) {
    const k = 1 - sl.age / sl.duration;
    if (k <= 0) continue;
    const ss = worldToScreen(sl.wx, sl.wy, camWx, camWy, viewW, viewH, 0);
    const cpal = CHARACTERS[sl.characterId].palette;
    ctx.save();
    ctx.translate(ss.x, ss.y);
    ctx.scale(1, 0.52);
    ctx.globalAlpha = k * 0.28;
    const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, sl.radius * 95);
    sg.addColorStop(0, cpal.slashPrimary);
    sg.addColorStop(0.5, cpal.slashSecondary);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, sl.radius * 95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  for (const aoe of aoes) {
    const k = Math.min(1, aoe.age * 8) * (1 - aoe.age / aoe.duration);
    if (k <= 0) continue;
    const as = worldToScreen(aoe.wx, aoe.wy, camWx, camWy, viewW, viewH, 0);
    const cpal = CHARACTERS[aoe.characterId].palette;
    ctx.save();
    ctx.translate(as.x, as.y);
    ctx.scale(1, 0.52);
    ctx.globalAlpha = k * 0.42;
    const ag = ctx.createRadialGradient(0, 0, 12, 0, 0, aoe.radius * 125);
    ag.addColorStop(0, cpal.slashPrimary);
    ag.addColorStop(0.55, cpal.slashSecondary);
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, 0, aoe.radius * 125, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function renderBloodAltarSigil(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  time: number,
  theme: DungeonTheme
): void {
  const pulse = 0.72 + Math.sin(time * 2.8) * 0.22;
  const mainCol =
    theme === 'wood'
      ? [72, 224, 92]
      : theme === 'water'
        ? [56, 210, 245]
        : theme === 'earth'
          ? [245, 184, 34]
          : theme === 'fire'
            ? [255, 92, 24]
            : [225, 48, 36];
  const subCol =
    theme === 'wood'
      ? [182, 230, 30]
      : theme === 'water'
        ? [168, 242, 255]
        : theme === 'earth'
          ? [255, 230, 128]
          : [255, 138, 32];

  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1, 0.5);
  ctx.globalCompositeOperation = 'lighter';

  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 96);
  glow.addColorStop(0, `rgba(${mainCol.join(',')}, ${0.34 * pulse})`);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 96, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(${mainCol.join(',')}, ${0.8 * pulse})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(${subCol.join(',')}, ${0.72 * pulse})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.arc(0, 0, 56, 0, Math.PI * 2);
  ctx.stroke();

  ctx.rotate(time * 0.35);
  ctx.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * 56;
    const y = Math.sin(a) * 56;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  ctx.stroke();

  ctx.rotate(-time * 0.7);
  ctx.beginPath();
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2;
    ctx.moveTo(Math.cos(a) * 18, Math.sin(a) * 18);
    ctx.lineTo(Math.cos(a) * 74, Math.sin(a) * 74);
  }
  ctx.strokeStyle = `rgba(${mainCol.join(',')}, ${0.55 * pulse})`;
  ctx.stroke();
  ctx.restore();
}

export function drawWallOrPillar(
  ctx: CanvasRenderingContext2D,
  kind: TileKind,
  sx: number,
  sy: number,
  playerDepth: number,
  tileDepth: number,
  playerSx: number,
  playerSy: number,
  tx = 0,
  ty = 0,
  theme: DungeonTheme = 'abyss'
): void {
  const tiles = getBakedTiles(theme);
  const isFront =
    tileDepth > playerDepth + 0.15 &&
    Math.abs(sx - playerSx) < 84 &&
    sy - playerSy > -15 &&
    sy - playerSy < 126;

  ctx.save();
  if (isFront) ctx.globalAlpha = 0.3;

  if (kind === 'pillar') {
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    ctx.beginPath();
    ctx.moveTo(sx - 20, sy + 2);
    ctx.lineTo(sx + 20, sy + 2);
    ctx.lineTo(sx - 22, sy + 42);
    ctx.lineTo(sx - 58, sy + 28);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
    ctx.beginPath();
    ctx.ellipse(sx + 3, sy + 5, 34, 16, 0, 0, Math.PI * 2);
    ctx.fill();

    const pv = (tx * 7 + ty * 13) % PILLAR_VARIANTS;
    const img = tiles.pillar[pv];
    ctx.drawImage(img, Math.round(sx - img.width / 2), Math.round(sy - 138));
  } else {
    const wv = (tx * 11 + ty * 17) % WALL_VARIANTS;
    const img = tiles.wall[wv];
    ctx.drawImage(img, Math.round(sx - img.width / 2), Math.round(sy - 116));
  }
  ctx.restore();
}

export function drawDungeonProp(
  ctx: CanvasRenderingContext2D,
  prop: DungeonProp,
  sx: number,
  sy: number,
  time: number
): void {
  const sc = prop.scale;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(sc, sc);

  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.beginPath();
  ctx.ellipse(0, 3, 18, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (prop.kind === 'vine_cluster') {
    ctx.strokeStyle = '#2d6e2c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(-14, 2);
    ctx.quadraticCurveTo(-8, -22, 6, -34);
    ctx.moveTo(10, 2);
    ctx.quadraticCurveTo(14, -18, -4, -26);
    ctx.stroke();
    ctx.strokeStyle = '#68d85a';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#38a840';
    ctx.beginPath();
    ctx.ellipse(-8, -18, 6, 3.2, -0.5, 0, Math.PI * 2);
    ctx.ellipse(6, -24, 5.5, 3, 0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (prop.kind === 'moss_shroom') {
    const glow = 0.72 + Math.sin(time * 2.5 + prop.seed) * 0.25;
    ctx.fillStyle = '#b4c49a';
    ctx.fillRect(-3, -12, 6, 14);
    ctx.fillStyle = '#3ec85a';
    ctx.beginPath();
    ctx.ellipse(0, -14, 12, 7, 0, Math.PI, Math.PI * 2);
    ctx.fill();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.35 * glow;
    const g = ctx.createRadialGradient(0, -14, 2, 0, -14, 26);
    g.addColorStop(0, '#b6e61e');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -14, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (prop.kind === 'ice_crystal') {
    ctx.fillStyle = '#1d8cd8';
    ctx.strokeStyle = '#a8f2ff';
    ctx.lineWidth = 1.2;
    [
      [-8, -28, 6],
      [2, -38, 8],
      [10, -22, 6],
    ].forEach(([ox, h, w]) => {
      ctx.beginPath();
      ctx.moveTo(ox - w, 2);
      ctx.lineTo(ox, h);
      ctx.lineTo(ox + w, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
  } else if (prop.kind === 'coral_fan') {
    ctx.strokeStyle = '#38b8cc';
    ctx.lineWidth = 3.2;
    ctx.lineCap = 'round';
    [-12, -5, 2, 9, 14].forEach((dx, i) => {
      ctx.beginPath();
      ctx.moveTo(0, 2);
      ctx.quadraticCurveTo(dx * 0.6, -12, dx, -20 - (i % 2) * 8);
      ctx.stroke();
    });
  } else if (prop.kind === 'gold_crystal') {
    const shimmer = 0.78 + Math.sin(time * 3 + prop.seed) * 0.2;
    ctx.fillStyle = '#e39e14';
    ctx.strokeStyle = '#fff0a0';
    ctx.lineWidth = 1.2;
    [
      [-9, -26, 6],
      [1, -40, 8],
      [11, -24, 5],
    ].forEach(([ox, h, w]) => {
      ctx.beginPath();
      ctx.moveTo(ox - w, 2);
      ctx.lineTo(ox, h);
      ctx.lineTo(ox + w, 2);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    });
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = 0.28 * shimmer;
    const g = ctx.createRadialGradient(0, -18, 2, 0, -18, 30);
    g.addColorStop(0, '#ffe680');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -18, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (prop.kind === 'canyon_rock') {
    ctx.fillStyle = '#4c3824';
    ctx.strokeStyle = '#140e08';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-16, 4);
    ctx.lineTo(-10, -18);
    ctx.lineTo(4, -22);
    ctx.lineTo(15, -8);
    ctx.lineTo(14, 4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#f5b822';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-4, -14);
    ctx.lineTo(4, -4);
    ctx.stroke();
  } else if (prop.kind === 'lava_vent') {
    const p = 0.8 + Math.sin(time * 5 + prop.seed) * 0.2;
    ctx.fillStyle = '#261815';
    ctx.strokeStyle = '#0d0706';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 16, 8, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.fillStyle = `rgba(255, 108, 20, ${0.85 * p})`;
    ctx.beginPath();
    ctx.ellipse(0, -1, 10, 4.5, 0, 0, Math.PI * 2);
    ctx.fill();
    const g = ctx.createRadialGradient(0, -8, 2, 0, -8, 26);
    g.addColorStop(0, `rgba(255, 168, 42, ${0.38 * p})`);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -8, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    // obsidian_spire
    ctx.fillStyle = '#1c1816';
    ctx.strokeStyle = '#6b4828';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-11, 2);
    ctx.lineTo(-2, -40);
    ctx.lineTo(9, -28);
    ctx.lineTo(12, 2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export function drawTorchBrazier(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  time: number,
  phase: number,
  theme: DungeonTheme = 'abyss'
): void {
  const pal = THEME_PALETTES[theme];
  const f = Math.sin(time * 9.5 + phase) * 0.16 + Math.cos(time * 17 + phase * 1.7) * 0.09;
  const sway = Math.sin(time * 11 + phase) * 4;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(sx - 3, sy + 4, 20, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#0d0907';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 4);
  ctx.lineTo(sx, sy - 25);
  ctx.lineTo(sx + 10, sy + 4);
  ctx.moveTo(sx, sy + 5);
  ctx.lineTo(sx, sy - 22);
  ctx.stroke();

  ctx.strokeStyle = pal.pillarRing;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 4);
  ctx.lineTo(sx, sy - 25);
  ctx.lineTo(sx + 10, sy + 4);
  ctx.stroke();

  ctx.fillStyle = pal.pillarRing;
  ctx.fillRect(sx - 6, sy - 16, 12, 3);

  ctx.fillStyle = '#241e18';
  ctx.strokeStyle = '#0b0806';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(sx - 14, sy - 24);
  ctx.quadraticCurveTo(sx, sy - 12, sx + 14, sy - 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = pal.brazierCoal;
  ctx.beginPath();
  ctx.ellipse(sx, sy - 24.5, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  const h = 28 + f * 32;
  ctx.save();
  ctx.translate(sx, sy - 24);
  ctx.globalCompositeOperation = 'lighter';

  const halo = ctx.createRadialGradient(sway * 0.3, -h * 0.5, 3, sway * 0.3, -h * 0.5, 42 + f * 16);
  halo.addColorStop(0, pal.lightInner);
  halo.addColorStop(0.45, pal.lightMid);
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sway * 0.3, -h * 0.5, 42 + f * 16, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = pal.brazierOuter;
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(-11, -h * 0.58, sway, -h);
  ctx.quadraticCurveTo(11, -h * 0.58, 10, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.brazierMid;
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.quadraticCurveTo(-7, -h * 0.42, sway * 0.7, -h * 0.72);
  ctx.quadraticCurveTo(7, -h * 0.42, 6, 0);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.brazierCore;
  ctx.beginPath();
  ctx.ellipse(0, -5, 4.2, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

export function drawStagePortal(
  ctx: CanvasRenderingContext2D,
  portal: StagePortal,
  sx: number,
  sy: number,
  time: number
): void {
  const pulse = 0.86 + Math.sin(time * 4.5) * 0.14;
  ctx.save();
  ctx.translate(sx, sy);

  // Ground vortex pool
  ctx.save();
  ctx.scale(1, 0.5);
  ctx.globalCompositeOperation = 'lighter';
  const pool = ctx.createRadialGradient(0, 0, 6, 0, 0, 72 * pulse);
  pool.addColorStop(0, 'rgba(180, 245, 255, 0.55)');
  pool.addColorStop(0.45, 'rgba(38, 194, 240, 0.35)');
  pool.addColorStop(0.78, 'rgba(245, 198, 66, 0.2)');
  pool.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = pool;
  ctx.beginPath();
  ctx.arc(0, 0, 72 * pulse, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(time * 2.2);
  ctx.strokeStyle = '#38d2f5';
  ctx.lineWidth = 3;
  ctx.setLineDash([12, 8]);
  ctx.beginPath();
  ctx.arc(0, 0, 50, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Vertical dimensional oval gate
  ctx.save();
  ctx.translate(0, -48);
  ctx.globalCompositeOperation = 'lighter';
  const vortex = ctx.createRadialGradient(0, 0, 4, 0, 0, 56);
  vortex.addColorStop(0, '#ffffff');
  vortex.addColorStop(0.32, '#5ce6ff');
  vortex.addColorStop(0.68, '#1c6ed8');
  vortex.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = vortex;
  ctx.beginPath();
  ctx.ellipse(0, 0, 32 * pulse, 52 * pulse, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#f5d442';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 30, 49, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#a8f2ff';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 22, 38, time * 1.1, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // Clear crisp nameplate
  ctx.font = '700 12px "Noto Sans KR", sans-serif';
  const text = `✦ ${portal.label} [진입]`;
  const w = ctx.measureText(text).width + 18;
  ctx.fillStyle = 'rgba(10, 14, 20, 0.92)';
  ctx.strokeStyle = '#38d2f5';
  ctx.lineWidth = 1.6;
  ctx.fillRect(-w / 2, -124, w, 24);
  ctx.strokeRect(-w / 2, -124, w, 24);
  ctx.fillStyle = '#a8f2ff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 0, -112);

  ctx.restore();
}

export function drawShrineChest(ctx: CanvasRenderingContext2D, shrine: DungeonShrine, sx: number, sy: number, time: number): void {
  ctx.save();
  ctx.translate(sx, sy);

  ctx.fillStyle = 'rgba(0,0,0,0.56)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 28, 13, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!shrine.used) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const glow = 0.3 + Math.sin(time * 4) * 0.12;
    const g = ctx.createRadialGradient(0, -14, 4, 0, -14, 52);
    g.addColorStop(0, `rgba(255, 192, 66, ${glow})`);
    g.addColorStop(0.55, `rgba(255, 124, 18, ${glow * 0.4})`);
    g.addColorStop(1, 'rgba(255, 120, 20, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, -14, 52, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.fillStyle = shrine.used ? '#241f1b' : '#4a3219';
  ctx.strokeStyle = '#0c0907';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.roundRect(-18, -22, 36, 24, 4);
  ctx.fill();
  ctx.stroke();

  ctx.strokeStyle = shrine.used ? '#5c4b34' : '#e3be78';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-10, -22);
  ctx.lineTo(-10, 2);
  ctx.moveTo(10, -22);
  ctx.lineTo(10, 2);
  ctx.moveTo(-18, -11);
  ctx.lineTo(18, -11);
  ctx.stroke();

  if (!shrine.used) {
    ctx.fillStyle = '#ff9c28';
    ctx.beginPath();
    ctx.arc(0, -11, 3.8, 0, Math.PI * 2);
    ctx.fill();

    ctx.font = '600 11px "Noto Sans KR", sans-serif';
    const text = `[클릭] ${shrine.label}`;
    const w = ctx.measureText(text).width + 14;
    ctx.fillStyle = 'rgba(12, 10, 8, 0.88)';
    ctx.strokeStyle = 'rgba(227, 190, 120, 0.72)';
    ctx.lineWidth = 1;
    ctx.fillRect(-w / 2, -46, w, 19);
    ctx.strokeRect(-w / 2, -46, w, 19);
    ctx.fillStyle = '#f5d442';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, -36.5);
  }
  ctx.restore();
}

export function renderLightingOverlay(
  ctx: CanvasRenderingContext2D,
  map: DungeonMap,
  camWx: number,
  camWy: number,
  playerWx: number,
  playerWy: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  const pal = THEME_PALETTES[map.theme];
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const ps = worldToScreen(playerWx, playerWy, camWx, camWy, viewW, viewH, 32);
  const pg = ctx.createRadialGradient(ps.x, ps.y, 12, ps.x, ps.y, 310);
  pg.addColorStop(0, pal.hazeInner);
  pg.addColorStop(0.55, pal.hazeOuter);
  pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(ps.x, ps.y, 310, 0, Math.PI * 2);
  ctx.fill();

  for (const t of map.torches) {
    const ts = worldToScreen(t.wx, t.wy, camWx, camWy, viewW, viewH, 32);
    if (ts.x < -300 || ts.x > viewW + 300 || ts.y < -300 || ts.y > viewH + 300) continue;
    const flick = 0.92 + Math.sin(time * 8 + t.phase) * 0.08;
    const r = t.radius * 46 * flick;
    const tg = ctx.createRadialGradient(ts.x, ts.y, 6, ts.x, ts.y, r);
    tg.addColorStop(0, pal.lightMid);
    tg.addColorStop(0.45, pal.lightOuter);
    tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(ts.x, ts.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  const vig = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.44,
    Math.min(viewW, viewH) * 0.28,
    viewW * 0.5,
    viewH * 0.44,
    Math.max(viewW, viewH) * 0.72
  );
  vig.addColorStop(0, 'rgba(8, 6, 5, 0)');
  vig.addColorStop(1, 'rgba(4, 4, 4, 0.72)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, viewW, viewH);
}

export function renderClickRipples(
  ctx: CanvasRenderingContext2D,
  ripples: ClickRipple[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const r of ripples) {
    const p = r.age / r.maxAge;
    const s = worldToScreen(r.wx, r.wy, camWx, camWy, viewW, viewH);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(1, 0.5);
    ctx.strokeStyle = r.color;
    ctx.globalAlpha = Math.max(0, 1 - p) * 0.85;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + p * 34, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
  ctx.restore();
}

export function renderGroundDrops(
  ctx: CanvasRenderingContext2D,
  drops: GroundDrop[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number,
  time: number,
  showLabels: boolean,
  isCompactMobile = false
): void {
  for (const d of drops) {
    const s = worldToScreen(d.wx, d.wy, camWx, camWy, viewW, viewH, d.z);
    const ground = worldToScreen(d.wx, d.wy, camWx, camWy, viewW, viewH, 0);
    d.screenX = ground.x;
    d.screenY = ground.y;
    d.screenRect = undefined;

    if (s.x < -120 || s.x > viewW + 120 || s.y < -220 || s.y > viewH + 120) continue;

    ctx.fillStyle = 'rgba(0,0,0,0.48)';
    ctx.beginPath();
    ctx.ellipse(ground.x, ground.y, 12, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    if (d.kind === 'item' && d.item && (d.item.rarity === 'unique' || d.item.rarity === 'rare')) {
      const isUnique = d.item.rarity === 'unique';
      const beamH = isUnique ? 225 : 135;
      const pulse = 0.72 + Math.sin(time * 5 + d.age * 3) * 0.2;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const grad = ctx.createLinearGradient(ground.x, ground.y, ground.x, ground.y - beamH);
      if (isUnique) {
        grad.addColorStop(0, `rgba(255, 148, 42, ${0.65 * pulse})`);
        grad.addColorStop(0.5, `rgba(255, 190, 72, ${0.26 * pulse})`);
        grad.addColorStop(1, 'rgba(255, 138, 36, 0)');
      } else {
        grad.addColorStop(0, `rgba(245, 212, 66, ${0.46 * pulse})`);
        grad.addColorStop(1, 'rgba(245, 212, 66, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(ground.x - (isUnique ? 11 : 7), ground.y - beamH, isUnique ? 22 : 14, beamH);
      ctx.restore();
    }

    ctx.save();
    ctx.translate(s.x, s.y - 6);
    if (d.kind === 'gold') {
      ctx.fillStyle = '#f5c238';
      ctx.strokeStyle = '#181006';
      ctx.lineWidth = 1.6;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.ellipse(i * 5, i === 0 ? -3 : 1, 5.5, 3.6, 0, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      }
    } else if (d.kind === 'item' && d.item) {
      const col = RARITY_COLOR[d.item.rarity];
      ctx.fillStyle = col;
      ctx.strokeStyle = '#120e0b';
      ctx.lineWidth = 2;
      ctx.rotate(Math.sin(time * 2.5 + d.age) * 0.08);
      if (d.item.slot === 'weapon') {
        ctx.beginPath();
        ctx.moveTo(-10, 8);
        ctx.lineTo(10, -10);
        ctx.lineTo(13, -7);
        ctx.lineTo(-7, 11);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.moveTo(0, -10);
        ctx.lineTo(9, 0);
        ctx.lineTo(0, 9);
        ctx.lineTo(-9, 0);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  if (!showLabels) return;

  interface LabelItem {
    drop: GroundDrop;
    text: string;
    color: string;
    borderColor: string;
    x: number;
    y: number;
    w: number;
    h: number;
  }

  const labels: LabelItem[] = [];
  const fontPx = isCompactMobile ? 14 : 12;
  const labelH = isCompactMobile ? 28 : 23;
  const labelPad = isCompactMobile ? 22 : 18;
  ctx.font = `700 ${fontPx}px "Noto Sans KR", sans-serif`;

  for (const d of drops) {
    if (d.screenX === undefined || d.screenY === undefined) continue;
    if (d.screenX < -100 || d.screenX > viewW + 100 || d.screenY < -100 || d.screenY > viewH + 100) continue;

    let color = '#e8e4dc';
    let borderColor = 'rgba(180, 152, 98, 0.45)';
    if (d.kind === 'gold') {
      color = '#f5d442';
      borderColor = 'rgba(245, 212, 66, 0.55)';
    } else if (d.kind === 'item' && d.item) {
      color = RARITY_COLOR[d.item.rarity];
      borderColor =
        d.item.rarity === 'unique'
          ? 'rgba(255, 138, 36, 0.92)'
          : d.item.rarity === 'rare'
            ? 'rgba(245, 212, 66, 0.78)'
            : d.item.rarity === 'magic'
              ? 'rgba(82, 153, 255, 0.68)'
              : 'rgba(210, 200, 185, 0.45)';
    }

    const prefix = d.kind === 'item' && d.item?.rarity === 'unique' ? '★ ' : '';
    const text = `${prefix}${d.label}`;
    const w = Math.ceil(ctx.measureText(text).width) + labelPad;
    const h = labelH;
    const x = Math.round(d.screenX - w / 2);
    const y = Math.round(d.screenY - (isCompactMobile ? 42 : 38));
    labels.push({ drop: d, text, color, borderColor, x, y, w, h });
  }

  labels.sort((a, b) => b.y - a.y);
  for (let i = 0; i < labels.length; i++) {
    const cur = labels[i];
    for (let j = 0; j < i; j++) {
      const prev = labels[j];
      const overlapX = cur.x < prev.x + prev.w + 4 && cur.x + cur.w + 4 > prev.x;
      const overlapY = cur.y < prev.y + prev.h + 4 && cur.y + cur.h + 4 > prev.y;
      if (overlapX && overlapY) cur.y = prev.y - cur.h - 5;
    }
  }

  for (const lb of labels) {
    const rect: ScreenRect = { x: lb.x, y: lb.y, w: lb.w, h: lb.h };
    lb.drop.screenRect = rect;
    ctx.fillStyle = lb.drop.hovered ? 'rgba(38, 28, 18, 0.96)' : 'rgba(12, 10, 8, 0.88)';
    ctx.strokeStyle = lb.drop.hovered ? '#fff2cc' : lb.borderColor;
    ctx.lineWidth = lb.drop.hovered ? 2 : lb.drop.item?.rarity === 'unique' ? 1.8 : 1.1;
    ctx.fillRect(lb.x, lb.y, lb.w, lb.h);
    ctx.strokeRect(lb.x, lb.y, lb.w, lb.h);
    ctx.font = `700 ${fontPx}px "Noto Sans KR", sans-serif`;
    ctx.fillStyle = lb.color;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(lb.text, lb.x + lb.w / 2, lb.y + lb.h / 2 + 0.5);
  }
}

export function renderMinimap(
  ctx: CanvasRenderingContext2D,
  map: DungeonMap,
  playerWx: number,
  playerWy: number,
  monsters: { wx: number; wy: number; dead: boolean; isBoss?: boolean; isElite?: boolean }[],
  drops: GroundDrop[],
  viewW: number,
  isCompactMobile = false,
  portal?: StagePortal | null
): void {
  const pal = THEME_PALETTES[map.theme];
  const size = isCompactMobile ? 112 : 148;
  const pad = isCompactMobile ? 10 : 16;
  const ox = viewW - size - pad;
  const oy = isCompactMobile ? 64 : 62;
  const scale = size / map.width;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 9, 8, 0.86)';
  ctx.strokeStyle = pal.pillarRing;
  ctx.lineWidth = 2;
  ctx.fillRect(ox, oy, size, size);
  ctx.strokeRect(ox, oy, size, size);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const t = map.tiles[y][x];
      if (t === 'void' || !map.explored[y][x]) continue;
      if (t === 'wall' || t === 'pillar') ctx.fillStyle = pal.mapWall;
      else if (t === 'blood_altar') ctx.fillStyle = pal.brazierOuter;
      else if (t === 'floor_ornate') ctx.fillStyle = pal.mapOrnate;
      else ctx.fillStyle = pal.mapFloor;
      ctx.fillRect(ox + x * scale, oy + y * scale, scale + 0.5, scale + 0.5);
    }
  }

  for (const d of drops) {
    if (d.kind === 'item' && d.item && (d.item.rarity === 'unique' || d.item.rarity === 'rare')) {
      ctx.fillStyle = RARITY_COLOR[d.item.rarity];
      ctx.beginPath();
      ctx.arc(ox + d.wx * scale, oy + d.wy * scale, 2.3, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const m of monsters) {
    if (m.dead) continue;
    const tx = Math.floor(m.wx);
    const ty = Math.floor(m.wy);
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
    if (!map.explored[ty][tx] && !m.isBoss) continue;
    ctx.fillStyle = m.isBoss ? pal.brazierMid : m.isElite ? '#f5d442' : '#d43336';
    ctx.beginPath();
    ctx.arc(ox + m.wx * scale, oy + m.wy * scale, m.isBoss ? 4.2 : m.isElite ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }

  if (portal) {
    ctx.fillStyle = '#38d2f5';
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    const px = ox + portal.wx * scale;
    const py = oy + portal.wy * scale;
    ctx.moveTo(px, py - 5);
    ctx.lineTo(px + 5, py);
    ctx.lineTo(px, py + 5);
    ctx.lineTo(px - 5, py);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  ctx.fillStyle = '#5a9cff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ox + playerWx * scale, oy + playerWy * scale, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 9.5px "Cinzel", serif';
  ctx.fillStyle = '#e3be78';
  ctx.textAlign = 'left';
  ctx.fillText(`AUTOMAP ${map.width}x${map.height}`, ox + 5, oy + size - 6);
  ctx.restore();
}

export function getIsoDepth(wx: number, wy: number): number {
  return worldToIso(wx, wy).y;
}
