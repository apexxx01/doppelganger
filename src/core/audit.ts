import axe from 'axe-core';
import axeSource from 'axe-core/axe.min.js?raw';

export interface AuditResult {
  id: string;
  impact: string;
  description: string;
  nodes: Array<{ target: string[]; html: string }>;
}

type AxeLike = Pick<typeof axe, 'run' | 'configure'>;
type WindowWithAxe = Window & { axe?: AxeLike };

/**
 * Returns an axe instance that belongs to the document's own window.
 *
 * In a real browser, `axe.run(iframe.contentDocument)` from the parent page
 * throws "axe.run arguments are invalid": the iframe's nodes are not
 * `instanceof` the parent's `Node`. axe ships as `function (window) { ... }`,
 * so we evaluate its source with the iframe's window bound. No script runs
 * *inside* the sandboxed iframe (it has no `allow-scripts`); the code runs in
 * the parent realm and only reads the iframe's DOM.
 *
 * In jsdom tests the document belongs to the current window, so the imported
 * axe is used directly.
 */
function axeFor(doc: Document): AxeLike {
  const view = doc.defaultView as WindowWithAxe | null;
  if (!view || view === (globalThis as unknown as Window)) return axe;
  if (!view.axe) {
    // eslint-disable-next-line @typescript-eslint/no-implied-eval
    const install = new Function('window', axeSource) as (w: Window) => void;
    install(view);
  }
  if (!view.axe) throw new Error('could not attach the audit engine to the page');
  return view.axe;
}

/**
 * Runs axe-core against the given Document and returns typed violations.
 * Works in the browser (including sandboxed same-origin iframes) and in jsdom.
 * Does not mutate the Document's content.
 * Rejects with an actionable Error if axe throws.
 */
export async function audit(doc: Document): Promise<AuditResult[]> {
  try {
    const engine = axeFor(doc);
    const results = await engine.run(doc, { resultTypes: ['violations'] });
    return results.violations.map((v) => ({
      id: v.id,
      impact: v.impact ?? 'unknown',
      description: v.description,
      nodes: v.nodes.map((n) => ({
        target: n.target.map((t) => String(t)),
        html: n.html,
      })),
    }));
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    throw new Error(
      `Audit failed: ${msg}. Check that the document is fully loaded before calling audit().`,
    );
  }
}
