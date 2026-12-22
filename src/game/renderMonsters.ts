import type { DungeonTheme, Monster } from '../types/game';
import { getSprite, WALK_FRAMES } from './sprites';

function getBossPalette(elem?: DungeonTheme): {
  primary: string;
  secondary: string;
  reticle: string;
  bar: string;
  glowRgb: string;
  glowMidRgb: string;
} {
  if (elem === 'wood') {
    return {
      primary: '#4ce85c',
      secondary: '#b6e61e',
      reticle: '#66f06e',
      bar: '#38c848',
      glowRgb: '72, 232, 92',
      glowMidRgb: '34, 138, 48',
    };
  }
  if (elem === 'water') {
    return {
      primary: '#26c2f0',
      secondary: '#9ef2ff',
      reticle: '#38d2f5',
      bar: '#1e9ce0',
      glowRgb: '56, 210, 245',
      glowMidRgb: '24, 108, 198',
    };
  }
  if (elem === 'earth') {
    return {
      primary: '#f5b822',
      secondary: '#ffe680',
      reticle: '#ffd04d',
      bar: '#e59d12',
      glowRgb: '245, 184, 34',
      glowMidRgb: '168, 108, 18',
    };
  }
  if (elem === 'fire') {
    return {
      primary: '#ff5a14',
      secondary: '#ffd24c',
      reticle: '#ff7b24',
      bar: '#e84314',
      glowRgb: '255, 102, 24',
      glowMidRgb: '198, 36, 12',
    };
  }
  return {
    primary: '#ff7b00',
    secondary: '#ff383c',
    reticle: '#ff8a24',
    bar: '#ff5f18',
    glowRgb: '255, 118, 22',
    glowMidRgb: '198, 42, 16',
  };
}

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
  const bossPal = getBossPalette(m.bossElement);

  const baseSize = m.isBoss
    ? m.kind === 'boss_belial'
      ? 188
      : 176
    : m.kind === 'hell_demon'
      ? 124
      : m.kind === 'skeleton_mage'
        ? 104
        : 100;
  const size = m.isElite && !m.isBoss ? baseSize * 1.18 : baseSize;
  const scaleFactor = size / 100;

  const isWalking = Boolean(m.isMoving) && m.windupTimer <= 0 && !m.dead;
  const walkPos = m.walkTime ?? m.animTime * 7.2;
  const walkFrame = isWalking ? ((Math.floor(walkPos) % WALK_FRAMES) + WALK_FRAMES) % WALK_FRAMES : -1;

  // Zero roly-poly wobble or squash/stretch during walk — upright with subtle 1-2px cadence
  const hopY = isWalking ? Math.abs(Math.sin(walkPos * Math.PI * 0.5)) * (m.isBoss ? 1.8 : 1.5) : 0;
  let stretchY = isWalking ? 1 : 1 + Math.sin(m.animTime * 2.5) * 0.012;
  const squashX = 1;
  let tilt = 0;
  let lungeX = 0;

  // Restrained 2-phase monster windup & cleave arc
  let attackPhase: 'idle' | 'windup' | 'strike' = 'idle';
  let attackK = 0;
  if (m.windupTimer > 0 && !m.dead) {
    const wp = 1 - Math.min(1, m.windupTimer / 0.42);
    stretchY = 1;
    if (wp < 0.58) {
      attackPhase = 'windup';
      attackK = wp / 0.58;
      tilt = -attackK * 0.07;
      lungeX = -attackK * 8;
    } else {
      attackPhase = 'strike';
      attackK = (wp - 0.58) / 0.42;
      tilt = attackK * 0.08;
      lungeX = attackK * 14;
    }
  }

  // Restrained hit recoil tilt back
  if (m.hitFlash > 0 && !m.dead) {
    const r = m.hitFlash / 0.16;
    tilt -= 0.06 * r;
    lungeX -= 5 * r;
    stretchY = 1;
  }

  // Boss spinning axe dash whirl hint for Terra
  const isSpinDash = Boolean(m.isBoss && m.kind === 'boss_earth' && (m.dashTimer ?? 0) > 0);
  if (isSpinDash) {
    lungeX += Math.sin(time * 36) * 4;
  }

  tilt = Math.max(-0.08, Math.min(0.08, tilt));

  ctx.save();
  ctx.translate(sx, sy);

  if (m.dead) {
    ctx.globalAlpha = Math.max(0, 1 - m.deathTimer / 0.58);
    ctx.scale(1 + m.deathTimer * 0.25, Math.max(0.18, 1 - m.deathTimer * 1.45));
  }

  // Grounded contact shadow (minimal subtle pulse)
  const shScale = Math.max(0.95, 1 - hopY * 0.02);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.54)';
  ctx.beginPath();
  ctx.ellipse(lungeX * dirX * 0.4, 3, 22 * scaleFactor * shScale, 10.5 * scaleFactor * shScale, 0, 0, Math.PI * 2);
  ctx.fill();

  // Boss spinning whirlwind ring when Terra performs axe spin dash
  if (isSpinDash && !m.dead) {
    ctx.save();
    ctx.translate(0, -28);
    ctx.scale(1, 0.45);
    ctx.rotate(time * 16);
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = '#ffd04d';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(0, 0, 68, 0, Math.PI * 1.35);
    ctx.stroke();
    ctx.strokeStyle = '#fff5c0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, 72, Math.PI, Math.PI * 2.2);
    ctx.stroke();
    ctx.restore();
  }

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
    ctx.strokeStyle = m.isBoss ? bossPal.reticle : '#ff383c';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, 3, 29 * scaleFactor, 13.5 * scaleFactor, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = m.isBoss ? `rgba(${bossPal.glowRgb}, 0.52)` : 'rgba(255, 68, 56, 0.45)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.ellipse(0, 3, 29 * scaleFactor, 13.5 * scaleFactor, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Elite / Boss elemental underglow aura
  if ((m.isElite || m.isBoss) && !m.dead) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pulse = 0.8 + Math.sin(time * 5.2 + m.animTime) * 0.2;
    const aura = ctx.createRadialGradient(0, -size * 0.42, 6, 0, -size * 0.42, size * 0.62);
    if (m.isBoss) {
      aura.addColorStop(0, `rgba(${bossPal.glowRgb}, ${0.3 * pulse})`);
      aura.addColorStop(0.55, `rgba(${bossPal.glowMidRgb}, ${0.15 * pulse})`);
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

  const asset = getSprite(m.kind);
  const footAnchorY = size * 0.93;

  ctx.save();
  ctx.translate(lungeX * dirX, -hopY);
  if (tilt !== 0) {
    ctx.rotate(tilt * dirX);
  }
  ctx.scale(dirX * squashX, stretchY);

  if (walkFrame >= 0 && asset && asset.walkLoaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    const fw = asset.walkImg.naturalWidth / WALK_FRAMES;
    const fh = asset.walkImg.naturalHeight;
    ctx.drawImage(asset.walkImg, walkFrame * fw, 0, fw, fh, -size / 2, -footAnchorY, size, size);

    if (m.hitFlash > 0 && asset.walkWhiteMask) {
      ctx.globalAlpha = Math.min(0.95, m.hitFlash * 6.2);
      ctx.drawImage(asset.walkWhiteMask, walkFrame * fw, 0, fw, fh, -size / 2, -footAnchorY, size, size);
      ctx.globalAlpha = 1;
    }
  } else if (asset && asset.loaded) {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(asset.img, -size / 2, -footAnchorY, size, size);

    if (m.hitFlash > 0 && asset.whiteMask) {
      ctx.globalAlpha = Math.min(0.95, m.hitFlash * 6.2);
      ctx.drawImage(asset.whiteMask, -size / 2, -footAnchorY, size, size);
      ctx.globalAlpha = 1;
    }
  } else {
    ctx.fillStyle = m.kind.startsWith('skeleton') ? '#b5a998' : m.isBoss ? bossPal.primary : '#7a201d';
    ctx.beginPath();
    ctx.ellipse(0, -size * 0.4, size * 0.22, size * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Danger telegraph glint during windup + elemental cleave/whip crescent on strike
  if (attackPhase === 'windup') {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const r = (m.isBoss ? 14 : 9) * (0.6 + attackK * 0.65);
    const gx = -size * 0.14;
    const gy = -size * 0.56;
    const g = ctx.createRadialGradient(gx, gy, 1, gx, gy, r * 2);
    g.addColorStop(0, '#fff4cc');
    g.addColorStop(0.45, m.isBoss ? bossPal.primary : '#ff3c28');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(gx, gy, r * 2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (attackPhase === 'strike' && m.kind !== 'skeleton_mage' && m.kind !== 'boss_water') {
    ctx.save();
    ctx.translate(size * 0.1, -size * 0.42);
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.sin(attackK * Math.PI) * 0.85;
    ctx.strokeStyle = m.isBoss ? bossPal.primary : '#ff383c';
    ctx.lineWidth = (m.isBoss ? (m.kind === 'boss_wood' ? 10 : 14) : 9) * (1 - attackK * 0.5);
    ctx.lineCap = 'round';
    ctx.beginPath();
    const arcR = m.kind === 'boss_wood' ? size * 0.62 : size * 0.44;
    ctx.arc(0, 0, arcR, -1.25 + attackK * 0.6, 0.95 + attackK * 0.4);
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
    const bw = m.isBoss ? 108 : m.isElite ? 66 : 46;
    const bh = m.isBoss ? 8 : 5;
    const by = -size * 0.88 - 8;
    const pct = Math.max(0, m.hp / m.maxHp);

    ctx.fillStyle = 'rgba(10, 8, 8, 0.9)';
    ctx.strokeStyle = m.isBoss ? bossPal.reticle : m.isElite ? '#f5d442' : '#574232';
    ctx.lineWidth = 1.2;
    ctx.fillRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);
    ctx.strokeRect(-bw / 2 - 1, by - 1, bw + 2, bh + 2);

    ctx.fillStyle = m.isBoss ? bossPal.bar : m.isElite ? '#eb3f24' : '#c92329';
    ctx.fillRect(-bw / 2, by, bw * pct, bh);
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    ctx.fillRect(-bw / 2, by, bw * pct, bh * 0.4);
  }

  ctx.restore();
}
