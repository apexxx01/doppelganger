// Pure helpers for the power consistency tests. No I/O, no globals.

/** Top-level keys the Agent Plugins manifest schema allows (additionalProperties: false). */
export const ALLOWED_MANIFEST_KEYS = [
  '$schema',
  'name',
  'version',
  'description',
  'author',
  'homepage',
  'repository',
  'license',
  'keywords',
  'extensions',
] as const;

/** True iff every own key of obj is in allowedKeys. */
export function hasOnlyAllowedKeys(
  obj: Record<string, unknown>,
  allowedKeys: readonly string[],
): boolean {
  return Object.keys(obj).every((key) => allowedKeys.includes(key));
}

/**
 * Relative markdown link targets (`](target)`) found in the text.
 * Skips absolute URLs (scheme or `//`), mailto, and in-page `#anchors`.
 * Strips any `#fragment` and optional `"title"` from the target.
 */
export function extractLinkedPaths(markdown: string): Set<string> {
  const paths = new Set<string>();
  const linkPattern = /\]\(\s*([^)\s]+)(?:\s+"[^"]*")?\s*\)/g;
  for (const match of markdown.matchAll(linkPattern)) {
    const raw = match[1] ?? '';
    if (raw === '' || raw.startsWith('#') || raw.startsWith('//')) continue;
    if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw)) continue;
    const target = raw.split('#')[0] ?? '';
    if (target !== '') paths.add(target);
  }
  return paths;
}

/**
 * Monster names from the first column of the Bestiary table: the first markdown
 * table that follows a heading containing "Bestiary". The header row and the
 * separator row are skipped.
 */
export function extractOverviewMonsterNames(markdown: string): Set<string> {
  const names = new Set<string>();
  const lines = markdown.split(/\r?\n/);
  let inSection = false;
  let sawTable = false;
  for (const line of lines) {
    if (/^#{1,6}\s/.test(line)) {
      if (sawTable) break;
      inSection = /bestiary/i.test(line);
      continue;
    }
    if (!inSection) continue;
    const trimmed = line.trim();
    if (!trimmed.startsWith('|')) {
      if (sawTable) break;
      continue;
    }
    if (!sawTable) {
      sawTable = true; // header row
      continue;
    }
    const cells = trimmed.replace(/^\|/, '').split('|');
    const first = (cells[0] ?? '').trim();
    if (/^:?-{3,}:?$/.test(first) || first === '') continue; // separator row
    names.add(first);
  }
  return names;
}

/** True iff both buffers have the same length and every byte matches. */
export function bytesEqual(a: Uint8Array, b: Uint8Array): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i] !== b[i]) return false;
  }
  return true;
}

/** True iff both sets contain exactly the same members. */
export function setsEqual<T>(a: ReadonlySet<T>, b: ReadonlySet<T>): boolean {
  if (a.size !== b.size) return false;
  for (const item of a) {
    if (!b.has(item)) return false;
  }
  return true;
}
