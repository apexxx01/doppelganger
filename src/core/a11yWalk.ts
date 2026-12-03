import { computeAccessibleName, getRole } from 'dom-accessibility-api';
import type { BestiaryEntry } from './bestiary.js';

export type WalkMode = 'as-met' | 'healed';

export interface Utterance {
  /** The string spoken and captioned. */
  text: string;
  /** Spoken role word: `text` for plain text, otherwise the element's role. */
  role: string;
  /** Accessible name, '' when absent. */
  name: string;
  /** DG-<rule>-<n> of the matching bestiary entry, if any. */
  earId?: string;
  /**
   * Locates the element in the same Document. Always set: the matching entry's
   * axe selector, otherwise an ancestor-indexed CSS path.
   */
  selector: string;
}

const ELEMENT_NODE = 1;
const TEXT_NODE = 3;

/** Elements whose content is never part of the spoken page. */
const SKIPPED_TAGS = new Set(['script', 'style', 'template', 'noscript', 'head', 'title']);

/** Roles spoken as one utterance whose children are folded into the name. */
const LEAF_ROLES = new Set([
  'link',
  'button',
  'img',
  'heading',
  'textbox',
  'searchbox',
  'checkbox',
  'radio',
  'switch',
  'combobox',
  'listbox',
  'slider',
  'spinbutton',
  'menuitem',
  'tab',
]);

/** Roles spoken as an announcement, after which the walk continues into children. */
const LANDMARK_ROLES = new Set([
  'banner',
  'navigation',
  'main',
  'complementary',
  'contentinfo',
  'search',
  'form',
  'region',
]);

function collapseWhitespace(s: string): string {
  return s.replace(/\s+/g, ' ');
}

/** Removes tag-like runs, and any stray `<` that could start one, from text that reaches speech. */
function stripTags(s: string): string {
  return s.replace(/<[^>]*>/g, ' ').replace(/<(?=[a-zA-Z/!])/g, ' ');
}

/** The one cleaner every spoken string passes through. */
function clean(s: string): string {
  return collapseWhitespace(stripTags(s)).trim();
}

/** Spoken words that differ from the ARIA role name. */
const SPOKEN_ROLE: Record<string, string> = { img: 'image', textbox: 'edit text', searchbox: 'edit text' };

function spokenRole(role: string): string {
  return SPOKEN_ROLE[role] ?? role;
}

/**
 * `IMG_4471.jpg` -> `IMG_4471 dot jpg`. Returns '' for `data:` URIs, missing
 * values and values with no path segment.
 */
