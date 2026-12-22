import type {
  AoeVfx,
  BossHazardZone,
  FloatingText,
  GroundCrack,
  ImpactFlash,
  Particle,
  Projectile,
  SlashVfx,
} from '../types/game';
import { CHARACTERS } from './characters';
import { worldToScreen } from './iso';

function seededRand(seed: number): () => number {
  let s = (Math.floor(seed * 99991) >>> 0) || 1;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export function renderGroundCracks(
  ctx: CanvasRenderingContext2D,
  cracks: GroundCrack[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  for (const cr of cracks) {
    const t = cr.age / cr.maxAge;
    if (t >= 1) continue;
    const s = worldToScreen(cr.wx, cr.wy, camWx, camWy, viewW, viewH);
    if (s.x < -220 || s.x > viewW + 220 || s.y < -180 || s.y > viewH + 180) continue;

    const fade = t < 0.08 ? t / 0.08 : Math.pow(1 - t, 1.15);
    const glowFade = Math.pow(Math.max(0, 1 - t * 1.45), 1.3);
    const rand = seededRand(cr.seed);
    const rays = 6 + Math.floor(rand() * 3);
    const maxR = cr.radius * 58;

    const branches: { x: number; y: number }[][] = [];
    for (let i = 0; i < rays; i++) {
      const baseA = (i / rays) * Math.PI * 2 + (rand() - 0.5) * 0.45;
      const segs = 4;
      const pts: { x: number; y: number }[] = [{ x: 0, y: 0 }];
      let r = 0;
      let a = baseA;
      for (let k = 1; k <= segs; k++) {
        r += (maxR / segs) * (0.72 + rand() * 0.52);
        a += (rand() - 0.5) * 0.42;
        pts.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
      }
      branches.push(pts);
    }

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(1, 0.5);

    // 1. Dark charred crater scorch & fracture crevice
    const scorch = ctx.createRadialGradient(0, 0, 4, 0, 0, maxR * 0.95);
    scorch.addColorStop(0, `rgba(6, 4, 3, ${0.72 * fade})`);
    scorch.addColorStop(0.55, `rgba(12, 7, 5, ${0.42 * fade})`);
    scorch.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = scorch;
    ctx.beginPath();
    ctx.arc(0, 0, maxR * 0.95, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = `rgba(6, 4, 3, ${0.9 * fade})`;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const pts of branches) {
      ctx.lineWidth = 4.6;
      ctx.beginPath();
      pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
      ctx.stroke();
    }

    // 2. Additive glowing molten/arcane fissure veins
    if (glowFade > 0.02) {
      ctx.globalCompositeOperation = 'lighter';
      for (const pts of branches) {
        ctx.strokeStyle = cr.color;
        ctx.globalAlpha = glowFade * 0.65;
        ctx.lineWidth = 6.5;
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();

        ctx.strokeStyle = cr.coreColor;
        ctx.globalAlpha = glowFade * 0.92;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        pts.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
        ctx.stroke();
      }
      // Central molten pool
      const cg = ctx.createRadialGradient(0, 0, 2, 0, 0, maxR * 0.45);
      cg.addColorStop(0, cr.coreColor);
      cg.addColorStop(0.4, cr.color);
      cg.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.globalAlpha = glowFade * 0.55;
      ctx.fillStyle = cg;
      ctx.beginPath();
      ctx.arc(0, 0, maxR * 0.45, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }
}

export function renderSlashVfx(
  ctx: CanvasRenderingContext2D,
  slashes: SlashVfx[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  for (const sl of slashes) {
    const t = sl.age / sl.duration;
    if (t >= 1) continue;
    const pal = CHARACTERS[sl.characterId].palette;
    const center = worldToScreen(sl.wx, sl.wy, camWx, camWy, viewW, viewH, 34);

    const isoAngle = Math.atan2(
      (Math.cos(sl.angle) + Math.sin(sl.angle)) * 0.5,
      Math.cos(sl.angle) - Math.sin(sl.angle)
    );
    const rx = sl.radius * 72 * (0.9 + t * 0.14);
    const alpha = Math.pow(1 - t, 0.9);
    const style = sl.style ?? 'crescent';

    // Scarlet long-range linear piercing spear thrust
    if (style === 'thrust') {
      const reach = sl.radius * 74 * (0.72 + t * 0.34);
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.rotate(isoAngle);
      ctx.globalCompositeOperation = 'lighter';

      // Crimson energy lance beam
      const grad = ctx.createLinearGradient(0, 0, reach, 0);
      grad.addColorStop(0, 'rgba(224, 40, 40, 0)');
      grad.addColorStop(0.3, pal.slashPrimary);
      grad.addColorStop(0.85, pal.slashSecondary);
      grad.addColorStop(1, '#ffffff');
      ctx.globalAlpha = alpha * 0.88;
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, -18 * (1 - t * 0.45));
      ctx.lineTo(reach, 0);
      ctx.lineTo(0, 18 * (1 - t * 0.45));
      ctx.closePath();
      ctx.fill();

      // Razor white lance core
      ctx.globalAlpha = alpha * 0.98;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 6 * (1 - t * 0.55);
      ctx.beginPath();
      ctx.moveTo(6, 0);
      ctx.lineTo(reach + 10, 0);
      ctx.stroke();

      // Twin golden cross-guard shockrings
      ctx.strokeStyle = pal.slashSecondary;
      ctx.lineWidth = 3 * (1 - t * 0.5);
      ctx.globalAlpha = alpha * 0.78;
      ctx.beginPath();
      ctx.ellipse(reach * 0.38, 0, 8 + t * 14, 22 + t * 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(reach * 0.72, 0, 6 + t * 12, 16 + t * 16, 0, 0, Math.PI * 2);
      ctx.stroke();

      drawStarFlare(ctx, reach + 6, 0, 26 * (1 - t * 0.4), pal.slashPrimary, alpha);
      ctx.restore();
      continue;
    }

    // Aoi 360-degree dual-flame whirl slash
    if (style === 'whirl') {
      const rot = t * 5.2;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.scale(1, 0.55);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha * 0.85;
      drawTaperedCrescent(ctx, rx, rot, rot + Math.PI * 1.4, 34 * (1 - t * 0.4), pal.slashPrimary);
      ctx.globalAlpha = alpha * 0.8;
      drawTaperedCrescent(ctx, rx * 0.82, rot + Math.PI, rot + Math.PI * 2.3, 24 * (1 - t * 0.4), pal.slashSecondary);
      ctx.globalAlpha = alpha * 0.95;
      drawTaperedCrescent(ctx, rx + 5, rot + 0.15, rot + Math.PI * 1.25, 8 * (1 - t * 0.4), '#ffffff');
      ctx.restore();
      continue;
    }

    // Edel X-cross twin flash slash
    if (style === 'cross') {
      const reach = rx * 1.18;
      ctx.save();
      ctx.translate(center.x, center.y);
      ctx.globalCompositeOperation = 'lighter';
      for (const delta of [-0.55, 0.55]) {
        ctx.save();
        ctx.rotate(isoAngle + delta);
        ctx.globalAlpha = alpha * 0.9;
        ctx.fillStyle = pal.slashPrimary;
        ctx.beginPath();
        ctx.moveTo(-reach * 0.35, 0);
        ctx.quadraticCurveTo(reach * 0.3, -24 * (1 - t * 0.5), reach, 0);
        ctx.quadraticCurveTo(reach * 0.3, 24 * (1 - t * 0.5), -reach * 0.35, 0);
        ctx.fill();

        ctx.fillStyle = pal.slashSpark;
        ctx.beginPath();
        ctx.moveTo(-reach * 0.25, 0);
        ctx.quadraticCurveTo(reach * 0.3, -12 * (1 - t * 0.5), reach * 1.06, 0);
        ctx.quadraticCurveTo(reach * 0.3, 12 * (1 - t * 0.5), -reach * 0.25, 0);
        ctx.fill();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3.5 * (1 - t * 0.45);
        ctx.beginPath();
        ctx.moveTo(-reach * 0.28, 0);
        ctx.lineTo(reach * 1.08, 0);
        ctx.stroke();
        ctx.restore();
      }
      drawStarFlare(ctx, Math.cos(isoAngle) * reach * 0.42, Math.sin(isoAngle) * reach * 0.42, 28 * (1 - t * 0.4), pal.slashSpark, alpha);
      ctx.restore();
      continue;
    }

    const sweep = sl.arc * (0.72 + t * 0.35);
    const flip = sl.comboStep % 2 === 0 ? 1 : -1;
    const start = isoAngle - sweep * 0.5;
    const end = isoAngle + sweep * 0.5;
    const tipAngle = flip === 1 ? end : start;

    ctx.save();
    ctx.translate(center.x, center.y);
    ctx.scale(1, 0.58);

    // Tapered dark ink rim underneath for anime readability
    ctx.globalAlpha = alpha * 0.6;
    drawTaperedCrescent(ctx, rx, start, end, 34 * (1 - t * 0.55), '#100b0c');

    // Additive multi-layer glowing blade wave
    ctx.globalCompositeOperation = 'lighter';

    // Wide outer elemental glow aura
    ctx.globalAlpha = alpha * 0.42;
    drawTaperedCrescent(ctx, rx + 2, start - 0.08, end + 0.08, 48 * (1 - t * 0.45), pal.slashPrimary);

    // Main vibrant crescent
    ctx.globalAlpha = alpha * 0.85;
    drawTaperedCrescent(ctx, rx, start, end, 28 * (1 - t * 0.5), pal.slashPrimary);

    // Secondary energy ribbon
    ctx.globalAlpha = alpha * 0.88;
    drawTaperedCrescent(ctx, rx - 5, start + 0.08, end - 0.08, 16 * (1 - t * 0.48), pal.slashSecondary);

    // Razor hot white leading edge
    ctx.globalAlpha = alpha * 0.98;
    drawTaperedCrescent(ctx, rx + 6, start + 0.1, end - 0.04, 7 * (1 - t * 0.4), '#ffffff');

    // Trailing elemental wind ribbon
    ctx.strokeStyle = pal.slashSpark;
    ctx.lineWidth = 3 * (1 - t * 0.5);
    ctx.globalAlpha = alpha * 0.72;
    ctx.beginPath();
    ctx.arc(0, 0, rx - 16, start + 0.2, end - 0.2);
    ctx.stroke();

    // Edel piercing judgment lance streak down the center
    if (sl.characterId === 'edel') {
      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = pal.slashSpark;
      ctx.lineWidth = 6 * (1 - t);
      ctx.beginPath();
      ctx.moveTo(Math.cos(isoAngle) * 10, Math.sin(isoAngle) * 10);
      ctx.lineTo(Math.cos(isoAngle) * (rx + 42), Math.sin(isoAngle) * (rx + 42));
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.4 * (1 - t);
      ctx.stroke();
    }

    // Leading-tip additive star flare
    const tx = Math.cos(tipAngle) * (rx + 4);
    const ty = Math.sin(tipAngle) * (rx + 4);
    drawStarFlare(ctx, tx, ty, 22 * (1 - t * 0.4), pal.slashPrimary, alpha);

    ctx.restore();
  }
}

function drawTaperedCrescent(
  ctx: CanvasRenderingContext2D,
  radius: number,
  start: number,
  end: number,
  thickness: number,
  color: string
): void {
  const steps = 16;
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = start + (end - start) * u;
    const taper = Math.sin(u * Math.PI);
    const r = radius + thickness * 0.52 * taper;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  for (let i = steps; i >= 0; i--) {
    const u = i / steps;
    const a = start + (end - start) * u;
    const taper = Math.sin(u * Math.PI);
    const r = radius - thickness * 0.48 * taper;
    ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  ctx.closePath();
  ctx.fill();
}

function drawStarFlare(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  color: string,
  alpha: number
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha = alpha;
  const g = ctx.createRadialGradient(0, 0, 1, 0, 0, size * 1.15);
  g.addColorStop(0, '#ffffff');
  g.addColorStop(0.35, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(0, 0, size * 1.15, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.moveTo(0, -size);
  ctx.lineTo(size * 0.14, -size * 0.14);
  ctx.lineTo(size, 0);
  ctx.lineTo(size * 0.14, size * 0.14);
  ctx.lineTo(0, size);
  ctx.lineTo(-size * 0.14, size * 0.14);
  ctx.lineTo(-size, 0);
  ctx.lineTo(-size * 0.14, -size * 0.14);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

export function renderAoeVfx(
  ctx: CanvasRenderingContext2D,
  aoes: AoeVfx[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  for (const aoe of aoes) {
    const t = aoe.age / aoe.duration;
    if (t >= 1) continue;
    const pal = CHARACTERS[aoe.characterId].palette;
    const s = worldToScreen(aoe.wx, aoe.wy, camWx, camWy, viewW, viewH);
    const rx = aoe.radius * 70;
    const fadeIn = Math.min(1, aoe.age * 9);
    const fadeOut = t > 0.76 ? (1 - t) / 0.24 : 1;
    const alpha = fadeIn * fadeOut;
    const pulse = 0.85 + Math.sin(aoe.age * 16) * 0.15;

    ctx.save();
    ctx.translate(s.x, s.y);

    // Expanding ground arcane circle with additive glow
    ctx.save();
    ctx.scale(1, 0.5);
    ctx.globalCompositeOperation = 'lighter';

    // Deep luminous ground bloom
    const fillGrad = ctx.createRadialGradient(0, 0, 10, 0, 0, rx * 1.25);
    if (aoe.characterId === 'aoi') {
      fillGrad.addColorStop(0, `rgba(255, 198, 92, ${0.52 * alpha})`);
      fillGrad.addColorStop(0.35, `rgba(255, 112, 16, ${0.38 * alpha})`);
      fillGrad.addColorStop(0.75, `rgba(29, 100, 232, ${0.22 * alpha})`);
      fillGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (aoe.characterId === 'scarlet') {
      fillGrad.addColorStop(0, `rgba(255, 210, 130, ${0.5 * alpha})`);
      fillGrad.addColorStop(0.38, `rgba(224, 40, 40, ${0.42 * alpha})`);
      fillGrad.addColorStop(0.75, `rgba(148, 16, 22, ${0.26 * alpha})`);
      fillGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else if (aoe.characterId === 'sylvia') {
      fillGrad.addColorStop(0, `rgba(220, 250, 255, ${0.54 * alpha})`);
      fillGrad.addColorStop(0.36, `rgba(38, 194, 240, ${0.42 * alpha})`);
      fillGrad.addColorStop(0.75, `rgba(28, 108, 224, ${0.28 * alpha})`);
      fillGrad.addColorStop(1, 'rgba(0,0,0,0)');
    } else {
      fillGrad.addColorStop(0, `rgba(220, 252, 255, ${0.50 * alpha})`);
      fillGrad.addColorStop(0.38, `rgba(56, 184, 204, ${0.36 * alpha})`);
      fillGrad.addColorStop(0.75, `rgba(255, 122, 0, ${0.24 * alpha})`);
      fillGrad.addColorStop(1, 'rgba(0,0,0,0)');
    }
    ctx.fillStyle = fillGrad;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 1.25, 0, Math.PI * 2);
    ctx.fill();

    // Expanding pulse shockring on each hit cycle
    const burstPhase = (aoe.age % 0.36) / 0.36;
    ctx.globalAlpha = alpha * (1 - burstPhase) * 0.85;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6 * (1 - burstPhase * 0.6);
    ctx.beginPath();
    ctx.arc(0, 0, rx * (0.35 + burstPhase * 0.85), 0, Math.PI * 2);
    ctx.stroke();

    // Outer double rune wheel with tick marks
    ctx.globalAlpha = alpha * 0.92;
    ctx.strokeStyle = pal.slashPrimary;
    ctx.lineWidth = 7 * pulse;
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.rotate(aoe.age * 1.45);
    ctx.strokeStyle = pal.slashSpark;
    ctx.lineWidth = 3;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      const inner = i % 2 === 0 ? rx * 0.84 : rx * 0.9;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * inner, Math.sin(a) * inner);
      ctx.lineTo(Math.cos(a) * rx, Math.sin(a) * rx);
      ctx.stroke();
    }

    // Inner counter-rotating hexagrams
    ctx.strokeStyle = pal.slashSecondary;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, rx * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = pal.slashSpark;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const x = Math.cos(ang) * rx * 0.72;
      const y = Math.sin(ang) * rx * 0.72;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();

    ctx.rotate(-aoe.age * 3.1);
    ctx.strokeStyle = pal.slashPrimary;
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + Math.PI / 6;
      const x = Math.cos(ang) * rx * 0.72;
      const y = Math.sin(ang) * rx * 0.72;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Vertical character-specific ultimates
    const pPhase = (aoe.age % 0.36) / 0.36;
    const pillarAlpha = alpha * Math.pow(1 - pPhase * 0.65, 1.0);
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = Math.max(0, pillarAlpha);

    if (aoe.characterId === 'aoi') {
      const pillars = [
        [-rx * 0.44, -8, 138],
        [0, 2, 196],
        [rx * 0.44, -6, 146],
        [-rx * 0.22, 24, 108],
        [rx * 0.26, 20, 114],
      ];
      for (const [px, py, ph] of pillars) {
        const curH = ph * (0.48 + (1 - pPhase) * 0.6);
        const w = 24 * (1 - pPhase * 0.32);

        const pg = ctx.createLinearGradient(px, py, px, py - curH);
        pg.addColorStop(0, 'rgba(255, 224, 110, 0.95)');
        pg.addColorStop(0.32, 'rgba(255, 118, 16, 0.85)');
        pg.addColorStop(0.75, 'rgba(29, 100, 232, 0.48)');
        pg.addColorStop(1, 'rgba(29, 100, 232, 0)');
        ctx.fillStyle = pg;
        ctx.beginPath();
        ctx.moveTo(px - w, py);
        ctx.quadraticCurveTo(px - w * 0.45, py - curH * 0.6, px, py - curH);
        ctx.quadraticCurveTo(px + w * 0.45, py - curH * 0.6, px + w, py);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = 'rgba(210, 238, 255, 0.72)';
        ctx.beginPath();
        ctx.moveTo(px - w * 0.36, py);
        ctx.lineTo(px, py - curH * 0.82);
        ctx.lineTo(px + w * 0.36, py);
        ctx.closePath();
        ctx.fill();
      }
    } else if (aoe.characterId === 'scarlet') {
      // Rotating crimson-and-gold cross-spear storm + raining crimson spears
      ctx.save();
      ctx.scale(1, 0.52);
      ctx.rotate(aoe.age * 7.8);
      for (let i = 0; i < 4; i++) {
        ctx.save();
        ctx.rotate((i * Math.PI) / 2);
        drawTaperedCrescent(ctx, rx * 0.86, 0, 1.35, 22, '#e02828');
        drawTaperedCrescent(ctx, rx * 0.92, 0.12, 1.15, 7, '#ffe066');
        ctx.restore();
      }
      ctx.restore();

      const spears = [-rx * 0.58, -rx * 0.28, 0, rx * 0.28, rx * 0.58];
      spears.forEach((lx, idx) => {
        const drop = (1 - Math.min(1, pPhase * 1.4)) * 210;
        const ly = -drop + (idx % 2 === 0 ? 4 : -10);
        const sg = ctx.createLinearGradient(lx, ly, lx, ly - 150);
        sg.addColorStop(0, '#ffe066');
        sg.addColorStop(0.4, '#e02828');
        sg.addColorStop(1, 'rgba(224, 40, 40, 0)');
        ctx.fillStyle = sg;
        ctx.fillRect(lx - 4, ly - 140, 8, 130);

        ctx.fillStyle = '#fff3d0';
        ctx.beginPath();
        ctx.moveTo(lx, ly + 14);
        ctx.lineTo(lx - 9, ly - 16);
        ctx.lineTo(lx, ly - 24);
        ctx.lineTo(lx + 9, ly - 16);
        ctx.closePath();
        ctx.fill();

        if (pPhase > 0.32) {
          drawStarFlare(ctx, lx, ly + 6, 15 * (1 - pPhase * 0.5), '#e02828', pillarAlpha);
        }
      });
    } else if (aoe.characterId === 'sylvia') {
      // Shower of descending electric cyan energy arrows + jagged thunderbolt strikes
      const cols = [-rx * 0.62, -rx * 0.36, -rx * 0.12, rx * 0.14, rx * 0.38, rx * 0.62];
      cols.forEach((ax, idx) => {
        const phase = ((aoe.age * 3.1 + idx * 0.21) % 1);
        const ay = -230 * (1 - phase) + (idx % 2 === 0 ? 8 : -8);

        ctx.strokeStyle = '#26c2f0';
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.moveTo(ax + 18, ay - 62);
        ctx.lineTo(ax, ay);
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        ctx.fillStyle = '#a8f2ff';
        ctx.beginPath();
        ctx.moveTo(ax - 2, ay + 6);
        ctx.lineTo(ax - 6, ay - 10);
        ctx.lineTo(ax + 6, ay - 6);
        ctx.closePath();
        ctx.fill();
      });

      // Jagged thunderbolt pillars hitting the ground on each wave
      const bolts = [-rx * 0.35, 0, rx * 0.35];
      bolts.forEach((bx, bIdx) => {
        if (pPhase > 0.68) return;
        const rand = seededRand(Math.floor(aoe.age * 14) + bIdx * 13);
        ctx.strokeStyle = '#26c2f0';
        ctx.lineWidth = 9 * (1 - pPhase);
        ctx.beginPath();
        ctx.moveTo(bx + (rand() - 0.5) * 30, -250);
        for (let seg = 1; seg <= 5; seg++) {
          ctx.lineTo(bx + (rand() - 0.5) * 36, -250 + seg * 50);
        }
        ctx.stroke();

        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3 * (1 - pPhase);
        ctx.stroke();

        drawStarFlare(ctx, bx, 2, 22 * (1 - pPhase * 0.7), '#26c2f0', pillarAlpha);
      });
    } else {
      // Descending radiant judgment lances & light shafts for Edel
      const lances = [-rx * 0.52, -rx * 0.24, 0, rx * 0.24, rx * 0.52];
      lances.forEach((lx, idx) => {
        const dropOffset = (1 - Math.min(1, pPhase * 1.45)) * 195;
        const ly = -dropOffset + (idx % 2 === 0 ? 0 : 12);

        const bg = ctx.createLinearGradient(lx, ly, lx, ly - 175);
        bg.addColorStop(0, idx % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(110, 238, 255, 0.9)');
        bg.addColorStop(0.4, 'rgba(255, 128, 24, 0.45)');
        bg.addColorStop(1, 'rgba(56, 184, 204, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(lx - 10, ly - 175, 20, 180);

        ctx.fillStyle = idx % 2 === 0 ? '#ffffff' : '#58e2f5';
        ctx.beginPath();
        ctx.moveTo(lx, ly + 10);
        ctx.lineTo(lx - 8, ly - 18);
        ctx.lineTo(lx - 3, ly - 145);
        ctx.lineTo(lx + 3, ly - 145);
        ctx.lineTo(lx + 8, ly - 18);
        ctx.closePath();
        ctx.fill();

        if (pPhase > 0.35) {
          drawStarFlare(ctx, lx, ly + 4, 16 * (1 - pPhase * 0.6), '#ff8a24', pillarAlpha);
        }
      });
    }
    ctx.restore();

    ctx.restore();
  }
}

export function renderBossHazards(
  ctx: CanvasRenderingContext2D,
  hazards: BossHazardZone[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number,
  time: number
): void {
  for (const hz of hazards) {
    const s = worldToScreen(hz.wx, hz.wy, camWx, camWy, viewW, viewH);
    if (s.x < -260 || s.x > viewW + 260 || s.y < -200 || s.y > viewH + 200) continue;

    const rx = hz.radius * 72;
    const isTelegraph = hz.age < hz.telegraphDuration;
    const tp = Math.min(1, hz.age / Math.max(0.05, hz.telegraphDuration));
    const activeAge = Math.max(0, hz.age - hz.telegraphDuration);
    const ap = Math.min(1, activeAge / Math.max(0.05, hz.activeDuration));
    const fadeOut = isTelegraph ? 1 : ap > 0.72 ? (1 - ap) / 0.28 : 1;

    ctx.save();
    ctx.translate(s.x, s.y);

    const warnCol =
      hz.kind === 'vine_snare'
        ? '#58e858'
        : hz.kind === 'water_vortex'
          ? '#38d2f5'
          : hz.kind === 'crystal_fall'
            ? '#f5b822'
            : '#ff5a14';

    if (isTelegraph) {
      // Crisp pulsing warning ring + growing inner fill
      ctx.save();
      ctx.scale(1, 0.5);
      ctx.fillStyle = warnCol;
      ctx.globalAlpha = 0.14 + tp * 0.22;
      ctx.beginPath();
      ctx.arc(0, 0, rx * (0.2 + tp * 0.8), 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = warnCol;
      ctx.globalAlpha = 0.72 + Math.sin(time * 22) * 0.25;
      ctx.lineWidth = 3.5;
      ctx.setLineDash([10, 6]);
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // Falling golden crystal shard during final 0.45s of crystal_fall telegraph
      if (hz.kind === 'crystal_fall' && tp > 0.42) {
        const dropK = (tp - 0.42) / 0.58;
        const cy = -240 * (1 - dropK);
        ctx.save();
        ctx.globalCompositeOperation = 'lighter';
        ctx.fillStyle = '#ffe066';
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(0, cy + 28);
        ctx.lineTo(-14, cy - 8);
        ctx.lineTo(-6, cy - 52);
        ctx.lineTo(6, cy - 52);
        ctx.lineTo(14, cy - 8);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      continue;
    }

    // Active hazard zone visuals
    if (hz.kind === 'vine_snare') {
      ctx.save();
      ctx.scale(1, 0.52);
      ctx.globalAlpha = 0.88 * fadeOut;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, rx);
      g.addColorStop(0, 'rgba(34, 128, 38, 0.52)');
      g.addColorStop(0.75, 'rgba(72, 200, 62, 0.34)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx, 0, Math.PI * 2);
      ctx.fill();

      // Twisting thorny emerald vine coils
      ctx.strokeStyle = '#2d8a32';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 0.86, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#b6e61e';
      ctx.lineWidth = 2.2;
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + time * 0.8;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * rx * 0.25, Math.sin(a) * rx * 0.25);
        ctx.quadraticCurveTo(
          Math.cos(a + 0.5) * rx * 0.6,
          Math.sin(a + 0.5) * rx * 0.6,
          Math.cos(a) * rx * 0.96,
          Math.sin(a) * rx * 0.96
        );
        ctx.stroke();
      }
      ctx.restore();
    } else if (hz.kind === 'water_vortex') {
      ctx.save();
      ctx.scale(1, 0.52);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.9 * fadeOut;
      const g = ctx.createRadialGradient(0, 0, 6, 0, 0, rx * 1.1);
      g.addColorStop(0, 'rgba(200, 250, 255, 0.55)');
      g.addColorStop(0.45, 'rgba(38, 194, 240, 0.42)');
      g.addColorStop(0.85, 'rgba(18, 92, 198, 0.26)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.1, 0, Math.PI * 2);
      ctx.fill();

      ctx.rotate(-time * 3.8);
      for (let i = 0; i < 3; i++) {
        ctx.strokeStyle = i === 0 ? '#ffffff' : '#38d2f5';
        ctx.lineWidth = i === 0 ? 3 : 5;
        ctx.beginPath();
        ctx.arc(0, 0, rx * (0.35 + i * 0.24), i * 1.7, i * 1.7 + Math.PI * 1.35);
        ctx.stroke();
      }
      ctx.restore();

      // Bobbing translucent cyan jellyfish silhouettes drifting above whirlpool
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.72 * fadeOut;
      for (let j = 0; j < 2; j++) {
        const ang = time * 1.6 + j * Math.PI;
        const jx = Math.cos(ang) * rx * 0.42;
        const jy = -28 + Math.sin(time * 4 + j) * 8 + Math.sin(ang) * 14;
        ctx.fillStyle = '#5ee6ff';
        ctx.beginPath();
        ctx.ellipse(jx, jy, 11, 7, 0, Math.PI, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#a8f2ff';
        ctx.lineWidth = 1.4;
        for (let tIdx = -1; tIdx <= 1; tIdx++) {
          ctx.beginPath();
          ctx.moveTo(jx + tIdx * 4, jy);
          ctx.lineTo(jx + tIdx * 5 + Math.sin(time * 6 + tIdx) * 3, jy + 14);
          ctx.stroke();
        }
      }
      ctx.restore();
    } else if (hz.kind === 'crystal_fall') {
      // Bursting golden crystal spikes shattering on impact
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fadeOut;
      const spread = ap * 24;
      drawStarFlare(ctx, 0, -6, 32 * (1 - ap * 0.5), '#f5b822', fadeOut);
      ctx.fillStyle = '#ffd04d';
      ctx.strokeStyle = '#fff8d0';
      ctx.lineWidth = 1.6;
      [-24, -10, 6, 22].forEach((ox, idx) => {
        const h = (idx % 2 === 0 ? 48 : 34) * (1 - ap * 0.45);
        ctx.beginPath();
        ctx.moveTo(ox - 8, 2);
        ctx.lineTo(ox + (ox > 0 ? spread * 0.3 : -spread * 0.3), -h);
        ctx.lineTo(ox + 8, 2);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      });
      ctx.restore();
    } else {
      // lava_pool or hellfire_nova
      ctx.save();
      ctx.scale(1, 0.52);
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = 0.92 * fadeOut;
      const g = ctx.createRadialGradient(0, 0, 8, 0, 0, rx * 1.05);
      g.addColorStop(0, 'rgba(255, 240, 140, 0.72)');
      g.addColorStop(0.45, 'rgba(255, 92, 16, 0.6)');
      g.addColorStop(0.85, 'rgba(178, 28, 10, 0.36)');
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, rx * 1.05, 0, Math.PI * 2);
      ctx.fill();

      ctx.strokeStyle = '#ff9824';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, rx * (0.9 + Math.sin(time * 8) * 0.04), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }
}

export function renderProjectiles(
  ctx: CanvasRenderingContext2D,
  projectiles: Projectile[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  for (const pr of projectiles) {
    const s = worldToScreen(pr.wx, pr.wy, camWx, camWy, viewW, viewH, 30);
    const velIsoX = pr.vx - pr.vy;
    const velIsoY = (pr.vx + pr.vy) * 0.5;
    const ang = Math.atan2(velIsoY, velIsoX);

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.globalCompositeOperation = 'lighter';

    if (pr.kind === 'arrow' || pr.kind === 'pierce_arrow') {
      const isPierce = pr.kind === 'pierce_arrow';
      const len = isPierce ? 48 : 38;
      ctx.rotate(ang);

      const tail = ctx.createLinearGradient(8, 0, -len, 0);
      tail.addColorStop(0, pr.coreColor);
      tail.addColorStop(0.45, pr.color);
      tail.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = tail;
      ctx.beginPath();
      ctx.moveTo(8, isPierce ? -8 : -5.5);
      ctx.lineTo(-len, 0);
      ctx.lineTo(8, isPierce ? 8 : 5.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = pr.color;
      ctx.lineWidth = isPierce ? 6 : 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(-22, 0);
      ctx.lineTo(14, 0);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = isPierce ? 2.6 : 1.8;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(22, 0);
      ctx.lineTo(8, isPierce ? -6.5 : -5);
      ctx.lineTo(11, 0);
      ctx.lineTo(8, isPierce ? 6.5 : 5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = pr.coreColor;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(-22, -6);
      ctx.moveTo(-14, 0);
      ctx.lineTo(-22, 6);
      ctx.stroke();

      if (isPierce) {
        ctx.strokeStyle = '#a8f2ff';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(-16, -4);
        ctx.lineTo(-6, 5);
        ctx.lineTo(4, -5);
        ctx.lineTo(14, 2);
        ctx.stroke();
      }
      ctx.restore();
      continue;
    }

    if (pr.kind === 'blade_wave') {
      ctx.rotate(ang);
      drawTaperedCrescent(ctx, 22, -1.05, 1.05, 16, pr.color);
      drawTaperedCrescent(ctx, 24, -0.82, 0.82, 7, '#ffffff');
      ctx.restore();
      continue;
    }

    if (pr.kind === 'spore') {
      const pulse = 0.85 + Math.sin(pr.life * 14) * 0.15;
      const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 22 * pulse);
      g.addColorStop(0, '#f2ffd0');
      g.addColorStop(0.35, pr.coreColor);
      g.addColorStop(0.7, pr.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 22 * pulse, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }

    // Default glowing orb comet tail
    ctx.save();
    ctx.rotate(ang);
    const tail = ctx.createLinearGradient(0, 0, -34, 0);
    tail.addColorStop(0, pr.color);
    tail.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = tail;
    ctx.beginPath();
    ctx.moveTo(2, -7);
    ctx.lineTo(-34, 0);
    ctx.lineTo(2, 7);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    const g = ctx.createRadialGradient(0, 0, 2, 0, 0, 24);
    g.addColorStop(0, '#ffffff');
    g.addColorStop(0.32, pr.coreColor);
    g.addColorStop(0.65, pr.color);
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

export function renderImpactFlashes(
  ctx: CanvasRenderingContext2D,
  flashes: ImpactFlash[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  if (flashes.length === 0) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const fl of flashes) {
    const t = fl.age / fl.maxAge;
    if (t >= 1) continue;
    const s = worldToScreen(fl.wx, fl.wy, camWx, camWy, viewW, viewH, fl.z);
    const sz = fl.size * (0.65 + t * 0.9);
    drawStarFlare(ctx, s.x, s.y, sz, fl.color, 1 - t);
  }
  ctx.restore();
}

export function renderParticles(
  ctx: CanvasRenderingContext2D,
  particles: Particle[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  // Pass 1: Opaque / dark-outlined bone, blood, coin debris, sand motes & soft footstep dust puffs
  for (const p of particles) {
    if (p.kind !== 'bone' && p.kind !== 'blood' && p.kind !== 'coin' && p.kind !== 'dust' && p.kind !== 'sand') continue;
    const t = p.age / p.maxAge;
    if (t >= 1) continue;
    const s = worldToScreen(p.wx, p.wy, camWx, camWy, viewW, viewH, p.z);
    ctx.save();
    if (p.kind === 'dust') {
      const r = p.size * (0.75 + t * 1.45);
      ctx.globalAlpha = Math.max(0, (1 - t) * 0.44);
      const dg = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, r);
      dg.addColorStop(0, p.color);
      dg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = dg;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, r * 1.25, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    if (p.kind === 'sand') {
      const fade = t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8;
      ctx.globalAlpha = Math.max(0, fade * 0.58);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, p.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      continue;
    }
    ctx.globalAlpha = Math.max(0, 1 - t);
    ctx.fillStyle = p.color;
    ctx.translate(s.x, s.y);
    ctx.rotate(t * 10);
    if (p.kind === 'bone') {
      ctx.fillRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      if (p.outline) {
        ctx.strokeStyle = p.outline;
        ctx.lineWidth = 1.2;
        ctx.strokeRect(-p.size / 2, -p.size / 4, p.size, p.size / 2);
      }
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (1 - t * 0.35), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Pass 2: Additive luminous flame plumes, embers, fireflies, bubbles, sparks, lightning & shockrings
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    if (p.kind === 'bone' || p.kind === 'blood' || p.kind === 'coin' || p.kind === 'dust' || p.kind === 'sand') continue;
    const t = p.age / p.maxAge;
    if (t >= 1) continue;
    const s = worldToScreen(p.wx, p.wy, camWx, camWy, viewW, viewH, p.z);
    const alpha = Math.pow(1 - t, 0.9);

    if (p.kind === 'firefly') {
      const pulse = 0.55 + Math.sin(p.age * 7.5 + p.wx * 3.1) * 0.45;
      const env = (t < 0.2 ? t / 0.2 : 1 - (t - 0.2) / 0.8) * pulse;
      const r = p.size * 2.8;
      const g = ctx.createRadialGradient(s.x, s.y, 0.5, s.x, s.y, r);
      g.addColorStop(0, '#f2ffd0');
      g.addColorStop(0.35, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = Math.max(0, env * 0.92);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'bubble') {
      const env = t < 0.15 ? t / 0.15 : 1 - (t - 0.15) / 0.85;
      const r = p.size * (0.9 + t * 0.35);
      ctx.globalAlpha = Math.max(0, env * 0.65);
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#e8fcff';
      ctx.beginPath();
      ctx.arc(s.x - r * 0.32, s.y - r * 0.32, Math.max(0.8, r * 0.26), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'shockring') {
      ctx.save();
      ctx.translate(s.x, s.y);
      ctx.scale(1, 0.5);
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = alpha * 0.85;
      ctx.lineWidth = 4.5 * (1 - t * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, p.size * (0.4 + t * 2.2), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    } else if (p.kind === 'lightning') {
      const rand = seededRand(p.wx * 97 + p.wy * 53 + p.age * 30);
      ctx.globalAlpha = alpha * 0.92;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * (1 - t * 0.5);
      ctx.beginPath();
      ctx.moveTo(s.x + (rand() - 0.5) * 14, s.y - 36);
      ctx.lineTo(s.x + (rand() - 0.5) * 20, s.y - 16);
      ctx.lineTo(s.x + (rand() - 0.5) * 16, s.y + 4);
      ctx.lineTo(s.x + (rand() - 0.5) * 12, s.y + 18);
      ctx.stroke();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(1, p.size * 0.35 * (1 - t * 0.5));
      ctx.stroke();
    } else if (p.kind === 'flame') {
      const r = p.size * (1.25 - t * 0.55);
      const g = ctx.createRadialGradient(s.x, s.y, 1, s.x, s.y, r * 2.2);
      g.addColorStop(0, `rgba(255, 248, 190, ${alpha * 0.9})`);
      g.addColorStop(0.45, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha * 0.85;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.kind === 'glow_spark' || p.kind === 'spark') {
      const vx = (p.vx - p.vy) * 4.2;
      const vy = (p.vx + p.vy) * 2.1 - p.vz * 0.08;
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = p.size * 0.65;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(s.x, s.y);
      ctx.lineTo(s.x - vx, s.y - vy);
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = p.size * 0.25;
      ctx.stroke();
    } else {
      // Soft glowing ember dot
      const r = p.size * (1 - t * 0.35);
      const g = ctx.createRadialGradient(s.x, s.y, 0.5, s.x, s.y, r * 2.2);
      g.addColorStop(0, '#fff4cc');
      g.addColorStop(0.4, p.color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.globalAlpha = alpha * 0.9;
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(s.x, s.y, r * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

export function renderFloatingTexts(
  ctx: CanvasRenderingContext2D,
  texts: FloatingText[],
  camWx: number,
  camWy: number,
  viewW: number,
  viewH: number
): void {
  for (const ft of texts) {
    const t = ft.age / ft.maxAge;
    if (t >= 1) continue;
    const s = worldToScreen(ft.wx, ft.wy, camWx, camWy, viewW, viewH, ft.z);
    const pop = ft.isCrit && t < 0.16 ? 1 + (0.16 - t) * 2.6 : 1;

    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(pop, pop);
    ctx.globalAlpha = t > 0.7 ? (1 - t) / 0.3 : 1;
    ctx.font = `${ft.isCrit ? '900' : '700'} ${ft.size}px "Cinzel", "Noto Sans KR", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3.8;
    ctx.strokeStyle = '#0c0908';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillStyle = ft.color;
    ctx.fillText(ft.text, 0, 0);
    ctx.restore();
  }
}
