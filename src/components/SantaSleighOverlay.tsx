import { useEffect, useState } from 'react';
import {
  useDeferredMount,
  useDocumentHidden,
  usePrefersReducedMotion,
} from '../lib/animationPrefs';

const SLEIGH_PASS_DURATION_MS = 5000;
const SLEIGH_INTERVAL_MS = 30000;

interface SantaSleighOverlayProps {
  enabled: boolean;
  /** Changes whenever the user navigates to a new screen so a fresh 5s pass triggers. */
  screenKey: string;
}

/**
 * Full-width Santa & reindeer SVG overlay across the upper screen.
 * Shows one 5-second pass when a non-tree screen opens, then one every 30 seconds.
 * Hidden on tree screens, paused when tab is hidden, and omitted for reduced motion.
 */
export function SantaSleighOverlay({ enabled, screenKey }: SantaSleighOverlayProps) {
  const reducedMotion = usePrefersReducedMotion();
  const tabHidden = useDocumentHidden();
  const ready = useDeferredMount(enabled && !reducedMotion, 300);

  const [assetMissing, setAssetMissing] = useState(false);
  const [passActive, setPassActive] = useState(false);
  const [passId, setPassId] = useState(0);

  useEffect(() => {
    if (!enabled || reducedMotion || !ready || tabHidden || assetMissing) {
      setPassActive(false);
      return;
    }

    let hideTimer: number | null = null;
    let intervalTimer: number | null = null;

    const triggerPass = () => {
      if (document.hidden) return;
      setPassId((prev) => prev + 1);
      setPassActive(true);
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => {
        setPassActive(false);
      }, SLEIGH_PASS_DURATION_MS);
    };

    // One 5-second pass immediately when the screen opens
    triggerPass();
    // Then repeat one 5-second pass every 30 seconds
    intervalTimer = window.setInterval(triggerPass, SLEIGH_INTERVAL_MS);

    return () => {
      if (hideTimer !== null) window.clearTimeout(hideTimer);
      if (intervalTimer !== null) window.clearInterval(intervalTimer);
    };
  }, [assetMissing, enabled, ready, reducedMotion, screenKey, tabHidden]);

  if (!enabled || reducedMotion || !ready || tabHidden || assetMissing || !passActive) {
    return null;
  }

  return (
    <div className="santa-sleigh-layer" aria-hidden="true">
      <img
        key={passId}
        src="/animations/santa_sleigh.svg"
        alt=""
        className="santa-sleigh-img"
        decoding="async"
        loading="lazy"
        onError={() => setAssetMissing(true)}
      />
    </div>
  );
}
