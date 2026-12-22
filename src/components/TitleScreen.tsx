import { useEffect, useRef } from 'react';
import { CHARACTERS, CHARACTER_ORDER } from '../game/characters';

interface TitleScreenProps {
  muted: boolean;
  onStart: () => void;
  onToggleMute: () => void;
}

export function TitleScreen({ muted, onStart, onToggleMute }: TitleScreenProps) {
  const emberCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = emberCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    let w = (canvas.width = window.innerWidth);
    let h = (canvas.height = window.innerHeight);

    const embers = Array.from({ length: 42 }, () => ({
      x: Math.random() * w,
      y: Math.random() * h,
      vx: (Math.random() - 0.5) * 14,
      vy: -16 - Math.random() * 28,
      r: 1.2 + Math.random() * 2.4,
      alpha: 0.25 + Math.random() * 0.6,
      phase: Math.random() * Math.PI * 2,
      color: Math.random() > 0.3 ? '#ff922b' : '#ffe066',
    }));

    const onResize = () => {
      w = canvas.width = window.innerWidth;
      h = canvas.height = window.innerHeight;
    };
    window.addEventListener('resize', onResize);

    let last = performance.now();
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      ctx.clearRect(0, 0, w, h);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      for (const e of embers) {
        e.x += (e.vx + Math.sin(now * 0.0014 + e.phase) * 10) * dt;
        e.y += e.vy * dt;
        if (e.y < -12) {
          e.y = h + 12;
          e.x = Math.random() * w;
        }
        if (e.x < -12) e.x = w + 12;
        if (e.x > w + 12) e.x = -12;

        const flicker = 0.72 + Math.sin(now * 0.006 + e.phase) * 0.28;
        const g = ctx.createRadialGradient(e.x, e.y, 0.2, e.x, e.y, e.r * 4.5);
        g.addColorStop(0, '#fff4cc');
        g.addColorStop(0.35, e.color);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.globalAlpha = e.alpha * flicker;
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(e.x, e.y, e.r * 4.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', onResize);
    };
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onStart]);

  return (
    <section id="title-screen" className="title-screen" aria-label="창염의 성당 메인 타이틀">
      <div
        className="title-bg-art"
        style={{ backgroundImage: `url('assets/title_cathedral_bg.jpg')` }}
      />
      <div className="title-vignette" />
      <canvas ref={emberCanvasRef} className="title-ember-canvas" aria-hidden="true" />

      <div className="title-top-bar">
        <button
          id="btn-title-mute"
          type="button"
          className={`gothic-btn icon-only ${muted ? '' : 'active'}`}
          onClick={onToggleMute}
          aria-label="사운드 토글"
          title={muted ? '사운드 켜기' : '사운드 끄기'}
        >
          <svg
            width="16"
            height="16"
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
      </div>

      <div className="title-center-card">
        <div className="title-crest" aria-hidden="true">
          <svg width="56" height="56" viewBox="0 0 64 64" fill="none">
            <path d="M32 6L38 22L54 24L41 34L46 50L32 41L18 50L23 34L10 24L26 22L32 6Z" fill="#ff7b00" fillOpacity="0.22" stroke="#e3be78" strokeWidth="2.2" />
            <path d="M32 14L35.5 26L46 28L37 35L40 46L32 39L24 46L27 35L18 28L28.5 26L32 14Z" fill="#ff922b" stroke="#fff2cc" strokeWidth="1.2" />
            <circle cx="32" cy="31" r="4" fill="#fff7e0" />
          </svg>
        </div>

        <p className="title-en-sub">SANCTUM OF EMBER</p>
        <h1 className="title-main-ko">창염의 성당</h1>
        <div className="title-ornament-rule" aria-hidden="true" />
        <p className="title-tagline">
          꺼지지 않는 불씨를 품은 네 명의 집행관, 심연의 대성당으로 향하다
        </p>

        <div className="title-roster-preview" aria-label="플레이 가능한 4명의 집행관">
          {CHARACTER_ORDER.map((id) => {
            const c = CHARACTERS[id];
            return (
              <div key={id} className={`title-medallion ring-${id}`}>
                <img src={c.portraitUrl} alt={c.name} draggable={false} />
                <span>{c.name}</span>
              </div>
            );
          })}
        </div>

        <div className="title-actions">
          <button
            id="btn-title-start"
            type="button"
            className="title-start-btn"
            onClick={onStart}
          >
            게임 시작
          </button>
          <p className="title-hint">4인 실시간 교대 · 검 / 창 / 활 액션 RPG · 모바일 터치 지원</p>
        </div>
      </div>
    </section>
  );
}
