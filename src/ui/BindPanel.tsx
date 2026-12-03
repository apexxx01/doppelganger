import { useMemo, useState } from 'react';
import JSZip from 'jszip';
import type { BestiaryEntry } from '../core/bestiary';
import { exportSpec } from '../core/specExport';
import styles from './BindPanel.module.css';

interface BindPanelProps {
  entries: BestiaryEntry[];
  pageName: string;
}

/** "Bind with Kiro": the barriers become a Kiro spec bundle plus wards, ready to drop into a repo. */
export function BindPanel({ entries, pageName }: BindPanelProps) {
  const [source, setSource] = useState('index.html');
  const [open, setOpen] = useState(false);
  const [saved, setSaved] = useState<string | null>(null);
  const bundle = useMemo(() => exportSpec(entries, pageName, source.trim() || 'index.html'), [entries, pageName, source]);
  const reqPath = `${bundle.dir}/requirements.md`;

  async function download() {
    const zip = new JSZip();
    for (const [p, text] of Object.entries(bundle.files)) zip.file(p, text);
    const blob = await zip.generateAsync({ type: 'blob' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${bundle.dir.split('/').pop() ?? 'doppelganger'}-spec.zip`;
    a.click();
    URL.revokeObjectURL(url);
    setSaved(`Saved ${String(Object.keys(bundle.files).length)} files. Unzip at your repo root, then open it in Kiro.`);
  }

  if (entries.length === 0) return null;
  return (
    <section className={styles.panel} aria-labelledby="bind-heading">
      <h2 id="bind-heading" className={styles.heading}>Bind them with Kiro</h2>
      <p className={styles.lead}>
        Each barrier becomes an EARS acceptance criterion and a Kiro task. Run the tasks in Kiro, and the
        ward hook stops any of them from coming back.
      </p>
      <div className={styles.row}>
        <label htmlFor="source-path">Page file in your repo</label>
        <input id="source-path" value={source} onChange={(e) => { setSource(e.target.value); }} spellCheck={false} />
      </div>
      <div className={styles.actions}>
        <button type="button" className={styles.primary} onClick={() => { void download(); }}>
          Download Kiro spec ({entries.length} {entries.length === 1 ? 'task' : 'tasks'})
        </button>
        <button type="button" className={styles.secondary} aria-expanded={open} onClick={() => { setOpen((o) => !o); }}>
          {open ? 'Hide' : 'Preview'} requirements.md
        </button>
      </div>
      {saved && <p className={styles.saved} role="status">{saved}</p>}
      <ul className={styles.files}>
        {Object.keys(bundle.files).map((p) => <li key={p}><code>{p}</code></li>)}
      </ul>
      {open && <pre className={styles.preview} tabIndex={0} aria-label="requirements.md preview">{bundle.files[reqPath]}</pre>}
    </section>
  );
}
