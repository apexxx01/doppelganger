import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import type { BestiaryEntry } from '../core/bestiary';
import { SafeFrame } from './SafeFrame';
import { CrackSlider } from './CrackSlider';
import { MonsterMark, measureEntries, type MarkRect } from './MonsterMark';
import styles from './Mirror.module.css';
import { cx } from './cx';
import { haunt } from './haunt';
import { isStructuralRule } from '../core/structuralRule';

interface MirrorProps {
  cleanHtml: string;
  entries: BestiaryEntry[];
  selectedRuleId: string | null;
  sliderPosition: number; // 0–100; the twin shows to the right of the crack
  onSliderChange: (position: number) => void;
  onLivingReady?: ((doc: Document) => void) | undefined;
  onTwinReady?: ((doc: Document) => void) | undefined;
  busy?: boolean | undefined;
  label: string;
  /** Draw marks for Structural_Rule entries (region, landmark-*). Counts are never filtered. */
  showStructural?: boolean | undefined;
}

/** The full-bleed mirror: the living page on the left of the crack, its twin on the right. */
export const Mirror = forwardRef<HTMLDivElement, MirrorProps>(function Mirror(
  { cleanHtml, entries, selectedRuleId, sliderPosition, onSliderChange, onLivingReady, onTwinReady, busy, label, showStructural = false },
  focusRef,
) {
  const livingRef = useRef<HTMLIFrameElement>(null);
  const twinRef = useRef<HTMLIFrameElement>(null);
  const [twinLoaded, setTwinLoaded] = useState(0);
  const [height, setHeight] = useState(640);
  const [rects, setRects] = useState<Map<string, MarkRect>>(new Map());

  const remeasure = useCallback(() => {
    const doc = livingRef.current?.contentDocument;
    if (!doc?.documentElement) return;
    setHeight(Math.max(480, doc.documentElement.scrollHeight));
    setRects(measureEntries(doc, entries));
  }, [entries]);

  useEffect(() => {
    const doc = twinRef.current?.contentDocument;
    if (doc?.documentElement) haunt(doc, entries);
  }, [entries, twinLoaded, cleanHtml]);

  useEffect(() => {
    remeasure();
    const frame = livingRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { remeasure(); });
    ro.observe(frame);
    return () => { ro.disconnect(); };
  }, [remeasure]);

  return (
    <figure className={styles.mirror} aria-busy={busy ? 'true' : undefined}>
      <div className={styles.frame}>
        <div
          ref={focusRef}
          className={styles.viewport}
          tabIndex={0}
          aria-label={`Mirror showing ${label}`}
          role="region"
        >
          <div className={styles.stage} style={{ height }}>
            <SafeFrame
              ref={livingRef}
              html={cleanHtml}
              title={`${label}, as written`}
              height={height}
              onLoad={(frame) => {
                const doc = frame.contentDocument;
                if (!doc?.documentElement) return;
                // Grow to full height *before* auditing: axe cannot check contrast on text outside the frame's viewport
                const full = Math.max(480, doc.documentElement.scrollHeight);
                frame.style.height = `${String(full)}px`;
                remeasure();
                onLivingReady?.(doc);
              }}
            />
            <div
              className={styles.twinLayer}
              style={{ clipPath: `inset(0 0 0 ${String(sliderPosition)}%)` }}
              aria-hidden="true"
            >
              <SafeFrame
                ref={twinRef}
                html={cleanHtml}
                title={`${label}, its twin`}
                className={styles.twin}
                height={height}
                onLoad={(frame) => {
                  setTwinLoaded((n) => n + 1);
                  const doc = frame.contentDocument;
                  if (doc?.documentElement) onTwinReady?.(doc);
                }}
              />
              <div className={styles.foxing} />
              <div className={cx('markLayer', styles.markLayer)}>
                {entries.filter((entry) => showStructural || !isStructuralRule(entry.ruleId)).map((entry) => {
                  const rect = rects.get(entry.earId);
                  return rect ? (
                    <MonsterMark
                      key={entry.earId}
                      entry={entry}
                      rect={rect}
                      isHighlighted={entry.ruleId === selectedRuleId}
                      showLabel={rect.width >= 70 && rect.height >= 18}
                    />
                  ) : null;
                })}
              </div>
            </div>
          </div>
        </div>
        <span className={cx(styles.spot, styles.spotTl)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotTr)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotBl)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotBr)} aria-hidden="true" />
        <CrackSlider position={sliderPosition} onChange={onSliderChange} />
        {busy && <div className={styles.clouding}>The glass is clouding…</div>}
      </div>
      <figcaption className={styles.caption}>
        <span>As written</span>
        <span>As some visitors meet it</span>
      </figcaption>
    </figure>
  );
});
