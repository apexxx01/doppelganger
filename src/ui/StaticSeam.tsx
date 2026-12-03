import { forwardRef, type CSSProperties } from 'react';
import { cx } from './cx';
import styles from './StaticSeam.module.css';

interface StaticSeamProps {
  className?: string | undefined;
  style?: CSSProperties | undefined;
}

/** A still silver line with a specular edge. Used under Calm_Mode and when SVG filters are unavailable. */
export const StaticSeam = forwardRef<HTMLSpanElement, StaticSeamProps>(function StaticSeam({ className, style }, ref) {
  return <span ref={ref} className={cx(styles.line, className)} style={style} aria-hidden="true" data-testid="static-seam" />;
});
