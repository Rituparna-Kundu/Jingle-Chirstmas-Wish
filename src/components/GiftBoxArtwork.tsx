import type { GiftBoxStyleId } from '../types';

export const GIFT_BOX_STYLES: Array<{
  id: GiftBoxStyleId;
  label: string;
  boxTop: string;
  boxFront: string;
  boxShade: string;
  ribbonColor: string;
  ribbonShade: string;
  ribbonHighlight: string;
  imageSrc?: string;
}> = [
  {
    id: 'kraft-berry',
    label: 'Kraft & Velvet',
    boxTop: '#a97f56',
    boxFront: '#8c633f',
    boxShade: '#5d3e24',
    ribbonColor: '#6d131d',
    ribbonShade: '#3d070e',
    ribbonHighlight: '#a12f3c',
  },
  {
    id: 'crimson-gold',
    label: 'Burgundy & Gold',
    boxTop: '#7a1923',
    boxFront: '#5d1119',
    boxShade: '#36070c',
    ribbonColor: '#d9b162',
    ribbonShade: '#98712c',
    ribbonHighlight: '#fae6ad',
  },
  {
    id: 'emerald-cream',
    label: 'Pine & Linen',
    boxTop: '#244d3c',
    boxFront: '#1a3a2d',
    boxShade: '#0d2119',
    ribbonColor: '#e9dcc6',
    ribbonShade: '#b8a283',
    ribbonHighlight: '#fffaf0',
  },
  {
    id: 'midnight-silver',
    label: 'Champagne & Silk',
    boxTop: '#c4a67c',
    boxFront: '#9c7f57',
    boxShade: '#695134',
    ribbonColor: '#e8e0d3',
    ribbonShade: '#b5aa98',
    ribbonHighlight: '#ffffff',
  },
  {
    id: 'gingerbread-cream',
    label: 'Gingerbread & Red',
    boxTop: '#f5e8d0',
    boxFront: '#e6d3b3',
    boxShade: '#b89f7c',
    ribbonColor: '#c9232b',
    ribbonShade: '#841016',
    ribbonHighlight: '#ff7068',
    imageSrc: '/gifts/gingerbread-cream.png',
  },
];

