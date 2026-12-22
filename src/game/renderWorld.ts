import type {
  AoeVfx,
  ClickRipple,
  DungeonMap,
  DungeonShrine,
  GroundDrop,
  ScreenRect,
  SlashVfx,
  TileKind,
} from '../types/game';
import { CHARACTERS } from './characters';
import { HALF_H, HALF_W, TILE_H, TILE_W, worldToIso, worldToScreen } from './iso';
import { RARITY_COLOR } from './loot';

const FLOOR_VARIANTS = 8;
const WALL_VARIANTS = 3;
const PILLAR_VARIANTS = 2;

interface BakedTiles {
  floor: HTMLCanvasElement[];
  ornate: HTMLCanvasElement[];
  wall: HTMLCanvasElement[];
  pillar: HTMLCanvasElement[];
}

let cachedTiles: BakedTiles | null = null;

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
    // Two-octave cheap deterministic grain
    const wave =
      Math.sin((x + seed) * 0.21) * Math.cos((y + seed * 0.7) * 0.23) * 0.45 +
      (rand() - 0.5) * 1.1;
    const delta = wave * strength;
    d[i] = Math.max(0, Math.min(255, d[i] + delta * 1.08));
    d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + delta * 0.96));
    d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + delta * 0.84));
  }
  ctx.putImageData(img, 0, 0);
}

function drawBranchingCrack(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  rand: () => number,
  segs: number,
  len: number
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
  // 1px warm lower bevel rim highlight
  ctx.strokeStyle = 'rgba(255, 214, 158, 0.10)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px + 0.8, py + 0.8) : ctx.lineTo(px + 0.8, py + 0.8)));
  ctx.stroke();

  // Deep crevice shadow
  ctx.strokeStyle = 'rgba(4, 3, 2, 0.78)';
  ctx.lineWidth = 1.15;
  ctx.beginPath();
  pts.forEach(([px, py], idx) => (idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)));
  ctx.stroke();
}

