import type { PointerInfo } from '@magic-games/game-engine';

/** Shared steering for "keep left and right" games: hold arrow keys or A/D, or drag anywhere; tap or flick up to jump. */
export class Steer {
  private readonly keys = new Set<string>();
  private anchor: { x: number; y: number; at: number; moved: number } | null = null;
  /** World x the finger is asking for, or null when keys are in charge. */
  target: number | null = null;
  constructor(private readonly perPx: number, private readonly onJump?: () => void) {}
  get axis(): number {
    const has = (...c: string[]) => c.some((k) => this.keys.has(k)) ? 1 : 0;
    return has('ArrowRight', 'KeyD') - has('ArrowLeft', 'KeyA');
  }
  key(code: string): void { this.keys.add(code); if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(code)) this.target = null; }
  keyUp(code: string): void { this.keys.delete(code); }
  pointer(p: PointerInfo, x: number, limit: number): void {
    if (p.kind === 'down') { this.anchor = { x: p.x, y: p.y, at: performance.now(), moved: 0 }; this.target = x; } else if (p.kind === 'move' && this.anchor) {
      const a = this.anchor, dx = p.x - a.x, dy = p.y - a.y;
      this.target = Math.max(-limit, Math.min(limit, (this.target ?? x) + dx * this.perPx));
      a.moved += Math.abs(dx); a.x = p.x;
      if (dy < -46) { this.onJump?.(); a.y = p.y; a.moved = 99; } else if (dy > 20) a.y = p.y;
    } else if (p.kind === 'release') {
      if (this.anchor && this.anchor.moved < 10 && performance.now() - this.anchor.at < 260) this.onJump?.();
      this.anchor = null; this.target = null;
    }
  }
}
