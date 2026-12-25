import { swipeDirection, type Direction, type PointerInfo } from './input';

/** The parts of a DOM PointerEvent the tracker needs, already in game coordinates. */
export interface RawPointer { x: number; y: number; id: number; type: string; button: number }
export interface PointerSink { pointer(p: PointerInfo): void; swipe(dir: Direction): void }

interface Active { x: number; y: number; sx: number; sy: number; t: number; type: string; button: number; long: ReturnType<typeof setTimeout> | null; longFired: boolean }

const LONG_MS = 450, MOVED = 12, SWIPE = 28, SWIPE_MS = 600, YOUNG_MS = 120;

/**
 * Follows every finger on its own and guarantees that each 'down' a game sees is followed by exactly one 'release'.
 *
 * Phones do not always say when a finger leaves: iOS can drop the pointerup when a system gesture takes the touch over
 * (edge swipe, long-press menu, notification shade). A button held by such a lost finger would stay pressed for the rest
 * of the game. So lost fingers are found from the browser's own list of touches (syncTouches).
 */
export class PointerTracker {
  private readonly active = new Map<number, Active>();
  constructor(private readonly sink: PointerSink, private readonly opts: { singleTouch?: boolean; longPress?: boolean } = {}, private readonly now: () => number = () => performance.now()) {}

  /** How many fingers (or mouse buttons) the game currently sees as held. */
  get count(): number { return this.active.size; }

  down(p: RawPointer): void {
    if (this.active.has(p.id)) this.end(p.id);
    if (this.opts.singleTouch && this.active.size) return;
    const a: Active = { x: p.x, y: p.y, sx: p.x, sy: p.y, t: this.now(), type: p.type, button: p.button, long: null, longFired: false };
    if (p.type !== 'mouse' && this.opts.longPress) {
      a.long = setTimeout(() => { a.long = null; a.longFired = true; this.sink.pointer({ x: a.x, y: a.y, kind: 'long', button: 0, pointerType: a.type, pointerId: p.id }); }, LONG_MS);
    }
    this.active.set(p.id, a);
    this.emit('down', p.id, a);
  }

  move(p: RawPointer): void {
    const a = this.active.get(p.id);
    if (!a) { if (p.type === 'mouse') this.sink.pointer({ x: p.x, y: p.y, kind: 'move', button: p.button, pointerType: p.type, pointerId: p.id }); return; }
    a.x = p.x; a.y = p.y;
    if (a.long && Math.hypot(a.x - a.sx, a.y - a.sy) > MOVED) { clearTimeout(a.long); a.long = null; }
    this.emit('move', p.id, a);
  }

  /** The finger was lifted by the player. */
  up(p: RawPointer): void {
    const a = this.active.get(p.id);
    if (!a) return;
    a.x = p.x; a.y = p.y;
    this.drop(p.id, a);
    if (!a.longFired) {
      const dir = swipeDirection(a.x - a.sx, a.y - a.sy, SWIPE);
      if (dir && this.now() - a.t < SWIPE_MS) this.sink.swipe(dir);
      this.emit('up', p.id, a);
    }
    this.emit('release', p.id, a);
  }

  /** The finger is gone without a tap: the system took it over, the game was paused, or its end was never reported. */
  end(id: number): void {
    const a = this.active.get(id);
    if (!a) return;
    this.drop(id, a);
    this.emit('release', id, a, true);
  }

  endAll(type?: string): void { for (const [id, a] of [...this.active]) if (!type || a.type === type) this.end(id); }

  /** `touches` is the browser's list of fingers on the game right now. Held fingers that are not on it are let go. */
  syncTouches(touches: readonly { x: number; y: number }[]): void {
    if (!touches.length) { this.endAll('touch'); return; }
    const rest = new Map([...this.active].filter(([, a]) => a.type === 'touch'));
    if (rest.size <= touches.length) return;
    // Touch and pointer ids are not comparable across browsers, so match by position, closest pairs first.
    const pairs = touches.flatMap((q, i) => [...rest].map(([id, a]) => ({ i, id, d: Math.hypot(a.x - q.x, a.y - q.y) }))).sort((a, b) => a.d - b.d);
    const used = new Set<number>();
    for (const { i, id } of pairs) if (!used.has(i) && rest.has(id)) { used.add(i); rest.delete(id); }
    // A finger that has only just landed may not be on the list yet.
    for (const [id, a] of rest) if (this.now() - a.t > YOUNG_MS) this.end(id);
  }

  private drop(id: number, a: Active): void { if (a.long) clearTimeout(a.long); a.long = null; this.active.delete(id); }
  private emit(kind: PointerInfo['kind'], id: number, a: Active, lost = false): void { this.sink.pointer({ x: a.x, y: a.y, kind, button: a.button, pointerType: a.type, pointerId: id, ...(lost && { lost }) }); }
}
