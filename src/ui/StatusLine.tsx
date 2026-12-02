import styles from './StatusLine.module.css';

export function statusText(entryCount: number): string {
  if (entryCount === 0) return 'No detectable barriers of these kinds found.';
  return `${String(entryCount)} ${entryCount === 1 ? 'barrier holds' : 'barriers hold'} this page. Bind them with Kiro.`;
}

export function StatusLine({ entryCount }: { entryCount: number }) {
  return <p className={styles.status} role="status">{statusText(entryCount)}</p>;
}
