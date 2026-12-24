import { useEffect, useState } from 'react';

const PASS_MS = 5000;
const EVERY_MS = 30000;

/**
 * Santa's sleigh flies across the upper screen: one 5-second pass when a screen
 * opens, then one every 30 seconds. `screenKey` changing counts as a new screen.
 */
export function SantaSleigh({ screenKey }: { screenKey: string }) {
  const [pass, setPass] = useState(0);
  const [flying, setFlying] = useState(false);

  useEffect(() => {
    let hideTimer = 0;
    const fly = () => {
      if (document.hidden) return;
      setPass((n) => n + 1);
      setFlying(true);
      window.clearTimeout(hideTimer);
      hideTimer = window.setTimeout(() => setFlying(false), PASS_MS + 100);
    };
    // small delay so the screen's own content settles first
    const first = window.setTimeout(fly, 600);
    const every = window.setInterval(fly, EVERY_MS);
    return () => {
      window.clearTimeout(first);
      window.clearInterval(every);
      window.clearTimeout(hideTimer);
      setFlying(false);
    };
  }, [screenKey]);

  if (!flying) return null;

  return (
    <div className="fx-sleigh" aria-hidden="true">
      <img
        key={pass}
        src="/animations/santa_sleigh.svg"
        alt=""
        className="fx-sleigh__img"
        decoding="async"
        draggable={false}
      />
    </div>
  );
}
