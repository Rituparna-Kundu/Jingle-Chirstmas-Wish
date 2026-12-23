import type { DecorationItem, DecorationVariant } from '../types';

export const TREE_VIEWBOX_WIDTH = 360;
export const TREE_VIEWBOX_HEIGHT = 480;

export const STAR_POSITION = { x: 0.5, y: 0.08 };

export const STAR_POSITION_BY_STYLE: Record<string, { x: number; y: number }> = {
  'classic-pine': { x: 0.492, y: 0.075 },
  'snowy-spruce': { x: 0.5, y: 0.068 },
  'nordic-minimal': { x: 0.5, y: 0.135 },
};

export function getStarPositionForStyle(treeStyle?: string): { x: number; y: number } {
  return (treeStyle && STAR_POSITION_BY_STYLE[treeStyle]) || STAR_POSITION;
}

export function isStarVariant(kind: DecorationVariant): boolean {
  return kind === 'star-gold' || kind === 'star-silver';
}

/**
 * Clamps normalized (0..1) tap coordinates so decorations land cleanly
 * on the realistic pine tree boughs regardless of device screen size.
 */
export function clampToTreeBounds(
  rawX: number,
  rawY: number,
  kind: DecorationVariant
): { x: number; y: number } {
  if (isStarVariant(kind)) {
    return { ...STAR_POSITION };
  }

  // Realistic 3:4 tree foliage spans roughly y: 0.14 (upper branch) to 0.84 (lower boughs).
  const y = Math.min(0.84, Math.max(0.14, rawY));
  // Tree half-width expands linearly from 0.055 at top to 0.36 at bottom.
  const progress = (y - 0.14) / (0.84 - 0.14);
  const halfWidth = 0.055 + progress * 0.305;
  const minX = 0.5 - halfWidth;
  const maxX = 0.5 + halfWidth;
  const x = Math.min(maxX, Math.max(minX, rawX));

  return {
    x: Number(x.toFixed(4)),
    y: Number(y.toFixed(4)),
  };
}

/**
 * Converts a pointer event's client coordinates on the SVG element into
 * normalized (0..1) coordinates relative to the SVG viewBox.
 */
export function pointerToNormalizedCoords(
  clientX: number,
  clientY: number,
  rect: Pick<DOMRect, 'left' | 'top' | 'width' | 'height'>
): { x: number; y: number } {
  if (rect.width <= 0 || rect.height <= 0) {
    return { x: 0.5, y: 0.5 };
  }
  const x = (clientX - rect.left) / rect.width;
  const y = (clientY - rect.top) / rect.height;
  return {
    x: Math.min(1, Math.max(0, x)),
    y: Math.min(1, Math.max(0, y)),
  };
}

/**
 * Replaces any existing star when placing a new star, or appends normal decorations.
 */
export function addDecorationToList(
  list: DecorationItem[],
  newItem: DecorationItem
): DecorationItem[] {
  if (isStarVariant(newItem.kind)) {
    const withoutStar = list.filter((item) => !isStarVariant(item.kind));
    return [...withoutStar, newItem];
  }
  return [...list, newItem];
}

/**
 * A curated vintage-luxury starter arrangement inspired by warm candlelit
 * Christmas trees with velvet bows, pearl garlands, heirloom ornaments, and
 * glowing warm fairy lights.
 */
export function createVintageStarterDecorations(): DecorationItem[] {
  const layout: Array<{ kind: DecorationVariant; x: number; y: number }> = [
    // Delicate pearl garlands draped across tiers
    { kind: 'pearl-garland', x: 0.49, y: 0.34 },
    { kind: 'pearl-garland', x: 0.42, y: 0.53 },
    { kind: 'pearl-garland', x: 0.58, y: 0.56 },
    { kind: 'pearl-garland', x: 0.5, y: 0.72 },

    // Warm incandescent fairy lights woven across the green branches
    { kind: 'light-warm', x: 0.46, y: 0.2 },
    { kind: 'light-warm', x: 0.54, y: 0.24 },
    { kind: 'light-warm', x: 0.41, y: 0.3 },
    { kind: 'light-warm', x: 0.53, y: 0.33 },
    { kind: 'light-warm', x: 0.61, y: 0.39 },
    { kind: 'light-warm', x: 0.36, y: 0.42 },
    { kind: 'light-warm', x: 0.49, y: 0.45 },
    { kind: 'light-warm', x: 0.64, y: 0.5 },
    { kind: 'light-warm', x: 0.31, y: 0.55 },
    { kind: 'light-warm', x: 0.46, y: 0.58 },
    { kind: 'light-warm', x: 0.59, y: 0.62 },
    { kind: 'light-warm', x: 0.7, y: 0.64 },
    { kind: 'light-warm', x: 0.27, y: 0.7 },
    { kind: 'light-warm', x: 0.4, y: 0.73 },
    { kind: 'light-warm', x: 0.55, y: 0.75 },
    { kind: 'light-warm', x: 0.69, y: 0.76 },

    // Velvet burgundy bows
    { kind: 'velvet-bow', x: 0.49, y: 0.26 },
    { kind: 'velvet-bow', x: 0.63, y: 0.59 },
    { kind: 'velvet-bow', x: 0.33, y: 0.64 },

    // Burgundy & champagne glitter baubles
    { kind: 'bauble-burgundy', x: 0.57, y: 0.34 },
    { kind: 'bauble-champagne', x: 0.4, y: 0.38 },
    { kind: 'bauble-glass', x: 0.49, y: 0.48 },
    { kind: 'bauble-burgundy', x: 0.36, y: 0.52 },
    { kind: 'bauble-champagne', x: 0.66, y: 0.71 },
    { kind: 'bauble-burgundy', x: 0.45, y: 0.77 },

    // Vintage heirloom accents
    { kind: 'snowflake', x: 0.43, y: 0.62 },
    { kind: 'nutcracker', x: 0.59, y: 0.48 },
    { kind: 'rocking-horse', x: 0.31, y: 0.74 },

    // Glowing star topper (positioned automatically per tree style in TreeCanvas)
    { kind: 'star-gold', x: STAR_POSITION.x, y: STAR_POSITION.y },
  ];

  return layout.map((item, idx) => ({
    id: `starter-${idx}-${item.kind}`,
    kind: item.kind,
    x: item.x,
    y: item.y,
  }));
}
