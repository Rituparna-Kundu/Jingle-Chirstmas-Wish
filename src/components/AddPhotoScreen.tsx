import { useRef, useState, type ChangeEvent } from 'react';
import { AlertCircle, ArrowLeft, Camera, Loader2, Lock, X } from 'lucide-react';
import { shrinkAndStripPhoto } from '../lib/imageProcessor';
import type { ProcessedPhoto } from '../types';
import { StepProgress } from './StepProgress';

interface AddPhotoScreenProps {
  photo: ProcessedPhoto | null;
  onChangePhoto: (photo: ProcessedPhoto | null) => void;
  onBack: () => void;
  onNext: () => void;
}

export function AddPhotoScreen({
  photo,
  onChangePhoto,
  onBack,
  onNext,
}: AddPhotoScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [photoStatus, setPhotoStatus] = useState<string | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const handleFileChange = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setPhotoError(null);
    setPhotoStatus('Preparing photo…');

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

  return (
    <div className="screen screen--enter">
      <header className="top-bar">
        <button type="button" className="back-btn" onClick={onBack}>
          <ArrowLeft size={18} />
          <span>Write wish</span>
        </button>
        <button
          type="button"
          className="ghost-link-btn"
          onClick={onNext}
          disabled={Boolean(photoStatus)}
        >
          Skip
        </button>
      </header>

      <StepProgress current="photo" />

      <div className="screen-heading">
        <span className="step-pill">Optional step</span>
        <h1 className="page-title">Add a photo (optional)</h1>
        <p className="screen-subtitle">
          Skip this step anytime, or tuck one favorite memory inside the gift box.
        </p>
      </div>

      <section className="form-card form-card--spacious">
        <input
          ref={fileInputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          onChange={handleFileChange}
        />

        {photo ? (
          <div className="photo-preview">
            <img
              src={photo.previewUrl}
              alt="Selected gift photo preview"
              className="photo-preview__img photo-preview__img--tall"
            />
            <div className="photo-preview__meta">
              <span>Ready ({Math.max(1, Math.round(photo.sizeBytes / 1024))} KB)</span>
              <button
                type="button"
                className="remove-photo-btn"
                onClick={handleRemovePhoto}
              >
                <X size={16} />
                <span>Remove</span>
              </button>
            </div>
            <button
              type="button"
              className="secondary-btn secondary-btn--full"
              onClick={() => fileInputRef.current?.click()}
              disabled={Boolean(photoStatus)}
            >
              <Camera size={17} />
              <span>{photoStatus || 'Choose a different photo'}</span>
            </button>
          </div>
        ) : (
          <button
            type="button"
            className="photo-drop-btn photo-drop-btn--tall"
            onClick={() => fileInputRef.current?.click()}
            disabled={Boolean(photoStatus)}
          >
            {photoStatus ? (
              <Loader2 size={24} className="spin-icon" aria-hidden="true" />
            ) : (
              <Camera size={28} aria-hidden="true" />
            )}
            <span>{photoStatus || 'Tap to choose a photo'}</span>
            <span className="photo-drop-btn__sub">JPG, PNG, WebP or GIF</span>
          </button>
        )}

        {photoError && (
          <p className="inline-error inline-error--banner" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{photoError}</span>
          </p>
        )}

        <p className="privacy-hint">
          <Lock size={13} aria-hidden="true" />
          <span>Photos are resized on your phone and hidden location info is removed.</span>
        </p>
      </section>

      {/* One main button per screen */}
      <div className="sticky-cta">
        <button
          type="button"
          className="primary-btn"
          onClick={onNext}
          disabled={Boolean(photoStatus)}
        >
          {photo ? 'Next: Preview & Share' : 'Skip & Preview Gift'}
        </button>
      </div>
    </div>
  );
}
