import { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';

/**
 * Soft-gold Christmas wind chimes hanging from the top edge in one corner.
 * Uses the lightweight lottie-web SVG player, loaded on demand.
 * Reduced motion: shows a still frame.
 */
export function WindChimes({ still }: { still: boolean }) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);

  useEffect(() => {
    let cancelled = false;
    let anim: AnimationItem | null = null;

    const onVisibility = () => {
      if (!anim || still) return;
      if (document.hidden) anim.pause();
      else anim.play();
    };

    (async () => {
      try {
        const [{ default: lottie }, res] = await Promise.all([
          import('lottie-web/build/player/lottie_light'),
          fetch('/animations/Christmas_wind_chimes.json'),
        ]);
        if (!res.ok) return;
        const animationData = await res.json();
        if (cancelled || !hostRef.current) return;
        anim = lottie.loadAnimation({
          container: hostRef.current,
          renderer: 'svg',
          loop: true,
          autoplay: !still && !document.hidden,
          animationData,
          rendererSettings: { preserveAspectRatio: 'xMidYMin meet', progressiveLoad: true },
        });
        animRef.current = anim;
        if (still) anim.goToAndStop(0, true);
        document.addEventListener('visibilitychange', onVisibility);
      } catch {
        // Decorative only — ignore load failures
      }
    })();

    return () => {
      cancelled = true;
      document.removeEventListener('visibilitychange', onVisibility);
      anim?.destroy();
      animRef.current = null;
    };
  }, [still]);

  return <div ref={hostRef} className="fx-chimes" aria-hidden="true" />;
}
