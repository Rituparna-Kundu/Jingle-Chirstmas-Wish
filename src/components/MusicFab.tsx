import { Music, VolumeX } from 'lucide-react';
import { useChristmasMusic } from '../hooks/useChristmasMusic';
import { toggleSong } from '../lib/christmasMusic';

/**
 * Floating music button. Appears once a gift has been opened and stays across
 * screens. On = song playing; it flips to Off by itself when the song ends.
 */
export function MusicFab() {
  const { playing, waitingForTap, activated } = useChristmasMusic();
  if (!activated) return null;

  const on = playing;
  const label = playing
    ? 'Music on — tap to stop'
    : waitingForTap
      ? 'Tap to start the music'
      : 'Music off — tap to play the song';

  return (
    <button
      type="button"
      className={`music-fab ${on ? 'music-fab--on' : 'music-fab--off'}`}
      onClick={toggleSong}
      aria-pressed={playing}
      aria-label={label}
      title={label}
    >
      {on ? <Music size={22} aria-hidden="true" /> : <VolumeX size={22} aria-hidden="true" />}
      <span className="music-fab__state" aria-hidden="true">
        {playing ? 'ON' : waitingForTap ? 'TAP' : 'OFF'}
      </span>
      {playing && <span className="music-fab__pulse" aria-hidden="true" />}
    </button>
  );
}
