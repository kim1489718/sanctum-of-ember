import { useEffect, useRef, useState } from 'react';
import { CHARACTERS } from '../game/characters';
import type { HudState } from '../types/game';

interface MobileTouchControlsProps {
  hud: HudState;
  onMoveVector: (nx: number, ny: number) => void;
  onAttack: () => void;
  onSkill2: () => void;
  onDash: () => void;
  onPickup: () => void;
}

const MAX_STICK_RADIUS = 36;

export function MobileTouchControls({
  hud,
  onMoveVector,
  onAttack,
  onSkill2,
  onDash,
  onPickup,
}: MobileTouchControlsProps) {
  const cfg = CHARACTERS[hud.characterId];
  const stickRef = useRef<HTMLDivElement | null>(null);
  const activePointerRef = useRef<number | null>(null);
  const attackIntervalRef = useRef<number | null>(null);
  const lastPointerTsRef = useRef(0);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const clearAttackHold = () => {
    if (attackIntervalRef.current !== null) {
      window.clearInterval(attackIntervalRef.current);
      attackIntervalRef.current = null;
    }
  };

  useEffect(() => {
    return () => {
      clearAttackHold();
      onMoveVector(0, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const updateStickFromClient = (clientX: number, clientY: number) => {
    const el = stickRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(MAX_STICK_RADIUS, dist);
    const ang = Math.atan2(dy, dx);
    const kx = dist > 0.001 ? Math.cos(ang) * clamped : 0;
    const ky = dist > 0.001 ? Math.sin(ang) * clamped : 0;
    setKnob({ x: kx, y: ky, active: true });
    onMoveVector(kx / MAX_STICK_RADIUS, ky / MAX_STICK_RADIUS);
  };

  const handleStickDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    e.preventDefault();
    if (activePointerRef.current !== null) return;
    activePointerRef.current = e.pointerId;
    e.currentTarget.setPointerCapture(e.pointerId);
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickMove = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerRef.current !== e.pointerId) return;
    updateStickFromClient(e.clientX, e.clientY);
  };

  const handleStickEnd = (e: React.PointerEvent<HTMLDivElement>) => {
    e.stopPropagation();
    if (activePointerRef.current !== e.pointerId) return;
    activePointerRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMoveVector(0, 0);
  };

  const handleAttackDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    e.preventDefault();
    lastPointerTsRef.current = Date.now();
    clearAttackHold();
    onAttack();
    attackIntervalRef.current = window.setInterval(() => {
      onAttack();
    }, 140);
  };

  const handleAttackUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    clearAttackHold();
  };

  const s2NoMana = hud.mp < cfg.skills.skill2.manaCost;
  const s2CdPct = hud.skill2MaxCd > 0 ? Math.min(100, (hud.skill2Cd / hud.skill2MaxCd) * 100) : 0;
  const dashCdPct = hud.dashMaxCd > 0 ? Math.min(100, (hud.dashCd / hud.dashMaxCd) * 100) : 0;

  return (
    <div className="mobile-touch-layer" aria-label="모바일 터치 컨트롤">
      {/* Left Virtual Analog Joystick */}
      <div
        id="mobile-joystick"
        ref={stickRef}
        className={`mobile-joystick ${knob.active ? 'active' : ''}`}
        onPointerDown={handleStickDown}
        onPointerMove={handleStickMove}
        onPointerUp={handleStickEnd}
        onPointerCancel={handleStickEnd}
      >
        <div className="joystick-ring" />
        <div className="joystick-arrows" aria-hidden="true">
          <span className="arr-n" />
          <span className="arr-s" />
          <span className="arr-w" />
          <span className="arr-e" />
        </div>
        <div
          className="joystick-knob"
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* Right Radial Action Pad */}
      <div id="mobile-action-pad" className="mobile-action-pad">
        {/* Smart Loot / Shrine Button */}
        <button
          id="mobile-btn-pickup"
          type="button"
          className={`m-action-btn m-btn-pickup ${hud.nearbyLootCount > 0 ? 'has-loot' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onPickup();
          }}
          title={hud.nearestLootLabel ? `${hud.nearestLootLabel} 줍기` : '주변 전리품 줍기'}
        >
          <span className="m-btn-label">줍기</span>
          {hud.nearbyLootCount > 0 && (
            <span className="m-loot-badge">{hud.nearbyLootCount}</span>
          )}
        </button>

        {/* Dash / Dodge Button */}
        <button
          id="mobile-btn-dash"
          type="button"
          className="m-action-btn m-btn-dash"
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            lastPointerTsRef.current = Date.now();
            onDash();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastPointerTsRef.current > 350) {
              onDash();
            }
          }}
        >
          <span className="m-btn-label">회피</span>
          {hud.dashCd > 0 && (
            <div className="m-cd-overlay">
              <div className="m-cd-fill" style={{ height: `${dashCdPct}%` }} />
              <span className="m-cd-text">{hud.dashCd.toFixed(1)}</span>
            </div>
          )}
        </button>

        {/* AoE Skill 2 Button */}
        <button
          id="mobile-btn-skill2"
          type="button"
          className={`m-action-btn m-btn-skill2 ${s2NoMana ? 'no-mana' : ''}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            lastPointerTsRef.current = Date.now();
            onSkill2();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastPointerTsRef.current > 350) {
              onSkill2();
            }
          }}
        >
          <span className="m-btn-sub">{cfg.skills.skill2.manaCost} MP</span>
          <span className="m-btn-label">마법</span>
          {hud.skill2Cd > 0 && (
            <div className="m-cd-overlay">
              <div className="m-cd-fill" style={{ height: `${s2CdPct}%` }} />
              <span className="m-cd-text">{hud.skill2Cd.toFixed(1)}</span>
            </div>
          )}
        </button>

        {/* Primary Melee Slash (Auto-Combo on Hold) */}
        <button
          id="mobile-btn-attack"
          type="button"
          className="m-action-btn m-btn-attack"
          onPointerDown={handleAttackDown}
          onPointerUp={handleAttackUp}
          onPointerCancel={handleAttackUp}
          onPointerLeave={handleAttackUp}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastPointerTsRef.current > 350) {
              onAttack();
            }
          }}
        >
          <svg viewBox="0 0 36 36" className="m-atk-icon" aria-hidden="true">
            <path
              d="M8 28L25 8L28 11L11 31L8 28Z"
              fill={cfg.palette.slashPrimary}
              stroke="#fff6e0"
              strokeWidth="1.4"
            />
            <path d="M6 21L15 30" stroke="#e3be78" strokeWidth="2.8" strokeLinecap="round" />
          </svg>
          <span className="m-btn-label">공격</span>
        </button>
      </div>
    </div>
  );
}
