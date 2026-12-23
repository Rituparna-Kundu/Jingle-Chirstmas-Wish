import { useRef, useState, type ChangeEvent } from 'react';
import { ArrowLeft, Camera, Lock, X } from 'lucide-react';
import { shrinkAndStripPhoto } from '../lib/imageProcessor';
import { MAX_SENDER_NAME_LENGTH, MAX_WISH_LENGTH } from '../lib/security';
import type { GiftBoxStyleId, ProcessedPhoto } from '../types';
import { GIFT_BOX_STYLES, GiftBoxSvg } from './GiftBoxArtwork';

interface GiftScreenProps {
  boxStyle: GiftBoxStyleId;
  senderName: string;
  recipientUsername: string;
  wish: string;
  photo: ProcessedPhoto | null;
  onChangeBoxStyle: (style: GiftBoxStyleId) => void;
  onChangeSenderName: (name: string) => void;
  onChangeRecipientUsername: (username: string) => void;
  onChangeWish: (wish: string) => void;
  onChangePhoto: (photo: ProcessedPhoto | null) => void;
  onBack: () => void;
  onNext: () => void;
}

export function GiftScreen({
  boxStyle,
  senderName,
  recipientUsername,
  wish,
  photo,
  onChangeBoxStyle,
  onChangeSenderName,
  onChangeRecipientUsername,
  onChangeWish,
  onChangePhoto,
  onBack,
  onNext,
}: GiftScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoStatus, setPhotoStatus] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);
  const [formError, setFormError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Reset input so choosing the same file again after fixing/removing works
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setPhotoStatus('Reading photo…');

    try {
      const processed = await shrinkAndStripPhoto(file, (msg) => setPhotoStatus(msg));
      if (photo?.previewUrl) {
        URL.revokeObjectURL(photo.previewUrl);
      }
      onChangePhoto(processed);
      setPhotoStatus(null);
    } catch (err) {
      setPhotoStatus(null);
      setPhotoError(err instanceof Error ? err.message : 'Could not process that photo.');
    }
  };

  const handleRemovePhoto = () => {
    if (photo?.previewUrl) {
      URL.revokeObjectURL(photo.previewUrl);
    }
    onChangePhoto(null);
    setPhotoError(null);
  };

  const handleContinue = () => {
    if (!senderName.trim()) {
      setFormError('Please enter your name so your friend knows who sent this.');
      return;
    }
    if (!wish.trim()) {
      setFormError('Please write a wish to put inside the gift box.');
      return;
    }
    setFormError(null);
    onNext();
  };

  return (
    <div className="screen">
      <header className="top-bar">
        <button type="button" className="back-btn" onClick={onBack}>
          <ArrowLeft size={18} />
          <span>Tree</span>
        </button>
        <span className="step-pill">Step 2 of 3</span>
      </header>

      <h1 className="page-title">Wrap your gift &amp; wish</h1>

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
            placeholder="e.g., Maya"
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

      {/* Optional single photo */}
      <section className="form-card">
        <div className="field-label-row">
          <label className="field-label">Add one photo (optional)</label>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={handleFileChange}
        />

        {photo ? (
          <div className="photo-preview">
            <img src={photo.previewUrl} alt="Selected gift photo preview" className="photo-preview__img" />
            <div className="photo-preview__meta">
              <span>
                Ready ({Math.max(1, Math.round(photo.sizeBytes / 1024))} KB)
              </span>
              <button
                type="button"
                className="remove-photo-btn"
                onClick={handleRemovePhoto}
              >
                <X size={16} />
                <span>Remove</span>
              </button>
            </div>
          </div>
        ) : (
          <button
            type="button"
            className="photo-drop-btn"
            onClick={() => fileInputRef.current?.click()}
            disabled={Boolean(photoStatus)}
          >
            <Camera size={22} />
            <span>{photoStatus || 'Choose a photo from your phone'}</span>
          </button>
        )}

        {photoError && (
          <p className="inline-error" role="alert">
            {photoError}
          </p>
        )}

        <p className="privacy-hint">
          <Lock size={13} aria-hidden="true" />
          <span>Photos are shrunk on your phone and hidden location info is removed.</span>
        </p>
      </section>

      {formError && (
        <p className="inline-error inline-error--banner" role="alert">
          {formError}
        </p>
      )}

      {/* One main button per screen */}
      <div className="sticky-cta">
        <button
          type="button"
          className="primary-btn"
          onClick={handleContinue}
          disabled={Boolean(photoStatus)}
        >
          Preview Your Gift
        </button>
      </div>
    </div>
  );
}
