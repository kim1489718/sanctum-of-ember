import type { EquipSlot } from '../types/game';

interface ItemIconProps {
  slot: EquipSlot;
  color: string;
  size?: number;
}

export function ItemIcon({ slot, color, size = 34 }: ItemIconProps) {
  return (
    <svg width={size} height={size} viewBox="0 0 36 36" fill="none" aria-hidden="true">
      {slot === 'weapon' && (
        <g stroke="#0e0a08" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M9 27L26 7L29 10L12 30L9 27Z" fill={color} />
          <path d="M7 22L14 29" stroke="#e3be78" strokeWidth="3" strokeLinecap="round" />
          <path d="M6 30L10 26" stroke="#8a6028" strokeWidth="3" strokeLinecap="round" />
        </g>
      )}
      {slot === 'armor' && (
        <g stroke="#0e0a08" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M12 7L7 12L9 19L11 17L10 30H26L25 17L27 19L29 12L24 7L18 11L12 7Z" fill={color} />
          <path d="M18 11V29" stroke="#18120c" strokeWidth="1.6" />
          <circle cx="15" cy="18" r="1.3" fill="#f5d442" stroke="none" />
          <circle cx="21" cy="18" r="1.3" fill="#f5d442" stroke="none" />
          <circle cx="15" cy="23" r="1.3" fill="#f5d442" stroke="none" />
          <circle cx="21" cy="23" r="1.3" fill="#f5d442" stroke="none" />
        </g>
      )}
      {slot === 'helm' && (
        <g stroke="#0e0a08" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M6 19C6 11 11 7 18 7C25 7 30 11 30 19H6Z" fill={color} />
          <rect x="6" y="18" width="24" height="5" fill="#1e1a18" />
          <path d="M8 23Q18 28 28 23" fill="#121010" stroke="#0e0a08" />
          <path d="M8 20H28" stroke="#f5b822" strokeWidth="1.6" />
        </g>
      )}
      {slot === 'boots' && (
        <g stroke="#0e0a08" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M11 8H20V21L29 24V29H10V22L11 8Z" fill={color} />
          <path d="M11 13H20" stroke="#1a1410" strokeWidth="2" />
          <path d="M10 26H29" stroke="#e3be78" strokeWidth="1.4" />
        </g>
      )}
      {slot === 'ring' && (
        <g stroke="#0e0a08" strokeWidth="1.8">
          <circle cx="18" cy="20" r="8.5" stroke={color} strokeWidth="4.2" fill="none" />
          <circle cx="18" cy="20" r="10.2" stroke="#0e0a08" strokeWidth="1.2" fill="none" />
          <polygon points="18,6 22,12 18,16 14,12" fill={color} stroke="#0e0a08" strokeWidth="1.5" />
        </g>
      )}
      {slot === 'amulet' && (
        <g stroke="#0e0a08" strokeWidth="1.8" strokeLinejoin="round">
          <path d="M9 8Q18 22 27 8" stroke="#c89e4e" strokeWidth="2.2" fill="none" />
          <polygon points="18,15 24,22 18,30 12,22" fill={color} />
          <circle cx="18" cy="22" r="2.2" fill="#fff3cc" stroke="none" />
        </g>
      )}
    </svg>
  );
}
