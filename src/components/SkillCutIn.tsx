import type { CutInState } from '../types/game';

interface SkillCutInProps {
  cutIn: CutInState | null;
}

export function SkillCutIn({ cutIn }: SkillCutInProps) {
  if (!cutIn || !cutIn.active) return null;
  const isBoss = cutIn.kind === 'boss';

  return (
    <div
      key={cutIn.key}
      className={`skill-cutin-overlay theme-${cutIn.themeKey} ${isBoss ? 'is-boss-cutin' : ''}`}
      aria-hidden="true"
    >
      <div className="cutin-band">
        <div className="cutin-speedlines" />
        <img
          src={cutIn.imageUrl}
          alt=""
          className="cutin-image"
          draggable={false}
        />
        <div className="cutin-caption">
          <span className="cutin-en">{cutIn.subtitle}</span>
          <strong className="cutin-skill">{cutIn.skillName}</strong>
        </div>
      </div>
    </div>
  );
}
