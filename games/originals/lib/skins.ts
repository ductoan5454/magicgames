import { hit, roundRect, text, type Game } from '@magic-games/game-engine';

/** Cosmetic choices unlocked by the total number of items collected across all runs. */
export class Skins {
  index: number;
  total: number;
  private left = { x: 0, y: 0, w: 60, h: 60 };
  private right = { x: 0, y: 0, w: 60, h: 60 };
  constructor(private readonly game: Game, private readonly costs: readonly number[]) {
    this.total = game.getData<number>('total') ?? 0;
    this.index = Math.min(costs.length - 1, game.getData<number>('skin') ?? 0);
  }
  get unlocked(): boolean { return this.total >= this.costs[this.index]!; }
  /** The skin to play with: the chosen one, or the first if it is still locked. */
  get active(): number { return this.unlocked ? this.index : 0; }
  collect(n: number): void { if (n > 0) { this.total += n; this.game.setData('total', this.total); } }
  move(d: number): void {
    this.index = (this.index + d + this.costs.length) % this.costs.length;
    if (this.unlocked) this.game.setData('skin', this.index);
  }
  press(x: number, y: number): boolean {
    if (hit(this.left, x, y)) { this.move(-1); return true; }
    if (hit(this.right, x, y)) { this.move(1); return true; }
    return false;
  }
  draw(ctx: CanvasRenderingContext2D, cx: number, y: number, icon: (x: number, y: number, r: number) => void): void {
    const cost = this.costs[this.index]!;
    this.left = { x: cx - 150, y: y - 30, w: 60, h: 60 }; this.right = { x: cx + 90, y: y - 30, w: 60, h: 60 };
    for (const [b, s] of [[this.left, '‹'], [this.right, '›']] as const) {
      ctx.fillStyle = 'rgba(255,255,255,0.92)'; roundRect(ctx, b.x, b.y, b.w, b.h, 20); ctx.fill();
      text(ctx, s, b.x + 30, b.y + 26, 44, '#334155', 'center', 900);
    }
    ctx.fillStyle = 'rgba(15,23,42,0.65)'; roundRect(ctx, cx - 82, y - 26, 164, 52, 26); ctx.fill();
    if (this.unlocked) text(ctx, `${this.index + 1} / ${this.costs.length}`, cx, y + 1, 22, '#fff', 'center', 900);
    else { icon(cx - 48, y, 12); text(ctx, `${this.total} / ${cost}`, cx + 10, y + 1, 20, '#FDE68A', 'center', 900); }
  }
}
