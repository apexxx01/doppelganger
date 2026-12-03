# Implementation Plan

- [ ] 1. Banish DG-button-name-1: The Faceless at `.cart`
  - Make the element have an accessible name that says what it does
  - Run `npm run ward -- check index.html` and confirm DG-button-name-1 no longer appears
  - _Requirements: DG-button-name-1_

- [ ] 2. Banish DG-html-has-lang-1: The Babbler at `html`
  - Make the element declare the page language with a valid lang attribute on <html>
  - Run `npm run ward -- check index.html` and confirm DG-html-has-lang-1 no longer appears
  - _Requirements: DG-html-has-lang-1_

- [ ] 3. Banish DG-image-alt-1: The Blind Eye at `img[src$="elderberry.jpg"]`
  - Make the element have meaningful alternative text written by a human, or alt="" if it is purely decorative
  - Run `npm run ward -- check index.html` and confirm DG-image-alt-1 no longer appears
  - _Requirements: DG-image-alt-1_

- [ ] 4. Banish DG-image-alt-2: The Blind Eye at `img[src$="valerian.jpg"]`
  - Make the element have meaningful alternative text written by a human, or alt="" if it is purely decorative
  - Run `npm run ward -- check index.html` and confirm DG-image-alt-2 no longer appears
  - _Requirements: DG-image-alt-2_

- [ ] 5. Banish DG-image-alt-3: The Blind Eye at `img[src$="ginger.jpg"]`
  - Make the element have meaningful alternative text written by a human, or alt="" if it is purely decorative
  - Run `npm run ward -- check index.html` and confirm DG-image-alt-3 no longer appears
  - _Requirements: DG-image-alt-3_

- [ ] 6. Banish DG-link-name-1: The Void Link at `a[href$="elderberry"]`
  - Make the element have discernible link text that says where it goes
  - Run `npm run ward -- check index.html` and confirm DG-link-name-1 no longer appears
  - _Requirements: DG-link-name-1_

- [ ] 7. Banish DG-link-name-2: The Void Link at `a[href$="valerian"]`
  - Make the element have discernible link text that says where it goes
  - Run `npm run ward -- check index.html` and confirm DG-link-name-2 no longer appears
  - _Requirements: DG-link-name-2_

- [ ] 8. Banish DG-link-name-3: The Void Link at `a[href$="ginger"]`
  - Make the element have discernible link text that says where it goes
  - Run `npm run ward -- check index.html` and confirm DG-link-name-3 no longer appears
  - _Requirements: DG-link-name-3_

- [ ] 9. Seal the wards
  - Run `npm run ward -- check index.html` and confirm it exits 0
  - Enable the Doppelgänger ward hooks in the Agent Hooks panel so banished barriers cannot return
