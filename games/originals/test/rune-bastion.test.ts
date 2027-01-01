import { describe, expect, it } from 'vitest';
import { COLS, KINDS, MAPS, ROWS, TOWERS, WAVES, build, canBuild, newGame, sell, startWave, step, towerAt, upgrade, upgradeCost, waveList, type State, type TowerKind } from '../src/rune-bastion/logic';

/** Cells next to the path, most path-adjacent first. */
function spots(s: State): [number, number][] {
  const out: [number, number, number][] = [];
  for (let c = 0; c < COLS; c++) for (let r = 0; r < ROWS; r++) {
    if (!canBuild(s, c, r)) continue;
    let n = 0;
    for (let dc = -2; dc <= 2; dc++) for (let dr = -2; dr <= 2; dr++) if (s.pathCells.has(`${c + dc},${r + dr}`)) n += Math.abs(dc) + Math.abs(dr) <= 2 ? 2 : 1;
    out.push([c, r, n]);
  }
  return out.sort((a, b) => b[2] - a[2]).map(([c, r]) => [c, r]);
}

function bot(s: State, mix: TowerKind[]) {
  let i = 0;
  for (;;) {
    const kind = mix[s.towers.length % mix.length]!;
    const up = s.towers.filter(t => upgradeCost(t) !== null).sort((a, b) => a.level - b.level)[0];
    if (s.towers.length >= 8 && up && s.gold >= upgradeCost(up)!) { upgrade(s, up); continue; }
    const spot = spots(s)[0];
    if (spot && s.gold >= TOWERS[kind][0]!.cost && build(s, spot[0], spot[1], kind)) { i++; continue; }
    if (up && s.gold >= upgradeCost(up)! && s.towers.length >= 4) { upgrade(s, up); continue; }
    break;
  }
  return i;
}

function play(map: number, mix: TowerKind[] | null) {
  const s = newGame(map);
  while (!s.over) {
    if (mix) bot(s, mix);
    startWave(s);
    for (let k = 0; k < 20000 && s.running; k++) step(s, 1 / 30);
    if (s.wave >= WAVES && !s.running) break;
  }
  return s;
}

describe('rune bastion', () => {
  it('maps are connected paths inside the grid', () => {
    for (let m = 0; m < MAPS.length; m++) {
      const s = newGame(m);
      expect(s.len).toBeGreaterThan(600);
      expect(s.pathCells.size).toBeGreaterThan(20);
      const free = [...Array(COLS * ROWS).keys()].filter(i => canBuild(s, i % COLS, Math.floor(i / COLS))).length;
      expect(free).toBeGreaterThan(50);
    }
  });

  it('building, upgrading and selling move gold correctly', () => {
    const s = newGame(0);
    const [c, r] = spots(s)[0]!;
    expect(canBuild(s, 0, 1)).toBe(false); // path
    const g = s.gold;
    expect(build(s, c, r, 'arrow')).toBe(true);
    expect(s.gold).toBe(g - 50);
    expect(build(s, c, r, 'arrow')).toBe(false);
    const t = towerAt(s, c, r)!;
    expect(upgrade(s, t)).toBe(true); expect(t.level).toBe(1);
    sell(s, t); expect(s.towers).toHaveLength(0); expect(s.gold).toBe(g - 110 + 77);
  });

  it('with no towers the bastion falls', () => {
    const s = play(0, null);
    expect(s.over).toBe(true); expect(s.won).toBe(false);
    expect(s.wave).toBeLessThan(6);
  });

  it('a sensible builder beats every map', () => {
    for (let m = 0; m < MAPS.length; m++) {
      const s = play(m, ['arrow', 'cannon', 'arrow', 'frost', 'storm']);
      expect(s.won, `map ${m} wave ${s.wave} lives ${s.lives}`).toBe(true);
    }
  });

  it('a lazy single-type build struggles later on', () => {
    const s = newGame(1);
    build(s, ...spots(s)[0]!, 'arrow'); build(s, ...spots(s)[0]!, 'arrow'); build(s, ...spots(s)[0]!, 'arrow');
    while (!s.over) { startWave(s); for (let k = 0; k < 20000 && s.running; k++) step(s, 1 / 30); }
    expect(s.won).toBe(false); expect(s.wave).toBeGreaterThan(2);
  });

  it('waves grow and include bosses', () => {
    expect(waveList(5)).toContain('boss'); expect(waveList(15).length).toBeGreaterThan(waveList(1).length);
    expect(KINDS).toHaveLength(4);
  });
});
