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
  stride: number; // -1..+1 alternating leg phase
  walkAmp: number; // 0..1 walking blend
  breath: number; // -1..+1 idle breath
  headBobY: number;
  headTilt: number;
  torsoScaleX: number;
  torsoScaleY: number;
  capeSway: number;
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
  p: Pick<CharacterRenderParams, 'facing' | 'isMoving' | 'moveTime' | 'attackSwing' | 'comboStep'> & {
    characterId?: CharacterId;
  }
): CharacterPose {
  const isoDx = Math.cos(p.facing) - Math.sin(p.facing);
  const dirX = isoDx < -0.06 ? -1 : 1;

  const motion = p.characterId ? CHARACTERS[p.characterId].attackMotion : 'sword';
  const walkPhase = p.moveTime * 15.5;
  const stride = p.isMoving ? Math.sin(walkPhase) : 0;
  const bounce = p.isMoving ? Math.abs(stride) : 0;
  const cosW = p.isMoving ? Math.cos(walkPhase) : 0;
  const walkAmp = p.isMoving ? 1 : 0;

  const breath = Math.sin(p.moveTime * 3.0);
  const hopY = p.isMoving ? bounce * 8.5 : 0;
  let stretchY = p.isMoving
    ? 1 + bounce * 0.075 - Math.pow(Math.abs(cosW), 4) * 0.055
    : 1 + breath * 0.018;
  let leanAngle = p.isMoving
    ? 0.13 + stride * 0.055
    : Math.sin(p.moveTime * 2.1) * 0.016;
  let lungeX = 0;

  const torsoScaleX = p.isMoving ? 1 + Math.cos(walkPhase * 2) * 0.018 : 1 + breath * 0.024;
  const torsoScaleY = p.isMoving ? 1 + bounce * 0.028 : 1 + breath * 0.032;
  const headBobY = p.isMoving ? Math.sin(walkPhase - 0.45) * 2.4 - bounce * 1.4 : -breath * 2.1;
  const headTilt = p.isMoving ? stride * 0.05 : Math.sin(p.moveTime * 2.1) * 0.024;
  const capeSway = p.isMoving ? -14 - Math.sin(walkPhase - 0.8) * 9 : Math.sin(p.moveTime * 2.6) * 4.5;

  let attackProg = 0;
  let weaponPhase: CharacterPose['weaponPhase'] = 'idle';
  let weaponDraw = 0;

  if (p.attackSwing > 0) {
    attackProg = Math.max(0, Math.min(1, 1 - p.attackSwing));

    if (motion === 'sword') {
      if (attackProg < 0.28) {
        const k = attackProg / 0.28;
        weaponPhase = 'windup';
        weaponDraw = k;
        lungeX = -10 * k;
        leanAngle = -0.28 * k;
        stretchY = 1 - 0.04 * k;
      } else if (attackProg < 0.76) {
        const k = (attackProg - 0.28) / 0.48;
        const ease = 1 - Math.pow(1 - k, 2.2);
        weaponPhase = 'strike';
        weaponDraw = 1 - k * 0.6;
        lungeX = -10 + 26 * ease;
        leanAngle = p.comboStep % 2 === 0 ? -0.28 + 0.64 * ease : 0.26 - 0.56 * ease;
        stretchY = 1 + 0.08 * Math.sin(k * Math.PI);
      } else {
        const k = (attackProg - 0.76) / 0.24;
        weaponPhase = 'recover';
        weaponDraw = (1 - k) * 0.4;
        lungeX = 16 * (1 - k);
        leanAngle = 0.28 * (1 - k);
      }
    } else if (motion === 'spear') {
      if (attackProg < 0.26) {
        const k = attackProg / 0.26;
        weaponPhase = 'windup';
        weaponDraw = k;
        lungeX = -12 * k;
        leanAngle = -0.22 * k;
        stretchY = 1 - 0.05 * k;
      } else if (attackProg < 0.76) {
        const k = (attackProg - 0.26) / 0.5;
        const snap = 1 - Math.pow(1 - k, 2.8);
        weaponPhase = 'strike';
        weaponDraw = snap;
        lungeX = -12 + 32 * snap;
        leanAngle = -0.22 + 0.52 * snap;
        stretchY = 1 + 0.06 * Math.sin(k * Math.PI);
      } else {
        const k = (attackProg - 0.76) / 0.24;
        weaponPhase = 'recover';
        weaponDraw = 1 - k;
        lungeX = 20 * (1 - k);
        leanAngle = 0.24 * (1 - k);
      }
    } else {
      // Bow draw-and-release
      if (attackProg < 0.42) {
        const k = attackProg / 0.42;
        weaponPhase = 'windup';
        weaponDraw = k;
        lungeX = -6 * k;
        leanAngle = -0.16 * k;
        stretchY = 1 + 0.03 * k;
      } else if (attackProg < 0.78) {
        const k = (attackProg - 0.42) / 0.36;
        weaponPhase = 'strike';
        weaponDraw = Math.max(0, 1 - k * 3.2);
        lungeX = -9 + 6 * k;
        leanAngle = -0.22 + 0.16 * k;
        stretchY = 1 - 0.04 * (1 - k);
      } else {
        const k = (attackProg - 0.78) / 0.22;
        weaponPhase = 'recover';
        weaponDraw = 0;
        lungeX = -3 * (1 - k);
        leanAngle = -0.06 * (1 - k);
      }
    }
  }

  const squashX = 1 / Math.sqrt(Math.max(0.72, stretchY));
  return {
    dirX,
    hopY,
    scaleX: squashX,
    scaleY: stretchY,
    tilt: leanAngle,
    lungeX,
    drawSize: 112,
    stride,
    walkAmp,
    breath,
    headBobY,
    headTilt,
    torsoScaleX,
    torsoScaleY,
    capeSway,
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

function drawHeroineCapeAura(
  ctx: CanvasRenderingContext2D,
  color: string,
  accent: string,
  sway: number,
  walkAmp: number,
  stride: number
): void {
  ctx.save();
  ctx.globalAlpha = 0.5 + walkAmp * 0.16;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(-6, -54);
  ctx.quadraticCurveTo(sway * 0.72 - 14, -34, sway - 20, -10 + Math.abs(stride) * 3);
  ctx.quadraticCurveTo(sway * 0.4 - 2, -4, 4, -14);
  ctx.quadraticCurveTo(-2, -32, 6, -52);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = accent;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.65;
  ctx.beginPath();
  ctx.moveTo(-6, -53);
  ctx.quadraticCurveTo(sway * 0.72 - 14, -34, sway - 20, -10 + Math.abs(stride) * 3);
  ctx.stroke();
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
      // Visible pulled-back gleaming sword behind shoulder before slash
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

      // Tip star flare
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

    // Ornate black-and-gold cross-halberd spear shaft + head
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

    // Cross-guard wings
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

    // Crimson spearhead blade
    ctx.fillStyle = bladeCol;
    ctx.beginPath();
    ctx.moveTo(offset + 27, -6);
    ctx.lineTo(offset + 54, 0);
    ctx.lineTo(offset + 27, 6);
    ctx.closePath();
    ctx.fill();

    // Additive piercing shock cone on strike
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

    // Curved dark tactical recurve bow limbs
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

    // Glowing V-shaped cyan bowstring pulled back during draw / vibrating on snap release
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
      // Nocked crackling blue energy arrow lengthening as string pulls back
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
      // Bright muzzle snap ring & spark flash on arrow release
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

  // Soft layered contact shadow scaling inversely with hop height
  const shadowScale = Math.max(0.64, Math.min(1.06, 1 - pose.hopY * 0.026));
  const shadowAlpha = Math.max(0.32, 0.56 - pose.hopY * 0.018);
  ctx.fillStyle = `rgba(0, 0, 0, ${shadowAlpha})`;
  ctx.beginPath();
  ctx.ellipse(pose.lungeX * pose.dirX * 0.4, 2, 28 * shadowScale, 12.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(0, 0, 0, 0.26)';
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

  // Dynamic billowing cape/coat ribbon trailing behind torso & legs
  drawHeroineCapeAura(ctx, pal.coatMain, pal.coatLining, pose.capeSway, pose.walkAmp, pose.stride);

  if (asset && asset.loaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const img = asset.img;
    const iw = img.naturalWidth || img.width || 340;
    const ih = img.naturalHeight || img.height || 340;
    const hitAlpha = p.hitFlash > 0 && asset.whiteMask ? Math.min(0.95, p.hitFlash * 4.5) : 0;

    // Articulated 4-part overlapping sub-rectangle puppet rig:
    // Legs split left/right for true scissor stride, torso breathes, head bobs with phase lag
    const legCutY = 0.67;
    const torsoTopY = 0.40;
    const torsoBotY = 0.71; // overlaps leg top by 4%
    const headBotY = 0.43; // overlaps torso top by 3%

    const drawLeg = (isLeft: boolean, legStride: number) => {
      const sx = isLeft ? 0 : iw * 0.48;
      const sw = isLeft ? iw * 0.52 : iw * 0.52;
      const sy = ih * legCutY;
      const sh = ih * (1 - legCutY);

      const dx = (isLeft ? -size / 2 : -size * 0.02);
      const dy = size * legCutY - footAnchorY;
      const dw = size * 0.52;
      const dh = size * (1 - legCutY);

      const hipX = isLeft ? -size * 0.10 : size * 0.10;
      const hipY = size * 0.68 - footAnchorY;
      const swingAng = legStride * 0.25 * pose.walkAmp;
      const shiftX = legStride * 6.5 * pose.walkAmp;
      const liftY = Math.max(0, legStride) * 7.5 * pose.walkAmp;

      ctx.save();
      ctx.translate(hipX + shiftX, hipY - liftY);
      ctx.rotate(swingAng);
      ctx.drawImage(img, sx, sy, sw, sh, dx - hipX, dy - hipY, dw, dh);
      if (hitAlpha > 0 && asset.whiteMask) {
        ctx.globalAlpha = hitAlpha;
        ctx.drawImage(asset.whiteMask, sx, sy, sw, sh, dx - hipX, dy - hipY, dw, dh);
      }
      ctx.restore();
    };

    // Draw back leg first, then forward stepping leg
    if (pose.stride >= 0) {
      drawLeg(false, -pose.stride);
      drawLeg(true, pose.stride);
    } else {
      drawLeg(true, pose.stride);
      drawLeg(false, -pose.stride);
    }

    // Torso (waist-pivoted with idle chest breathing)
    const torsoSy = ih * torsoTopY;
    const torsoSh = ih * (torsoBotY - torsoTopY);
    const torsoDy = size * torsoTopY - footAnchorY;
    const torsoDh = size * (torsoBotY - torsoTopY);
    const waistY = size * 0.67 - footAnchorY;

    ctx.save();
    ctx.translate(0, waistY);
    ctx.scale(pose.torsoScaleX, pose.torsoScaleY);
    ctx.drawImage(img, 0, torsoSy, iw, torsoSh, -size / 2, torsoDy - waistY, size, torsoDh);
    if (hitAlpha > 0 && asset.whiteMask) {
      ctx.globalAlpha = hitAlpha;
      ctx.drawImage(asset.whiteMask, 0, torsoSy, iw, torsoSh, -size / 2, torsoDy - waistY, size, torsoDh);
    }
    ctx.restore();

    // Head (neck-pivoted with phase-lagged walk bob & gentle idle tilt)
    const headSh = ih * headBotY;
    const headDh = size * headBotY;
    const neckY = size * 0.42 - footAnchorY;

    ctx.save();
    ctx.translate(0, neckY + pose.headBobY);
    ctx.rotate(pose.headTilt);
    ctx.drawImage(img, 0, 0, iw, headSh, -size / 2, -footAnchorY - neckY, size, headDh);
    if (hitAlpha > 0 && asset.whiteMask) {
      ctx.globalAlpha = hitAlpha;
      ctx.drawImage(asset.whiteMask, 0, 0, iw, headSh, -size / 2, -footAnchorY - neckY, size, headDh);
    }
    ctx.restore();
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
