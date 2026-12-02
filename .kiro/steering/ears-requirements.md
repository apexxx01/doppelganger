---
inclusion: fileMatch
fileMatchPattern: ".kiro/specs/**/requirements.md"
---
# Writing requirements

- Use EARS: "WHEN <trigger> THE SYSTEM SHALL <response>", "WHILE <state> …", "IF <unwanted condition> THEN …", "THE SYSTEM SHALL …".
- Every acceptance criterion gets a stable ID. Product specs: `R<story>.<n>`. Generated accessibility specs: `DG-<axe-rule>-<n>`.
- Each criterion must be testable by code: name the observable (DOM attribute, axe rule result, file output, exit code).
- Prefer criteria that can be property-tested (determinism, idempotence, round-trips, monotonicity) and say which property.
- Never write criteria that claim a page is "accessible" or "compliant".
