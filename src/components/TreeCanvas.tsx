import type { MouseEvent } from 'react';
import {
  TREE_VIEWBOX_HEIGHT,
  TREE_VIEWBOX_WIDTH,
  clampToTreeBounds,
  getStarPositionForStyle,
  isStarVariant,
  pointerToNormalizedCoords,
} from '../lib/treeGeometry';
import type {
  DecorationItem,
  DecorationVariant,
  GiftBoxStyleId,
  TreeStyleId,
} from '../types';
import { GiftBoxSvg } from './GiftBoxArtwork';
import {
  DecorationGlyph,
  RealisticOrnamentDefs,
  TREE_STYLES,
} from './TreeArtwork';

interface TreeCanvasProps {
  treeStyle: TreeStyleId;
  decorations: DecorationItem[];
  boxStyle: GiftBoxStyleId;
  interactiveEdit?: boolean;
  activeDecoration?: DecorationVariant;
  onAddDecoration?: (item: DecorationItem) => void;
  onRemoveDecoration?: (id: string) => void;
  giftInteractive?: boolean;
  giftOpen?: boolean;
  giftLabel?: string;
  onOpenGift?: () => void;
  stageRef?: import('react').RefObject<HTMLDivElement | null>;
}

const AMBIENT_MOTES: Array<{ x: number; y: number; r: number; o: number; delay: string }> = [
  { x: 42, y: 66, r: 1.4, o: 0.38, delay: '0s' },
  { x: 112, y: 38, r: 1.1, o: 0.3, delay: '0.8s' },
  { x: 254, y: 48, r: 1.5, o: 0.35, delay: '1.5s' },
  { x: 318, y: 84, r: 1.2, o: 0.28, delay: '0.4s' },
  { x: 28, y: 176, r: 1.3, o: 0.26, delay: '2.1s' },
  { x: 332, y: 194, r: 1.4, o: 0.3, delay: '1.1s' },
  { x: 64, y: 298, r: 1.2, o: 0.24, delay: '1.9s' },
  { x: 306, y: 322, r: 1.5, o: 0.28, delay: '0.7s' },
];

