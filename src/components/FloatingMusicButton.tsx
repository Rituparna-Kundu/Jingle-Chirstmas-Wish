import { Music2, VolumeX } from 'lucide-react';

interface FloatingMusicButtonProps {
  playing: boolean;
  onToggle: () => void;
}

export function FloatingMusicButton({ playing, onToggle }: FloatingMusicButtonProps) {
  return (
    <button
      type="button"
      className={`floating-music-btn ${playing ? 'floating-music-btn--playing' : ''}`}
      onPointerDown={(e) => {
        e.stopPropagation();
      }}
      onPointerUp={(e) => {
        e.stopPropagation();
      }}
      onClick={(e) => {
        // Keep the click from double-triggering the global first-tap autoplay handler
        e.stopPropagation();
        onToggle();
      }}
      aria-pressed={playing}
      aria-label={playing ? 'Stop Christmas music' : 'Play Christmas music once'}
      title={playing ? 'Music On — tap to stop' : 'Music Off — tap to play once'}
    >
      {playing ? (
        <Music2 size={18} className="floating-music-btn__icon" aria-hidden="true" />
      ) : (
        <VolumeX size={18} aria-hidden="true" />
      )}
      <span className="floating-music-btn__label">{playing ? 'On' : 'Off'}</span>
    </button>
  );
}
