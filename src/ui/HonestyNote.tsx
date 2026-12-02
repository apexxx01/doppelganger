import styles from './HonestyNote.module.css';

export const HONESTY_TEXT = 'Automated checks find only some barriers. A clean mirror is not a certificate.';

export function HonestyNote() {
  return <p className={styles.note}>{HONESTY_TEXT}</p>;
}
