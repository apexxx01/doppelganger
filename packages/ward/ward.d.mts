export function findRoot(start?: string): string;
export function auditHtml(html: string, wardSelectors?: string[]): Promise<Array<{ ruleId: string; selector: string; matches: string[] }>>;
export function loadWardFiles(root: string): Array<{ spec: string; version: 1; source: string; wards: Array<{ earId: string; ruleId: string; monster: string; wcag: string; selector: string }> }>;
export function judge(wardFile: { wards: Array<{ earId: string; ruleId: string; monster: string; wcag: string; selector: string }> }, before: Array<{ ruleId: string; selector: string; matches?: string[] }>, after: Array<{ ruleId: string; selector: string; matches?: string[] }>): Array<{ ruleId: string; selector: string; earId: string; monster: string; wcag: string }>;
export function wardMessage(b: { ruleId: string; selector: string; earId: string; monster: string; wcag: string }): string;
