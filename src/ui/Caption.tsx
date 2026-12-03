import { useContext, useLayoutEffect, useMemo, useRef } from 'react';
import { FrameLoopContext } from './useFrameLoop';
import styles from './Caption.module.css';

/** Gap between one letter starting to fade in and the next, before the total cap applies. */
const LETTER_STEP_MS = 35;
const LETTER_FADE_MS = 250;
/** A long line still finishes its fade within this time. */
const MAX_REVEAL_MS = 1500;

interface CaptionProps {
  /** The full current line. It is always in the DOM as ordinary text, so assistive technology gets it at once. */
  text: string;
  /** Calm_Mode: show the text at once. */
  calm: boolean;
}

/**
 * Ghostly film subtitle near the bottom of the Mirror. Letters fade in one after another,
 * driven by the shared Frame_Loop (no rAF and no @keyframes here). Every letter is a plain
 * text span inside the `caption-line` paragraph, so its text content is the whole line from
 * the first render.
 */
export function Caption({ text, calm }: CaptionProps) {
  const context = useContext(FrameLoopContext);
  const loop = context?.loop;
  const lineRef = useRef<HTMLParagraphElement>(null);

  const words = useMemo(() => text.split(' '), [text]);

  useLayoutEffect(() => {
    const line = lineRef.current;
    if (!line || calm || !loop) return;
    const letters = Array.from(line.querySelectorAll<HTMLElement>('[data-letter]'));
    if (letters.length === 0) return;
    const step = Math.min(LETTER_STEP_MS, Math.max(0, (MAX_REVEAL_MS - LETTER_FADE_MS) / letters.length));
    for (const letter of letters) letter.style.opacity = '0';
    let elapsed = 0;
    const effect = (deltaMs: number): void => {
      elapsed += deltaMs;
      letters.forEach((letter, i) => {
        const t = Math.min(1, Math.max(0, (elapsed - i * step) / LETTER_FADE_MS));
        letter.style.opacity = String(t);
      });
      if (elapsed >= (letters.length - 1) * step + LETTER_FADE_MS) unregister();
    };
    // The loop calls the effect only after this line has run, so `unregister` is set by then.
    const unregister = loop.register(effect);
    return () => {
      unregister();
      for (const letter of letters) letter.style.opacity = '';
    };
  }, [text, calm, loop]);

  return (
    <div className={styles.box}>
      <p ref={lineRef} className={styles.line} data-testid="caption-line">
        {words.map((word, w) => (
          // Words stay whole when the line wraps; the space between them is a plain text node.
          <span key={w}>
            {w > 0 && ' '}
            <span className={styles.word}>
              {Array.from(word).map((ch, i) => <span key={i} data-letter="">{ch}</span>)}
            </span>
          </span>
        ))}
      </p>
    </div>
  );
}
