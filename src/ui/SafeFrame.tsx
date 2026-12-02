interface SafeFrameProps {
  html: string; // already sanitized
  title?: string;
  className?: string | undefined;
}

export function SafeFrame({ html, title = 'Page under audit', className }: SafeFrameProps) {
  return (
    <iframe
      sandbox="allow-same-origin"
      srcDoc={html}
      title={title}
      className={className}
      style={{ border: 'none', width: '100%', height: '100%' }}
    />
  );
}
