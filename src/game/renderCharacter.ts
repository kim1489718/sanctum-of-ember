import type { Afterimage, CharacterId, Rarity } from '../types/game';
import { CHARACTERS } from './characters';
import { worldToScreen } from './iso';
import { RARITY_COLOR } from './loot';
import { getSprite, getTintMask } from './sprites';

export interface CharacterRenderParams {
  characterId: CharacterId;
  sx: number;
  sy: number;
  facing: number;
  isMoving: boolean;
  moveTime: number;
  attackSwing: number; // 0 = idle, 0..1 = active swing
  comboStep: number;
  hitFlash: number;
  weaponRarity: Rarity;
  dashAlpha: number;
}

export interface CharacterPose {
  dirX: number;
  hopY: number;
  scaleX: number;
  scaleY: number;
  tilt: number;
  lungeX: number;
  drawSize: number;
}

export function computeHeroinePose(p: Pick<CharacterRenderParams, 'facing' | 'isMoving' | 'moveTime' | 'attackSwing' | 'comboStep'>): CharacterPose {
  const isoDx = Math.cos(p.facing) - Math.sin(p.facing);
  const dirX = isoDx < -0.06 ? -1 : 1;

  const walkPhase = p.moveTime * 15;
  const sinW = Math.sin(walkPhase);
  const cosW = Math.cos(walkPhase);

  const hopY = p.isMoving ? Math.abs(sinW) * 9.5 : 0;
  let stretchY = p.isMoving
    ? 1 + Math.abs(sinW) * 0.085 - Math.pow(Math.abs(cosW), 4) * 0.065
    : 1 + Math.sin(p.moveTime * 3.1) * 0.022;
  let leanAngle = p.isMoving
    ? 0.1 + sinW * 0.075
    : Math.sin(p.moveTime * 2.4) * 0.016;
  let lungeX = 0;

  if (p.attackSwing > 0) {
    const s = Math.sin(p.attackSwing * Math.PI);
    lungeX = s * 11;
    stretchY += s * 0.08;
    leanAngle += p.comboStep % 2 === 0 ? 0.28 - p.attackSwing * 0.52 : -0.24 + p.attackSwing * 0.48;
  }

  const squashX = 1 / Math.sqrt(Math.max(0.7, stretchY));
  return {
    dirX,
    hopY,
    scaleX: squashX,
    scaleY: stretchY,
    tilt: leanAngle,
    lungeX,
    drawSize: 112,
  };
}

export function renderAfterimages(
  ctx: CanvasRenderingContext2D,
  afterimages: Afterimage[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  if (afterimages.length === 0) return;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const ghost of afterimages) {
    const t = ghost.age / ghost.maxAge;
    if (t >= 1) continue;
    const mask = getTintMask(ghost.spriteKey, ghost.color);
    if (!mask) continue;

    const s = worldToScreen(ghost.wx, ghost.wy, camWx, camWy, viewW, viewH);
    const alpha = Math.pow(1 - t, 1.45) * 0.46;
    const footAnchorY = ghost.drawSize * 0.93;

    ctx.save();
    ctx.translate(s.x, s.y - ghost.hopY);
    ctx.rotate(ghost.tilt * ghost.dirX);
    ctx.scale(ghost.dirX * ghost.scaleX, ghost.scaleY);
    ctx.globalAlpha = alpha;
    ctx.drawImage(mask, -ghost.drawSize / 2, -footAnchorY, ghost.drawSize, ghost.drawSize);
    ctx.restore();
  }
  ctx.restore();
}

