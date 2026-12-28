import {
  useDeferredMount,
  useDocumentHidden,
  usePrefersReducedMotion,
} from '../lib/animationPrefs';

interface SnowflakeSpec {
  left: string;
  size: number;
  opacity: number;
  duration: string;
  delay: string;
  drift: string;
}

const SNOWFLAKES: SnowflakeSpec[] = [
  { left: '4%', size: 3, opacity: 0.28, duration: '11s', delay: '-1s', drift: '14px' },
  { left: '10%', size: 2.5, opacity: 0.2, duration: '14s', delay: '-6s', drift: '-10px' },
  { left: '16%', size: 4, opacity: 0.3, duration: '12.5s', delay: '-3s', drift: '18px' },
  { left: '22%', size: 2, opacity: 0.22, duration: '15s', delay: '-8s', drift: '-12px' },
  { left: '28%', size: 3.5, opacity: 0.26, duration: '10.5s', delay: '-4s', drift: '10px' },
  { left: '34%', size: 2.5, opacity: 0.18, duration: '16s', delay: '-10s', drift: '-16px' },
  { left: '41%', size: 3, opacity: 0.24, duration: '13s', delay: '-2s', drift: '12px' },
  { left: '47%', size: 2, opacity: 0.2, duration: '15.5s', delay: '-7s', drift: '-8px' },
  { left: '53%', size: 4, opacity: 0.28, duration: '11.5s', delay: '-5s', drift: '16px' },
  { left: '59%', size: 2.5, opacity: 0.22, duration: '14.5s', delay: '-9s', drift: '-14px' },
  { left: '65%', size: 3, opacity: 0.26, duration: '12s', delay: '-1.5s', drift: '11px' },
  { left: '71%', size: 2, opacity: 0.18, duration: '17s', delay: '-11s', drift: '-10px' },
  { left: '77%', size: 3.5, opacity: 0.3, duration: '10.8s', delay: '-3.5s', drift: '15px' },
  { left: '83%', size: 2.5, opacity: 0.22, duration: '13.8s', delay: '-6.5s', drift: '-12px' },
  { left: '89%', size: 3, opacity: 0.26, duration: '11.8s', delay: '-4.5s', drift: '9px' },
  { left: '95%', size: 2, opacity: 0.2, duration: '15.2s', delay: '-8.5s', drift: '-13px' },
  { left: '13%', size: 3, opacity: 0.18, duration: '18s', delay: '-13s', drift: '12px' },
  { left: '38%', size: 2, opacity: 0.16, duration: '19s', delay: '-14s', drift: '-9px' },
  { left: '62%', size: 3, opacity: 0.18, duration: '17.5s', delay: '-12s', drift: '13px' },
  { left: '86%', size: 2, opacity: 0.16, duration: '18.5s', delay: '-15s', drift: '-11px' },
  { left: '25%', size: 3, opacity: 0.2, duration: '16.5s', delay: '-7.5s', drift: '10px' },
  { left: '74%', size: 2.5, opacity: 0.2, duration: '16.2s', delay: '-9.5s', drift: '-14px' },
];

interface SnowfallOverlayProps {
  enabled: boolean;
}

export function SnowfallOverlay({ enabled }: SnowfallOverlayProps) {
  const reducedMotion = usePrefersReducedMotion();
  const tabHidden = useDocumentHidden();
  const ready = useDeferredMount(enabled && !reducedMotion, 200);

  if (!enabled || reducedMotion || !ready) return null;

  return (
    <div
      className={`snowfall-layer ${tabHidden ? 'snowfall-layer--paused' : ''}`}
      aria-hidden="true"
    >
      {SNOWFLAKES.map((flake, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: flake.left,
            width: `${flake.size}px`,
            height: `${flake.size}px`,
            opacity: flake.opacity,
            animationDuration: flake.duration,
            animationDelay: flake.delay,
            ['--snow-drift' as string]: flake.drift,
          }}
        />
      ))}
    </div>
  );
}
