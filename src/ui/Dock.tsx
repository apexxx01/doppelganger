import { useState, type Ref } from 'react';
import type { BestiaryEntry } from '../core/bestiary';
import { StatusLine } from './StatusLine';
import { VoicePlayer } from './VoicePlayer';
import { HonestyNote } from './HonestyNote';
import { downloadSpec } from './downloadSpec';
import { SOUND_UNAVAILABLE, type SoundControl } from './sound';
import styles from './Dock.module.css';

export interface DockAudit {
  entries: BestiaryEntry[];
  pageName: string;
  sliderPosition: number;
}

interface DockProps {
  /** Null until an audit has finished. */
  audit: DockAudit | null;
  bindOpen: boolean;
  onBind: () => void;
  bindButtonRef: Ref<HTMLButtonElement>;
  getTwinDocument: () => Document | null;
  reducedMotion: boolean;
  onSliderFloor: (max: number) => void;
  onSpeaking?: ((earId: string | null, healed?: boolean) => void) | undefined;
  sound: SoundControl;
}

function DockDownloadButton({ entries, pageName }: { entries: BestiaryEntry[]; pageName: string }) {
  const [saved, setSaved] = useState<string | null>(null);
  const [failed, setFailed] = useState<string | null>(null);

  async function download() {
    try {
      const { fileCount } = await downloadSpec(entries, pageName);
      setFailed(null);
      setSaved(`Saved ${String(fileCount)} files. Unzip at your repo root, then open it in Kiro.`);
    } catch (err) {
      setSaved(null);
      setFailed(`The download failed: ${err instanceof Error ? err.message : String(err)}. Try again.`);
    }
  }

  return (
    <div className={styles.download}>
      <button type="button" className={styles.primary} onClick={() => { void download(); }}>
        Download Kiro spec ({entries.length} {entries.length === 1 ? 'task' : 'tasks'})
      </button>
      {saved && <p className={styles.saved} role="status">{saved}</p>}
      {failed && <p className={styles.saved} role="alert">{failed}</p>}
    </div>
  );
}

export function Dock({ audit, bindOpen, onBind, bindButtonRef, getTwinDocument, reducedMotion, onSliderFloor, onSpeaking, sound }: DockProps) {
  const hasEntries = audit !== null && audit.entries.length > 0;
  return (
    <footer className={styles.dock}>
      {audit && (
        <div className={styles.verdict}>
          <StatusLine entryCount={audit.entries.length} />
          <VoicePlayer
            getTwinDocument={getTwinDocument}
            entries={audit.entries}
            phase="audited"
            reducedMotion={reducedMotion}
            onSliderFloor={onSliderFloor}
            sliderPosition={audit.sliderPosition}
            {...(onSpeaking ? { onSpeaking } : {})}
          />
          <div className={styles.actions}>
            {hasEntries && !bindOpen && <DockDownloadButton entries={audit.entries} pageName={audit.pageName} />}
            {hasEntries && (
              <button type="button" className={styles.secondary} ref={bindButtonRef} onClick={onBind}>
                Bind with Kiro
              </button>
            )}
          </div>
          <HonestyNote />
        </div>
      )}
      <div className={styles.footRow}>
        <p className={styles.line}>
          Everything runs in your browser: no uploads, no network calls, no AI. Built spec-first with Kiro.
        </p>
        <button
          type="button"
          className={styles.sound}
          aria-pressed={sound.on}
          disabled={!sound.available}
          onClick={sound.toggle}
        >
          Sound
        </button>
        {!sound.available && <p className={styles.line}>{SOUND_UNAVAILABLE}</p>}
      </div>
    </footer>
  );
}
