import type { Afterimage, CharacterId, Rarity } from '../types/game';
import { CHARACTERS } from './characters';
import { worldToScreen } from './iso';
import { RARITY_COLOR } from './loot';
import { getSprite, getTintMask, getWalkTintMask, WALK_FRAMES } from './sprites';

export interface CharacterRenderParams {
  characterId: CharacterId;
  sx: number;
  sy: number;
  facing: number;
  isMoving: boolean;
  moveTime: number;
  walkTime?: number;
  attackSwing: number; // 0 = idle, 1..0 = active 2-phase attack animation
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
  walkFrame: number; // -1 = idle sprite, 0..3 = walk sheet frame
  attackProg: number; // 0..1
  weaponPhase: 'idle' | 'windup' | 'strike' | 'recover';
  weaponDraw: number; // 0..1 pull-back/draw intensity
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  const n = parseInt(clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function computeHeroinePose(
  p: Pick<CharacterRenderParams, 'facing' | 'isMoving' | 'moveTime' | 'walkTime' | 'attackSwing' | 'comboStep'> & {
    characterId?: CharacterId;
  }
): CharacterPose {
  const isoDx = Math.cos(p.facing) - Math.sin(p.facing);
  const dirX = isoDx < -0.06 ? -1 : 1;

  const motion = p.characterId ? CHARACTERS[p.characterId].attackMotion : 'sword';
  const cyclePos = p.walkTime ?? p.moveTime * 8.0;
  const walkFrame = p.isMoving ? ((Math.floor(cyclePos) % WALK_FRAMES) + WALK_FRAMES) % WALK_FRAMES : -1;

  // Zero roly-poly wobble or squash/stretch during walk — upright with subtle 1-2px step cadence
  let hopY = p.isMoving ? Math.abs(Math.sin(cyclePos * Math.PI * 0.5)) * 1.6 : 0;
  let scaleX = 1;
  let scaleY = p.isMoving ? 1 : 1 + Math.sin(p.moveTime * 2.6) * 0.012;
  let leanAngle = 0;
  let lungeX = 0;

  let attackProg = 0;
  let weaponPhase: CharacterPose['weaponPhase'] = 'idle';
  let weaponDraw = 0;

  if (p.attackSwing > 0) {
    attackProg = Math.max(0, Math.min(1, 1 - p.attackSwing));
    scaleX = 1;
    scaleY = 1;
    hopY = p.isMoving ? hopY : 0;

    if (motion === 'sword') {
      if (attackProg < 0.28) {
        const k = attackProg / 0.28;
        weaponPhase = 'windup';
        weaponDraw = k;
        lungeX = -8 * k;
        leanAngle = -0.055 * k;
      } else if (attackProg < 0.76) {
        const k = (attackProg - 0.28) / 0.48;
        const ease = 1 - Math.pow(1 - k, 2.2);
        weaponPhase = 'strike';
        weaponDraw = 1 - k * 0.6;
        lungeX = -8 + 20 * ease;
        leanAngle = p.comboStep % 2 === 0 ? -0.05 + 0.12 * ease : 0.05 - 0.11 * ease;
      } else {
        const k = (attackProg - 0.76) / 0.24;
        weaponPhase = 'recover';
        weaponDraw = (1 - k) * 0.4;
        lungeX = 12 * (1 - k);
        leanAngle = 0.06 * (1 - k);
      }
    } else if (motion === 'spear') {
      if (attackProg < 0.26) {
        const k = attackProg / 0.26;
        weaponPhase = 'windup';
        weaponDraw = k;
        lungeX = -10 * k;
        leanAngle = -0.05 * k;
      } else if (attackProg < 0.76) {
        const k = (attackProg - 0.26) / 0.5;
        const snap = 1 - Math.pow(1 - k, 2.8);
        weaponPhase = 'strike';
        weaponDraw = snap;
        lungeX = -10 + 26 * snap;
        leanAngle = -0.04 + 0.11 * snap;
      } else {
        const k = (attackProg - 0.76) / 0.24;
        weaponPhase = 'recover';
        weaponDraw = 1 - k;
        lungeX = 16 * (1 - k);
        leanAngle = 0.05 * (1 - k);
      }
    } else {
      // Bow draw-and-release
      if (attackProg < 0.42) {
        const k = attackProg / 0.42;
        weaponPhase = 'windup';
        weaponDraw = k;
        lungeX = -5 * k;
        leanAngle = -0.04 * k;
      } else if (attackProg < 0.78) {
        const k = (attackProg - 0.42) / 0.36;
        weaponPhase = 'strike';
        weaponDraw = Math.max(0, 1 - k * 3.2);
        lungeX = -7 + 5 * k;
        leanAngle = -0.045 + 0.03 * k;
      } else {
        const k = (attackProg - 0.78) / 0.22;
        weaponPhase = 'recover';
        weaponDraw = 0;
        lungeX = -2 * (1 - k);
        leanAngle = -0.015 * (1 - k);
      }
    }
  }

  leanAngle = Math.max(-0.07, Math.min(0.07, leanAngle));

  return {
    dirX,
    hopY,
    scaleX,
    scaleY,
    tilt: leanAngle,
    lungeX,
    drawSize: 112,
    walkFrame,
    attackProg,
    weaponPhase,
    weaponDraw,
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

    const useWalk = ghost.walkFrame !== undefined && ghost.walkFrame >= 0;
    const walkMask = useWalk ? getWalkTintMask(ghost.spriteKey, ghost.color) : null;
    const mask = walkMask ?? getTintMask(ghost.spriteKey, ghost.color);
    if (!mask) continue;

    const s = worldToScreen(ghost.wx, ghost.wy, camWx, camWy, viewW, viewH);
    const alpha = Math.pow(1 - t, 1.45) * 0.46;
    const footAnchorY = ghost.drawSize * 0.93;

    ctx.save();
    ctx.translate(s.x, s.y - ghost.hopY);
    ctx.rotate(ghost.tilt * ghost.dirX);
    ctx.scale(ghost.dirX * ghost.scaleX, ghost.scaleY);
    ctx.globalAlpha = alpha;

    if (walkMask && ghost.walkFrame !== undefined && ghost.walkFrame >= 0) {
      const fw = walkMask.width / WALK_FRAMES;
      const fh = walkMask.height;
      ctx.drawImage(
        walkMask,
        ghost.walkFrame * fw,
        0,
        fw,
        fh,
        -ghost.drawSize / 2,
        -footAnchorY,
        ghost.drawSize,
        ghost.drawSize
      );
    } else {
      ctx.drawImage(mask, -ghost.drawSize / 2, -footAnchorY, ghost.drawSize, ghost.drawSize);
    }
    ctx.restore();
  }
  ctx.restore();
}

function drawArticulatedWeaponOverlay(
  ctx: CanvasRenderingContext2D,
  motion: 'sword' | 'spear' | 'bow',
  pose: CharacterPose,
  primary: string,
  secondary: string,
  spark: string,
  weaponRarity: Rarity,
  comboStep: number
): void {
  const bladeCol = weaponRarity === 'normal' ? primary : RARITY_COLOR[weaponRarity];

  if (motion === 'sword') {
    if (pose.weaponPhase === 'idle') return;
    ctx.save();
    ctx.translate(10, -40);
    if (pose.weaponPhase === 'windup') {
      const k = pose.weaponDraw;
      ctx.rotate(-2.1 - k * 0.65);
      ctx.fillStyle = '#382a1e';
      ctx.fillRect(-3, -6, 6, 12);
      ctx.fillStyle = '#e3be78';
      ctx.fillRect(-10, -8, 20, 4);
      const bg = ctx.createLinearGradient(0, -8, 0, -56);
      bg.addColorStop(0, bladeCol);
      bg.addColorStop(1, '#ffffff');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.moveTo(-3.5, -8);
      ctx.lineTo(3.5, -8);
      ctx.lineTo(1.5, -52);
      ctx.lineTo(0, -58);
      ctx.lineTo(-1.5, -52);
      ctx.closePath();
      ctx.fill();
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(0, -54, 4 + k * 5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const swingFactor = pose.weaponPhase === 'strike' ? 1 : pose.weaponDraw;
      const t = (pose.attackProg - 0.28) / 0.72;
      const dir = comboStep % 2 === 0 ? 1 : -1;
      const sweepStart = dir === 1 ? -1.9 + t * 1.1 : 1.15 - t * 1.1;
      const sweepEnd = sweepStart + dir * 1.85;

      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0, Math.sin(Math.min(1, t) * Math.PI) * 0.94 * swingFactor + 0.15);

      ctx.strokeStyle = bladeCol;
      ctx.lineWidth = 20 * swingFactor + 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 46, sweepStart, sweepEnd, dir !== 1);
      ctx.stroke();

      ctx.strokeStyle = secondary;
      ctx.lineWidth = 10 * swingFactor + 2;
      ctx.beginPath();
      ctx.arc(0, 0, 43, sweepStart, sweepEnd, dir !== 1);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 5 * swingFactor + 1.5;
      ctx.beginPath();
      ctx.arc(0, 0, 51, sweepStart, sweepEnd, dir !== 1);
      ctx.stroke();

      const tipX = Math.cos(sweepEnd) * 51;
      const tipY = Math.sin(sweepEnd) * 51;
      drawMiniStar(ctx, tipX, tipY, 12);
    }
    ctx.restore();
    return;
  }

  if (motion === 'spear') {
    if (pose.weaponPhase === 'idle') return;
    ctx.save();
    ctx.translate(10, -34);
    const offset =
      pose.weaponPhase === 'windup'
        ? -22 * pose.weaponDraw
        : pose.weaponPhase === 'strike'
          ? -14 + 54 * pose.weaponDraw
          : 38 * pose.weaponDraw;
    ctx.rotate(-0.14);

    ctx.strokeStyle = '#2b241f';
    ctx.lineWidth = 4.6;
    ctx.beginPath();
    ctx.moveTo(offset - 36, 0);
    ctx.lineTo(offset + 28, 0);
    ctx.stroke();

    ctx.strokeStyle = '#e3be78';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(offset - 34, 0);
    ctx.lineTo(offset + 26, 0);
    ctx.stroke();

    ctx.fillStyle = '#e3be78';
    ctx.beginPath();
    ctx.moveTo(offset + 24, -14);
    ctx.lineTo(offset + 31, -4);
    ctx.lineTo(offset + 44, 0);
    ctx.lineTo(offset + 31, 4);
    ctx.lineTo(offset + 24, 14);
    ctx.lineTo(offset + 22, 4);
    ctx.lineTo(offset + 15, 0);
    ctx.lineTo(offset + 22, -4);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = bladeCol;
    ctx.beginPath();
    ctx.moveTo(offset + 27, -6);
    ctx.lineTo(offset + 54, 0);
    ctx.lineTo(offset + 27, 6);
    ctx.closePath();
    ctx.fill();

    if (pose.weaponPhase === 'strike') {
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = Math.max(0.2, 0.92 * pose.weaponDraw);
      const cone = ctx.createLinearGradient(offset + 8, 0, offset + 76, 0);
      cone.addColorStop(0, 'rgba(224, 40, 40, 0)');
      cone.addColorStop(0.65, primary);
      cone.addColorStop(1, '#ffffff');
      ctx.fillStyle = cone;
      ctx.beginPath();
      ctx.moveTo(offset + 12, -16);
      ctx.lineTo(offset + 76, 0);
      ctx.lineTo(offset + 12, 16);
      ctx.closePath();
      ctx.fill();

      drawMiniStar(ctx, offset + 58, 0, 14);
    } else if (pose.weaponPhase === 'windup') {
      ctx.globalCompositeOperation = 'lighter';
      drawMiniStar(ctx, offset + 52, 0, 6 + pose.weaponDraw * 7);
    }
    ctx.restore();
    return;
  }

  // Bow: visibly pulls back glowing cyan V-bowstring and energy arrow, then snaps release
  if (pose.weaponPhase !== 'idle') {
    ctx.save();
    ctx.translate(18, -37);
    const drawPx = pose.weaponPhase === 'windup' ? pose.weaponDraw * 17 : pose.weaponPhase === 'strike' ? pose.weaponDraw * 17 : 0;

    ctx.strokeStyle = '#141a21';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-2, -30);
    ctx.quadraticCurveTo(15, -14, 14, 0);
    ctx.quadraticCurveTo(15, 14, -2, 30);
    ctx.stroke();

    ctx.strokeStyle = spark;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-1, -28);
    ctx.quadraticCurveTo(13, -12, 12, 0);
    ctx.quadraticCurveTo(13, 12, -1, 28);
    ctx.stroke();

