import { useEffect, useRef, useState } from 'react';
import { CHARACTERS } from '../game/characters';
import type { HudState } from '../types/game';

interface MobileTouchControlsProps {
  hud: HudState;
  onMoveVector: (nx: number, ny: number) => void;
  onAttack: () => void;
  onSkill1: () => void;
  onSkill2: () => void;
  onDash: () => void;
  onPickup: () => void;
}

const MAX_STICK_RADIUS = 36;

export function MobileTouchControls({
  hud,
  onMoveVector,
  onAttack,
  onSkill1,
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

  const s1NoMana = hud.mp < cfg.skills.skill1.manaCost;
  const s1CdPct = hud.skill1MaxCd > 0 ? Math.min(100, (hud.skill1Cd / hud.skill1MaxCd) * 100) : 0;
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

      {/* Right 5-Button Radial Action Pad */}
      <div id="mobile-action-pad" className="mobile-action-pad">
        {/* Smart Loot / Shrine / Portal Button */}
        <button
          id="mobile-btn-pickup"
          type="button"
          className={`m-action-btn m-btn-pickup ${hud.portalOpen ? 'is-portal' : hud.nearbyLootCount > 0 ? 'has-loot' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onPickup();
          }}
          title={hud.nearestLootLabel ? `${hud.nearestLootLabel}` : '주변 전리품 줍기 / 포탈 이동'}
        >
          <span className="m-btn-label">{hud.portalOpen ? '포탈' : '줍기'}</span>
          {!hud.portalOpen && hud.nearbyLootCount > 0 && (
            <span className="m-loot-badge">{hud.nearbyLootCount}</span>
          )}
        </button>

        {/* Skill 1 (E) Button */}
        <button
          id="mobile-btn-skill1"
          type="button"
          className={`m-action-btn m-btn-skill1 ${s1NoMana ? 'no-mana' : ''}`}
          onPointerDown={(e) => {
            e.stopPropagation();
            e.preventDefault();
            lastPointerTsRef.current = Date.now();
            onSkill1();
          }}
          onClick={(e) => {
            e.stopPropagation();
            if (Date.now() - lastPointerTsRef.current > 350) {
              onSkill1();
            }
          }}
        >
          {hud.skill1Cd > 0 ? (
            <div className="m-cd-overlay solid">
              <div className="m-cd-fill" style={{ height: `${s1CdPct}%` }} />
              <span className="m-cd-text">{hud.skill1Cd.toFixed(1)}</span>
            </div>
          ) : (
            <>
              <span className="m-btn-sub">{cfg.skills.skill1.manaCost} MP</span>
              <span className="m-btn-label">스킬1</span>
            </>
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
          {hud.dashCd > 0 ? (
            <div className="m-cd-overlay solid">
              <div className="m-cd-fill" style={{ height: `${dashCdPct}%` }} />
              <span className="m-cd-text">{hud.dashCd.toFixed(1)}</span>
            </div>
          ) : (
            <span className="m-btn-label">회피</span>
          )}
        </button>

        {/* Ultimate Skill 2 (R) Button */}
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
          {hud.skill2Cd > 0 ? (
            <div className="m-cd-overlay solid">
              <div className="m-cd-fill" style={{ height: `${s2CdPct}%` }} />
              <span className="m-cd-text">{hud.skill2Cd.toFixed(1)}</span>
            </div>
          ) : (
            <>
              <span className="m-btn-sub">{cfg.skills.skill2.manaCost} MP</span>
              <span className="m-btn-label">궁극기</span>
            </>
          )}
        </button>

        {/* Primary Basic Attack Button (Auto-Combo / Rapid Fire on Hold) */}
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
            {cfg.attackMotion === 'spear' ? (
              <>
                <path d="M7 29L27 9" stroke={cfg.palette.slashPrimary} strokeWidth="3.2" strokeLinecap="round" />
                <polygon points="30,6 21,9 26,14" fill="#fff6e0" />
              </>
            ) : cfg.attackMotion === 'bow' ? (
              <>
                <path d="M12 7Q26 18 12 29" fill="none" stroke={cfg.palette.slashPrimary} strokeWidth="2.8" strokeLinecap="round" />
                <path d="M12 8L12 28" stroke="#a8f2ff" strokeWidth="1.4" />
                <path d="M7 18L29 18" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" />
                <polygon points="31,18 25,14 25,22" fill={cfg.palette.slashSpark} />
              </>
            ) : (
              <>
                <path
                  d="M8 28L25 8L28 11L11 31L8 28Z"
                  fill={cfg.palette.slashPrimary}
                  stroke="#fff6e0"
                  strokeWidth="1.4"
                />
                <path d="M6 21L15 30" stroke="#e3be78" strokeWidth="2.8" strokeLinecap="round" />
              </>
            )}
          </svg>
          <span className="m-btn-label">공격</span>
        </button>
      </div>
    </div>
  );
}
