import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFrameLoop, type Clock } from './frameLoop';

/** Manual clock: frames only run when the test calls `tick`. */
function fakeClock() {
  let time = 0;
  let nextHandle = 1;
  const pending = new Map<number, () => void>();
  const clock: Clock = {
    now: () => time,
    request: (callback) => {
      const handle = nextHandle++;
      pending.set(handle, callback);
      return handle;
    },
    cancel: (handle) => {
      pending.delete(handle);
    },
  };
  return {
    clock,
    pendingCount: () => pending.size,
    tick(ms: number) {
      time += ms;
      const callbacks = [...pending.values()];
      pending.clear();
      callbacks.forEach((cb) => { cb(); });
    },
  };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe('createFrameLoop', () => {
  it('schedules nothing while no effect is registered', () => {
    const fake = fakeClock();
    const loop = createFrameLoop(fake.clock);
    expect(loop.isRunning()).toBe(false);
    expect(fake.pendingCount()).toBe(0);
  });

  it('starts on register and stops when the last effect is removed', () => {
    const fake = fakeClock();
    const loop = createFrameLoop(fake.clock);
    const off = loop.register(() => undefined);
    expect(loop.isRunning()).toBe(true);
    off();
    expect(loop.isRunning()).toBe(false);
    expect(fake.pendingCount()).toBe(0);
  });

  it('passes the time since the previous frame, 0 on the first', () => {
    const fake = fakeClock();
    const loop = createFrameLoop(fake.clock);
    const deltas: number[] = [];
    loop.register((delta) => deltas.push(delta));
    fake.tick(16);
    fake.tick(33);
    expect(deltas).toEqual([16, 33]);
  });

  it('stops while hidden and resumes when visible with effects registered', () => {
    const fake = fakeClock();
    const loop = createFrameLoop(fake.clock);
    const calls = vi.fn();
    loop.register(calls);
    loop.setVisible(false);
    expect(loop.isRunning()).toBe(false);
    expect(fake.pendingCount()).toBe(0);
    fake.tick(1000);
    expect(calls).not.toHaveBeenCalled();
    loop.setVisible(true);
    expect(loop.isRunning()).toBe(true);
    fake.tick(16);
    expect(calls).toHaveBeenCalledWith(16, 1016);
  });

  it('stays stopped when made visible with no effects', () => {
    const fake = fakeClock();
    const loop = createFrameLoop(fake.clock);
    loop.setVisible(false);
    loop.setVisible(true);
    expect(loop.isRunning()).toBe(false);
  });

  it('does not start a second frame when an effect registers inside a frame', () => {
    const fake = fakeClock();
    const loop = createFrameLoop(fake.clock);
    let added = false;
    loop.register(() => {
      if (!added) {
        added = true;
        loop.register(() => undefined);
      }
    });
    fake.tick(16);
    expect(fake.pendingCount()).toBe(1);
  });

  it('removes a throwing effect, logs it, and keeps the others running', () => {
    const fake = fakeClock();
    const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const loop = createFrameLoop(fake.clock);
    const bad = vi.fn(() => { throw new Error('boom'); });
    const good = vi.fn();
    loop.register(bad);
    loop.register(good);
    fake.tick(16);
    fake.tick(16);
    expect(bad).toHaveBeenCalledTimes(1);
    expect(good).toHaveBeenCalledTimes(2);
    expect(error).toHaveBeenCalledTimes(1);
    expect(loop.isRunning()).toBe(true);
  });

  it('stops after the only effect throws', () => {
    const fake = fakeClock();
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const loop = createFrameLoop(fake.clock);
    loop.register(() => { throw new Error('boom'); });
    fake.tick(16);
    expect(loop.isRunning()).toBe(false);
  });

  it('reports running changes', () => {
    const fake = fakeClock();
    const changes: boolean[] = [];
    const loop = createFrameLoop(fake.clock, { onRunningChange: (r) => changes.push(r) });
    const off = loop.register(() => undefined);
    fake.tick(16);
    off();
    expect(changes).toEqual([true, false]);
  });
});
