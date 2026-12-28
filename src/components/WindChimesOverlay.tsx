import { useEffect, useRef } from 'react';
import type { AnimationItem } from 'lottie-web';
import {
  useDeferredMount,
  useDocumentHidden,
  usePrefersReducedMotion,
} from '../lib/animationPrefs';

interface WindChimesOverlayProps {
  enabled: boolean;
}

/**
 * Looping Christmas wind chimes Lottie animation rendered with lottie-web's light player.
 * Anchored to the top edge in the corner (about 40% of phone width, max 260px).
 * Loads lazily after main content. Shows still wind chimes for reduced-motion users.
 */
export function WindChimesOverlay({ enabled }: WindChimesOverlayProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const animRef = useRef<AnimationItem | null>(null);
  const reducedMotion = usePrefersReducedMotion();
  const tabHidden = useDocumentHidden();
  const ready = useDeferredMount(enabled, 350);

  useEffect(() => {
    if (!enabled || !ready || !containerRef.current) return;

    let cancelled = false;
    const container = containerRef.current;

    async function mountLottie() {
      try {
        const [lottieMod, res] = await Promise.all([
          import('lottie-web/build/player/lottie_light'),
          fetch('/animations/Christmas_wind_chimes.json'),
        ]);
        const lottie = lottieMod.default ?? lottieMod;
        if (cancelled || !res.ok) return;
        const animationData = await res.json();
        if (cancelled || !containerRef.current) return;

        container.innerHTML = '';
        const anim = lottie.loadAnimation({
          container,
          renderer: 'svg',
          loop: true,
          autoplay: false,
          animationData,
          rendererSettings: {
            preserveAspectRatio: 'xMidYMin meet',
            progressiveLoad: true,
          },
        });
        animRef.current = anim;

        if (reducedMotion) {
          anim.goToAndStop(0, true);
        } else if (!document.hidden) {
          anim.play();
        }
      } catch {
        // Decorative animation failure should never break the app
      }
    }

    void mountLottie();

    return () => {
      cancelled = true;
      if (animRef.current) {
        animRef.current.destroy();
        animRef.current = null;
      }
    };
  }, [enabled, ready, reducedMotion]);

  // Pause/resume cleanly on tab visibility or reduced-motion changes
  useEffect(() => {
    const anim = animRef.current;
    if (!anim) return;
    if (reducedMotion) {
      anim.goToAndStop(0, true);
    } else if (tabHidden) {
      anim.pause();
    } else {
      anim.play();
    }
  }, [reducedMotion, tabHidden]);

  if (!enabled || !ready) return null;

  return (
    <div
      ref={containerRef}
      className="wind-chimes-layer"
      aria-hidden="true"
    />
  );
}
