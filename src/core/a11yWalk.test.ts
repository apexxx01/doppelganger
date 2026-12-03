import { describe, expect, it } from 'vitest';
import { a11yWalk, type WalkMode } from './a11yWalk.js';
import { makeEntry, withBodyHtml } from './a11yWalk.testutil.js';
import type { BestiaryEntry } from './bestiary.js';

function walk(html: string, mode: WalkMode = 'as-met', entries: BestiaryEntry[] = []) {
  return withBodyHtml(html, (doc) => a11yWalk(doc, entries, mode));
}

function texts(html: string, mode: WalkMode = 'as-met'): string[] {
  return walk(html, mode).map((u) => u.text);
}

describe('a11yWalk: images (R2.1, R2.2, R2.6, R2.9, R2.10)', () => {
  it('speaks an unnamed img with a file name', () => {
    const [u] = walk('<img src="/photos/IMG_4471.jpg">');
    expect(u).toMatchObject({ text: 'image, IMG_4471 dot jpg', role: 'image', name: '' });
  });

  it('speaks an unnamed img with no src as bare "image"', () => {
    expect(texts('<img>')).toEqual(['image']);
  });

  it('speaks nothing for alt=""', () => {
    expect(texts('<img alt="" src="/a.png">')).toEqual([]);
    expect(texts('<img alt="" src="/a.png">', 'healed')).toEqual([]);
  });

  it('ignores data: URIs and path-less src values', () => {
    expect(texts('<img src="data:image/png;base64,AAAA">')).toEqual(['image']);
    expect(texts('<img src="https://example.com/">')).toEqual(['image']);
    expect(texts('<img src="">')).toEqual(['image']);
  });

  it('replaces characters outside [A-Za-z0-9_-.] with spaces', () => {
    expect(texts('<img src="/x/holiday(1)@2x.png">')).toEqual(['image, holiday 1 2x dot png']);
  });

  it('speaks a named image as "image, <alt>"', () => {
    expect(texts('<img alt="A loaf of bread" src="/x.jpg">')).toEqual(['image, A loaf of bread']);
  });
});

describe('a11yWalk: controls (R2.3 to R2.8)', () => {
  it('speaks unnamed link, button, text input and textarea by role word', () => {
    expect(texts('<a href="/x"></a>')).toEqual(['link']);
    expect(texts('<button></button>')).toEqual(['button']);
    expect(texts('<input type="text">')).toEqual(['edit text']);
    expect(texts('<textarea></textarea>')).toEqual(['edit text']);
  });

  it('sets name to the empty string when unnamed', () => {
    expect(walk('<button></button>')[0]?.name).toBe('');
  });

  it('speaks a named control as "role, name"', () => {
    const [u] = walk('<a href="/cake">Order a cake</a>');
    expect(u).toMatchObject({ text: 'link, Order a cake', role: 'link', name: 'Order a cake' });
    expect(texts('<label for="e">Email</label><input id="e" type="text">')).toContain('edit text, Email');
  });
});

describe('a11yWalk: roles (R1.7)', () => {
  it('detects headings and landmarks', () => {
    const out = walk('<nav aria-label="Main"><a href="/a">Home</a></nav><main><h2>Menu</h2></main>');
    expect(out.map((u) => [u.role, u.text])).toEqual([
      ['navigation', 'navigation, Main'],
      ['link', 'link, Home'],
      ['main', 'main'],
      ['heading', 'heading, Menu'],
    ]);
  });

  it('honours an explicit role="button" on a div', () => {
    const [u] = walk('<div role="button">Go</div>');
    expect(u).toMatchObject({ role: 'button', text: 'button, Go' });
  });

  it('falls back to plain text when getRole returns null', () => {
    const out = walk('<div><span>Plain words</span></div>');
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ role: 'text', text: 'Plain words', name: '' });
  });

  it('walks children of an unknown explicit role', () => {
    expect(texts('<div role="madeup">Still spoken</div>')).toEqual(['Still spoken']);
  });
});

describe('a11yWalk: text (R1.6, R4.4)', () => {
  it('collapses whitespace and skips whitespace-only text', () => {
    expect(texts('<p>  Fresh \n  bread   daily </p>\n  <p>   </p>')).toEqual(['Fresh bread daily']);
  });

  it('strips tag-like runs from text that reaches speech', () => {
    const out = texts('<img src="/x/&lt;b&gt;pic.png" title="&lt;i&gt;hi&lt;/i&gt;">');
    for (const t of out) expect(t).not.toMatch(/<[a-zA-Z/!]/);
  });
});

