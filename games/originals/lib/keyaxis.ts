/** Arrow keys and W A S D as one direction per axis. With both keys down the last one pressed wins, and letting it go falls back to the other. */
export class KeyAxis {
  private readonly held: string[] = [];
  press(code: string): void { if (!this.held.includes(code)) this.held.push(code); }
  release(code: string): void { const i = this.held.indexOf(code); if (i >= 0) this.held.splice(i, 1); }
  get x(): number { return this.last(['ArrowRight', 'KeyD'], ['ArrowLeft', 'KeyA']); }
  get y(): number { return this.last(['ArrowDown', 'KeyS'], ['ArrowUp', 'KeyW']); }
  private last(plus: string[], minus: string[]): number {
    for (let i = this.held.length - 1; i >= 0; i--) { const c = this.held[i]!; if (plus.includes(c)) return 1; if (minus.includes(c)) return -1; }
    return 0;
  }
}
