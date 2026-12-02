import type { BestiaryEntry } from '../core/bestiary';

const STYLE_ID = 'dg-haunt';
const ATTR = 'data-dg-haunt';

/**
 * Makes the twin document *perform* each barrier, so the mirror shows how some
 * visitors meet the page. Runs from the parent page against the sandboxed twin
 * document (same origin, no scripts inside it). Purely visual; the living page
 * is never touched.
 */
export const HAUNT_CSS = `
[${ATTR}~="color-contrast"] { color: rgb(150 140 128 / .55) !important; text-shadow: 0 0 6px rgb(150 140 128 / .55) !important; filter: blur(.6px); }
img[${ATTR}~="image-alt"], [${ATTR}~="image-alt"] img { filter: brightness(.08) contrast(.4) !important; outline: 2px dashed #a8864f !important; outline-offset: -6px; }
[${ATTR}~="button-name"] { color: transparent !important; background: #1a1210 !important; border-color: #1a1210 !important; box-shadow: inset 0 0 0 2px #a8864f !important; }
[${ATTR}~="button-name"] * { visibility: hidden !important; }
[${ATTR}~="link-name"] { outline: 2px dashed #7a2630 !important; outline-offset: 2px; filter: blur(1.5px) grayscale(1); }
[${ATTR}~="label"] { background: repeating-linear-gradient(135deg, #e8e2d8 0 8px, #d3c7b4 8px 16px) !important; color: transparent !important; caret-color: transparent; }
[${ATTR}~="label"]::placeholder { color: transparent !important; }
html[${ATTR}~="html-has-lang"] h1, html[${ATTR}~="html-has-lang"] h2 { letter-spacing: .08em; font-style: italic; }
`;

export function haunt(doc: Document, entries: BestiaryEntry[]): number {
  doc.querySelectorAll(`[${ATTR}]`).forEach((el) => { el.removeAttribute(ATTR); });
  let touched = 0;
  for (const e of entries) {
    const selector = e.selectors[e.selectors.length - 1];
    if (!selector) continue;
    let el: Element | null = null;
    try { el = doc.querySelector(selector); } catch { el = null; }
    if (!el) continue;
    const prev = el.getAttribute(ATTR);
    el.setAttribute(ATTR, prev ? `${prev} ${e.ruleId}` : e.ruleId);
    touched += 1;
  }
  let style = doc.getElementById(STYLE_ID);
  if (!style) {
    style = doc.createElement('style');
    style.id = STYLE_ID;
    doc.head.appendChild(style);
  }
  style.textContent = HAUNT_CSS;
  return touched;
}