export function drawHeroineSprite(ctx: CanvasRenderingContext2D, p: CharacterRenderParams): void {
  const cfg = CHARACTERS[p.characterId];
  const pal = cfg.palette;
  const pose = computeHeroinePose(p);
  const asset = getSprite(p.characterId);

  ctx.save();
  ctx.translate(p.sx, p.sy);

  // Soft layered contact shadow scaling inversely with hop height
  const shadowScale = Math.max(0.68, 1 - pose.hopY * 0.022);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(pose.lungeX * pose.dirX * 0.4, 2, 27 * shadowScale, 12.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.30)';
  ctx.beginPath();
  ctx.ellipse(pose.lungeX * pose.dirX * 0.4, 2, 36 * shadowScale, 16 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Warm character accent ring under feet for instant readability in dark cathedral
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ringGrad = ctx.createRadialGradient(0, 2, 8, 0, 2, 34);
  if (p.characterId === 'aoi') {
    ringGrad.addColorStop(0, 'rgba(255, 138, 28, 0.14)');
    ringGrad.addColorStop(0.75, 'rgba(245, 130, 13, 0.24)');
    ringGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  } else {
    ringGrad.addColorStop(0, 'rgba(56, 184, 204, 0.14)');
    ringGrad.addColorStop(0.75, 'rgba(56, 184, 204, 0.24)');
    ringGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  }
  ctx.scale(1, 0.48);
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(0, 4, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = p.characterId === 'aoi' ? 'rgba(255, 146, 36, 0.62)' : 'rgba(72, 205, 224, 0.62)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 2, 26, 12, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Transform anchored cleanly at character feet (y = 0)
  ctx.save();
  ctx.translate(pose.lungeX * pose.dirX, -pose.hopY);
  if (p.dashAlpha > 0) {
    ctx.globalAlpha = 0.88;
  }
  ctx.rotate(pose.tilt * pose.dirX);
  ctx.scale(pose.dirX * pose.scaleX, pose.scaleY);

  const size = pose.drawSize;
  const footAnchorY = size * 0.93;

  if (asset && asset.loaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.img, -size / 2, -footAnchorY, size, size);

    // Subtle warm rim glow on attack swing
    if (p.hitFlash > 0 && asset.whiteMask) {
      ctx.globalAlpha = Math.min(0.95, p.hitFlash * 4.5);
      ctx.drawImage(asset.whiteMask, -size / 2, -footAnchorY, size, size);
      ctx.globalAlpha = 1;
    }
  } else {
    // Graceful lightweight silhouette while PNG loads on frame 1
    ctx.fillStyle = pal.coatMain;
    ctx.beginPath();
    ctx.ellipse(0, -40, 18, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Additive weapon swing smear & gleam attached directly to character swing
  if (p.attackSwing > 0) {
    const t = 1 - p.attackSwing;
    const weaponCol = p.weaponRarity === 'normal' ? pal.slashPrimary : RARITY_COLOR[p.weaponRarity];
    const sweepStart = p.comboStep % 2 === 0 ? -1.85 + t * 1.1 : 1.1 - t * 1.1;
    const sweepEnd = sweepStart + (p.comboStep % 2 === 0 ? 1.55 : -1.55);

    ctx.save();
    ctx.translate(10, -40);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.sin(p.attackSwing * Math.PI) * 0.92;

    // Outer rarity-colored blade energy blur
    ctx.strokeStyle = weaponCol;
    ctx.lineWidth = 18 * p.attackSwing + 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, 44, sweepStart, sweepEnd, p.comboStep % 2 !== 0);
    ctx.stroke();

    // Inner incandescent white steel edge
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6 * p.attackSwing + 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 49, sweepStart, sweepEnd, p.comboStep % 2 !== 0);
    ctx.stroke();

    // Sparkling tip star flare
    const tipX = Math.cos(sweepEnd) * 49;
    const tipY = Math.sin(sweepEnd) * 49;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.moveTo(tipX, tipY - 11);
    ctx.lineTo(tipX + 3, tipY - 3);
    ctx.lineTo(tipX + 11, tipY);
    ctx.lineTo(tipX + 3, tipY + 3);
    ctx.lineTo(tipX, tipY + 11);
    ctx.lineTo(tipX - 3, tipY + 3);
    ctx.lineTo(tipX - 11, tipY);
    ctx.lineTo(tipX - 3, tipY - 3);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
  ctx.restore();
}
