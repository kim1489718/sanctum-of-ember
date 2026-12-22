import { CHARACTERS } from '../game/characters';
import type { CutInState } from '../types/game';

interface SkillCutInProps {
  cutIn: CutInState | null;
}

export function SkillCutIn({ cutIn }: SkillCutInProps) {
  if (!cutIn || !cutIn.active) return null;
  const cfg = CHARACTERS[cutIn.characterId];
  const isAoi = cutIn.characterId === 'aoi';

  return (
    <div
      key={cutIn.key}
      className={`skill-cutin-overlay ${isAoi ? 'theme-aoi' : 'theme-edel'}`}
      aria-hidden="true"
    >
      <div className="cutin-band">
        <div className="cutin-speedlines" />
        <img
          src={cfg.cutinUrl}
          alt=""
          className="cutin-image"
          draggable={false}
        />
        <div className="cutin-caption">
          <span className="cutin-en">{cfg.enName} // {cfg.title}</span>
          <strong className="cutin-skill">{cutIn.skillName}</strong>
        </div>
      </div>
    </div>
  );
}
