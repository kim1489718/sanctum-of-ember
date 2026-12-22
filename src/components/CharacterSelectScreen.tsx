import { useEffect, useRef, useState } from 'react';
import { CHARACTERS, CHARACTER_ORDER } from '../game/characters';
import { drawHeroineSprite } from '../game/renderCharacter';
import type { CharacterId } from '../types/game';

interface CharacterSelectScreenProps {
  selectedId: CharacterId;
  muted: boolean;
  onSelect: (id: CharacterId) => void;
  onDeploy: () => void;
  onBack: () => void;
  onToggleMute: () => void;
}

type PreviewAnimMode = 'walk' | 'idle' | 'attack';

function CharacterSpritePreview({ characterId }: { characterId: CharacterId }) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [mode, setMode] = useState<PreviewAnimMode>('walk');
  const modeRef = useRef<PreviewAnimMode>('walk');

  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let t = 0;
    let walkTime = 0;
    let atkSwing = 0;
    let combo = 0;
    let atkCooldown = 0.25;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      t += dt;

      const curMode = modeRef.current;
      if (curMode === 'walk') {
        const moveSpd = CHARACTERS[characterId].baseStats.moveSpeed;
        walkTime += dt * (moveSpd / 4.8) * 8.2;
        atkSwing = 0;
      } else if (curMode === 'attack') {
        walkTime = 0;
        atkCooldown -= dt;
        if (atkSwing > 0) {
          atkSwing = Math.max(0, atkSwing - dt / 0.42);
        } else if (atkCooldown <= 0) {
          atkSwing = 1.0;
          combo = (combo + 1) % 3;
          atkCooldown = 0.55;
        }
      } else {
        walkTime = 0;
        atkSwing = 0;
      }

      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const cw = 180;
      const ch = 152;
      if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
        canvas.width = Math.round(cw * dpr);
        canvas.height = Math.round(ch * dpr);
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      // Subtle warm stone dais under preview heroine
      const bg = ctx.createRadialGradient(cw / 2, ch - 26, 10, cw / 2, ch - 26, 72);
      bg.addColorStop(0, 'rgba(72, 54, 34, 0.55)');
      bg.addColorStop(1, 'rgba(12, 10, 8, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.ellipse(cw / 2, ch - 24, 68, 22, 0, 0, Math.PI * 2);
      ctx.fill();

      drawHeroineSprite(ctx, {
        characterId,
        sx: cw / 2,
        sy: ch - 22,
        facing: 0.4,
        isMoving: curMode === 'walk',
        moveTime: t,
        walkTime,
        attackSwing: atkSwing,
        comboStep: combo,
        hitFlash: 0,
        weaponRarity: 'rare',
        dashAlpha: 0,
      });

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [characterId]);

  return (
    <div className="cs-sprite-preview">
      <canvas
        ref={canvasRef}
        className="cs-sprite-canvas"
        aria-label={`${CHARACTERS[characterId].name} 인게임 스프라이트 모션 미리보기`}
      />
      <div className="cs-anim-tabs" role="group" aria-label="모션 미리보기 전환">
        {(['walk', 'idle', 'attack'] as PreviewAnimMode[]).map((m) => (
          <button
            key={m}
            type="button"
            className={`cs-anim-btn ${mode === m ? 'active' : ''}`}
            onClick={() => setMode(m)}
          >
            {m === 'walk' ? '걷기' : m === 'idle' ? '대기' : '공격'}
          </button>
        ))}
      </div>
    </div>
  );
}

