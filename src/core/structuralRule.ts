/** True for axe rules about page structure (landmarks/regions) rather than a single element's barrier. */
export function isStructuralRule(ruleId: string): boolean {
  return ruleId === 'region' || ruleId.startsWith('landmark-');
}