describe('a11yWalk: hidden subtrees (R1.5)', () => {
  it('excludes hidden, aria-hidden and display:none subtrees', () => {
    const html = [
      '<p>Shown</p>',
      '<div hidden><p>A</p><button>B</button></div>',
      '<div aria-hidden="true"><p>C</p></div>',
      '<div style="display: none"><p>D</p></div>',
      '<div style="visibility:hidden"><p>E</p></div>',
    ].join('');
    expect(texts(html)).toEqual(['Shown']);
  });
});

describe('a11yWalk: healed fallback order (R5.1 to R5.3)', () => {
  it('uses the name for named controls in both modes', () => {
    expect(texts('<button>Buy</button>', 'healed')).toEqual(['button, Buy']);
  });

  it('falls back to the title, then the placeholder, for an unnamed input', () => {
    const asMet = texts('<input type="text" title="Your email" placeholder="you@example.com">');
    // A title is part of the accessible name already, so it is spoken in both modes.
    expect(asMet).toEqual(['edit text, Your email']);
    expect(texts('<input type="text" title="Your email" placeholder="you@example.com">', 'healed')).toEqual([
      'edit text, Your email',
    ]);
    expect(texts('<input type="text" placeholder="you@example.com">', 'healed')).toEqual([
      'edit text, you@example.com',
    ]);
  });

  it('falls back to the image file name, then the bare role word', () => {
    expect(texts('<img src="/a/cake_1.png">', 'healed')).toEqual(['image, cake_1 dot png']);
    expect(texts('<img>', 'healed')).toEqual(['image']);
    expect(texts('<a href="/x"></a>', 'healed')).toEqual(['link']);
    expect(texts('<button></button>', 'healed')).toEqual(['button']);
    expect(texts('<input type="text">', 'healed')).toEqual(['edit text']);
  });

  it('as-met does not use the placeholder as a name', () => {
    expect(texts('<input type="text" placeholder="you@example.com">', 'as-met')).toEqual(['edit text']);
  });
});

describe('a11yWalk: earId and selector (R3.1, R3.3, R3.4, R3.5, R3.7)', () => {
  const html = '<a id="cta" href="/x"></a><p>Hello</p>';
  const entries = [makeEntry('#cta', 'DG-link-name-1')];

  it('attaches earId and the axe selector to the matching element only', () => {
    const [link, text] = walk(html, 'as-met', entries);
    expect(link).toMatchObject({ earId: 'DG-link-name-1', selector: '#cta' });
    expect(text?.earId).toBeUndefined();
  });

  it('keeps earId and selector in healed mode', () => {
    const [link] = walk(html, 'healed', entries);
    expect(link).toMatchObject({ earId: 'DG-link-name-1', selector: '#cta' });
  });

  it('ignores entries whose selector matches nothing or is invalid', () => {
    const noisy = [makeEntry('#nope', 'DG-label-1'), makeEntry('<<', 'DG-label-2'), ...entries];
    const base = walk(html, 'as-met', entries);
    expect(walk(html, 'as-met', noisy)).toEqual(base);
  });

  it('uses the last selector of the entry', () => {
    const e = makeEntry('#cta', 'DG-link-name-1', { selectors: ['iframe', '#cta'] });
    expect(walk(html, 'as-met', [e])[0]?.selector).toBe('#cta');
  });
});

describe('a11yWalk: selector resolves to the producing element (R1.10)', () => {
  it('gives every utterance a non-empty selector that matches exactly one element', () => {
    const html = [
      '<nav aria-label="Main"><a href="/a">Home</a></nav>',
      '<main><h1>Bakery</h1><p>Fresh</p><p>Daily</p>',
      '<img src="/x/a.png"><button></button><input type="text"></main>',
    ].join('');
    withBodyHtml(html, (doc) => {
      const out = a11yWalk(doc, [], 'as-met');
      expect(out.length).toBeGreaterThan(0);
      for (const u of out) {
        expect(u.selector).not.toBe('');
        expect(doc.querySelectorAll(u.selector)).toHaveLength(1);
      }
      const tags = out.map((u) => doc.querySelector(u.selector)?.tagName.toLowerCase());
      expect(tags).toEqual(['nav', 'a', 'main', 'h1', 'p', 'p', 'img', 'button', 'input']);
    });
  });

  it('does not mutate the document', () => {
    withBodyHtml('<p>Hi</p><img src="/a.png">', (doc) => {
      const before = doc.documentElement.outerHTML;
      a11yWalk(doc, [], 'healed');
      expect(doc.documentElement.outerHTML).toBe(before);
    });
  });
});
