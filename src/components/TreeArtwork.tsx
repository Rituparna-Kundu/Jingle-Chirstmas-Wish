import type { DecorationVariant, TreeStyleId } from '../types';

export const TREE_STYLES: Array<{
  id: TreeStyleId;
  label: string;
  subtitle: string;
  imageSrc: string;
}> = [
  {
    id: 'classic-pine',
    label: 'Classic Pine',
    subtitle: 'Warm living room evergreen',
    imageSrc: '/trees/classic-pine.jpg?v=3',
  },
  {
    id: 'snowy-spruce',
    label: 'Frosted Spruce',
    subtitle: 'Softly snow-dusted curtains',
    imageSrc: '/trees/snowy-spruce.jpg?v=3',
  },
  {
    id: 'nordic-minimal',
    label: 'Noble Fir',
    subtitle: 'Heritage apartment fir',
    imageSrc: '/trees/nordic-minimal.jpg?v=3',
  },
];

export const DECORATION_PALETTE: Array<{
  kind: DecorationVariant;
  label: string;
  group: 'ornament' | 'light' | 'star';
}> = [
  { kind: 'velvet-bow', label: 'Bow', group: 'ornament' },
  { kind: 'bauble-burgundy', label: 'Burgundy', group: 'ornament' },
  { kind: 'bauble-champagne', label: 'Glitter', group: 'ornament' },
  { kind: 'bauble-glass', label: 'Glass', group: 'ornament' },
  { kind: 'snowflake', label: 'Snowflake', group: 'ornament' },
  { kind: 'nutcracker', label: 'Soldier', group: 'ornament' },
  { kind: 'rocking-horse', label: 'Horse', group: 'ornament' },
  { kind: 'pearl-garland', label: 'Pearls', group: 'ornament' },
  { kind: 'light-warm', label: 'Lights', group: 'light' },
  { kind: 'star-gold', label: 'Star', group: 'star' },
];

/**
 * Shared SVG gradients and filters so every ornament renders with realistic
 * velvet folds, brushed brass caps, glass reflections, glitter sparkle, and
 * warm incandescent light blooms.
 */