export function CharacterSelectScreen({
  selectedId,
  muted,
  onSelect,
  onDeploy,
  onBack,
  onToggleMute,
}: CharacterSelectScreenProps) {
  const cfg = CHARACTERS[selectedId];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      if (k === '1') onSelect('aoi');
      else if (k === '2') onSelect('edel');
      else if (k === '3') onSelect('scarlet');
      else if (k === '4') onSelect('sylvia');
      else if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
        e.preventDefault();
        const idx = CHARACTER_ORDER.indexOf(selectedId);
        onSelect(CHARACTER_ORDER[(idx + 1) % CHARACTER_ORDER.length]);
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
        e.preventDefault();
        const idx = CHARACTER_ORDER.indexOf(selectedId);
        onSelect(CHARACTER_ORDER[(idx - 1 + CHARACTER_ORDER.length) % CHARACTER_ORDER.length]);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        onDeploy();
      } else if (e.key === 'Escape') {
        onBack();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [selectedId, onSelect, onDeploy, onBack]);

  const statRows = [
    { label: '최대 HP', val: `${cfg.baseStats.maxHp}`, pct: Math.min(100, (cfg.baseStats.maxHp / 330) * 100), col: '#d93838' },
    { label: '최대 MP', val: `${cfg.baseStats.maxMp}`, pct: Math.min(100, (cfg.baseStats.maxMp / 190) * 100), col: '#2f7be5' },
    { label: '공격력', val: `${cfg.baseStats.atk}`, pct: Math.min(100, (cfg.baseStats.atk / 36) * 100), col: '#ff8a24' },
    { label: '방어력', val: `${cfg.baseStats.def}`, pct: Math.min(100, (cfg.baseStats.def / 14) * 100), col: '#c9a66b' },
    { label: '치명타', val: `${Math.round(cfg.baseStats.critRate * 100)}%`, pct: Math.min(100, (cfg.baseStats.critRate / 0.32) * 100), col: '#f5d442' },
    { label: '이동속도', val: `${cfg.baseStats.moveSpeed.toFixed(1)}`, pct: Math.min(100, (cfg.baseStats.moveSpeed / 5.4) * 100), col: '#38c7b8' },
  ];

  return (
    <section
      id="character-select-screen"
      className={`char-select-screen theme-${selectedId}`}
      aria-label="출격 집행관 선택"
    >
      <div
        className="cs-bg-art"
        style={{ backgroundImage: `url('assets/title_cathedral_bg.jpg')` }}
      />
      <div className="cs-bg-shade" />

      <header className="cs-header">
        <button id="btn-select-back" type="button" className="gothic-btn" onClick={onBack}>
          ← 메인 타이틀
        </button>
        <div className="cs-header-titles">
          <span className="cs-header-en">CHOOSE YOUR EXECUTOR</span>
          <h1 className="cs-header-ko">출격 집행관 선택</h1>
        </div>
        <button
          id="btn-select-mute"
          type="button"
          className={`gothic-btn icon-only ${muted ? '' : 'active'}`}
          onClick={onToggleMute}
          aria-label="사운드 토글"
        >
          <svg
            width="15"
            height="15"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" fill="currentColor" />
            {muted ? (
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
      </header>

      <div className="cs-body-grid">
        {/* Left: 4 Character Selector Cards */}
        <nav className="cs-roster-col" aria-label="4인 집행관 목록">
          {CHARACTER_ORDER.map((id, idx) => {
            const c = CHARACTERS[id];
            const isSelected = id === selectedId;
            return (
              <button
                key={id}
                id={`char-card-${id}`}
                type="button"
                className={`cs-char-card ring-${id} ${isSelected ? 'selected' : ''}`}
                onClick={() => onSelect(id)}
              >
                <span className="cs-card-key">{idx + 1}</span>
                <div className="cs-card-thumb">
                  <img src={c.portraitUrl} alt={c.name} draggable={false} />
                </div>
                <div className="cs-card-meta">
                  <strong className="cs-card-name">{c.name}</strong>
                  <span className="cs-card-title">{c.title}</span>
                  <span className="cs-card-weapon">
                    {c.attackMotion === 'spear' ? '창' : c.attackMotion === 'bow' ? '활' : '검'} · {c.combatRole.split('·')[0].trim()}
                  </span>
                </div>
              </button>
            );
          })}
        </nav>

        {/* Center: Full Gothic Illustration + Live SD Sprite Motion Canvas */}
        <div className="cs-showcase-col">
          <div className={`cs-art-frame ring-${selectedId}`}>
            <img
              key={cfg.fullUrl}
              src={cfg.fullUrl}
              alt={`${cfg.name} 전신 일러스트`}
              className="cs-full-art"
              draggable={false}
            />
            <div className="cs-art-vignette" />
            <div className="cs-art-caption">
              <span className="cs-en-name">{cfg.enName}</span>
              <h2 className="cs-ko-name">{cfg.name}</h2>
              <p className="cs-ko-title">{cfg.title}</p>
            </div>
            <CharacterSpritePreview characterId={selectedId} />
          </div>
        </div>

        {/* Right: Stats, Weapon, 3-Skill Preview & Deploy CTA */}
        <aside className="cs-dossier-col" aria-label="캐릭터 상세 정보">
          <div className="cs-dossier-section">
            <div className="cs-weapon-banner">
              <span className="cs-sec-label">전용 무기</span>
              <strong className="cs-weapon-name">{cfg.weaponName}</strong>
              <span className="cs-role-desc">{cfg.combatRole}</span>
            </div>
          </div>

          <div className="cs-dossier-section">
            <h3 className="cs-sec-heading">기본 능력치</h3>
            <div className="cs-stats-list">
              {statRows.map((row) => (
                <div key={row.label} className="cs-stat-row">
                  <span className="cs-stat-lbl">{row.label}</span>
                  <div className="cs-stat-track">
                    <div
                      className="cs-stat-fill"
                      style={{ width: `${row.pct}%`, background: row.col }}
                    />
                  </div>
                  <strong className="cs-stat-val">{row.val}</strong>
                </div>
              ))}
            </div>
          </div>

          <div className="cs-dossier-section">
            <h3 className="cs-sec-heading">전투 스킬 미리보기</h3>
            <div className="cs-skill-list">
              <div className="cs-skill-item">
                <div className="cs-skill-top">
                  <span className="cs-skill-key">좌클릭</span>
                  <strong>{cfg.basicAttack.name}</strong>
                  <span className="cs-skill-meta">기본 공격 · {cfg.basicAttack.cooldown.toFixed(2)}s</span>
                </div>
                <p className="cs-skill-desc">{cfg.basicAttack.shortDesc}</p>
              </div>
              <div className="cs-skill-item">
                <div className="cs-skill-top">
                  <span className="cs-skill-key accent">E</span>
                  <strong>{cfg.skills.skill1.name}</strong>
                  <span className="cs-skill-meta">
                    {cfg.skills.skill1.manaCost} MP · {cfg.skills.skill1.cooldown.toFixed(1)}s
                  </span>
                </div>
                <p className="cs-skill-desc">{cfg.skills.skill1.shortDesc}</p>
              </div>
              <div className="cs-skill-item ult">
                <div className="cs-skill-top">
                  <span className="cs-skill-key ult">우클릭 / R</span>
                  <strong>{cfg.skills.skill2.name}</strong>
                  <span className="cs-skill-meta">
                    {cfg.skills.skill2.manaCost} MP · {cfg.skills.skill2.cooldown.toFixed(1)}s
                  </span>
                </div>
                <p className="cs-skill-desc">{cfg.skills.skill2.shortDesc}</p>
              </div>
            </div>
          </div>

          <div className="cs-deploy-wrap">
            <button
              id="btn-deploy-dungeon"
              type="button"
              className="cs-deploy-btn"
              onClick={onDeploy}
            >
              {cfg.name}{cfg.id === 'scarlet' ? '으로' : '로'} 성당 출격
            </button>
            <p className="cs-switch-note">던전 안에서도 숫자키 1~4 또는 C 키로 언제든 교대할 수 있습니다</p>
          </div>
        </aside>
      </div>
    </section>
  );
}