    const vib = pose.weaponPhase === 'strike' ? Math.sin(pose.attackProg * 140) * 3.5 : 0;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = primary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(-2, -29);
    ctx.lineTo(-2 - drawPx + vib, 0);
    ctx.lineTo(-2, 29);
    ctx.stroke();

    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.3;
    ctx.stroke();

    if (pose.weaponPhase === 'windup') {
      const arrowLen = 24 + drawPx * 1.4;
      const tailX = -2 - drawPx;
      ctx.strokeStyle = primary;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(tailX, 0);
      ctx.lineTo(tailX + arrowLen, 0);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(tailX + arrowLen + 8, 0);
      ctx.lineTo(tailX + arrowLen - 3, -5);
      ctx.lineTo(tailX + arrowLen - 3, 5);
      ctx.closePath();
      ctx.fill();

      drawMiniStar(ctx, tailX + arrowLen + 4, 0, 5 + pose.weaponDraw * 8);
    } else if (pose.weaponPhase === 'strike') {
      const rel = Math.max(0, 1 - (pose.attackProg - 0.42) / 0.34);
      ctx.globalAlpha = rel;
      ctx.strokeStyle = spark;
      ctx.lineWidth = 3 * rel;
      ctx.beginPath();
      ctx.ellipse(16, 0, 6 + (1 - rel) * 14, 14 + (1 - rel) * 18, 0, 0, Math.PI * 2);
      ctx.stroke();
      drawMiniStar(ctx, 18, 0, 15 * rel);
    }
    ctx.restore();
    ctx.restore();
  }
}

