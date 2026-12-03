import { describe, expect, it } from 'vitest';
import { createFlashBudget } from './flashBudget';

describe('createFlashBudget', () => {
  it('admits 3 events in one second and refuses the 4th', () => {
    const budget = createFlashBudget();
    expect([0, 100, 200, 300].map((t) => budget.request(t))).toEqual([true, true, true, false]);
  });

  it('admits again once the oldest event leaves the window', () => {
    const budget = createFlashBudget();
    [0, 100, 200].forEach((t) => budget.request(t));
    expect(budget.request(999)).toBe(false);
    expect(budget.request(1000)).toBe(true);
  });

  it('does not count refused requests against the budget', () => {
    const budget = createFlashBudget(1, 1000);
    expect(budget.request(0)).toBe(true);
    expect(budget.request(500)).toBe(false);
    expect(budget.request(1000)).toBe(true);
  });
});
