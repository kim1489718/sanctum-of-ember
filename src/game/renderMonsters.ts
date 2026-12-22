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

  // Bouncy/stomping walk animation + anticipation windup + hit recoil
  const movePhase = m.animTime * (m.kind === 'hell_demon' || m.isBoss ? 8.5 : 11.5);
  const isWalking = Boolean(m.isMoving) && m.windupTimer <= 0 && !m.dead;
  const hopY = isWalking
    ? Math.abs(Math.sin(movePhase)) * (m.isBoss ? 5.5 : 7.5)
    : Math.sin(m.animTime * 2.8) * 1.6;
  let stretchY = isWalking
    ? 1 + Math.abs(Math.sin(movePhase)) * 0.065 - Math.pow(Math.abs(Math.cos(movePhase)), 4) * 0.05
    : 1 + Math.sin(m.animTime * 2.6) * 0.02;
  let tilt = isWalking ? Math.sin(movePhase) * 0.085 : Math.sin(m.animTime * 2.2) * 0.015;
  let lungeX = 0;

  if (m.windupTimer > 0 && !m.dead) {
    const wp = 1 - Math.min(1, m.windupTimer / 0.42);
    if (wp < 0.65) {
      // Anticipation lean-back
      const k = wp / 0.65;
      tilt -= k * 0.24;
      lungeX -= k * 7;
      stretchY += k * 0.06;
    } else {
      // Explosive strike lunge forward
      const k = (wp - 0.65) / 0.35;
      tilt += k * 0.34;
      lungeX += k * 14;
      stretchY -= k * 0.06;
    }
  }

  // Hit recoil tilt back
  if (m.hitFlash > 0 && !m.dead) {
    tilt -= 0.22 * (m.hitFlash / 0.14);
    lungeX -= 6 * (m.hitFlash / 0.14);
    stretchY -= 0.05;
  }

  const squashX = 1 / Math.sqrt(Math.max(0.7, stretchY));

  ctx.save();
  ctx.translate(sx, sy);

  if (m.dead) {
    ctx.globalAlpha = Math.max(0, 1 - m.deathTimer / 0.58);
    ctx.scale(1 + m.deathTimer * 0.25, Math.max(0.18, 1 - m.deathTimer * 1.45));
  }

  // Layered ground contact shadow
  const shScale = Math.max(0.68, 1 - hopY * 0.02);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.56)';
  ctx.beginPath();
  ctx.ellipse(lungeX * dirX * 0.4, 3, 22 * scaleFactor * shScale, 10.5 * scaleFactor * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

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

  // Sprite draw anchored at feet
  const asset = getSprite(m.kind);
  const footAnchorY = size * 0.93;

  ctx.save();
  ctx.translate(lungeX * dirX, -hopY);
  ctx.rotate(tilt * dirX);
  ctx.scale(dirX * squashX, stretchY);

  if (asset && asset.loaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.img, -size / 2, -footAnchorY, size, size);

    // Pure white pixel-masked hit-flash (no bleed onto dungeon floor!)
    if (m.hitFlash > 0 && asset.whiteMask) {
      ctx.globalAlpha = Math.min(0.95, m.hitFlash * 6.2);
      ctx.drawImage(asset.whiteMask, -size / 2, -footAnchorY, size, size);
      ctx.globalAlpha = 1;
    }
  } else {
    ctx.fillStyle = m.kind.startsWith('skeleton') ? '#b5a998' : '#7a201d';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.4, size * 0.22, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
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
