import type { DungeonMap } from '../types/game';

export const TILE_W = 96;
export const TILE_H = 48;
export const HALF_W = TILE_W / 2;
export const HALF_H = TILE_H / 2;

export function worldToIso(wx: number, wy: number): { x: number; y: number } {
  return {
    x: (wx - wy) * HALF_W,
    y: (wx + wy) * HALF_H,
  };
}

export function isoToWorld(ix: number, iy: number): { wx: number; wy: number } {
  return {
    wx: (ix / HALF_W + iy / HALF_H) * 0.5,
    wy: (iy / HALF_H - ix / HALF_W) * 0.5,
  };
}

export function worldToScreen(
  wx: number,
  wy: number,
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number,
  z = 0
): { x: number; y: number } {
  const p = worldToIso(wx, wy);
  const c = worldToIso(camWx, camWy);
  return {
    x: viewW * 0.5 + (p.x - c.x),
    y: viewH * 0.44 + (p.y - c.y) - z,
  };
}

export function screenToWorld(
  sx: number,
  sy: number,
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): { wx: number; wy: number } {
  const c = worldToIso(camWx, camWy);
  const ix = sx - viewW * 0.5 + c.x;
  const iy = sy - viewH * 0.44 + c.y;
  return isoToWorld(ix, iy);
}

export function isTileWalkable(map: DungeonMap, tx: number, ty: number): boolean {
  if (tx < 0 || ty < 0 || tx >= map.width || ty >= map.height) {
    return false;
  }
  const t = map.tiles[ty][tx];
  return t === 'floor' || t === 'floor_ornate' || t === 'blood_altar';
}

export function canStandAt(map: DungeonMap, wx: number, wy: number, radius: number): boolean {
  const samples = [
    [wx - radius, wy - radius],
    [wx + radius, wy - radius],
    [wx - radius, wy + radius],
    [wx + radius, wy + radius],
    [wx, wy],
  ];
  for (const [sx, sy] of samples) {
    if (!isTileWalkable(map, Math.floor(sx), Math.floor(sy))) {
      return false;
    }
  }
  return true;
}

export function moveWithSlide(
  map: DungeonMap,
  wx: number,
  wy: number,
  dx: number,
  dy: number,
  radius: number
): { wx: number; wy: number; blocked: boolean } {
  let nx = wx;
  let ny = wy;
  let blocked = false;

  if (canStandAt(map, wx + dx, wy, radius)) {
    nx = wx + dx;
  } else {
    blocked = true;
  }

  if (canStandAt(map, nx, wy + dy, radius)) {
    ny = wy + dy;
  } else {
    blocked = true;
  }

  return { wx: nx, wy: ny, blocked };
}

export function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

export function dist2D(ax: number, ay: number, bx: number, by: number): number {
  return Math.hypot(bx - ax, by - ay);
}

export function angleDiff(a: number, b: number): number {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return d;
}
