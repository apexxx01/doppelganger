import axe from 'axe-core';

export interface AuditResult {
  id: string;
  impact: string;
  description: string;
  nodes: Array<{ target: string[]; html: string }>;
}

/**
 * Runs axe-core against the given Document and returns typed violations.
 * Works in both browser and jsdom (Vitest) environments from the same axe-core package.
 * Does NOT use axe-core/node — that path does not exist.
 * Does not mutate the Document or any global.
 * Rejects with an actionable Error if axe throws.
 */
export async function audit(doc: Document): Promise<AuditResult[]> {
  try {
    const results = await axe.run(doc);
    return results.violations.map(v => ({
      id: v.id,
      impact: v.impact ?? 'unknown',
      description: v.description,
      nodes: v.nodes.map(n => ({
        target: n.target.map(t => String(t)),
        html: n.html,
      })),
    }));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Audit failed: ${msg}. Check that the document is fully loaded before calling audit().`
    );
  }
}
