import { CHARACTERS, CHARACTER_ORDER } from '../game/characters';
import type { CharacterId, HudState } from '../types/game';

interface DiabloBottomHudProps {
  hud: HudState;
  onSkill1: () => void;
  onSkill2: () => void;
  onDrinkHp: () => void;
  onDrinkMp: () => void;
  onToggleInventory: () => void;
  onSwitchCharacter: (target?: CharacterId) => void;
}

export function DiabloBottomHud({
  hud,
  onSkill1,
  onSkill2,
  onDrinkHp,
  onDrinkMp,
  onToggleInventory,
  onSwitchCharacter,
}: DiabloBottomHudProps) {
  const cfg = CHARACTERS[hud.characterId];
  const hpPct = Math.max(0, Math.min(100, (hud.hp / Math.max(1, hud.maxHp)) * 100));
  const mpPct = Math.max(0, Math.min(100, (hud.mp / Math.max(1, hud.maxMp)) * 100));
  const xpPct = Math.max(0, Math.min(100, (hud.xp / Math.max(1, hud.xpToNext)) * 100));

  const s1CdPct = hud.skill1MaxCd > 0 ? Math.min(100, (hud.skill1Cd / hud.skill1MaxCd) * 100) : 0;
  const s2CdPct = hud.skill2MaxCd > 0 ? Math.min(100, (hud.skill2Cd / hud.skill2MaxCd) * 100) : 0;

  return (
    <footer className="diablo-hud-wrap" aria-label="전투 하단 인터페이스">
      {/* Left Red Life Orb */}
      <div id="orb-life" className="orb-shell orb-life" title={`체력: ${hud.hp} / ${hud.maxHp}`}>
        <div className="orb-bezel">
          <div className="orb-glass">
            <div className="orb-liquid liquid-life" style={{ height: `${hpPct}%` }}>
              <div className="orb-meniscus" />
            </div>
            <div className="orb-highlight" />
            <div className="orb-readout">
              <span className="orb-label">HP</span>
              <span className="orb-value">{hud.hp}</span>
              <span className="orb-max">/ {hud.maxHp}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Center Ornate Gothic Action Bar */}
      <div className="hud-center-bar">
        <div id="hud-xp-bar" className="xp-bar-track" title={`경험치: ${hud.xp} / ${hud.xpToNext}`}>
          <div className="xp-bar-fill" style={{ width: `${xpPct}%` }} />
        </div>

        <div className="hud-center-content">
          {/* Active Portrait & 4-Heroine Quick-Switch Strip */}
          <div id="hud-portrait-card" className="portrait-card">
            <div className={`portrait-frame ring-${hud.characterId}`}>
              <img src={cfg.portraitUrl} alt={cfg.name} className="portrait-img" draggable={false} />
              <span className="portrait-level">LV.{hud.level}</span>
            </div>
            <div className="portrait-info">
              <div className="portrait-name-row">
                <span className="portrait-name">{cfg.name}</span>
                <button
                  id="btn-switch-character"
                  type="button"
                  className="cycle-char-btn"
                  onClick={() => onSwitchCharacter()}
                  title="다음 캐릭터로 교대 [C]"
                >
                  교대<span className="label-desktop"> [C]</span>
                </button>
              </div>
              <div className="portrait-title">{cfg.title}</div>
              <div className="party-switch-strip" role="group" aria-label="4인 캐릭터 즉시 교대">
                {CHARACTER_ORDER.map((id, idx) => {
                  const c = CHARACTERS[id];
                  const isActive = id === hud.characterId;
                  return (
                    <button
                      key={id}
                      id={`btn-switch-${id}`}
                      type="button"
                      className={`party-thumb-btn ring-${id} ${isActive ? 'active' : ''}`}
                      onClick={() => onSwitchCharacter(id)}
                      title={`${c.name} · ${c.title} [${idx + 1}]`}
                    >
                      <img src={c.portraitUrl} alt={c.name} draggable={false} />
                      <span className="party-key">{idx + 1}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="hud-divider" />

          {/* Active Skills: E (Skill 1) & R / Right-Click (Skill 2 Ultimate) */}
          <div className="skills-cluster">
            <button
              id="skill-btn-1"
              type="button"
              className={`skill-slot ${hud.mp < cfg.skills.skill1.manaCost ? 'no-mana' : ''}`}
              onClick={onSkill1}
              title={`${cfg.skills.skill1.name} (MP ${cfg.skills.skill1.manaCost}): ${cfg.skills.skill1.shortDesc}`}
            >
              <svg viewBox="0 0 48 48" className="skill-svg" aria-hidden="true">
                <defs>
                  <linearGradient id={`s1Grad_${hud.characterId}`} x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor={cfg.palette.slashSecondary} />
                    <stop offset="60%" stopColor={cfg.palette.slashPrimary} />
                    <stop offset="100%" stopColor="#fff7e0" />
                  </linearGradient>
                </defs>
                <rect width="48" height="48" rx="4" fill="#18120e" />
                {cfg.attackMotion === 'spear' ? (
                  <>
                    <path d="M9 39L39 9" stroke={`url(#s1Grad_${hud.characterId})`} strokeWidth="4.2" strokeLinecap="round" />
                    <polygon points="41,7 30,11 37,18" fill="#fff7e0" />
                    <path d="M18 18L30 30" stroke={cfg.palette.accent} strokeWidth="2.4" strokeLinecap="round" />
                  </>
                ) : cfg.attackMotion === 'bow' ? (
                  <>
                    <path d="M11 36L36 12" stroke={cfg.palette.slashPrimary} strokeWidth="2.2" strokeLinecap="round" />
                    <path d="M12 28L38 18" stroke={cfg.palette.slashSpark} strokeWidth="2.4" strokeLinecap="round" />
                    <path d="M17 39L32 10" stroke="#ffffff" strokeWidth="2" strokeLinecap="round" />
                    <path d="M10 19L39 29" stroke={cfg.palette.slashSecondary} strokeWidth="2" strokeLinecap="round" />
                  </>
                ) : (
                  <>
                    <path
                      d="M9 37C12 20 26 9 41 10C31 16 21 25 18 39L9 37Z"
                      fill={`url(#s1Grad_${hud.characterId})`}
                      stroke="#0d0907"
                      strokeWidth="2"
                    />
                    <path d="M12 35L35 12" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
                  </>
                )}
              </svg>
              <span className="skill-hotkey">{cfg.skills.skill1.hotkey}</span>
              <span className="skill-mp-tag">{cfg.skills.skill1.manaCost} MP</span>
              <span className="skill-caption">{cfg.skills.skill1.name}</span>
              {hud.skill1Cd > 0 && (
                <div className="skill-cd-overlay">
                  <div className="skill-cd-fill" style={{ height: `${s1CdPct}%` }} />
                  <span className="skill-cd-text">{hud.skill1Cd.toFixed(1)}</span>
                </div>
              )}
            </button>

            <button
              id="skill-btn-2"
              type="button"
              className={`skill-slot skill-aoe ${hud.mp < cfg.skills.skill2.manaCost ? 'no-mana' : ''}`}
              onClick={onSkill2}
              title={`${cfg.skills.skill2.name} (MP ${cfg.skills.skill2.manaCost}): ${cfg.skills.skill2.shortDesc}`}
            >
              <svg viewBox="0 0 48 48" className="skill-svg" aria-hidden="true">
                <rect width="48" height="48" rx="4" fill="#16110e" />
                <circle cx="24" cy="24" r="16" stroke={cfg.palette.slashPrimary} strokeWidth="2.4" fill="none" />
                <polygon
                  points="24,8 37,31 11,31"
                  stroke={cfg.palette.slashSpark}
                  strokeWidth="2"
                  fill="rgba(255,123,0,0.18)"
                />
                <polygon
                  points="24,40 37,17 11,17"
                  stroke={cfg.palette.slashSecondary}
                  strokeWidth="1.8"
                  fill="none"
                />
                <circle cx="24" cy="24" r="4.5" fill="#fff2cc" />
              </svg>
              <span className="skill-hotkey">{cfg.skills.skill2.hotkey}</span>
              <span className="skill-mp-tag">{cfg.skills.skill2.manaCost} MP</span>
              <span className="skill-caption">{cfg.skills.skill2.name}</span>
              {hud.skill2Cd > 0 && (
                <div className="skill-cd-overlay">
                  <div className="skill-cd-fill" style={{ height: `${s2CdPct}%` }} />
                  <span className="skill-cd-text">{hud.skill2Cd.toFixed(1)}</span>
                </div>
              )}
            </button>
          </div>

          <div className="hud-divider" />

          {/* Infinite Cooldown Potion Skills (5s CD) */}
          <div className="potion-belt">
            <button
              id="potion-btn-hp"
              type="button"
              className={`potion-slot hp ${hud.hpPotionCd > 0 ? 'on-cd' : ''}`}
              onClick={onDrinkHp}
              title="생명력 물약 [Q] — 무제한 · 체력 48% 즉시 회복 (재사용 대기 5초)"
            >
              <span className="potion-key">Q</span>
              <div className="potion-flask flask-hp" />
              <span className="potion-count">∞</span>
              {hud.hpPotionCd > 0 && (
                <div className="potion-cd-overlay">
                  <div
                    className="potion-cd-fill"
                    style={{ height: `${Math.min(100, (hud.hpPotionCd / Math.max(0.1, hud.hpPotionMaxCd)) * 100)}%` }}
                  />
                  <span className="potion-cd-text">{hud.hpPotionCd.toFixed(1)}</span>
                </div>
              )}
            </button>
            <button
              id="potion-btn-mp"
              type="button"
              className={`potion-slot mp ${hud.mpPotionCd > 0 ? 'on-cd' : ''}`}
              onClick={onDrinkMp}
              title="마나 물약 [W] — 무제한 · 마나 55% 즉시 회복 (재사용 대기 5초)"
            >
              <span className="potion-key">W</span>
              <div className="potion-flask flask-mp" />
              <span className="potion-count">∞</span>
              {hud.mpPotionCd > 0 && (
                <div className="potion-cd-overlay">
                  <div
                    className="potion-cd-fill"
                    style={{ height: `${Math.min(100, (hud.mpPotionCd / Math.max(0.1, hud.mpPotionMaxCd)) * 100)}%` }}
                  />
                  <span className="potion-cd-text">{hud.mpPotionCd.toFixed(1)}</span>
                </div>
              )}
            </button>
          </div>

          <div className="hud-divider" />

          {/* Gold & Inventory Button */}
          <div className="hud-meta-cluster">
            <div id="hud-gold" className="gold-readout" title="보유 골드">
              <span className="gold-coin-dot" />
              <span className="gold-val">{hud.gold.toLocaleString()}</span>
              <span className="gold-unit">G</span>
            </div>
            <button
              id="btn-toggle-inventory"
              type="button"
              className={`inv-open-btn ${hud.inventoryOpen ? 'active' : ''}`}
              onClick={onToggleInventory}
            >
              <span>인벤토리<span className="label-desktop"> [I]</span></span>
              <span className="inv-cap">{hud.inventory.length}/24</span>
              {hud.unseenLootCount > 0 && (
                <span className="inv-badge">{hud.unseenLootCount}</span>
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Right Blue Mana Orb */}
      <div
        id="orb-mana"
        className={`orb-shell orb-mana ${hud.lowManaFlash > 0 ? 'flash-low' : ''}`}
        title={`마나: ${hud.mp} / ${hud.maxMp}`}
      >
        <div className="orb-bezel">
          <div className="orb-glass">
            <div className="orb-liquid liquid-mana" style={{ height: `${mpPct}%` }}>
              <div className="orb-meniscus" />
            </div>
            <div className="orb-highlight" />
            <div className="orb-readout">
              <span className="orb-label">MP</span>
              <span className="orb-value">{hud.mp}</span>
              <span className="orb-max">/ {hud.maxMp}</span>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