function drawMiniStar(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + r * 0.24, y - r * 0.24);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + r * 0.24, y + r * 0.24);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - r * 0.24, y + r * 0.24);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - r * 0.24, y - r * 0.24);
  ctx.closePath();
  ctx.fill();
}

export function drawHeroineSprite(ctx: CanvasRenderingContext2D, p: CharacterRenderParams): void {
  const cfg = CHARACTERS[p.characterId];
  const pal = cfg.palette;
  const pose = computeHeroinePose(p);
  const asset = getSprite(p.characterId);

  ctx.save();
  ctx.translate(p.sx, p.sy);

  // Crisp grounded contact shadow (no drastic shrink/grow wobble)
  const shadowScale = Math.max(0.95, 1 - pose.hopY * 0.02);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
  ctx.beginPath();
  ctx.ellipse(pose.lungeX * pose.dirX * 0.4, 2, 28 * shadowScale, 12.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
  ctx.beginPath();
  ctx.ellipse(pose.lungeX * pose.dirX * 0.4, 2, 37 * shadowScale, 16 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Character accent ring under feet for instant readability across all 4 heroines
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const ringGrad = ctx.createRadialGradient(0, 2, 8, 0, 2, 34);
  ringGrad.addColorStop(0, hexToRgba(pal.slashPrimary, 0.14));
  ringGrad.addColorStop(0.75, hexToRgba(pal.slashPrimary, 0.26));
  ringGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.scale(1, 0.48);
  ctx.fillStyle = ringGrad;
  ctx.beginPath();
  ctx.arc(0, 4, 34, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.strokeStyle = hexToRgba(pal.slashPrimary, 0.68);
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.ellipse(0, 2, 26, 12, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Transform anchored cleanly at bottom-center of feet (y = 0)
  ctx.save();
  ctx.translate(pose.lungeX * pose.dirX, -pose.hopY);
  if (p.dashAlpha > 0) {
    ctx.globalAlpha = 0.88;
  }
  if (pose.tilt !== 0) {
    ctx.rotate(pose.tilt * pose.dirX);
  }
  ctx.scale(pose.dirX * pose.scaleX, pose.scaleY);

  const size = pose.drawSize;
  const footAnchorY = size * 0.93;

  if (pose.walkFrame >= 0 && asset && asset.walkLoaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const fw = asset.walkImg.naturalWidth / WALK_FRAMES;
    const fh = asset.walkImg.naturalHeight;
    ctx.drawImage(asset.walkImg, pose.walkFrame * fw, 0, fw, fh, -size / 2, -footAnchorY, size, size);

    if (p.hitFlash > 0 && asset.walkWhiteMask) {
      ctx.globalAlpha = Math.min(0.95, p.hitFlash * 4.5);
      ctx.drawImage(asset.walkWhiteMask, pose.walkFrame * fw, 0, fw, fh, -size / 2, -footAnchorY, size, size);
      ctx.globalAlpha = 1;
    }
  } else if (asset && asset.loaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.img, -size / 2, -footAnchorY, size, size);

    if (p.hitFlash > 0 && asset.whiteMask) {
      ctx.globalAlpha = Math.min(0.95, p.hitFlash * 4.5);
      ctx.drawImage(asset.whiteMask, -size / 2, -footAnchorY, size, size);
      ctx.globalAlpha = 1;
    }
  } else {
    ctx.fillStyle = pal.coatMain;
    ctx.beginPath();
    ctx.ellipse(0, -40, 18, 34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Weapon windup / slash / spear thrust / glowing bowstring draw overlay
  drawArticulatedWeaponOverlay(
    ctx,
    cfg.attackMotion,
    pose,
    pal.slashPrimary,
    pal.slashSecondary,
    pal.slashSpark,
    p.weaponRarity,
    p.comboStep
  );

  ctx.restore();
  ctx.restore();
}
