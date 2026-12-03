import JSZip from 'jszip';
import type { BestiaryEntry } from '../core/bestiary';
import { exportSpec } from '../core/specExport';

/** Builds the Kiro spec bundle as a zip and triggers a browser download named `<slug>-a11y-spec.zip`. */
export async function downloadSpec(
  entries: BestiaryEntry[],
  pageName: string,
  source = 'index.html',
): Promise<{ fileCount: number }> {
  const bundle = exportSpec(entries, pageName, source.trim() || 'index.html');
  const zip = new JSZip();
  for (const [p, text] of Object.entries(bundle.files)) zip.file(p, text);
  const blob = await zip.generateAsync({ type: 'blob' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${bundle.dir.split('/').pop() ?? 'doppelganger'}-spec.zip`;
  a.click();
  URL.revokeObjectURL(url);
  return { fileCount: Object.keys(bundle.files).length };
}
