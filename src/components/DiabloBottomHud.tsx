import { CHARACTERS } from '../game/characters';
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
  const otherId: CharacterId = hud.characterId === 'aoi' ? 'edel' : 'aoi';
  const otherCfg = CHARACTERS[otherId];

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
          {/* Portrait & Character Switcher */}
          <div id="hud-portrait-card" className="portrait-card">
            <div className={`portrait-frame ${hud.characterId === 'aoi' ? 'ring-aoi' : 'ring-edel'}`}>
              <img src={cfg.portraitUrl} alt={cfg.name} className="portrait-img" draggable={false} />
              <span className="portrait-level">LV.{hud.level}</span>
            </div>
            <div className="portrait-info">
              <div className="portrait-name">{cfg.name}</div>
              <div className="portrait-title">{cfg.title}</div>
              <button
                id="btn-switch-character"
                type="button"
                className="switch-char-btn"
                onClick={() => onSwitchCharacter(otherId)}
                title={`${otherCfg.name}(으)로 캐릭터 교체 [C]`}
              >
                <img src={otherCfg.portraitUrl} alt="" className="switch-thumb" />
                <span>{otherCfg.name} 교체<span className="label-desktop"> [C]</span></span>
              </button>
            </div>
          </div>

          <div className="hud-divider" />

          {/* Active Skills */}
          <div className="skills-cluster">
            <button
              id="skill-btn-1"
              type="button"
              className="skill-slot"
              onClick={onSkill1}
              title={`${cfg.skills.skill1.name}: ${cfg.skills.skill1.shortDesc}`}
            >
              <svg viewBox="0 0 48 48" className="skill-svg" aria-hidden="true">
                <defs>
                  <linearGradient id="slashGrad" x1="0" y1="1" x2="1" y2="0">
                    <stop offset="0%" stopColor={cfg.palette.slashSecondary} />
                    <stop offset="60%" stopColor={cfg.palette.slashPrimary} />
                    <stop offset="100%" stopColor="#fff7e0" />
                  </linearGradient>
                </defs>
                <rect width="48" height="48" rx="4" fill="#18120e" />
                <path
                  d="M9 37C12 20 26 9 41 10C31 16 21 25 18 39L9 37Z"
                  fill="url(#slashGrad)"
                  stroke="#0d0907"
                  strokeWidth="2"
                />
                <path d="M12 35L35 12" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
              <span className="skill-hotkey">1</span>
              <span className="skill-caption">{cfg.skills.skill1.name}</span>
              {s1CdPct > 0 && (
                <div className="skill-cd-overlay">
                  <div className="skill-cd-fill" style={{ height: `${s1CdPct}%` }} />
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
                  fill="rgba(255,123,0,0.22)"
                />
                <polygon
                  points="24,40 37,17 11,17"
                  stroke={cfg.palette.slashSecondary}
                  strokeWidth="1.8"
                  fill="none"
                />
                <circle cx="24" cy="24" r="4.5" fill="#fff2cc" />
              </svg>
              <span className="skill-hotkey">2</span>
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

          {/* Potion Belt */}
          <div className="potion-belt">
            <button
              id="potion-btn-hp"
              type="button"
              className="potion-slot hp"
              onClick={onDrinkHp}
              disabled={hud.hpPotions <= 0}
              title="생명력 물약 [Q] — 체력 48% 즉시 회복"
            >
              <span className="potion-key">Q</span>
              <div className="potion-flask flask-hp" />
              <span className="potion-count">{hud.hpPotions}</span>
            </button>
            <button
              id="potion-btn-mp"
              type="button"
              className="potion-slot mp"
              onClick={onDrinkMp}
              disabled={hud.mpPotions <= 0}
              title="마나 물약 [W] — 마나 55% 즉시 회복"
            >
              <span className="potion-key">W</span>
              <div className="potion-flask flask-mp" />
              <span className="potion-count">{hud.mpPotions}</span>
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
