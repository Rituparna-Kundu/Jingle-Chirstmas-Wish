import { useReducedMotion } from '../../hooks/useReducedMotion';
import { SantaSleigh } from './SantaSleigh';
import { Snowfall } from './Snowfall';
import { WindChimes } from './WindChimes';

/**
 * Decorative background layer: snow, Santa's sleigh and wind chimes.
 * Sits behind all text and buttons and never receives taps.
 * Reduced motion: no snow, no sleigh, still wind chimes.
 */
export default function EffectsLayer({ screenKey }: { screenKey: string }) {
  const reduced = useReducedMotion();
  return (
    <div className="fx-layer" aria-hidden="true">
      {!reduced && <Snowfall />}
      {!reduced && <SantaSleigh screenKey={screenKey} />}
      <WindChimes still={reduced} />
    </div>
  );
}
