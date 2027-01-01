import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PointerTracker, type Direction, type PointerInfo } from '../src/index';

const at = (id: number, x: number, y = 100, type = 'touch') => ({ id, x, y, type, button: 0 });

function setup(opts: { singleTouch?: boolean; longPress?: boolean } = {}) {
  const log: PointerInfo[] = [], swipes: Direction[] = [], held = new Set<number>();
  const tr = new PointerTracker({
    pointer(p) { log.push(p); if (p.kind === 'down') held.add(p.pointerId!); if (p.kind === 'release') held.delete(p.pointerId!); },
    swipe: (d) => swipes.push(d),
  }, opts, () => Date.now());
  return { tr, log, swipes, held, kinds: (id: number) => log.filter((p) => p.pointerId === id).map((p) => p.kind).join() };
}

describe('pointer tracker', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  it('every finger gets its own down, up and release', () => {
    const { tr, held, kinds } = setup();
    tr.down(at(1, 50)); tr.down(at(2, 500)); expect(tr.count).toBe(2);
    tr.up(at(1, 50)); expect([...held]).toEqual([2]);
    tr.up(at(2, 500)); expect(held.size).toBe(0);
    expect(kinds(1)).toBe('down,up,release'); expect(kinds(2)).toBe('down,up,release');
  });
  it('lets go of a finger whose end was never reported once the screen is empty', () => {
    const { tr, held, kinds } = setup();
    tr.down(at(1, 50)); tr.syncTouches([]);
    expect(held.size).toBe(0); expect(kinds(1)).toBe('down,release');
  });
  it('lets go of the lost finger, not the one still steering', () => {
    const { tr, held } = setup();
    tr.down(at(1, 50)); tr.down(at(2, 500)); vi.advanceTimersByTime(300);
    tr.syncTouches([{ x: 498, y: 101 }]); expect([...held]).toEqual([2]);
  });
  it('a lost left button is released by the next touch anywhere', () => {
    const { tr, held } = setup();
    tr.down(at(1, 50)); vi.advanceTimersByTime(5000);
    tr.down(at(7, 500)); tr.syncTouches([{ x: 500, y: 100 }]); expect([...held]).toEqual([7]);
  });
  it('keeps a finger that landed a moment before the touch list caught up', () => {
    const { tr, held } = setup();
    tr.down(at(1, 50)); vi.advanceTimersByTime(300); tr.down(at(2, 500)); tr.syncTouches([{ x: 50, y: 100 }]);
    expect([...held]).toEqual([1, 2]);
  });
  it('keeps both held fingers while the browser lists both', () => {
    const { tr, held } = setup();
    tr.down(at(1, 50)); tr.down(at(2, 500)); vi.advanceTimersByTime(9000); tr.syncTouches([{ x: 500, y: 100 }, { x: 50, y: 100 }]);
    expect(held.size).toBe(2);
  });
  it('a cancelled finger is released as lost, without a tap or a swipe', () => {
    const { tr, log, swipes, kinds } = setup();
    tr.down(at(1, 50)); tr.move(at(1, 200)); tr.end(1); tr.up(at(1, 200));
    expect(kinds(1)).toBe('down,move,release'); expect(log.at(-1)!.lost).toBe(true); expect(swipes).toEqual([]);
  });
  it('a slow tap is still a tap, unless the game asks for long presses', () => {
    const a = setup(); a.tr.down(at(1, 50)); vi.advanceTimersByTime(2000); a.tr.up(at(1, 50)); expect(a.kinds(1)).toBe('down,up,release');
    const b = setup({ longPress: true }); b.tr.down(at(1, 50)); vi.advanceTimersByTime(2000); b.tr.up(at(1, 50)); expect(b.kinds(1)).toBe('down,long,release');
  });
  it('single-touch games ignore a second finger until the first is up', () => {
    const { tr, kinds, held } = setup({ singleTouch: true });
    tr.down(at(1, 50)); tr.down(at(2, 500)); tr.move(at(2, 400)); tr.up(at(2, 400)); expect(kinds(2)).toBe(''); expect([...held]).toEqual([1]);
    tr.up(at(1, 50)); tr.down(at(3, 500)); expect([...held]).toEqual([3]);
  });
  it('reports swipes per finger and mouse moves without a button', () => {
    const { tr, swipes, kinds } = setup();
    tr.down(at(1, 50)); tr.down(at(2, 500)); tr.up(at(1, 120)); tr.up(at(2, 420)); expect(swipes).toEqual(['right', 'left']);
    tr.move(at(9, 10, 10, 'mouse')); tr.move(at(8, 10, 10)); expect(kinds(9)).toBe('move'); expect(kinds(8)).toBe('');
  });
});
