import type { Monster } from '../types/game';
import { getSprite } from './sprites';

export function drawMonsterSprite(
  ctx: CanvasRenderingContext2D,
  m: Monster,
  sx: number,
  sy: number,
  isTarget: boolean,
  time: number
): void {
  const isoDx = Math.cos(m.facing) - Math.sin(m.facing);
  const dirX = isoDx < -0.05 ? -1 : 1;

  const baseSize = m.isBoss
    ? 182
    : m.kind === 'hell_demon'
      ? 124
      : m.kind === 'skeleton_mage'
        ? 104
        : 100;
  const size = m.isElite && !m.isBoss ? baseSize * 1.18 : baseSize;
  const scaleFactor = size / 100;

  // Class-specific walk cadence & stride amplitude
  const isHeavy = m.kind === 'hell_demon' || m.isBoss;
  const isRobe = m.kind === 'skeleton_mage';
  const freq = isHeavy ? 9.0 : isRobe ? 8.2 : 12.6;
  const movePhase = m.animTime * freq;
  const isWalking = Boolean(m.isMoving) && m.windupTimer <= 0 && !m.dead;
  const stride = isWalking ? Math.sin(movePhase) : 0;
  const bounce = isWalking ? Math.abs(stride) : 0;
  const breath = Math.sin(m.animTime * (isHeavy ? 2.4 : 3.2));

  const hopY = isWalking
    ? bounce * (m.isBoss ? 5.8 : isRobe ? 4.2 : 8.2)
    : breath * 1.8;
  let stretchY = isWalking
    ? 1 + bounce * 0.068 - Math.pow(Math.abs(Math.cos(movePhase)), 4) * 0.055
    : 1 + breath * 0.025;
  let tilt = isWalking ? stride * (isRobe ? 0.055 : 0.095) + 0.06 : breath * 0.018;
  let lungeX = 0;

  // 2-phase monster windup & cleave arc
  let attackPhase: 'idle' | 'windup' | 'strike' = 'idle';
  let attackK = 0;
  if (m.windupTimer > 0 && !m.dead) {
    const wp = 1 - Math.min(1, m.windupTimer / 0.42);
    if (wp < 0.58) {
      attackPhase = 'windup';
      attackK = wp / 0.58;
      tilt -= attackK * 0.28;
      lungeX -= attackK * 9;
      stretchY += attackK * 0.07;
    } else {
      attackPhase = 'strike';
      attackK = (wp - 0.58) / 0.42;
      tilt += attackK * 0.36;
      lungeX += attackK * 16;
      stretchY -= attackK * 0.06;
    }
  }

  // Hit recoil tilt back
  if (m.hitFlash > 0 && !m.dead) {
    tilt -= 0.22 * (m.hitFlash / 0.16);
    lungeX -= 6 * (m.hitFlash / 0.16);
    stretchY -= 0.05;
  }

  const squashX = 1 / Math.sqrt(Math.max(0.7, stretchY));

  ctx.save();
  ctx.translate(sx, sy);

  if (m.dead) {
    ctx.globalAlpha = Math.max(0, 1 - m.deathTimer / 0.58);
    ctx.scale(1 + m.deathTimer * 0.25, Math.max(0.18, 1 - m.deathTimer * 1.45));
  }

  // Layered ground contact shadow scaling inversely with bounce height
  const shScale = Math.max(0.64, Math.min(1.06, 1 - hopY * 0.024));
  const shAlpha = Math.max(0.32, 0.56 - hopY * 0.016);
  ctx.fillStyle = `rgba(0, 0, 0, ${shAlpha})`;
  ctx.beginPath();
  ctx.ellipse(lungeX * dirX * 0.4, 3, 22 * scaleFactor * shScale, 10.5 * scaleFactor * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Electric cyan slow aura ring under feet when slowed by Sylvia's thunder arrow rain
  if (m.slowTimer > 0 && !m.dead) {
    ctx.save();
    ctx.strokeStyle = '#38d2f5';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    ctx.ellipse(0, 3, 27 * scaleFactor, 12.5 * scaleFactor, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Target selection reticle
  if (isTarget && !m.dead) {
    ctx.save();
    ctx.strokeStyle = m.isBoss ? '#ff8a24' : '#ff383c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 3, 29 * scaleFactor, 13.5 * scaleFactor, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = m.isBoss ? 'rgba(255, 138, 36, 0.5)' : 'rgba(255, 68, 56, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 3, 29 * scaleFactor, 13.5 * scaleFactor, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Elite / Boss warm fiery underglow
  if ((m.isElite || m.isBoss) && !m.dead) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.8 + Math.sin(time * 5.2 + m.animTime) * 0.2;
    const aura = ctx.createRadialGradient(0, -size * 0.42, 6, 0, -size * 0.42, size * 0.62);
    if (m.isBoss) {
      aura.addColorStop(0, `rgba(255, 118, 22, ${0.28 * pulse})`);
      aura.addColorStop(0.55, `rgba(198, 42, 16, ${0.14 * pulse})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      aura.addColorStop(0, `rgba(245, 212, 66, ${0.22 * pulse})`);
      aura.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -size * 0.42, size * 0.62, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // Articulated 4-part sprite draw anchored at feet
  const asset = getSprite(m.kind);
  const footAnchorY = size * 0.93;

  ctx.save();
  ctx.translate(lungeX * dirX, -hopY);
  ctx.rotate(tilt * dirX);
  ctx.scale(dirX * squashX, stretchY);

  if (asset && asset.loaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const img = asset.img;
    const iw = img.naturalWidth || img.width || 340;
    const ih = img.naturalHeight || img.height || 340;
    const flashAlpha = m.hitFlash > 0 && asset.whiteMask ? Math.min(0.95, m.hitFlash * 6.2) : 0;

    const legCutY = isRobe ? 0.72 : 0.66;
    const torsoTopY = 0.39;
    const torsoBotY = isRobe ? 0.76 : 0.70;
    const headBotY = 0.42;
    const walkAmp = isWalking ? 1 : 0;
    const stepAmp = isRobe ? 0.14 : isHeavy ? 0.22 : 0.28;
    const shiftAmp = isRobe ? 3.5 : isHeavy ? 5.2 : 6.4;
    const liftAmp = isRobe ? 3.0 : isHeavy ? 5.0 : 7.0;

    const drawLeg = (isLeft: boolean, legStride: number) => {
      const sx0 = isLeft ? 0 : iw * 0.48;
      const sw = iw * 0.52;
      const sy0 = ih * legCutY;
      const sh = ih * (1 - legCutY);

      const dx = isLeft ? -size / 2 : -size * 0.02;
      const dy = size * legCutY - footAnchorY;
      const dw = size * 0.52;
      const dh = size * (1 - legCutY);

      const hipX = isLeft ? -size * 0.10 : size * 0.10;
      const hipY = size * (legCutY + 0.02) - footAnchorY;
      ctx.save();
      ctx.translate(hipX + legStride * shiftAmp * walkAmp, hipY - Math.max(0, legStride) * liftAmp * walkAmp);
      ctx.rotate(legStride * stepAmp * walkAmp);
      ctx.drawImage(img, sx0, sy0, sw, sh, dx - hipX, dy - hipY, dw, dh);
      if (flashAlpha > 0 && asset.whiteMask) {
        ctx.globalAlpha = flashAlpha;
        ctx.drawImage(asset.whiteMask, sx0, sy0, sw, sh, dx - hipX, dy - hipY, dw, dh);
      }
      ctx.restore();
    };

    if (stride >= 0) {
      drawLeg(false, -stride);
      drawLeg(true, stride);
    } else {
      drawLeg(true, stride);
      drawLeg(false, -stride);
    }

    // Torso (breathing ribcage expansion)
    const torsoSy = ih * torsoTopY;
    const torsoSh = ih * (torsoBotY - torsoTopY);
    const torsoDy = size * torsoTopY - footAnchorY;
    const torsoDh = size * (torsoBotY - torsoTopY);
    const waistY = size * 0.66 - footAnchorY;

    ctx.save();
    ctx.translate(0, waistY);
    ctx.scale(1 + breath * 0.022, 1 + breath * 0.028);
    ctx.drawImage(img, 0, torsoSy, iw, torsoSh, -size / 2, torsoDy - waistY, size, torsoDh);
    if (flashAlpha > 0 && asset.whiteMask) {
      ctx.globalAlpha = flashAlpha;
      ctx.drawImage(asset.whiteMask, 0, torsoSy, iw, torsoSh, -size / 2, torsoDy - waistY, size, torsoDh);
    }
    ctx.restore();

    // Head (lagged bob during walk)
    const headSh = ih * headBotY;
    const headDh = size * headBotY;
    const neckY = size * 0.40 - footAnchorY;
    const headBob = isWalking ? Math.sin(movePhase - 0.5) * 2.2 : -breath * 1.8;

    ctx.save();
    ctx.translate(0, neckY + headBob);
    ctx.rotate(isWalking ? stride * 0.055 : breath * 0.02);
    ctx.drawImage(img, 0, 0, iw, headSh, -size / 2, -footAnchorY - neckY, size, headDh);
    if (flashAlpha > 0 && asset.whiteMask) {
      ctx.globalAlpha = flashAlpha;
      ctx.drawImage(asset.whiteMask, 0, 0, iw, headSh, -size / 2, -footAnchorY - neckY, size, headDh);
    }
    ctx.restore();
  } else {
    ctx.fillStyle = m.kind.startsWith('skeleton') ? '#b5a998' : '#7a201d';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.4, size * 0.22, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Danger telegraph glint during windup + additive red cleave crescent on strike
  if (attackPhase === 'windup') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = (m.isBoss ? 14 : 9) * (0.6 + attackK * 0.65);
    const gx = -size * 0.14;
    const gy = -size * 0.56;
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, r * 2);
    g.addColorStop(0, '#fff4cc');
    g.addColorStop(0.45, m.isBoss ? '#ff8a24' : '#ff3c28');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, r * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (attackPhase === 'strike' && m.kind !== 'skeleton_mage') {
    ctx.save();
    ctx.translate(size * 0.1, -size * 0.42);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.sin(attackK * Math.PI) * 0.85;
    ctx.strokeStyle = m.isBoss ? '#ff7b00' : '#ff383c';
    ctx.lineWidth = (m.isBoss ? 14 : 9) * (1 - attackK * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.44, -1.25 + attackK * 0.6, 0.95 + attackK * 0.4);
    ctx.stroke();
    ctx.restore();
  }

  // Additive burning flames when afflicted by AoE burn DoT
  if (m.burnTimer > 0 && !m.dead) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = -1; i <= 1; i++) {
      const fx = i * (size * 0.14);
      const fy = -size * 0.34 + (i === 0 ? -8 : 2);
      const fh = 16 + Math.sin(time * 18 + i * 2.1) * 7;
      const g = ctx.createRadialGradient(fx, fy - fh * 0.3, 1, fx, fy - fh * 0.3, 14);
      g.addColorStop(0, 'rgba(255, 240, 140, 0.9)');
      g.addColorStop(0.5, 'rgba(255, 112, 16, 0.65)');
      g.addColorStop(1, 'rgba(255, 60, 0, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(fx, fy - fh * 0.3, 14, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Crimson bleed slashes & pulsing marks when afflicted by Scarlet's bleed DoT
  if (m.bleedTimer > 0 && !m.dead) {
    ctx.save();
    ctx.globalAlpha = 0.72 + Math.sin(time * 10 + m.animTime) * 0.24;
    ctx.strokeStyle = '#ff2e38';
    ctx.lineWidth = 2.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-12 * scaleFactor, -size * 0.56);
    ctx.lineTo(10 * scaleFactor, -size * 0.36);
    ctx.moveTo(8 * scaleFactor, -size * 0.54);
    ctx.lineTo(-10 * scaleFactor, -size * 0.34);
    ctx.stroke();

    const dropY = -size * 0.35 + ((time * 36 + m.animTime * 11) % 24);
    ctx.fillStyle = '#e01b24';
    ctx.beginPath();
    ctx.arc(Math.sin(time * 4 + m.animTime) * 10, dropY, 3.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();

  // Overhead health bar
  if (!m.dead && (m.hp < m.maxHp || m.isElite || m.isBoss || isTarget)) {
    const bw = m.isBoss ? 104 : m.isElite ? 66 : 46;
    const bh = m.isBoss ? 8 : 5;
    const by = -size * 0.88 - 8;
    const pct = Math.max(0, m.hp / m.maxHp);

    ctx.fillStyle = 'rgba(10, 8, 8, 0.9)';
    ctx.strokeStyle = m.isBoss ? '#f5b822' : m.isElite ? '#f5d442' : '#574232';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
    ctx.strokeRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);

    ctx.fillStyle = m.isBoss ? '#ff5f18' : m.isElite ? '#eb3f24' : '#c92329';
    ctx.fillRect(-bw / 2, by, bw * pct, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-bw / 2, by, bw * pct, bh * 0.4);
  }

  ctx.restore();
}
