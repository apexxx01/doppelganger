import type { Ref } from 'react';
import type { BestiaryEntry } from '../core/bestiary';
import { BindPanel } from './BindPanel';
import styles from './BindDialog.module.css';

interface BindDialogProps {
  open: boolean;
  entries: BestiaryEntry[];
  pageName: string;
  dialogRef: Ref<HTMLDialogElement>;
  onClose: () => void;
}

/** Native modal dialog around BindPanel. The parent opens it with showModal() from the "Bind with Kiro" click only. */
export function BindDialog({ open, entries, pageName, dialogRef, onClose }: BindDialogProps) {
  return (
    <dialog ref={dialogRef} className={styles.dialog} aria-label="Bind with Kiro" onClose={onClose}>
      <button
        type="button"
        className={styles.close}
        onClick={(e) => { e.currentTarget.closest('dialog')?.close(); }}
      >
        Close
      </button>
      {open && <BindPanel entries={entries} pageName={pageName} />}
    </dialog>
  );
}
