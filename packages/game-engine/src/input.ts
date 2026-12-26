export type Direction = 'up' | 'down' | 'left' | 'right';
export interface PointerInfo { x: number; y: number; kind: 'down' | 'move' | 'up' | 'long' | 'release'; button: number; pointerType: string;
  /** Which finger this is, for games with several on-screen buttons held at once. */
  pointerId?: number;
  /** Only on 'release': the finger was taken away (system gesture, pause), not lifted. Aim games drop the shot. */
  lost?: boolean }

const KEY_DIRS: Record<string, Direction> = {
  ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down', ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
};
export function keyToDirection(code: string): Direction | null { return KEY_DIRS[code] ?? null; }

/** Swipe detection: returns a direction when movement exceeds threshold. */
export function swipeDirection(dx: number, dy: number, threshold = 24): Direction | null {
  if (Math.max(Math.abs(dx), Math.abs(dy)) < threshold) return null;
  if (Math.abs(dx) > Math.abs(dy)) return dx > 0 ? 'right' : 'left';
  return dy > 0 ? 'down' : 'up';
}

/** Polls the first connected gamepad. Maps d-pad/left stick to directions and A to "action". */
export class GamepadPoller {
  private prev = new Set<string>();
  poll(): { pressed: string[] } {
    const pads = typeof navigator !== 'undefined' && navigator.getGamepads ? navigator.getGamepads() : [];
    const pad = Array.from(pads ?? []).find((p) => p);
    const now = new Set<string>();
    if (pad) {
      const b = (i: number) => pad.buttons[i]?.pressed ?? false;
      const ax = pad.axes[0] ?? 0, ay = pad.axes[1] ?? 0;
      if (b(12) || ay < -0.6) now.add('up');
      if (b(13) || ay > 0.6) now.add('down');
      if (b(14) || ax < -0.6) now.add('left');
      if (b(15) || ax > 0.6) now.add('right');
      if (b(0)) now.add('action');
      if (b(9)) now.add('start');
    }
    const pressed = [...now].filter((k) => !this.prev.has(k));
    this.prev = now;
    return { pressed };
  }
}
