import type { HudState } from '../types/game';

interface TopBarHudProps {
  hud: HudState;
  touchUiEnabled: boolean;
  onSummonWave: () => void;
  onToggleLoot: () => void;
  onToggleMap: () => void;
  onToggleMute: () => void;
  onToggleTouchUi: () => void;
  onReturnToSelect: () => void;
}

export function TopBarHud({
  hud,
  touchUiEnabled,
  onSummonWave,
  onToggleLoot,
  onToggleMap,
  onToggleMute,
  onToggleTouchUi,
  onReturnToSelect,
}: TopBarHudProps) {
  const target = hud.targetMonster;
  const targetPct = target ? Math.max(0, Math.min(100, (target.hp / target.maxHp) * 100)) : 0;

  return (
    <header className="top-hud" aria-label="상단 상태 표시줄">
      <div className="top-left-brand">
        <h1 className="game-title">창염의 성당</h1>
        <div className="zone-meta">
          <span id="hud-stage-badge" className={`stage-badge theme-${hud.stageTheme}`}>
            {hud.stage} / {hud.maxStages}층
          </span>
          <span className="zone-name">{hud.zoneName}</span>
          <span className="zone-sep">·</span>
          <span>토벌 {hud.kills}</span>
          <span className="zone-sep">·</span>
          <span>적 {hud.monstersAlive}</span>
          {hud.portalOpen && <span className="portal-ready-tag">포탈 개방</span>}
        </div>
      </div>

      <div className="top-center-slot">
        {target ? (
          <div
            id="monster-target-bar"
            className={`target-bar ${target.isBoss ? `is-boss elem-${target.bossElement ?? 'abyss'}` : target.isElite ? 'is-elite' : ''} ${
              target.portraitUrl ? 'has-portrait' : ''
            }`}
          >
            {target.portraitUrl && (
              <img
                src={target.portraitUrl}
                alt={target.name}
                className="target-boss-portrait"
                draggable={false}
              />
            )}
            <div className="target-bar-body">
              <div className="target-bar-header">
                <span className="target-level">LV.{target.level}</span>
                <span className="target-name">{target.name}</span>
                {target.title && <span className="target-title">— {target.title}</span>}
              </div>
              <div className="target-hp-track">
                <div className="target-hp-fill" style={{ width: `${targetPct}%` }} />
                <span className="target-hp-text">
                  {target.hp} / {target.maxHp}
                </span>
              </div>
            </div>
          </div>
        ) : (
          <div className="controls-hint-strip">
            <span><strong>좌클릭</strong> 이동·공격</span>
            <span><strong>E</strong> 스킬1</span>
            <span><strong>우클릭/R</strong> 궁극기</span>
            <span><strong>1~4/C</strong> 교대</span>
            <span><strong>Q/W</strong> 물약</span>
            <span><strong>I</strong> 가방</span>
          </div>
        )}
      </div>

      <div className="top-right-actions">
        <button
          id="btn-return-select"
          type="button"
          className="gothic-btn"
          onClick={onReturnToSelect}
          title="캐릭터 선택 화면으로 돌아가기"
        >
          <span className="label-desktop">캐릭터 선택</span>
          <span className="label-mobile">선택</span>
        </button>
        <button
          id="btn-summon-wave"
          type="button"
          className="gothic-btn accent"
          onClick={onSummonWave}
          title="주변에 스켈레톤 및 악마 무리를 즉시 소환합니다"
        >
          <span className="label-desktop">심연의 무리 소환</span>
          <span className="label-mobile">소환</span>
        </button>
        <button
          id="btn-toggle-touch-ui"
          type="button"
          className={`gothic-btn ${touchUiEnabled ? 'active' : ''}`}
          onClick={onToggleTouchUi}
          title="모바일 가상 조이스틱 및 액션 패드 표시/숨김"
        >
          <span className="label-desktop">모바일 패드</span>
          <span className="label-mobile">패드</span>
        </button>
        <button
          id="btn-toggle-loot"
          type="button"
          className={`gothic-btn ${hud.showLootLabels ? 'active' : ''}`}
          onClick={onToggleLoot}
        >
          <span className="label-desktop">전리품 [ALT]</span>
          <span className="label-mobile">템</span>
        </button>
        <button
          id="btn-toggle-map"
          type="button"
          className={`gothic-btn ${hud.showMinimap ? 'active' : ''}`}
          onClick={onToggleMap}
        >
          <span className="label-desktop">지도 [TAB]</span>
          <span className="label-mobile">지도</span>
        </button>
        <button
          id="btn-toggle-mute"
          type="button"
          className={`gothic-btn icon-only ${hud.muted ? '' : 'active'}`}
          onClick={onToggleMute}
          aria-label="사운드 토글"
          title={hud.muted ? '사운드 켜기' : '사운드 끄기'}
        >
          <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
            {hud.muted ? (
              <>
                <line x1="22" y1="9" x2="16" y2="15" />
                <line x1="16" y1="9" x2="22" y2="15" />
              </>
            ) : (
              <>
                <path d="M15.54 8.46a5 5 0 0 1 0 7.07" />
                <path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
              </>
            )}
          </svg>
        </button>
      </div>
    </header>
  );
}
