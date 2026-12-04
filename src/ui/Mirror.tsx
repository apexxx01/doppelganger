import { forwardRef, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { BestiaryEntry } from '../core/bestiary';
import { SafeFrame } from './SafeFrame';
import { Seam } from './Seam';
import { Creature, measureEntries, type MarkRect } from './Creature';
import styles from './Mirror.module.css';
import { cx } from './cx';
import { haunt } from './haunt';
import { isStructuralRule } from '../core/structuralRule';
import { Shatter, type ShatterRequest } from './Shatter';
import { useCreatureAnimation } from './useCreatureAnimation';
import { useSpeakingEffect } from './useSpeakingEffect';
import { useShiverEffect } from './useShiverEffect';
import { useAshDissolve } from './useAshDissolve';
import { Atmosphere } from './Atmosphere';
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
  /** Selects a Monster by rule id when a Creature is activated with Enter or Space. */
  onSelectRule?: ((ruleId: string) => void) | undefined;
  /** earId of the element being read aloud, or null (R6.1). */
  speakingEarId?: string | null | undefined;
  /** earId of the banished Monster being read aloud in "Hear it healed" mode, or null (R6.7). */
  healedEarId?: string | null | undefined;
}

/** The full-bleed mirror: the living page on the left of the crack, its twin on the right. */
export const Mirror = forwardRef<HTMLDivElement, MirrorProps>(function Mirror(
  { cleanHtml, entries, selectedRuleId, sliderPosition, onSliderChange, onLivingReady, onTwinReady, busy, label, showStructural = false, calm = false, shatter = null, shatterSeedOverride, onSelectRule, speakingEarId = null, healedEarId = null },
  focusRef,
) {
  const hostRef = useRef<HTMLElement>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const twinLayerRef = useRef<HTMLDivElement>(null);
  const livingRef = useRef<HTMLIFrameElement>(null);
  const twinRef = useRef<HTMLIFrameElement>(null);
  const [twinLoaded, setTwinLoaded] = useState(0);
  const [height, setHeight] = useState(640);
  const [lit, setLit] = useState(false);
  const darknessRef = useRef<DarknessHandle>(null);
  const markLayerRef = useRef<HTMLDivElement>(null);
  const pointerRef = useRef<{ x: number; y: number } | null>(null);
  const [rects, setRects] = useState<Map<string, MarkRect>>(new Map());
  const attachViewport = useCallback((viewport: HTMLDivElement | null) => {
    viewportRef.current = viewport;
    if (typeof focusRef === 'function') focusRef(viewport);
    else if (focusRef) focusRef.current = viewport;
  }, [focusRef]);

  useCreatureAnimation(markLayerRef, pointerRef, rects, calm);
  useSpeakingEffect(markLayerRef, speakingEarId, calm);
  const ashRef = useRef<HTMLDivElement>(null);
  useAshDissolve(markLayerRef, ashRef, rects, healedEarId, calm);
  const shiverRef = useRef<HTMLDivElement>(null);
  useShiverEffect(shiverRef, speakingEarId, calm);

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
      pointerRef.current = { x: box.left + event.clientX, y: box.top + event.clientY };
      darknessRef.current?.lightAt(box.left + event.clientX, box.top + event.clientY);
    });
  }, []);

  useEffect(() => {
    const doc = twinRef.current?.contentDocument;
    if (doc?.documentElement) haunt(doc, entries);
  }, [entries, twinLoaded, cleanHtml]);

  useLayoutEffect(() => {
    const layer = twinLayerRef.current;
    if (calm || !shatter || !layer || typeof layer.animate !== 'function') return;
    const reveal = layer.animate([
      { opacity: 0 },
      { opacity: 0, offset: 0.7, easing: 'cubic-bezier(.24,.72,.36,1)' },
      { opacity: 1 },
    ], { duration: 1285 });
    return () => { reveal.cancel(); };
  }, [calm, shatter]);

  useEffect(() => {
    remeasure();
    const frame = livingRef.current;
    if (!frame || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(() => { remeasure(); });
    ro.observe(frame);
    return () => { ro.disconnect(); };
  }, [remeasure]);

  useEffect(() => {
    if (!selectedRuleId || (!showStructural && isStructuralRule(selectedRuleId))) return;
    const selected = entries.find((entry) => entry.ruleId === selectedRuleId && rects.has(entry.earId));
    const rect = selected ? rects.get(selected.earId) : undefined;
    const viewport = viewportRef.current;
    if (!rect || !viewport) return;

    const center = rect.top + rect.height / 2;
    if (center < viewport.scrollTop || center > viewport.scrollTop + viewport.clientHeight) {
      viewport.scrollTo({
        top: center - viewport.clientHeight / 2,
        behavior: calm ? 'auto' : 'smooth',
      });
    }
  }, [calm, entries, rects, selectedRuleId, showStructural]);

  return (
    <figure ref={hostRef} className={styles.mirror} aria-busy={busy ? 'true' : undefined}>
      <div className={styles.plaque}>
        <span>Source: <span className={styles.plaqueName}>{label}</span></span>
        {!busy && <span>{entries.length} audit {entries.length === 1 ? 'finding' : 'findings'}</span>}
      </div>
      <div className={styles.frame}>
        <div
          ref={attachViewport}
          className={styles.viewport}
          tabIndex={0}
          aria-label={`Mirror showing ${label}`}
          role="region"
          onPointerMove={(event) => {
            pointerRef.current = { x: event.clientX, y: event.clientY };
            darknessRef.current?.lightAt(event.clientX, event.clientY);
          }}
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
              ref={twinLayerRef}
              className={styles.twinLayer}
              style={{ clipPath: `inset(0 0 0 ${String(sliderPosition)}%)` }}
            >
              <div aria-hidden="true">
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
              </div>
              <div className={styles.foxing} aria-hidden="true" />
              <div ref={markLayerRef} className={cx('markLayer', styles.markLayer)}>
                {entries.filter((entry) => showStructural || !isStructuralRule(entry.ruleId)).map((entry) => {
                  const rect = rects.get(entry.earId);
                  return rect ? (
                    <Creature
                      key={entry.earId}
                      entry={entry}
                      rect={rect}
                      isHighlighted={entry.ruleId === selectedRuleId}
                      showLabel={rect.width >= 70 && rect.height >= 18}
                      calm={calm}
                      speaking={entry.earId === speakingEarId}
                      onSelect={onSelectRule}
                    />
                  ) : null;
                })}
              </div>
              <div ref={ashRef} className={styles.ashLayer} aria-hidden="true" />
              <Darkness ref={darknessRef} on={!lit && !calm} calm={calm} />
            </div>
          </div>
        </div>
        <span className={cx(styles.spot, styles.spotTl)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotTr)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotBl)} aria-hidden="true" />
        <span className={cx(styles.spot, styles.spotBr)} aria-hidden="true" />
        <div ref={shiverRef} className={styles.shiver} aria-hidden="true" />
        <Atmosphere barrierCount={entries.length} pointerRef={pointerRef} calm={calm} />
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
