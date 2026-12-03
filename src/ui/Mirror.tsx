import { forwardRef, useCallback, useEffect, useRef, useState } from 'react';
import type { BestiaryEntry } from '../core/bestiary';
import { SafeFrame } from './SafeFrame';
import { Seam } from './Seam';
import { MonsterMark, measureEntries, type MarkRect } from './MonsterMark';
import styles from './Mirror.module.css';
import { cx } from './cx';
import { haunt } from './haunt';
import { isStructuralRule } from '../core/structuralRule';
import { Shatter, type ShatterRequest } from './Shatter';
import { Darkness, LightTheRoom, type DarknessHandle } from './Darkness';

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
  /** Calm_Mode: the room is lit and nothing flickers (R9.4). */
  calm?: boolean | undefined;
  /** The latest reveal, with its origin, for the Shatter. */
  shatter?: ShatterRequest | null | undefined;
  /** Test_Seam: fixes the Shatter seed. Production never sets it. */
  shatterSeedOverride?: number | undefined;
}

/** The full-bleed mirror: the living page on the left of the crack, its twin on the right. */
export const Mirror = forwardRef<HTMLDivElement, MirrorProps>(function Mirror(
  { cleanHtml, entries, selectedRuleId, sliderPosition, onSliderChange, onLivingReady, onTwinReady, busy, label, showStructural = false, calm = false, shatter = null, shatterSeedOverride },
  focusRef,
) {
  const hostRef = useRef<HTMLElement>(null);
  const livingRef = useRef<HTMLIFrameElement>(null);
  const twinRef = useRef<HTMLIFrameElement>(null);
  const [twinLoaded, setTwinLoaded] = useState(0);
  const [height, setHeight] = useState(640);
  const [lit, setLit] = useState(false);
  const darknessRef = useRef<DarknessHandle>(null);
  const [rects, setRects] = useState<Map<string, MarkRect>>(new Map());

  const remeasure = useCallback(() => {
    const doc = livingRef.current?.contentDocument;
    if (!doc?.documentElement) return;
    setHeight(Math.max(480, doc.documentElement.scrollHeight));
    setRects(measureEntries(doc, entries));
  }, [entries]);

  /** Follows the pointer over an iframe's document: its client coordinates are offset by the frame's own position. */
  const trackPointer = useCallback((frame: HTMLIFrameElement) => {
    const doc = frame.contentDocument;
    if (!doc) return;
    doc.addEventListener('pointermove', (event: PointerEvent) => {
      const box = frame.getBoundingClientRect();
      darknessRef.current?.lightAt(box.left + event.clientX, box.top + event.clientY);
    });
  }, []);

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
    <figure ref={hostRef} className={styles.mirror} aria-busy={busy ? 'true' : undefined}>
      <div className={styles.frame}>
        <div
          ref={focusRef}
          className={styles.viewport}
          tabIndex={0}
          aria-label={`Mirror showing ${label}`}
          role="region"
          onPointerMove={(event) => { darknessRef.current?.lightAt(event.clientX, event.clientY); }}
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
                trackPointer(frame);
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
                  trackPointer(frame);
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
              <Darkness ref={darknessRef} on={!lit && !calm} calm={calm} />
            </div>
          </div>
        </div>
        <span className={cx(styles.spot, styles.spotTl)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotTr)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotBl)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotBr)} aria-hidden="true" />
        <Shatter request={shatter} hostRef={hostRef} calm={calm} shatterSeedOverride={shatterSeedOverride} />
        <Seam position={sliderPosition} onChange={onSliderChange} calm={calm} />
        {busy && <div className={styles.clouding}>The glass is clouding…</div>}
      </div>
      <figcaption className={styles.caption}>
        <span>As written</span>
        <LightTheRoom lit={lit} calm={calm} onToggle={() => { setLit((v) => !v); }} />
        <span>As some visitors meet it</span>
      </figcaption>
    </figure>
  );
});