export function TreeCanvas({
  treeStyle,
  decorations,
  boxStyle,
  interactiveEdit = false,
  activeDecoration = 'velvet-bow',
  onAddDecoration,
  onRemoveDecoration,
  giftInteractive = false,
  giftOpen = false,
  giftLabel,
  onOpenGift,
  stageRef,
}: TreeCanvasProps) {
  const styleInfo = TREE_STYLES.find((s) => s.id === treeStyle) ?? TREE_STYLES[0];

  const handleSvgClick = (event: MouseEvent<SVGSVGElement>) => {
    if (!interactiveEdit || !onAddDecoration) return;
    const rect = event.currentTarget.getBoundingClientRect();
    const raw = pointerToNormalizedCoords(event.clientX, event.clientY, rect);
    const clamped = clampToTreeBounds(raw.x, raw.y, activeDecoration);

    onAddDecoration({
      id: crypto.randomUUID(),
      kind: activeDecoration,
      x: clamped.x,
      y: clamped.y,
    });
  };

  // Layer decorations naturally: garlands -> fairy lights -> ornaments -> star topper
  const lightCount = decorations.filter((d) => d.kind === 'light-warm' || d.kind === 'light-cool').length;
  const glowOpacity = Math.min(0.15, lightCount * 0.008);

  const sortedDecorations = decorations
    .map((item, idx) => ({ item, idx }))
    .sort((a, b) => {
      const rank = (kind: DecorationVariant) => {
        if (kind === 'pearl-garland') return 0;
        if (kind === 'light-warm' || kind === 'light-cool') return 1;
        if (isStarVariant(kind)) return 3;
        return 2;
      };
      return rank(a.item.kind) - rank(b.item.kind);
    });

  return (
    <div className="tree-stage" ref={stageRef}>
      <svg
        data-export-role="tree-svg"
        viewBox={`0 0 ${TREE_VIEWBOX_WIDTH} ${TREE_VIEWBOX_HEIGHT}`}
        className={`tree-svg ${interactiveEdit ? 'tree-svg--editable' : ''}`}
        onClick={handleSvgClick}
        role={interactiveEdit ? 'application' : 'img'}
        aria-label={
          interactiveEdit
            ? 'Realistic Christmas tree canvas. Tap the tree to add decorations.'
            : 'Decorated realistic Christmas tree with a gift underneath.'
        }
      >
        <RealisticOrnamentDefs />

        <defs>
          <radialGradient id="treeAmbientWarmth" cx="50%" cy="48%" r="46%">
            <stop offset="0%" stopColor="#ffc86e" stopOpacity={glowOpacity} />
            <stop offset="65%" stopColor="#ff9838" stopOpacity={glowOpacity * 0.35} />
            <stop offset="100%" stopColor="#ff7b00" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="cozyVignette" cx="50%" cy="48%" r="68%">
            <stop offset="68%" stopColor="#090503" stopOpacity="0" />
            <stop offset="100%" stopColor="#090503" stopOpacity="0.22" />
          </radialGradient>
          <clipPath id="treeFrameClip">
            <rect
              x="0"
              y="0"
              width={TREE_VIEWBOX_WIDTH}
              height={TREE_VIEWBOX_HEIGHT}
              rx="20"
            />
          </clipPath>
        </defs>

        <g clipPath="url(#treeFrameClip)">
          {/* Real photorealistic bare Christmas tree scene */}
          <image
            href={styleInfo.imageSrc}
            x="0"
            y="0"
            width={TREE_VIEWBOX_WIDTH}
            height={TREE_VIEWBOX_HEIGHT}
            preserveAspectRatio="xMidYMid slice"
          />

          {/* Soft golden warmth cast onto the room when fairy lights are placed */}
          {lightCount > 0 && (
            <rect
              x="0"
              y="0"
              width={TREE_VIEWBOX_WIDTH}
              height={TREE_VIEWBOX_HEIGHT}
              fill="url(#treeAmbientWarmth)"
              style={{ mixBlendMode: 'screen', pointerEvents: 'none' }}
            />
          )}

          {/* Placed decorations in realistic depth order */}
          {sortedDecorations.map(({ item, idx }) => {
            const starPos = isStarVariant(item.kind) ? getStarPositionForStyle(treeStyle) : null;
            const px = (starPos ? starPos.x : item.x) * TREE_VIEWBOX_WIDTH;
            const py = (starPos ? starPos.y : item.y) * TREE_VIEWBOX_HEIGHT;

            return (
              <g
                key={item.id}
                transform={`translate(${px}, ${py})`}
                className={interactiveEdit ? 'decoration-node decoration-node--editable' : 'decoration-node'}
                onClick={(e) => {
                  if (!interactiveEdit || !onRemoveDecoration) return;
                  e.stopPropagation();
                  onRemoveDecoration(item.id);
                }}
              >
                {/* Generous invisible hit target for easy mobile tapping */}
                {interactiveEdit && (
                  <circle cx="0" cy="0" r="19" fill="transparent" />
                )}
                <DecorationGlyph kind={item.kind} index={idx} />
              </g>
            );
          })}

          {/* Subtle vintage floating dust / snow motes */}
          <g style={{ pointerEvents: 'none' }}>
            {AMBIENT_MOTES.map((m, i) => (
              <circle
                key={i}
                cx={m.x}
                cy={m.y}
                r={m.r}
                fill="#fff1d1"
                opacity={m.o}
                className="ambient-mote"
                style={{ animationDelay: m.delay }}
              />
            ))}
          </g>

          {/* Soft edge vignette for nostalgic warm depth */}
          <rect
            x="0"
            y="0"
            width={TREE_VIEWBOX_WIDTH}
            height={TREE_VIEWBOX_HEIGHT}
            fill="url(#cozyVignette)"
            style={{ pointerEvents: 'none' }}
          />
        </g>
      </svg>

      {/* Gift box nestled on the wooden floor under the tree */}
      {giftInteractive ? (
        <button
          type="button"
          className={`gift-hotspot ${giftOpen ? 'gift-hotspot--open' : ''}`}
          onClick={(e) => {
            e.stopPropagation();
            onOpenGift?.();
          }}
          aria-label={giftLabel || 'Open your Christmas gift'}
        >
          <GiftBoxSvg styleId={boxStyle} isOpen={giftOpen} className="gift-hotspot__svg" />
          {giftLabel && !giftOpen && (
            <span className="gift-hotspot__pill">{giftLabel}</span>
          )}
        </button>
      ) : (
        <div className="gift-hotspot gift-hotspot--static" aria-hidden="true">
          <GiftBoxSvg styleId={boxStyle} isOpen={false} className="gift-hotspot__svg" />
        </div>
      )}
    </div>
  );
}
