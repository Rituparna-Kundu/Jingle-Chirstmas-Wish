import { Inbox, RotateCcw, Sparkles, Trash2 } from 'lucide-react';
import { getStarPositionForStyle, isStarVariant } from '../lib/treeGeometry';
import type { DecorationItem, DecorationVariant, GiftBoxStyleId, TreeStyleId } from '../types';
import {
  DECORATION_PALETTE,
  DecorationGlyph,
  RealisticOrnamentDefs,
  TREE_STYLES,
} from './TreeArtwork';
import { TreeCanvas } from './TreeCanvas';

interface DecorateScreenProps {
  treeStyle: TreeStyleId;
  decorations: DecorationItem[];
  boxStyle: GiftBoxStyleId;
  activeDecoration: DecorationVariant;
  canUndo: boolean;
  onChangeTreeStyle: (style: TreeStyleId) => void;
  onSelectDecoration: (kind: DecorationVariant) => void;
  onAddDecoration: (item: DecorationItem) => void;
  onRemoveDecoration: (id: string) => void;
  onUndo: () => void;
  onClear: () => void;
  onApplyPreset: () => void;
  onOpenInbox: () => void;
  recipientUsername?: string | null;
  inboxUsername?: string | null;
  onNext: () => void;
}

export function DecorateScreen({
  treeStyle,
  decorations,
  boxStyle,
  activeDecoration,
  canUndo,
  onChangeTreeStyle,
  onSelectDecoration,
  onAddDecoration,
  onRemoveDecoration,
  onUndo,
  onClear,
  onApplyPreset,
  onOpenInbox,
  recipientUsername,
  inboxUsername,
  onNext,
}: DecorateScreenProps) {
  const handlePaletteTap = (kind: DecorationVariant) => {
    onSelectDecoration(kind);
    if (isStarVariant(kind)) {
      const existingSameStar = decorations.some((d) => d.kind === kind);
      if (!existingSameStar) {
        const starPos = getStarPositionForStyle(treeStyle);
        onAddDecoration({
          id: crypto.randomUUID(),
          kind,
          x: starPos.x,
          y: starPos.y,
        });
      }
    }
  };

  return (
    <div className="screen">
      <header className="top-bar">
        <div>
          <span className="step-pill">Step 1 of 3</span>
          <h1 className="page-title">Decorate your tree</h1>
        </div>

        <div className="top-actions">
          <button
            type="button"
            className="icon-btn inbox-btn"
            onClick={onOpenInbox}
            aria-label="Open received wishes inbox"
            title="My Wishes"
          >
            <Inbox size={16} />
            <span>{inboxUsername ? `@${inboxUsername}` : 'Wishes'}</span>
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={onUndo}
            disabled={!canUndo}
            aria-label="Undo last decoration"
            title="Undo"
          >
            <RotateCcw size={17} />
          </button>
          <button
            type="button"
            className="icon-btn icon-btn--ghost"
            onClick={onClear}
            disabled={decorations.length === 0}
            aria-label="Clear all decorations"
            title="Clear tree"
          >
            <Trash2 size={17} />
          </button>
        </div>
      </header>

      {recipientUsername && (
        <div className="recipient-banner">
          <Sparkles size={14} aria-hidden="true" />
          <span>Decorating a tree &amp; wish for <strong>@{recipientUsername}</strong></span>
        </div>
      )}

      {/* Tree scene selector */}
      <div className="style-pills" role="radiogroup" aria-label="Choose tree style">
        {TREE_STYLES.map((style) => {
          const active = style.id === treeStyle;
          return (
            <button
              key={style.id}
              type="button"
              role="radio"
              aria-checked={active}
              className={`style-pill ${active ? 'style-pill--active' : ''}`}
              onClick={() => onChangeTreeStyle(style.id)}
            >
              {style.label}
            </button>
          );
        })}
      </div>

      {/* Interactive Realistic Tree Stage */}
      <div className="canvas-card">
        <TreeCanvas
          treeStyle={treeStyle}
          decorations={decorations}
          boxStyle={boxStyle}
          interactiveEdit
          activeDecoration={activeDecoration}
          onAddDecoration={onAddDecoration}
          onRemoveDecoration={onRemoveDecoration}
        />
        <div className="canvas-hint-row">
          <p className="canvas-hint">
            <span>
              {decorations.length === 0
                ? 'Pick an ornament below, then tap the tree to decorate'
                : 'Tap tree to add • Tap ornament to remove'}
            </span>
          </p>
          <button
            type="button"
            className="preset-chip"
            onClick={onApplyPreset}
            title="Apply vintage candlelit preset"
          >
            <Sparkles size={13} aria-hidden="true" />
            <span>Vintage Look</span>
          </button>
        </div>
      </div>

      {/* Large tap-friendly vintage decoration palette (5×2 grid) */}
      <section className="palette-section" aria-label="Decorations palette">
        {/* Shared hidden SVG defs so palette icons use the exact realistic gradients */}
        <svg width="0" height="0" style={{ position: 'absolute' }} aria-hidden="true">
          <RealisticOrnamentDefs idPrefix="pal_" />
        </svg>
        <div className="palette-grid">
          {DECORATION_PALETTE.map((item) => {
            const selected = item.kind === activeDecoration;
            return (
              <button
                key={item.kind}
                type="button"
                className={`palette-btn ${selected ? 'palette-btn--selected' : ''}`}
                onClick={() => handlePaletteTap(item.kind)}
                aria-pressed={selected}
              >
                <svg viewBox="-30 -26 60 54" className="palette-btn__icon" aria-hidden="true">
                  <DecorationGlyph kind={item.kind} idPrefix="pal_" />
                </svg>
                <span className="palette-btn__label">{item.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* One main button per screen */}
      <div className="sticky-cta">
        <button type="button" className="primary-btn" onClick={onNext}>
          Next: Add Gift &amp; Wish
        </button>
      </div>
    </div>
  );
}
