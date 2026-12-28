import { useEffect } from 'react';
import { Share2, Sparkles, Volume2, VolumeX, X } from 'lucide-react';
import { EXPIRY_DISPLAY_TEXT } from '../lib/security';

interface GiftRevealModalProps {
  senderName: string;
  wish: string;
  photoUrl: string | null;
  musicPlaying?: boolean;
  onToggleMusic?: () => void;
  onShareToStatus?: () => void;
  onClose: () => void;
}

export function GiftRevealModal({
  senderName,
  wish,
  photoUrl,
  musicPlaying = false,
  onToggleMusic,
  onShareToStatus,
  onClose,
}: GiftRevealModalProps) {
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="gift-card-title"
      onClick={onClose}
    >
      <div className="gift-card-modal" onClick={(e) => e.stopPropagation()}>
        <div className="modal-top-controls">
          {onToggleMusic && (
            <button
              type="button"
              className="modal-icon-btn"
              onClick={onToggleMusic}
              aria-label={musicPlaying ? 'Mute Christmas music' : 'Play Christmas music'}
              title={musicPlaying ? 'Mute music' : 'Play music'}
            >
              {musicPlaying ? <Volume2 size={18} /> : <VolumeX size={18} />}
            </button>
          )}
          <button
            type="button"
            className="modal-icon-btn"
            onClick={onClose}
            aria-label="Close wish card"
          >
            <X size={20} />
          </button>
        </div>

        <div className="gift-card-badge">
          <Sparkles size={15} aria-hidden="true" />
          <span>Christmas Wish</span>
        </div>

        <h2 id="gift-card-title" className="gift-card-sender">
          From {senderName}
        </h2>

        {photoUrl && (
          <figure className="polaroid-frame">
            <img src={photoUrl} alt={`Shared by ${senderName}`} className="polaroid-img" />
          </figure>
        )}

        {/* Wishes are strictly rendered as plain text */}
        <p className="gift-card-wish">{wish}</p>

        <p className="gift-card-retention">
          Saved until {EXPIRY_DISPLAY_TEXT}
        </p>

        {onShareToStatus && (
          <button
            type="button"
            className="primary-btn"
            style={{ width: '100%', marginBottom: 10 }}
            onClick={onShareToStatus}
          >
            <Share2 size={17} />
            <span>Share to Social Status</span>
          </button>
        )}

        <button type="button" className="secondary-btn" onClick={onClose}>
          Admire the tree
        </button>
      </div>
    </div>
  );
}