export function GiftBoxSvg({
  styleId,
  isOpen = false,
  className = '',
}: {
  styleId: GiftBoxStyleId;
  isOpen?: boolean;
  className?: string;
}) {
  const p = GIFT_BOX_STYLES.find((s) => s.id === styleId) ?? GIFT_BOX_STYLES[0];
  const gradId = `gift_${styleId}`;

  if (p.imageSrc) {
    return (
      <div
        className={`gift-img-wrap ${isOpen ? 'gift-img-wrap--open' : ''} ${className}`}
        data-export-role="gift-img-wrap"
      >
        {isOpen && <div className="gift-img-glow" aria-hidden="true" />}
        <img
          src={p.imageSrc}
          alt={p.label}
          className="gift-img-sprite"
          draggable={false}
        />
        {isOpen && (
          <svg viewBox="0 0 130 50" className="gift-img-sparkles" aria-hidden="true">
            <path d="M28 16 L30 22 L36 24 L30 26 L28 32 L26 26 L20 24 L26 22 Z" fill="#ffe799" />
            <path d="M100 10 L102 15 L107 17 L102 19 L100 24 L98 19 L93 17 L98 15 Z" fill="#ffe799" />
            <circle cx="65" cy="14" r="3" fill="#fff8de" />
          </svg>
        )}
      </div>
    );
  }

  return (
    <svg
      viewBox="0 0 130 112"
      className={className}
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`${gradId}_front`} x1="0" y1="0" x2="1" y2="0.2">
          <stop offset="0%" stopColor={p.boxTop} />
          <stop offset="52%" stopColor={p.boxFront} />
          <stop offset="100%" stopColor={p.boxShade} />
        </linearGradient>
        <linearGradient id={`${gradId}_ribbon`} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0%" stopColor={p.ribbonShade} />
          <stop offset="30%" stopColor={p.ribbonHighlight} />
          <stop offset="65%" stopColor={p.ribbonColor} />
          <stop offset="100%" stopColor={p.ribbonShade} />
        </linearGradient>
        <radialGradient id={`${gradId}_glow`} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor="#fff0b8" stopOpacity="0.92" />
          <stop offset="50%" stopColor="#ffb94f" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#ff941a" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* Soft warm floor shadow */}
      <ellipse cx="65" cy="100" rx="50" ry="8.5" fill="#070402" opacity="0.72" />

      {/* Subtle warm golden spill when opened */}
      {isOpen && (
        <ellipse cx="65" cy="48" rx="44" ry="20" fill={`url(#${gradId}_glow)`} />
      )}

      {/* Box base */}
      <rect x="20" y="50" width="90" height="50" rx="4" fill={`url(#${gradId}_front)`} />
      {/* Rim shadow under lid */}
      <rect x="20" y="50" width="90" height="7" fill="#080402" opacity="0.34" />
      {/* Vertical satin/velvet ribbon */}
      <rect x="57.5" y="50" width="15" height="50" fill={`url(#${gradId}_ribbon)`} />
      {/* Horizontal subtle belly band */}
      <rect x="20" y="72" width="90" height="10" fill={p.ribbonColor} opacity="0.22" />

      {/* Lid group with lift & tilt when opened */}
      <g
        style={{
          transform: isOpen ? 'translate(-9px, -25px) rotate(-18deg)' : 'translate(0, 0) rotate(0deg)',
          transformOrigin: '24px 50px',
          transition: 'transform 560ms cubic-bezier(0.22, 1, 0.36, 1)',
        }}
      >
        <rect x="14" y="36" width="102" height="16" rx="3.5" fill={`url(#${gradId}_front)`} />
        <rect x="14" y="36" width="102" height="3" rx="2" fill="#fff0d4" opacity="0.16" />
        <rect x="14" y="47" width="102" height="5" rx="2" fill="#0a0502" opacity="0.3" />
        <rect x="57.5" y="36" width="15" height="16" fill={`url(#${gradId}_ribbon)`} />

        {/* Draped velvet/silk bow loops */}
        <path
          d="M63 36 C44 17 30 33 58 37 Z"
          fill={p.ribbonColor}
          stroke={p.ribbonShade}
          strokeWidth="0.8"
        />
        <path
          d="M67 36 C86 17 100 33 72 37 Z"
          fill={p.ribbonColor}
          stroke={p.ribbonShade}
          strokeWidth="0.8"
        />
        <path
          d="M60 36 C48 26 42 30 57 35"
          fill="none"
          stroke={p.ribbonHighlight}
          strokeWidth="1.2"
          opacity="0.45"
        />
        <path
          d="M70 36 C82 26 88 30 73 35"
          fill="none"
          stroke={p.ribbonHighlight}
          strokeWidth="1.2"
          opacity="0.45"
        />
        {/* Short ribbon tails on lid */}
        <path d="M62 37 L48 49 L54 49 L64 38 Z" fill={p.ribbonShade} opacity="0.7" />
        <path d="M68 37 L82 49 L76 49 L66 38 Z" fill={p.ribbonShade} opacity="0.7" />
        <ellipse cx="65" cy="36" rx="6" ry="4.5" fill={p.ribbonColor} stroke={p.ribbonHighlight} strokeWidth="0.6" strokeOpacity="0.45" />
      </g>

      {/* Warm sparkles when opened */}
      {isOpen && (
        <g>
          <path d="M37 18 L39 24 L45 26 L39 28 L37 34 L35 28 L29 26 L35 24 Z" fill="#ffe799" />
          <path d="M94 12 L96 17 L101 19 L96 21 L94 26 L92 21 L87 19 L92 17 Z" fill="#ffe799" />
          <circle cx="66" cy="17" r="2.8" fill="#fff8de" />
        </g>
      )}
    </svg>
  );
}
