import { useState } from 'react';
import { ArrowLeft, AlertCircle } from 'lucide-react';
import { MAX_SENDER_NAME_LENGTH, MAX_WISH_LENGTH } from '../lib/security';
import type { GiftBoxStyleId } from '../types';
import { GIFT_BOX_STYLES, GiftBoxSvg } from './GiftBoxArtwork';
import { StepProgress } from './StepProgress';

interface WriteWishScreenProps {
  boxStyle: GiftBoxStyleId;
  senderName: string;
  recipientUsername: string;
  wish: string;
  onChangeBoxStyle: (style: GiftBoxStyleId) => void;
  onChangeSenderName: (name: string) => void;
  onChangeRecipientUsername: (username: string) => void;
  onChangeWish: (wish: string) => void;
  onBack: () => void;
  onNext: () => void;
}

export function WriteWishScreen({
  boxStyle,
  senderName,
  recipientUsername,
  wish,
  onChangeBoxStyle,
  onChangeSenderName,
  onChangeRecipientUsername,
  onChangeWish,
  onBack,
  onNext,
}: WriteWishScreenProps) {
  const [formError, setFormError] = useState<string | null>(null);

  const handleContinue = () => {
    if (!senderName.trim()) {
      setFormError('Please enter your name so your friend knows who sent this.');
      return;
    }
    if (!wish.trim()) {
      setFormError('Please write a Christmas wish to put inside the gift box.');
      return;
    }
    setFormError(null);
    onNext();
  };

  return (
    <div className="screen screen--enter">
      <header className="top-bar">
        <button type="button" className="back-btn" onClick={onBack}>
          <ArrowLeft size={18} />
          <span>Decorate</span>
        </button>
      </header>

      <StepProgress current="wish" />

      <div className="screen-heading">
        <h1 className="page-title">Write your wish</h1>
        <p className="screen-subtitle">English or বাংলা — tuck a warm message inside your gift.</p>
      </div>

      {/* Gift box picker */}
      <section className="form-card">
        <label className="field-label">Choose a gift box</label>
        <div className="box-grid" role="radiogroup" aria-label="Gift box style">
          {GIFT_BOX_STYLES.map((style) => {
            const active = style.id === boxStyle;
            return (
              <button
                key={style.id}
                type="button"
                role="radio"
                aria-checked={active}
                className={`box-choice ${style.imageSrc ? 'box-choice--featured' : ''} ${active ? 'box-choice--active' : ''}`}
                onClick={() => onChangeBoxStyle(style.id)}
              >
                <GiftBoxSvg styleId={style.id} className="box-choice__svg" />
                <span className="box-choice__label">{style.label}</span>
              </button>
            );
          })}
        </div>
      </section>

      {/* Name & Wish */}
      <section className="form-card">
        <div className="field-group">
          <label htmlFor="sender-name" className="field-label">
            Your name
          </label>
          <input
            id="sender-name"
            type="text"
            className="text-input"
            placeholder="e.g., Maya / মায়া"
            maxLength={MAX_SENDER_NAME_LENGTH}
            value={senderName}
            onChange={(e) => {
              onChangeSenderName(e.target.value);
              if (formError) setFormError(null);
            }}
          />
        </div>

        <div className="field-group">
          <label htmlFor="recipient-username" className="field-label">
            Send to friend&apos;s username (optional)
          </label>
          <div className="prefixed-input">
            <span className="prefixed-input__at" aria-hidden="true">@</span>
            <input
              id="recipient-username"
              type="text"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="text-input prefixed-input__field"
              placeholder="e.g., maya (delivers to their inbox)"
              maxLength={25}
              value={recipientUsername}
              onChange={(e) => {
                onChangeRecipientUsername(e.target.value);
                if (formError) setFormError(null);
              }}
            />
          </div>
        </div>

        <div className="field-group">
          <div className="field-label-row">
            <label htmlFor="gift-wish" className="field-label">
              Your Christmas wish
            </label>
            <span className="char-count">
              {wish.length}/{MAX_WISH_LENGTH}
            </span>
          </div>
          <textarea
            id="gift-wish"
            className="text-area"
            rows={4}
            placeholder="Wishing you warm lights, good food, and a bright new year ahead…"
            maxLength={MAX_WISH_LENGTH}
            value={wish}
            onChange={(e) => {
              onChangeWish(e.target.value);
              if (formError) setFormError(null);
            }}
          />
        </div>
      </section>

      {formError && (
        <p className="inline-error inline-error--banner" role="alert">
          <AlertCircle size={16} aria-hidden="true" />
          <span>{formError}</span>
        </p>
      )}

      {/* One main button per screen */}
      <div className="sticky-cta">
        <button type="button" className="primary-btn" onClick={handleContinue}>
          Next: Photo (Optional)
        </button>
      </div>
    </div>
  );
}