function bakeFloorTile(variant: number, ornate: boolean): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W + 6;
  canvas.height = TILE_H + 18;
  const ctx = canvas.getContext('2d')!;
  const cx = canvas.width / 2;
  const cy = HALF_H + 3;
  const rand = pseudoRand((ornate ? 1400 : 300) + variant * 97);

  // Recessed slab thickness lip
  ctx.fillStyle = '#0c0a08';
  ctx.beginPath();
  ctx.moveTo(cx - HALF_W, cy);
  ctx.lineTo(cx, cy + HALF_H);
  ctx.lineTo(cx + HALF_W, cy);
  ctx.lineTo(cx + HALF_W, cy + 11);
  ctx.lineTo(cx, cy + HALF_H + 11);
  ctx.lineTo(cx - HALF_W, cy + 11);
  ctx.closePath();
  ctx.fill();

  // Warm dark basalt surface gradient with subtle natural tile-to-tile tint variation
  const toneShift = (rand() - 0.5) * 8;
  const rBase = Math.round((ornate ? 46 : 36) + toneShift);
  const gBase = Math.round((ornate ? 38 : 31) + toneShift * 0.85);
  const bBase = Math.round((ornate ? 31 : 26) + toneShift * 0.72);
  const grad = ctx.createLinearGradient(cx - HALF_W, cy - HALF_H, cx + HALF_W, cy + HALF_H);
  grad.addColorStop(0, `rgb(${rBase + 10}, ${gBase + 8}, ${bBase + 6})`);
  grad.addColorStop(0.55, `rgb(${rBase}, ${gBase}, ${bBase})`);
  grad.addColorStop(1, `rgb(${Math.max(12, rBase - 12)}, ${Math.max(10, gBase - 10)}, ${Math.max(9, bBase - 8)})`);
  drawDiamondPath(ctx, cx, cy, HALF_W, HALF_H);
  ctx.fillStyle = grad;
  ctx.fill();

  // Real pixel-level multi-octave basalt grain noise
  applyStoneNoise(ctx, canvas.width, canvas.height, (ornate ? 5000 : 1200) + variant * 131, ornate ? 14 : 18);

  ctx.save();
  drawDiamondPath(ctx, cx, cy, HALF_W - 0.8, HALF_H - 0.5);
  ctx.clip();

  // Subtle damp soot & warm dust mottling patches
  for (let i = 0; i < 4; i++) {
    const mx = cx + (rand() - 0.5) * TILE_W * 0.72;
    const my = cy + (rand() - 0.5) * TILE_H * 0.65;
    const mr = 10 + rand() * 14;
    const mg = ctx.createRadialGradient(mx, my, 1, mx, my, mr);
    if (rand() > 0.45) {
      mg.addColorStop(0, 'rgba(0, 0, 0, 0.24)');
      mg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    } else {
      mg.addColorStop(0, 'rgba(205, 162, 108, 0.08)');
      mg.addColorStop(1, 'rgba(205, 162, 108, 0)');
    }
    ctx.fillStyle = mg;
    ctx.beginPath();
    ctx.arc(mx, my, mr, 0, Math.PI * 2);
    ctx.fill();
  }

  // Flagstone irregular mortar joints with subtle bevel highlight
  ctx.strokeStyle = 'rgba(255, 224, 178, 0.07)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  if (variant % 3 === 0) {
    ctx.moveTo(cx - 24, cy - 12);
    ctx.lineTo(cx + 24, cy + 12);
  } else if (variant % 3 === 1) {
    ctx.moveTo(cx - 28, cy + 9);
    ctx.lineTo(cx + 26, cy - 11);
  } else {
    ctx.moveTo(cx - 6, cy - 22);
    ctx.lineTo(cx + 4, cy + 22);
  }
  ctx.stroke();

  ctx.strokeStyle = 'rgba(6, 5, 4, 0.78)';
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

  // Branching carved stone cracks (richer depth)
  const crackCount = variant % 2 === 0 ? 2 : 1;
  for (let i = 0; i < crackCount; i++) {
    drawBranchingCrack(
      ctx,
      cx + (rand() - 0.5) * 34,
      cy + (rand() - 0.5) * 16,
      rand,
      3 + (i % 2),
      9 + rand() * 5
    );
  }

  // Worn antique bronze gothic inlay on chamber floors (softened to blend organically with basalt)
  if (ornate) {
    drawDiamondPath(ctx, cx, cy, HALF_W - 11, HALF_H - 5.5);
    ctx.strokeStyle = 'rgba(186, 140, 68, 0.22)';
    ctx.lineWidth = 1.4;
    ctx.stroke();

    drawDiamondPath(ctx, cx, cy, 20, 10);
    ctx.strokeStyle = 'rgba(218, 168, 82, 0.16)';
    ctx.lineWidth = 1.0;
    ctx.stroke();

    if (variant % 2 === 0) {
      ctx.fillStyle = 'rgba(195, 146, 68, 0.16)';
      ctx.beginPath();
      ctx.arc(cx, cy, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Fine mineral pebble speckles
  for (let i = 0; i < 28; i++) {
    const gx = cx + (rand() - 0.5) * TILE_W;
    const gy = cy + (rand() - 0.5) * TILE_H;
    const sz = 0.9 + rand() * 1.6;
    ctx.fillStyle = rand() > 0.55 ? 'rgba(255, 224, 178, 0.09)' : 'rgba(0, 0, 0, 0.34)';
    ctx.fillRect(gx, gy, sz, sz * 0.75);
  }

  ctx.restore();

  // Soft outer rim ink seam + top-edge light catch
  drawDiamondPath(ctx, cx, cy, HALF_W - 0.4, HALF_H - 0.4);
  ctx.strokeStyle = 'rgba(8, 6, 5, 0.72)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cx - HALF_W + 2, cy);
  ctx.lineTo(cx, cy - HALF_H + 1);
  ctx.lineTo(cx + HALF_W - 2, cy);
  ctx.strokeStyle = ornate ? 'rgba(235, 198, 128, 0.14)' : 'rgba(255, 220, 172, 0.065)';
  ctx.lineWidth = 1;
  ctx.stroke();

  return canvas;
}

function bakeWallTile(variant: number): HTMLCanvasElement {
  const h = 88;
  const canvas = document.createElement('canvas');
  canvas.width = TILE_W + 8;
  canvas.height = h + TILE_H + 14;
  const ctx = canvas.getContext('2d')!;
  const sx = canvas.width / 2;
  const sy = h + HALF_H + 4;
  const rand = pseudoRand(7700 + variant * 179);

  // Left shaded masonry face
  const leftGrad = ctx.createLinearGradient(sx - HALF_W, sy - h, sx, sy + HALF_H);
  leftGrad.addColorStop(0, '#27201b');
  leftGrad.addColorStop(0.55, '#1d1814');
  leftGrad.addColorStop(1, '#100d0b');
  ctx.fillStyle = leftGrad;
  ctx.beginPath();
  ctx.moveTo(sx - HALF_W, sy);
  ctx.lineTo(sx, sy + HALF_H);
  ctx.lineTo(sx, sy + HALF_H - h);
  ctx.lineTo(sx - HALF_W, sy - h);
  ctx.closePath();
  ctx.fill();

  // Right warm torch-kissed masonry face
  const rightGrad = ctx.createLinearGradient(sx, sy - h, sx + HALF_W, sy + HALF_H);
  rightGrad.addColorStop(0, '#382f27');
  rightGrad.addColorStop(0.6, '#27201a');
  rightGrad.addColorStop(1, '#15110e');
  ctx.fillStyle = rightGrad;
  ctx.beginPath();
  ctx.moveTo(sx, sy + HALF_H);
  ctx.lineTo(sx + HALF_W, sy);
  ctx.lineTo(sx + HALF_W, sy - h);
  ctx.lineTo(sx, sy + HALF_H - h);
  ctx.closePath();
  ctx.fill();

  // Top flat obsidian cap
  ctx.fillStyle = '#120f0d';
  drawDiamondPath(ctx, sx, sy - h, HALF_W, HALF_H);
  ctx.fill();

  applyStoneNoise(ctx, canvas.width, canvas.height, 8800 + variant * 211, 16);

  // Masonry brick courses & staggered vertical joints
  ctx.strokeStyle = 'rgba(5, 4, 3, 0.72)';
  ctx.lineWidth = 1.3;
  for (let row = 1; row <= 4; row++) {
    const oy = row * 19;
    ctx.beginPath();
    ctx.moveTo(sx - HALF_W, sy - oy);
    ctx.lineTo(sx, sy + HALF_H - oy);
    ctx.lineTo(sx + HALF_W, sy - oy);
    ctx.stroke();

    // Vertical seams staggered per row
    const offL = row % 2 === 0 ? 0.35 : 0.65;
    const offR = row % 2 === 0 ? 0.62 : 0.32;
    ctx.beginPath();
    ctx.moveTo(sx - HALF_W * offL, sy + HALF_H * (1 - offL) - oy);
    ctx.lineTo(sx - HALF_W * offL, sy + HALF_H * (1 - offL) - oy + 19);
    ctx.moveTo(sx + HALF_W * offR, sy + HALF_H * (1 - offR) - oy);
    ctx.lineTo(sx + HALF_W * offR, sy + HALF_H * (1 - offR) - oy + 19);
    ctx.stroke();

    // Subtle warm brick lip highlight
    ctx.strokeStyle = 'rgba(255, 224, 178, 0.06)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(sx - HALF_W, sy - oy + 1.4);
    ctx.lineTo(sx, sy + HALF_H - oy + 1.4);
    ctx.lineTo(sx + HALF_W, sy - oy + 1.4);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(5, 4, 3, 0.72)';
    ctx.lineWidth = 1.3;
  }

  // Carved cracks on wall faces
  drawBranchingCrack(ctx, sx - 18 + (rand() - 0.5) * 14, sy - 42 + (rand() - 0.5) * 20, rand, 3, 8);
  drawBranchingCrack(ctx, sx + 22 + (rand() - 0.5) * 14, sy - 34 + (rand() - 0.5) * 22, rand, 2, 7);

  // Dark AO gradient at floor junction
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

  // Crisp edge outline & tarnished brass cap trim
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
  ctx.strokeStyle = 'rgba(218, 174, 98, 0.2)';
  ctx.lineWidth = 1.2;
  ctx.stroke();

  return canvas;
}

function bakePillarTile(variant: number): HTMLCanvasElement {
  const h = 118;
  const pw = 24;
  const ph = 12;
  const canvas = document.createElement('canvas');
  canvas.width = 96;
  canvas.height = h + 46;
  const ctx = canvas.getContext('2d')!;
  const sx = canvas.width / 2;
  const sy = h + 20;
  const rand = pseudoRand(9900 + variant * 149);

  // Plinth base
  ctx.fillStyle = '#2d261f';
  ctx.strokeStyle = '#0a0807';
  ctx.lineWidth = 2;
  drawDiamondPath(ctx, sx, sy, pw + 10, ph + 5);
  ctx.fill();
  ctx.stroke();

  // Left shaded column shaft
  const lGrad = ctx.createLinearGradient(sx - pw, sy - h, sx, sy + ph);
  lGrad.addColorStop(0, '#2e2720');
  lGrad.addColorStop(0.5, '#211c17');
  lGrad.addColorStop(1, '#120f0c');
  ctx.fillStyle = lGrad;
  ctx.beginPath();
  ctx.moveTo(sx - pw, sy);
  ctx.lineTo(sx, sy + ph);
  ctx.lineTo(sx, sy + ph - h);
  ctx.lineTo(sx - pw, sy - h);
  ctx.closePath();
  ctx.fill();

  // Right warm torch-kissed column shaft
  const rGrad = ctx.createLinearGradient(sx, sy - h, sx + pw, sy + ph);
  rGrad.addColorStop(0, '#44382c');
  rGrad.addColorStop(0.5, '#332a21');
  rGrad.addColorStop(1, '#1a1511');
  ctx.fillStyle = rGrad;
  ctx.beginPath();
  ctx.moveTo(sx, sy + ph);
  ctx.lineTo(sx + pw, sy);
  ctx.lineTo(sx + pw, sy - h);
  ctx.lineTo(sx, sy + ph - h);
  ctx.closePath();
  ctx.fill();

  applyStoneNoise(ctx, canvas.width, canvas.height, 6600 + variant * 97, 17);

  // Fluted gothic grooves + highlight edge
  ctx.strokeStyle = 'rgba(8, 6, 5, 0.62)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(sx - pw * 0.5, sy + ph * 0.5 - 8);
  ctx.lineTo(sx - pw * 0.5, sy + ph * 0.5 - h + 28);
  ctx.moveTo(sx + pw * 0.5, sy + ph * 0.5 - 8);
  ctx.lineTo(sx + pw * 0.5, sy + ph * 0.5 - h + 28);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(255, 224, 175, 0.10)';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(sx + pw * 0.5 + 1.4, sy + ph * 0.5 - 8);
  ctx.lineTo(sx + pw * 0.5 + 1.4, sy + ph * 0.5 - h + 28);
  ctx.stroke();

  // Horizontal masonry bands & cracks
  drawBranchingCrack(ctx, sx - 8, sy - 56 + (rand() - 0.5) * 16, rand, 3, 6);
  drawBranchingCrack(ctx, sx + 9, sy - 38 + (rand() - 0.5) * 16, rand, 2, 6);

  // Ornate brass gothic rings
  [20, h - 18].forEach((off) => {
    ctx.strokeStyle = '#0d0906';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(sx - pw, sy - h + off);
    ctx.lineTo(sx, sy + ph - h + off);
    ctx.lineTo(sx + pw, sy - h + off);
    ctx.stroke();

    ctx.strokeStyle = '#c4964a';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(sx - pw, sy - h + off);
    ctx.lineTo(sx, sy + ph - h + off);
    ctx.lineTo(sx + pw, sy - h + off);
    ctx.stroke();
  });

  // Shaft outlines
  ctx.strokeStyle = '#0a0807';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(sx - pw, sy - h);
  ctx.lineTo(sx - pw, sy);
  ctx.lineTo(sx, sy + ph);
  ctx.lineTo(sx + pw, sy);
  ctx.lineTo(sx + pw, sy - h);
  ctx.stroke();

  // Capital crown
  ctx.fillStyle = '#40352b';
  drawDiamondPath(ctx, sx, sy - h, pw + 9, ph + 5);
  ctx.fill();
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(sx - pw - 6, sy - h);
  ctx.lineTo(sx, sy - h - ph - 3);
  ctx.lineTo(sx + pw + 6, sy - h);
  ctx.strokeStyle = 'rgba(235, 198, 128, 0.25)';
  ctx.lineWidth = 1.1;
  ctx.stroke();

  return canvas;
}

function getBakedTiles(): BakedTiles {
  if (!cachedTiles) {
    cachedTiles = {
      floor: Array.from({ length: FLOOR_VARIANTS }, (_, i) => bakeFloorTile(i, false)),
      ornate: Array.from({ length: FLOOR_VARIANTS }, (_, i) => bakeFloorTile(i, true)),
      wall: Array.from({ length: WALL_VARIANTS }, (_, i) => bakeWallTile(i)),
      pillar: Array.from({ length: PILLAR_VARIANTS }, (_, i) => bakePillarTile(i)),
    };
  }
  return cachedTiles;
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
  const tiles = getBakedTiles();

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

      // Wall-base Ambient Occlusion shadows when bordering north/west walls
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
        renderBloodAltarSigil(ctx, s.x, s.y, time);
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
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  // Warm elliptical torchlight pools projected directly across dungeon stone floor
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
    g.addColorStop(0, 'rgba(255, 168, 62, 0.34)');
    g.addColorStop(0.28, 'rgba(255, 114, 24, 0.18)');
    g.addColorStop(0.62, 'rgba(186, 62, 10, 0.075)');
    g.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Player lantern warm glow on stone floor
  const ps = worldToScreen(playerWx, playerWy, camWx, camWy, viewW, viewH, 0);
  ctx.save();
  ctx.translate(ps.x, ps.y);
  ctx.scale(1, 0.52);
  const pg = ctx.createRadialGradient(0, 0, 10, 0, 0, 210);
  pg.addColorStop(0, 'rgba(255, 198, 128, 0.14)');
  pg.addColorStop(0.5, 'rgba(255, 132, 42, 0.06)');
  pg.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = pg;
  ctx.beginPath();
  ctx.arc(0, 0, 210, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // Dynamic light cast onto floor by active slashes
  for (const sl of slashes) {
    const k = 1 - sl.age / sl.duration;
    if (k <= 0) continue;
    const ss = worldToScreen(sl.wx, sl.wy, camWx, camWy, viewW, viewH, 0);
    const pal = CHARACTERS[sl.characterId].palette;
    ctx.save();
    ctx.translate(ss.x, ss.y);
    ctx.scale(1, 0.52);
    ctx.globalAlpha = k * 0.28;
    const sg = ctx.createRadialGradient(0, 0, 10, 0, 0, sl.radius * 95);
    sg.addColorStop(0, pal.slashPrimary);
    sg.addColorStop(0.5, pal.slashSecondary);
    sg.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = sg;
    ctx.beginPath();
    ctx.arc(0, 0, sl.radius * 95, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Dynamic light cast onto stone by AoE magic circles
  for (const aoe of aoes) {
    const k = Math.min(1, aoe.age * 8) * (1 - aoe.age / aoe.duration);
    if (k <= 0) continue;
    const as = worldToScreen(aoe.wx, aoe.wy, camWx, camWy, viewW, viewH, 0);
    ctx.save();
    ctx.translate(as.x, as.y);
    ctx.scale(1, 0.52);
    ctx.globalAlpha = k * 0.4;
    const ag = ctx.createRadialGradient(0, 0, 12, 0, 0, aoe.radius * 125);
    ag.addColorStop(0, aoe.characterId === 'aoi' ? 'rgba(255, 162, 42, 0.85)' : 'rgba(100, 232, 248, 0.85)');
    ag.addColorStop(0.55, aoe.characterId === 'aoi' ? 'rgba(255, 92, 16, 0.35)' : 'rgba(255, 132, 24, 0.32)');
    ag.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = ag;
    ctx.beginPath();
    ctx.arc(0, 0, aoe.radius * 125, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function renderBloodAltarSigil(ctx: CanvasRenderingContext2D, sx: number, sy: number, time: number): void {
  const pulse = 0.72 + Math.sin(time * 2.8) * 0.22;
  ctx.save();
  ctx.translate(sx, sy);
  ctx.scale(1, 0.5);

  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 10, 0, 0, 88);
  glow.addColorStop(0, `rgba(225, 58, 28, ${0.32 * pulse})`);
  glow.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, 88, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(225, 48, 36, ${0.8 * pulse})`;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(0, 0, 74, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(255, 138, 32, ${0.72 * pulse})`;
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
  ctx.strokeStyle = `rgba(255, 90, 42, ${0.55 * pulse})`;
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
  ty = 0
): void {
  const tiles = getBakedTiles();
  const isFront =
    tileDepth > playerDepth + 0.15 &&
    Math.abs(sx - playerSx) < 84 &&
    sy - playerSy > -15 &&
    sy - playerSy < 126;

  ctx.save();
  if (isFront) {
    ctx.globalAlpha = 0.30;
  }

  if (kind === 'pillar') {
    // Diagonal soft cast shadow across stone floor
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

export function drawTorchBrazier(
  ctx: CanvasRenderingContext2D,
  sx: number,
  sy: number,
  time: number,
  phase: number
): void {
  const f = Math.sin(time * 9.5 + phase) * 0.16 + Math.cos(time * 17 + phase * 1.7) * 0.09;
  const sway = Math.sin(time * 11 + phase) * 4;

  // Soft cast ground shadow + warm under-brazier rim glow
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(sx - 3, sy + 4, 20, 9.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // Wrought-iron tripod legs
  ctx.strokeStyle = '#0d0907';
  ctx.lineWidth = 5.4;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 4);
  ctx.lineTo(sx, sy - 25);
  ctx.lineTo(sx + 10, sy + 4);
  ctx.moveTo(sx, sy + 5);
  ctx.lineTo(sx, sy - 22);
  ctx.stroke();

  ctx.strokeStyle = '#6c563d';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(sx - 10, sy + 4);
  ctx.lineTo(sx, sy - 25);
  ctx.lineTo(sx + 10, sy + 4);
  ctx.stroke();

  // Brass reinforcement collar
  ctx.fillStyle = '#b98b44';
  ctx.fillRect(sx - 6, sy - 16, 12, 3);

  // Iron fire bowl + glowing ember coal bed
  ctx.fillStyle = '#261e18';
  ctx.strokeStyle = '#0b0806';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(sx - 14, sy - 24);
  ctx.quadraticCurveTo(sx, sy - 12, sx + 14, sy - 24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#ff5a00';
  ctx.beginPath();
  ctx.ellipse(sx, sy - 24.5, 11, 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // Multi-layer additive glowing flame
  const h = 28 + f * 32;
  ctx.save();
  ctx.translate(sx, sy - 24);
  ctx.globalCompositeOperation = 'lighter';

  // Wide atmospheric orange halo
  const halo = ctx.createRadialGradient(sway * 0.3, -h * 0.5, 3, sway * 0.3, -h * 0.5, 42 + f * 16);
  halo.addColorStop(0, 'rgba(255, 168, 52, 0.52)');
  halo.addColorStop(0.45, 'rgba(255, 88, 12, 0.22)');
  halo.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = halo;
  ctx.beginPath();
  ctx.arc(sway * 0.3, -h * 0.5, 42 + f * 16, 0, Math.PI * 2);
  ctx.fill();

  // Outer tangerine flame tongue
  ctx.fillStyle = '#ff6a00';
  ctx.beginPath();
  ctx.moveTo(-10, 0);
  ctx.quadraticCurveTo(-11, -h * 0.58, sway, -h);
  ctx.quadraticCurveTo(11, -h * 0.58, 10, 0);
  ctx.closePath();
  ctx.fill();

  // Mid amber tongue
  ctx.fillStyle = '#ffb82e';
  ctx.beginPath();
  ctx.moveTo(-6, 0);
  ctx.quadraticCurveTo(-7, -h * 0.42, sway * 0.7, -h * 0.72);
  ctx.quadraticCurveTo(7, -h * 0.42, 6, 0);
  ctx.closePath();
  ctx.fill();

  // Hot white-gold core
  ctx.fillStyle = '#fff3b8';
  ctx.beginPath();
  ctx.ellipse(0, -5, 4.2, 6.5, 0, 0, Math.PI * 2);
  ctx.fill();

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
  // Subtle warm atmospheric haze embracing characters & pillars
  ctx.save();
  ctx.globalCompositeOperation = 'screen';

  const ps = worldToScreen(playerWx, playerWy, camWx, camWy, viewW, viewH, 32);
  const pg = ctx.createRadialGradient(ps.x, ps.y, 12, ps.x, ps.y, 310);
  pg.addColorStop(0, 'rgba(255, 192, 118, 0.14)');
  pg.addColorStop(0.55, 'rgba(255, 128, 36, 0.05)');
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
    tg.addColorStop(0, 'rgba(255, 152, 46, 0.22)');
    tg.addColorStop(0.45, 'rgba(222, 92, 16, 0.085)');
    tg.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = tg;
    ctx.beginPath();
    ctx.arc(ts.x, ts.y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // Warm gothic edge vignette
  const vig = ctx.createRadialGradient(
    viewW * 0.5,
    viewH * 0.44,
    Math.min(viewW, viewH) * 0.28,
    viewW * 0.5,
    viewH * 0.44,
    Math.max(viewW, viewH) * 0.72
  );
  vig.addColorStop(0, 'rgba(8, 6, 5, 0)');
  vig.addColorStop(1, 'rgba(6, 5, 4, 0.72)');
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

    // Additive Diablo light beams for rare/unique items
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
    } else if (d.kind === 'potion_hp' || d.kind === 'potion_mp') {
      const col = d.kind === 'potion_hp' ? '#e32b32' : '#2a7dff';
      ctx.fillStyle = col;
      ctx.strokeStyle = '#120d0a';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.arc(0, 0, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#c8b698';
      ctx.fillRect(-2.5, -10, 5, 4);
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-2.5, -2, 2, 0, Math.PI * 2);
      ctx.fill();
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
    } else if (d.kind === 'potion_hp') {
      color = '#ff6b6b';
      borderColor = 'rgba(227, 43, 50, 0.6)';
    } else if (d.kind === 'potion_mp') {
      color = '#6ba8ff';
      borderColor = 'rgba(42, 125, 255, 0.6)';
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
      if (overlapX && overlapY) {
        cur.y = prev.y - cur.h - 5;
      }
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
  isCompactMobile = false
): void {
  const size = isCompactMobile ? 112 : 148;
  const pad = isCompactMobile ? 10 : 16;
  const ox = viewW - size - pad;
  const oy = isCompactMobile ? 64 : 62;
  const scale = size / map.width;

  ctx.save();
  ctx.fillStyle = 'rgba(10, 9, 8, 0.84)';
  ctx.strokeStyle = '#9c7838';
  ctx.lineWidth = 2;
  ctx.fillRect(ox, oy, size, size);
  ctx.strokeRect(ox, oy, size, size);

  for (let y = 0; y < map.height; y++) {
    for (let x = 0; x < map.width; x++) {
      const t = map.tiles[y][x];
      if (t === 'void') continue;
      if (!map.explored[y][x]) continue;
      if (t === 'wall' || t === 'pillar') {
        ctx.fillStyle = '#4e4234';
      } else if (t === 'blood_altar') {
        ctx.fillStyle = '#a6262a';
      } else if (t === 'floor_ornate') {
        ctx.fillStyle = '#2d261e';
      } else {
        ctx.fillStyle = '#221c16';
      }
      ctx.fillRect(ox + x * scale, oy + y * scale, scale + 0.5, scale + 0.5);
    }
  }

  for (const d of drops) {
    if (d.kind === 'item' && d.item && (d.item.rarity === 'unique' || d.item.rarity === 'rare')) {
      ctx.fillStyle = RARITY_COLOR[d.item.rarity];
      ctx.beginPath();
      ctx.arc(ox + d.wx * scale, oy + d.wy * scale, 2.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  for (const m of monsters) {
    if (m.dead) continue;
    const tx = Math.floor(m.wx);
    const ty = Math.floor(m.wy);
    if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) continue;
    if (!map.explored[ty][tx] && !m.isBoss) continue;
    ctx.fillStyle = m.isBoss ? '#ff6a00' : m.isElite ? '#f5d442' : '#d43336';
    ctx.beginPath();
    ctx.arc(ox + m.wx * scale, oy + m.wy * scale, m.isBoss ? 4 : m.isElite ? 3 : 2, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#5a9cff';
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.arc(ox + playerWx * scale, oy + playerWy * scale, 3.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.font = '600 10px "Cinzel", serif';
  ctx.fillStyle = '#e3be78';
  ctx.textAlign = 'left';
  ctx.fillText('AUTOMAP', ox + 6, oy + size - 6);
  ctx.restore();
}

export function getIsoDepth(wx: number, wy: number): number {
  return worldToIso(wx, wy).y;
}
