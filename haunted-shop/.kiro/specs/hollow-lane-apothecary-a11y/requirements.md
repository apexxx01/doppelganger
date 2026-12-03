# Requirements Document

## Introduction

Doppelgänger found 8 accessibility barriers in `index.html` (Hollow Lane Apothecary). Each acceptance criterion below banishes one barrier. Automated checks find only some barriers: passing these criteria does not make the page "accessible", it removes these specific, detectable ones.

## Requirements

### Requirement 1: Banish The Faceless (`button-name`, WCAG 4.1.2)

**User Story:** As a visitor who uses assistive technology, I want this page to be free of the Faceless, so that I can use it the way everyone else does.

#### Acceptance Criteria

1. **DG-button-name-1** — THE SYSTEM SHALL make the element matching `.cart` in `index.html` have an accessible name that says what it does. *(axe rule `button-name` reports no violation for it.)*

### Requirement 2: Banish The Babbler (`html-has-lang`, WCAG 3.1.1)

**User Story:** As a visitor who uses assistive technology, I want this page to be free of the Babbler, so that I can use it the way everyone else does.

#### Acceptance Criteria

1. **DG-html-has-lang-1** — THE SYSTEM SHALL make the element matching `html` in `index.html` declare the page language with a valid lang attribute on <html>. *(axe rule `html-has-lang` reports no violation for it.)*

### Requirement 3: Banish The Blind Eye (`image-alt`, WCAG 1.1.1)

**User Story:** As a visitor who uses assistive technology, I want this page to be free of the Blind Eye, so that I can use it the way everyone else does.

#### Acceptance Criteria

1. **DG-image-alt-1** — THE SYSTEM SHALL make the element matching `img[src$="elderberry.jpg"]` in `index.html` have meaningful alternative text written by a human, or alt="" if it is purely decorative. *(axe rule `image-alt` reports no violation for it.)*
2. **DG-image-alt-2** — THE SYSTEM SHALL make the element matching `img[src$="valerian.jpg"]` in `index.html` have meaningful alternative text written by a human, or alt="" if it is purely decorative. *(axe rule `image-alt` reports no violation for it.)*
3. **DG-image-alt-3** — THE SYSTEM SHALL make the element matching `img[src$="ginger.jpg"]` in `index.html` have meaningful alternative text written by a human, or alt="" if it is purely decorative. *(axe rule `image-alt` reports no violation for it.)*

### Requirement 4: Banish The Void Link (`link-name`, WCAG 2.4.4 / 4.1.2)

**User Story:** As a visitor who uses assistive technology, I want this page to be free of the Void Link, so that I can use it the way everyone else does.

#### Acceptance Criteria

1. **DG-link-name-1** — THE SYSTEM SHALL make the element matching `a[href$="elderberry"]` in `index.html` have discernible link text that says where it goes. *(axe rule `link-name` reports no violation for it.)*
2. **DG-link-name-2** — THE SYSTEM SHALL make the element matching `a[href$="valerian"]` in `index.html` have discernible link text that says where it goes. *(axe rule `link-name` reports no violation for it.)*
3. **DG-link-name-3** — THE SYSTEM SHALL make the element matching `a[href$="ginger"]` in `index.html` have discernible link text that says where it goes. *(axe rule `link-name` reports no violation for it.)*
