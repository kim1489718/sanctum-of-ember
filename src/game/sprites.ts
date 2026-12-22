export type SpriteKey =
  | 'aoi'
  | 'edel'
  | 'scarlet'
  | 'sylvia'
  | 'skeleton_warrior'
  | 'skeleton_mage'
  | 'hell_demon'
  | 'boss_belial';

export interface SpriteAsset {
  key: SpriteKey;
  img: HTMLImageElement;
  loaded: boolean;
  whiteMask: HTMLCanvasElement | null;
  tintMasks: Map<string, HTMLCanvasElement>;
}

const ALL_KEYS: SpriteKey[] = [
  'aoi',
  'edel',
  'scarlet',
  'sylvia',
  'skeleton_warrior',
  'skeleton_mage',
  'hell_demon',
  'boss_belial',
];

const cache = new Map<SpriteKey, SpriteAsset>();
let started = false;

function buildSilhouetteMask(img: HTMLImageElement, color: string): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = img.naturalWidth || img.width || 256;
  c.height = img.naturalHeight || img.height || 256;
  const ctx = c.getContext('2d')!;
  ctx.drawImage(img, 0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-in';
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.globalCompositeOperation = 'source-over';
  return c;
}

export function preloadSprites(): void {
  if (started) return;
  started = true;
  for (const key of ALL_KEYS) {
    const img = new Image();
    const asset: SpriteAsset = {
      key,
      img,
      loaded: false,
      whiteMask: null,
      tintMasks: new Map(),
    };
    cache.set(key, asset);
    img.onload = () => {
      asset.loaded = true;
      asset.whiteMask = buildSilhouetteMask(img, '#ffffff');
    };
    img.src = `assets/sprites/${key}.png`;
  }
}

export function getSprite(key: SpriteKey): SpriteAsset | null {
  if (!started) preloadSprites();
  return cache.get(key) ?? null;
}

export function getTintMask(key: SpriteKey, color: string): HTMLCanvasElement | null {
  const asset = getSprite(key);
  if (!asset || !asset.loaded) return null;
  const existing = asset.tintMasks.get(color);
  if (existing) return existing;
  const built = buildSilhouetteMask(asset.img, color);
  asset.tintMasks.set(color, built);
  return built;
}