export function RealisticOrnamentDefs({ idPrefix = '' }: { idPrefix?: string }) {
  const p = idPrefix;
  return (
    <defs>
      {/* Velvet burgundy bow */}
      <linearGradient id={`${p}velvetLeft`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#721420" />
        <stop offset="45%" stopColor="#3e070e" />
        <stop offset="85%" stopColor="#601019" />
        <stop offset="100%" stopColor="#260307" />
      </linearGradient>
      <linearGradient id={`${p}velvetRight`} x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#7c1724" />
        <stop offset="50%" stopColor="#36050b" />
        <stop offset="100%" stopColor="#220306" />
      </linearGradient>
      <linearGradient id={`${p}velvetTail`} x1="0" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#2b0408" />
        <stop offset="35%" stopColor="#5d0e17" />
        <stop offset="85%" stopColor="#3f070e" />
        <stop offset="100%" stopColor="#230306" />
      </linearGradient>
      <radialGradient id={`${p}velvetKnot`} cx="35%" cy="32%" r="70%">
        <stop offset="0%" stopColor="#8a1d29" />
        <stop offset="65%" stopColor="#42070e" />
        <stop offset="100%" stopColor="#1e0205" />
      </radialGradient>

      {/* Deep oxblood / burgundy glass bauble */}
      <radialGradient id={`${p}burgundySphere`} cx="32%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#b02c39" />
        <stop offset="28%" stopColor="#6e0e18" />
        <stop offset="70%" stopColor="#36040a" />
        <stop offset="100%" stopColor="#170204" />
      </radialGradient>

      {/* Champagne glitter gold sphere */}
      <radialGradient id={`${p}champagneSphere`} cx="34%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#fff1cc" />
        <stop offset="38%" stopColor="#d8b67b" />
        <stop offset="75%" stopColor="#94713c" />
        <stop offset="100%" stopColor="#4c3518" />
      </radialGradient>

      {/* Clear mercury glass sphere */}
      <radialGradient id={`${p}glassSphere`} cx="35%" cy="30%" r="72%">
        <stop offset="0%" stopColor="#fff8ea" stopOpacity="0.52" />
        <stop offset="40%" stopColor="#c4a67c" stopOpacity="0.18" />
        <stop offset="78%" stopColor="#3f2d1b" stopOpacity="0.46" />
        <stop offset="100%" stopColor="#fff0cc" stopOpacity="0.65" />
      </radialGradient>

      {/* Metallic chrome/brass cap */}
      <linearGradient id={`${p}brassCap`} x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stopColor="#856534" />
        <stop offset="38%" stopColor="#f5de9c" />
        <stop offset="65%" stopColor="#c9a259" />
        <stop offset="100%" stopColor="#5e441e" />
      </linearGradient>

      {/* Warm incandescent fairy light halo */}
      <radialGradient id={`${p}warmBulbGlow`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fffdf2" stopOpacity="1" />
        <stop offset="18%" stopColor="#ffe5a8" stopOpacity="0.88" />
        <stop offset="44%" stopColor="#ffc25e" stopOpacity="0.32" />
        <stop offset="76%" stopColor="#ff9b36" stopOpacity="0.08" />
        <stop offset="100%" stopColor="#ff881a" stopOpacity="0" />
      </radialGradient>

      {/* Radiant glowing star topper */}
      <radialGradient id={`${p}starAura`} cx="50%" cy="50%" r="50%">
        <stop offset="0%" stopColor="#fffdf0" stopOpacity="0.96" />
        <stop offset="24%" stopColor="#ffe194" stopOpacity="0.6" />
        <stop offset="56%" stopColor="#ffac42" stopOpacity="0.2" />
        <stop offset="100%" stopColor="#ff941a" stopOpacity="0" />
      </radialGradient>
      <linearGradient id={`${p}starGoldFacetA`} x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stopColor="#fffdf2" />
        <stop offset="60%" stopColor="#ffd878" />
        <stop offset="100%" stopColor="#c48a28" />
      </linearGradient>
      <linearGradient id={`${p}starGoldFacetB`} x1="1" y1="0" x2="0" y2="1">
        <stop offset="0%" stopColor="#f5c967" />
        <stop offset="100%" stopColor="#9e6718" />
      </linearGradient>

      {/* Legacy bauble gradient */}
      <radialGradient id={`${p}tealSphere`} cx="32%" cy="28%" r="72%">
        <stop offset="0%" stopColor="#72e0d2" />
        <stop offset="45%" stopColor="#1f857b" />
        <stop offset="100%" stopColor="#0c3a35" />
      </radialGradient>

      {/* Pearl bead gradient */}
      <radialGradient id={`${p}pearlBead`} cx="34%" cy="30%" r="68%">
        <stop offset="0%" stopColor="#fffdf7" />
        <stop offset="50%" stopColor="#ebd8ba" />
        <stop offset="100%" stopColor="#9e7f54" />
      </radialGradient>

      {/* Soft contact drop shadow to anchor ornaments into pine needles */}
      <filter id={`${p}ornamentShadow`} x="-45%" y="-45%" width="190%" height="190%">
        <feDropShadow dx="0" dy="3" stdDeviation="2.6" floodColor="#090402" floodOpacity="0.7" />
      </filter>
    </defs>
  );
}

export function DecorationGlyph({
  kind,
  index = 0,
  idPrefix = '',
}: {
  kind: DecorationVariant;
  index?: number;
  idPrefix?: string;
}) {
  const p = idPrefix;
  switch (kind) {
    case 'velvet-bow':
    case 'ribbon-bow':
      return (
        <g filter={`url(#${p}ornamentShadow)`} transform="scale(1.06)">
          {/* Long flowing ribbon tails */}
          <path
            d="M-3 3 C-9 11 -16 20 -20 31 L-12 27 L-8 31 C-4 21 -1 12 0 4 Z"
            fill={`url(#${p}velvetTail)`}
          />
          <path
            d="M3 3 C10 11 16 20 20 31 L12 27 L8 31 C4 21 1 12 0 4 Z"
            fill={`url(#${p}velvetTail)`}
          />
          <path
            d="M-4 6 C-9 13 -13 21 -16 28"
            fill="none"
            stroke="#942633"
            strokeWidth="1.2"
            opacity="0.45"
          />
          <path
            d="M4 6 C9 13 13 21 16 28"
            fill="none"
            stroke="#8a202c"
            strokeWidth="1.1"
            opacity="0.4"
          />

          {/* Left pleated loop */}
          <path
            d="M-2 -1 C-10 -12 -26 -14 -27 -2 C-28 8 -14 10 -2 3 Z"
            fill={`url(#${p}velvetLeft)`}
          />
          <path
            d="M-4 -1 C-12 -6 -19 -6 -22 -1"
            fill="none"
            stroke="#9c2a37"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.38"
          />
          <path
            d="M-4 2 C-12 5 -18 5 -22 3"
            fill="none"
            stroke="#1e0205"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Right pleated loop */}
          <path
            d="M2 -1 C10 -12 26 -14 27 -2 C28 8 14 10 2 3 Z"
            fill={`url(#${p}velvetRight)`}
          />
          <path
            d="M4 -1 C12 -6 19 -6 22 -1"
            fill="none"
            stroke="#a32f3d"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.36"
          />
          <path
            d="M4 2 C12 5 18 5 22 3"
            fill="none"
            stroke="#1e0205"
            strokeWidth="1.4"
            strokeLinecap="round"
            opacity="0.6"
          />

          {/* Center velvet knot */}
          <rect x="-5.5" y="-5" width="11" height="10.5" rx="4.2" fill={`url(#${p}velvetKnot)`} />
          <path
            d="M-3.2 -2 Q0 -4.2 3.2 -2"
            fill="none"
            stroke="#b5404d"
            strokeWidth="1"
            opacity="0.45"
          />
        </g>
      );

    case 'bauble-burgundy':
    case 'bauble-red':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <line x1="0" y1="-21" x2="0" y2="-13" stroke="#d4af68" strokeWidth="0.8" opacity="0.8" />
          <circle cx="0" cy="-16" r="2.1" fill="none" stroke="#e8c87e" strokeWidth="1" />
          <rect x="-3.8" y="-14.2" width="7.6" height="4.8" rx="1.4" fill={`url(#${p}brassCap)`} />
          <circle cx="0" cy="0" r="13.2" fill={`url(#${p}burgundySphere)`} />
          <path
            d="M-7.2 -5.2 Q-5.8 -9.2 -2 -9.5 Q-3 -5.8 -6.2 -3.3 Z"
            fill="#ffdcb3"
            opacity="0.58"
          />
          <circle cx="-4.3" cy="-4.3" r="1.3" fill="#fff7e6" opacity="0.85" />
          <path
            d="M-5.8 8.2 Q0 11.8 6.5 7.9"
            fill="none"
            stroke="#f5a55b"
            strokeWidth="1.3"
            strokeLinecap="round"
            opacity="0.28"
          />
        </g>
      );

    case 'bauble-champagne':
    case 'bauble-gold':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <line x1="0" y1="-21" x2="0" y2="-13" stroke="#d4af68" strokeWidth="0.8" opacity="0.8" />
          <circle cx="0" cy="-16" r="2.1" fill="none" stroke="#f0d592" strokeWidth="1" />
          <rect x="-3.8" y="-14.2" width="7.6" height="4.8" rx="1.4" fill={`url(#${p}brassCap)`} />
          <circle cx="0" cy="0" r="12.9" fill={`url(#${p}champagneSphere)`} />
          <g fill="#fff8de" opacity="0.85">
            <circle cx="-6" cy="-5" r="0.9" />
            <circle cx="-2" cy="-8" r="0.7" />
            <circle cx="4" cy="-6" r="1.0" />
            <circle cx="-8" cy="1" r="0.8" />
            <circle cx="-3" cy="-1" r="1.1" />
            <circle cx="2" cy="-2" r="0.7" />
            <circle cx="7" cy="0" r="0.9" />
            <circle cx="-5" cy="6" r="0.8" />
            <circle cx="0" cy="4" r="1.0" />
            <circle cx="5" cy="5" r="0.8" />
            <circle cx="2" cy="8" r="0.7" />
            <circle cx="-2" cy="8" r="0.6" />
          </g>
          <g fill="#61421a" opacity="0.35">
            <circle cx="-5" cy="-1" r="0.8" />
            <circle cx="4" cy="2" r="0.9" />
            <circle cx="0" cy="-4" r="0.8" />
            <circle cx="6" cy="-3" r="0.7" />
            <circle cx="-4" cy="4" r="0.8" />
          </g>
        </g>
      );

    case 'bauble-glass':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <line x1="0" y1="-21" x2="0" y2="-13" stroke="#d4af68" strokeWidth="0.8" opacity="0.8" />
          <circle cx="0" cy="-16" r="2.1" fill="none" stroke="#f0d592" strokeWidth="1" />
          <rect x="-3.8" y="-14.2" width="7.6" height="4.8" rx="1.4" fill={`url(#${p}brassCap)`} />
          <circle
            cx="0"
            cy="0"
            r="13.2"
            fill={`url(#${p}glassSphere)`}
            stroke="#f5e3bf"
            strokeWidth="0.85"
            strokeOpacity="0.65"
          />
          <g stroke="#fff1cc" strokeWidth="0.95" strokeLinecap="round" opacity="0.9">
            <line x1="0" y1="-8.2" x2="0" y2="8.2" />
            <line x1="-7.1" y1="-4.1" x2="7.1" y2="4.1" />
            <line x1="-7.1" y1="4.1" x2="7.1" y2="-4.1" />
            <path d="M-2.2 -5.2 L0 -3.4 L2.2 -5.2" fill="none" />
            <path d="M-2.2 5.2 L0 3.4 L2.2 5.2" fill="none" />
          </g>
          <path
            d="M-8.6 -3.3 A9.8 9.8 0 0 1 -2.8 -9.2"
            fill="none"
            stroke="#ffffff"
            strokeWidth="1.6"
            strokeLinecap="round"
            opacity="0.7"
          />
          <circle cx="5.2" cy="6.2" r="1.2" fill="#ffebc2" opacity="0.6" />
        </g>
      );

    case 'snowflake':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <line x1="0" y1="-21" x2="0" y2="-15" stroke="#d4af68" strokeWidth="0.7" opacity="0.7" />
          <g stroke="#f5e6c8" strokeWidth="1.5" strokeLinecap="round">
            {[0, 60, 120, 180, 240, 300].map((angle) => (
              <g key={angle} transform={`rotate(${angle})`}>
                <line x1="0" y1="0" x2="0" y2="-15" />
                <path d="M-3.3 -9 L0 -6.2 L3.3 -9" fill="none" strokeWidth="1.15" />
                <path d="M-2.1 -12.6 L0 -10.8 L2.1 -12.6" fill="none" strokeWidth="1" />
                <circle cx="0" cy="-15" r="1" fill="#fffaf0" stroke="none" />
              </g>
            ))}
          </g>
          <circle cx="0" cy="0" r="2.5" fill="#fff7e2" />
        </g>
      );

    case 'nutcracker':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <line x1="0" y1="-25" x2="0" y2="-19" stroke="#d4af68" strokeWidth="0.8" opacity="0.8" />
          <rect x="-7.5" y="16.5" width="15" height="3.2" rx="1" fill="#472814" stroke="#d4af68" strokeWidth="0.7" />
          <rect x="-5.2" y="10" width="4.4" height="6.8" rx="1" fill="#171413" />
          <rect x="0.8" y="10" width="4.4" height="6.8" rx="1" fill="#171413" />
          <rect x="-5.2" y="10" width="4.4" height="1.5" fill="#d9b25f" />
          <rect x="0.8" y="10" width="4.4" height="1.5" fill="#d9b25f" />
          <rect x="-5.8" y="-2" width="11.6" height="12.5" rx="1.6" fill="#8f1822" />
          <line x1="-4.5" y1="0.8" x2="4.5" y2="0.8" stroke="#f0cd75" strokeWidth="1.2" />
          <line x1="-4.5" y1="3.8" x2="4.5" y2="3.8" stroke="#f0cd75" strokeWidth="1.2" />
          <rect x="-5.8" y="6.8" width="11.6" height="2" fill="#1e1917" />
          <rect x="-2" y="6.4" width="4" height="2.8" rx="0.5" fill="#f0cd75" />
          <rect x="-8.4" y="-1.5" width="3" height="10" rx="1.2" fill="#7c141c" />
          <rect x="5.4" y="-1.5" width="3" height="10" rx="1.2" fill="#7c141c" />
          <circle cx="-6.9" cy="8.5" r="1.4" fill="#e8cfb5" />
          <circle cx="6.9" cy="8.5" r="1.4" fill="#e8cfb5" />
          <rect x="-6.6" y="-10.5" width="13.2" height="7" rx="2" fill="#efeae1" />
          <rect x="-4.8" y="-10.8" width="9.6" height="8.5" rx="2.5" fill="#ecc7a4" />
          <circle cx="-2" cy="-7.6" r="0.8" fill="#1c1614" />
          <circle cx="2" cy="-7.6" r="0.8" fill="#1c1614" />
          <path d="M-3.5 -5 Q0 -6.4 3.5 -5 Q1.8 -3.6 0 -4.4 Q-1.8 -3.6 -3.5 -5 Z" fill="#211b19" />
          <rect x="-2.2" y="-3.8" width="4.4" height="3.2" rx="1" fill="#f4efe6" />
          <rect x="-5.6" y="-19.5" width="11.2" height="8.8" rx="1.4" fill="#7d131d" />
          <rect x="-6.2" y="-12" width="12.4" height="1.8" rx="0.8" fill="#e6be6a" />
          <circle cx="0" cy="-16" r="1.8" fill="#f2d282" />
        </g>
      );

    case 'rocking-horse':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <line x1="0" y1="-21" x2="0" y2="-11" stroke="#d4af68" strokeWidth="0.75" opacity="0.75" />
          <path
            d="M-19 10 Q0 19.5 19 9"
            fill="none"
            stroke="#c99d4f"
            strokeWidth="2.8"
            strokeLinecap="round"
          />
          <path
            d="M-19 10 Q0 19.5 19 9"
            fill="none"
            stroke="#f7e3ab"
            strokeWidth="0.9"
            strokeLinecap="round"
            opacity="0.7"
          />
          <line x1="-8" y1="3" x2="-11" y2="12.5" stroke="#efe4d2" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="-4" y1="4" x2="-5" y2="13.5" stroke="#dfd0b8" strokeWidth="2.8" strokeLinecap="round" />
          <line x1="5" y1="3" x2="8.5" y2="12.5" stroke="#efe4d2" strokeWidth="3.2" strokeLinecap="round" />
          <line x1="8.5" y1="3" x2="11.5" y2="11.5" stroke="#dfd0b8" strokeWidth="2.8" strokeLinecap="round" />
          <path d="M-10 -2 C-17 -3 -19 4 -14 7 C-12 3 -10 1 -9 0 Z" fill="#d4bf9e" />
          <ellipse cx="-1" cy="1.2" rx="10.8" ry="5.5" fill="#f3eadb" />
          <path d="M-5.5 -4 Q0 -1 5.5 -4 L4.5 2 Q0 4 -4.5 2 Z" fill="#8c1a24" />
          <path d="M-4.5 2 Q0 4 4.5 2" fill="none" stroke="#e6c06c" strokeWidth="1" />
          <path
            d="M5.5 -1 L11 -11.5 L14.5 -10.5 L16.5 -6 L13.5 -4.2 L10.5 -5.8 L9.5 1 Z"
            fill="#f3eadb"
          />
          <path d="M6 -3.5 L10 -10.5" stroke="#c8ad84" strokeWidth="2.2" strokeLinecap="round" />
          <polygon points="10.5,-11.5 12,-14.8 13,-10.8" fill="#efe4d2" />
          <circle cx="13.2" cy="-8.2" r="0.8" fill="#2b1e16" />
          <path d="M15 -6.5 L10 -5.5" stroke="#d9ae57" strokeWidth="0.9" />
        </g>
      );

    case 'pearl-garland':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <path
            d="M-32 -6 Q0 14 32 -6"
            fill="none"
            stroke="#c7a368"
            strokeWidth="0.8"
            opacity="0.7"
          />
          {[
            [-30, -4.8, 2.7],
            [-24, -0.4, 3.0],
            [-17.5, 2.8, 3.1],
            [-10.5, 4.9, 3.2],
            [-3.5, 5.9, 3.3],
            [3.5, 5.9, 3.3],
            [10.5, 4.9, 3.2],
            [17.5, 2.8, 3.1],
            [24, -0.4, 3.0],
            [30, -4.8, 2.7],
          ].map(([cx, cy, r], i) => (
            <circle key={i} cx={cx} cy={cy} r={r} fill={`url(#${p}pearlBead)`} />
          ))}
        </g>
      );

    case 'light-warm':
      return (
        <g
          className="twinkle-light"
          style={{
            mixBlendMode: 'screen',
            animationDelay: `${(index % 6) * 0.35}s`,
          }}
        >
          <circle cx="0" cy="0" r="15" fill={`url(#${p}warmBulbGlow)`} />
          <circle cx="0" cy="0" r="2.8" fill="#fffdf0" />
          <path
            d="M0 -7 L0.6 -0.6 L7 0 L0.6 0.6 L0 7 L-0.6 0.6 L-7 0 L-0.6 -0.6 Z"
            fill="#fff3cf"
            opacity="0.6"
          />
        </g>
      );

    case 'star-gold':
      return (
        <g className="star-glow">
          <circle cx="0" cy="0" r="36" fill={`url(#${p}starAura)`} style={{ mixBlendMode: 'screen' }} />
          <rect x="-2.4" y="13" width="4.8" height="10" rx="1.5" fill={`url(#${p}brassCap)`} />
          <polygon
            points="0,-24 6.2,-7.6 23.4,-6.8 9.8,3.6 14.2,20.2 0,10.6 -14.2,20.2 -9.8,3.6 -23.4,-6.8 -6.2,-7.6"
            fill={`url(#${p}starGoldFacetB)`}
            stroke="#fff0be"
            strokeWidth="0.9"
            strokeLinejoin="round"
          />
          <polygon points="0,-24 0,0 6.2,-7.6" fill={`url(#${p}starGoldFacetA)`} />
          <polygon points="23.4,-6.8 0,0 9.8,3.6" fill={`url(#${p}starGoldFacetA)`} />
          <polygon points="14.2,20.2 0,0 0,10.6" fill={`url(#${p}starGoldFacetA)`} />
          <polygon points="-14.2,20.2 0,0 -9.8,3.6" fill={`url(#${p}starGoldFacetA)`} />
          <polygon points="-23.4,-6.8 0,0 -6.2,-7.6" fill={`url(#${p}starGoldFacetA)`} />
          <circle cx="0" cy="0" r="5" fill="#fffdf2" opacity="0.92" />
        </g>
      );

    case 'star-silver':
      return (
        <g className="star-glow">
          <circle cx="0" cy="0" r="34" fill={`url(#${p}starAura)`} opacity="0.85" style={{ mixBlendMode: 'screen' }} />
          <rect x="-2.4" y="13" width="4.8" height="10" rx="1.5" fill="#bccad1" />
          <polygon
            points="0,-23 6,-7.4 22.6,-6.6 9.4,3.4 13.6,19.4 0,10.2 -13.6,19.4 -9.4,3.4 -22.6,-6.6 -6,-7.4"
            fill="#f4f8fa"
            stroke="#c4d6de"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <circle cx="0" cy="0" r="4.5" fill="#ffffff" />
        </g>
      );

    case 'bauble-teal':
      return (
        <g filter={`url(#${p}ornamentShadow)`}>
          <rect x="-3.5" y="-14.5" width="7" height="4.5" rx="1.4" fill={`url(#${p}brassCap)`} />
          <circle cx="0" cy="0" r="12.5" fill={`url(#${p}tealSphere)`} />
          <ellipse cx="-4" cy="-4.5" rx="3.8" ry="2.2" transform="rotate(-30 -4 -4.5)" fill="#c9fff9" opacity="0.65" />
        </g>
      );

    case 'candy-cane':
      return (
        <g filter={`url(#${p}ornamentShadow)`} transform="rotate(-14)">
          <path
            d="M4 13 L4 -4 A6 6 0 0 0 -8 -4"
            fill="none"
            stroke="#f7efe6"
            strokeWidth="6.2"
            strokeLinecap="round"
          />
          <path
            d="M4 13 L4 -4 A6 6 0 0 0 -8 -4"
            fill="none"
            stroke="#8f1822"
            strokeWidth="6.2"
            strokeLinecap="round"
            strokeDasharray="4.5 5.5"
          />
        </g>
      );

    case 'light-cool':
      return (
        <g
          className="twinkle-light"
          style={{ mixBlendMode: 'screen', animationDelay: `${(index % 5) * 0.35}s` }}
        >
          <circle cx="0" cy="0" r="18" fill="#a8e8ff" opacity="0.45" />
          <circle cx="0" cy="0" r="3.2" fill="#f5fdff" />
        </g>
      );
  }
}