function fileNameFromSrc(src: string | null): string {
  if (src === null) return '';
  const value = stripTags(src).trim();
  if (value === '' || /^data:/i.test(value)) return '';
  const last = value.replace(/[?#].*$/s, '').split('/').pop() ?? '';
  return clean(last.replace(/\./g, ' dot ').replace(/[^A-Za-z0-9_\- ]/g, ' '));
}

/**
 * `photos/sourdough-miche.jpg` -> `sourdough miche`: the file name a person would
 * read aloud, without its extension or separators. Healed mode only; still a
 * generated name that needs human review.
 */
function humanFileName(src: string | null): string {
  if (src === null) return '';
  const value = stripTags(src).trim();
  if (value === '' || /^data:/i.test(value)) return '';
  const last = value.replace(/[?#].*$/s, '').split('/').pop() ?? '';
  return clean(last.replace(/\.[A-Za-z0-9]+$/, '').replace(/[^A-Za-z0-9]+/g, ' '));
}

/** Healed-mode fallback name: title, then placeholder, then the image file name as words. */
function fallbackName(el: Element): string {
  const title = clean(el.getAttribute('title') ?? '');
  if (title !== '') return title;
  const placeholder = clean(el.getAttribute('placeholder') ?? '');
  if (placeholder !== '') return placeholder;
  return el.tagName.toLowerCase() === 'img' ? humanFileName(el.getAttribute('src')) : '';
}

function isHidden(el: Element): boolean {
  if (el.hasAttribute('hidden')) return true;
  if (el.getAttribute('aria-hidden') === 'true') return true;
  const style = el.getAttribute('style');
  if (style === null) return false;
  return /(?:^|;)\s*display\s*:\s*none\b/i.test(style) || /(?:^|;)\s*visibility\s*:\s*hidden\b/i.test(style);
}

/** Ancestor-indexed CSS path, e.g. `body > div:nth-child(2) > p:nth-child(1)`. */
function cssPath(el: Element, body: Element): string {
  const parts: string[] = [];
  let cur: Element = el;
  while (cur !== body) {
    const parent: Element | null = cur.parentElement;
    if (!parent) break;
    const index = Array.prototype.indexOf.call(parent.children, cur) + 1;
    parts.unshift(`${cur.tagName.toLowerCase()}:nth-child(${String(index)})`);
    cur = parent;
  }
  parts.unshift('body');
  return parts.join(' > ');
}

function roleOf(el: Element): string | null {
  return getRole(el) ?? el.getAttribute('role')?.trim().split(/\s+/)[0] ?? null;
}

/**
 * Walks `doc.body` depth-first in reading order and returns the utterances a
 * screen-reader-style voice would speak. Pure: never mutates `doc`.
 *
 * `as-met` speaks unnamed controls as a screen reader does (`link`, `image`).
 * `healed` speaks them with the best fallback name (title, placeholder, image
 * file name), otherwise the bare role word.
 *
 * Precondition: `doc` must be attached to a window (have a `defaultView`).
 * `computeAccessibleName` throws `no window available` otherwise.
 */
export function a11yWalk(doc: Document, entries: BestiaryEntry[], mode: WalkMode): Utterance[] {
  // lib.dom types `body` as non-null, but a Document without a <body> (e.g. XML) yields null.
  const body = doc.body as HTMLElement | null;
  if (!body) return [];

  const matched = new Map<Element, { entry: BestiaryEntry; selector: string }>();
  for (const entry of entries) {
    const selector = entry.selectors.at(-1);
    if (selector === undefined) continue;
    let el: Element | null;
    try {
      el = doc.querySelector(selector);
    } catch {
      // Skip: an invalid selector cannot identify an element, and the walk
      // must still speak the rest of the page (R3.4).
      continue;
    }
    // Skip: a selector matching nothing is ignored (R3.4). First entry wins per element.
    if (el && !matched.has(el)) matched.set(el, { entry, selector });
  }

  const out: Utterance[] = [];

  const emit = (el: Element, role: string, name: string, rawText: string): void => {
    const text = clean(rawText);
    if (text === '') return;
    const hit = matched.get(el);
    const u: Utterance = {
      text,
      role,
      name,
      selector: hit ? hit.selector : cssPath(el, body),
    };
    if (hit) u.earId = hit.entry.earId;
    out.push(u);
  };

  const visit = (el: Element): void => {
    if (SKIPPED_TAGS.has(el.tagName.toLowerCase()) || isHidden(el)) return;

    // An image with an explicitly empty alt is decorative: spoken in neither mode.
    if (el.tagName.toLowerCase() === 'img' && el.getAttribute('alt') === '') return;

    const role = roleOf(el);
    if (role !== null && LEAF_ROLES.has(role)) {
      const name = clean(computeAccessibleName(el));
      const word = spokenRole(role);
      const spoken = name !== '' ? name : mode === 'healed' ? fallbackName(el) : '';
      let text = spoken === '' ? word : `${word}, ${spoken}`;
      // as-met: an unnamed image still announces its file name (R2.1).
      if (name === '' && spoken === '' && role === 'img') {
        const file = fileNameFromSrc(el.getAttribute('src'));
        if (file !== '') text = `${word}, ${file}`;
      }
      emit(el, role === 'img' ? 'image' : role, name, text);
      return;
    }
    if (role !== null && LANDMARK_ROLES.has(role)) {
      const name = clean(computeAccessibleName(el));
      emit(el, role, name, name === '' ? role : `${role}, ${name}`);
    }

    for (const child of Array.from(el.childNodes)) {
      if (child.nodeType === ELEMENT_NODE) {
        visit(child as Element);
      } else if (child.nodeType === TEXT_NODE) {
        emit(el, 'text', '', child.textContent ?? '');
      }
    }
  };

  visit(body);
  return out;
}
