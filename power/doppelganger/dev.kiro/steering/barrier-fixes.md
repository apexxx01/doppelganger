# Barrier fixes

One fix pattern per barrier. Each barrier is named after what it does to a page. The barrier is the Monster. People who use assistive technology are never the problem.

## Rules for every fix

- Give the element a correct accessible name, text alternative, language or contrast. Fix the cause, not the report.
- Keep the element visible and available to assistive technology. After the fix it must still render and still be in the accessibility tree.
- Never fix a barrier by hiding the element. These are forbidden fixes:
  - `display: none`
  - `aria-hidden="true"`
  - removing the element from the DOM
- If you write alt text or a label yourself, add the text "needs human review" next to it. Use a code comment, a task note or your report to the user. Do not put the phrase in the visible page text.
- Quote the `DG-<rule>-<n>` ID of the requirement you are fixing in your task notes and commit message.
- After a fix, a passing check means no detectable barriers of the checked kinds. It does not mean "accessible" or "compliant".

## Image alt text (The Blind Eye)

Axe rule: `image-alt`. WCAG 1.1.1.

To a screen reader, an image with no text alternative has no content.

- Add an `alt` attribute that says what the image conveys in context, not what the file is called.
- Use `alt=""` only for an image that is purely decorative. Say in your notes why it is decorative.
- Keep the `<img>` visible. Do not hide it or delete it to clear the report.
- Mark AI-written alt text "needs human review".

```html
<img src="loaf.jpg" alt="Sourdough loaf with a deep golden crust">
```

## Form input label (The Nameless)

Axe rule: `label`. WCAG 1.3.1 and 4.1.2.

A control with no label gives a screen reader nothing to announce.

- Associate a visible `<label for="id">` with the input. Prefer this over `aria-label`.
- Use `aria-label` or `aria-labelledby` only when a visible label does not fit the design.
- Keep the input visible and focusable. Do not set `type="hidden"`, `display: none` or `aria-hidden` to clear the report.
- Mark AI-written label text "needs human review".

```html
<label for="email">Email address</label>
<input id="email" type="email" name="email">
```

## Link name (The Void Link)

Axe rule: `link-name`. WCAG 2.4.4 and 4.1.2.

A link with no text announces only that a link exists.

- Give the link text that says where it goes or what it does, and that makes sense out of context.
- For an icon-only link, add visually hidden text or an `aria-label` on the link, and keep the icon visible.
- Keep the link visible and focusable. Do not remove it or hide it.

```html
<a href="/menu">View the full menu</a>
```

## Button name (The Faceless)

Axe rule: `button-name`. WCAG 4.1.2.

To a screen reader, a button with no name has no face.

- Give the button visible text that names its action.
- For an icon-only button, add an `aria-label` that names the action, and keep the icon visible.
- Keep the button visible and operable. Do not hide it or delete it.

```html
<button type="button" aria-label="Close dialog">×</button>
```

## Page language (The Babbler)

Axe rule: `html-has-lang`. WCAG 3.1.1.

Without a language, speech software guesses how to pronounce the page.

- Set a valid `lang` attribute on the `<html>` element, for example `lang="en"`.
- Use the language the page content is actually written in.
- Mark the language "needs human review" if you chose it without confirmation from the user.

```html
<html lang="en">
```

## Color contrast (The Fading)

Axe rule: `color-contrast`. WCAG 1.4.3.

Text that fades into its background is hard to read for many people, including people with low vision and anyone in bright light.

- Change the text color, the background color or both until the ratio meets 4.5:1 for normal text and 3:1 for large text.
- Keep the text visible. Do not hide the text or remove it to clear the report.
- Prefer changing a shared CSS custom property so every use of the pair is fixed together.
- Use the contrast ratio reported by the axe result as the target, then confirm with a re-run.

```css
.note { color: #595959; background: #ffffff; } /* 7:1 */
```

## Any other barrier (The Wraith)

Every other axe violation belongs to The Wraith.

- Before choosing a fix, read the axe rule help text for that rule: the `help` and `helpUrl` fields in the axe result, and the linked rule page.
- Choose a fix that follows that guidance and satisfies the rule's own check.
- Apply the rules at the top of this file. The fix keeps the element visible and in the accessibility tree.
- If the help text does not give a clear fix, tell the user what you found and ask before guessing.
