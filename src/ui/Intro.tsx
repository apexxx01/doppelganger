import { useEffect, useState } from 'react';
import styles from './Intro.module.css';

interface IntroProps {
  calm: boolean;
  idle: boolean;
  onGlow: (glow: boolean) => void;
}

export function Intro({ calm, idle, onGlow }: IntroProps) {
  const [ended, setEnded] = useState(false);
  if (calm && !ended) setEnded(true);
  const playing = !ended && !calm && idle;

  useEffect(() => {
    if (!playing) return;
    const stop = () => { setEnded(true); };
    const events = ['keydown', 'pointerdown', 'click'] as const;
    for (const event of events) window.addEventListener(event, stop);
    onGlow(true);
    return () => {
      for (const event of events) window.removeEventListener(event, stop);
      onGlow(false);
    };
  }, [onGlow, playing]);

  if (!idle) return null;

  return (
    <div
      aria-hidden="true"
      className={styles.root}
      data-testid="intro"
      data-intro={playing ? 'playing' : 'done'}
    >
      {playing && <div className={styles.sweep} onAnimationEnd={() => { setEnded(true); }} />}
    </div>
  );
}
