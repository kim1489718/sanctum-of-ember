import type {
  AoeVfx,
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

    // Main vibrant tangerine crescent
    ctx.globalAlpha = alpha * 0.85;
    drawTaperedCrescent(ctx, rx, start, end, 28 * (1 - t * 0.5), pal.slashPrimary);

    // Secondary cobalt / ivory energy ribbon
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

    // Vertical additive flame pillars (Aoi) or radiant judgment lances (Edel)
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

        // Glowing flame column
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

        // Incandescent cobalt-white inner core
        ctx.fillStyle = 'rgba(210, 238, 255, 0.72)';
        ctx.beginPath();
        ctx.moveTo(px - w * 0.36, py);
        ctx.lineTo(px, py - curH * 0.82);
        ctx.lineTo(px + w * 0.36, py);
        ctx.closePath();
        ctx.fill();
      }
    } else {
      // Descending radiant judgment lances & light shafts for Edel
      const lances = [-rx * 0.52, -rx * 0.24, 0, rx * 0.24, rx * 0.52];
      lances.forEach((lx, idx) => {
        const dropOffset = (1 - Math.min(1, pPhase * 1.45)) * 195;
        const ly = -dropOffset + (idx % 2 === 0 ? 0 : 12);

        // Tall sky beam
        const bg = ctx.createLinearGradient(lx, ly, lx, ly - 175);
        bg.addColorStop(0, idx % 2 === 0 ? 'rgba(255, 255, 255, 0.92)' : 'rgba(110, 238, 255, 0.9)');
        bg.addColorStop(0.4, 'rgba(255, 128, 24, 0.45)');
        bg.addColorStop(1, 'rgba(56, 184, 204, 0)');
        ctx.fillStyle = bg;
        ctx.fillRect(lx - 10, ly - 175, 20, 180);

        // Lance blade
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

    // Glowing comet tail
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
  // Pass 1: Opaque / dark-outlined bone & blood debris
  for (const p of particles) {
    if (p.kind !== 'bone' && p.kind !== 'blood' && p.kind !== 'coin') continue;
    const t = p.age / p.maxAge;
    if (t >= 1) continue;
    const s = worldToScreen(p.wx, p.wy, camWx, camWy, viewW, viewH, p.z);
    ctx.save();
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

  // Pass 2: Additive luminous flame plumes, embers, velocity-stretched sparks & shockrings
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (const p of particles) {
    if (p.kind === 'bone' || p.kind === 'blood' || p.kind === 'coin') continue;
    const t = p.age / p.maxAge;
    if (t >= 1) continue;
    const s = worldToScreen(p.wx, p.wy, camWx, camWy, viewW, viewH, p.z);
    const alpha = Math.pow(1 - t, 0.9);

    if (p.kind === 'shockring') {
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
