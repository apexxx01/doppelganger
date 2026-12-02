import { forwardRef } from 'react';

interface SafeFrameProps {
  html: string; // already sanitized
  title?: string;
  className?: string | undefined;
  height?: number | undefined;
  onLoad?: ((frame: HTMLIFrameElement) => void) | undefined;
}

/**
 * Renders sanitized HTML in a sandboxed iframe.
 * The sandbox is the string literal "allow-same-origin" — never allow-scripts.
 */
export const SafeFrame = forwardRef<HTMLIFrameElement, SafeFrameProps>(function SafeFrame(
  { html, title = 'Page under audit', className, height, onLoad },
  ref,
) {
  return (
    <iframe
      ref={ref}
      sandbox="allow-same-origin"
      srcDoc={html}
      title={title}
      className={className}
      onLoad={(e) => onLoad?.(e.currentTarget)}
      style={{ border: 'none', width: '100%', height: height ? `${String(height)}px` : '100%', display: 'block' }}
    />
  );
});
