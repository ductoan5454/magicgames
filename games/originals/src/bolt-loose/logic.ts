const randInt = (rng: () => number, a: number, b: number) => a + Math.floor(rng() * (b - a + 1));

export const BX = 30, BY = 330, BW = 540, BH = 600, SR = 15, BOX_SLOTS = 3, TRAY = 5, ACTIVE = 2;
export const COLORS = ['#EF4444', '#3B82F6', '#22C55E', '#EAB308', '#A855F7', '#F97316', '#EC4899', '#14B8A6'];
export interface Screw { id: number; plate: number; x: number; y: number; color: number; out: boolean }
export interface Plate { id: number; x: number; y: number; w: number; h: number; hue: number; gone: boolean }
export interface Box { color: number; filled: number }
export interface State {
  level: number; plates: Plate[]; screws: Screw[]; queue: number[]; boxes: (Box | null)[]; tray: number[];
  won: boolean; lost: boolean; moves: number; events: ('pick' | 'box' | 'tray' | 'full' | 'plate' | 'win' | 'lose' | 'blocked')[];
}

type Rng = () => number;

export function covered(s: Pick<State, 'plates'>, sc: Screw): boolean {
  for (const p of s.plates) {
    if (p.gone || p.id <= sc.plate) continue;
    if (sc.x > p.x - SR && sc.x < p.x + p.w + SR && sc.y > p.y - SR && sc.y < p.y + p.h + SR) return true;
  }
  return false;
}

export function newLevel(level: number, rng: Rng): State {
  const nPlates = Math.min(16, 5 + level), nColors = Math.min(COLORS.length, 3 + Math.floor(level / 2));
  const plates: Plate[] = [], screws: Screw[] = [];
  for (let i = 0; i < nPlates; i++) {
    const horiz = rng() < 0.5;
    const w = horiz ? randInt(rng, 170, 330) : randInt(rng, 64, 90), h = horiz ? randInt(rng, 64, 90) : randInt(rng, 170, 330);
    const p: Plate = { id: i, x: BX + randInt(rng, 0, BW - w), y: BY + randInt(rng, 0, BH - h), w, h, hue: randInt(rng, 0, 359), gone: false };
    plates.push(p);
    const n = Math.max(w, h) > 260 ? 3 : 2;
    for (let k = 0; k < n; k++) {
      const f = k / (n - 1);
      const x = horiz ? p.x + 30 + f * (w - 60) : p.x + w / 2, y = horiz ? p.y + h / 2 : p.y + 30 + f * (h - 60);
      screws.push({ id: screws.length, plate: i, x, y, color: 0, out: false });
    }
  }
  // make the screw count a multiple of three by dropping middle screws from 3-screw plates
  while (screws.length % BOX_SLOTS) {
    const counts = new Map<number, number>(); for (const sc of screws) counts.set(sc.plate, (counts.get(sc.plate) ?? 0) + 1);
    const ix = screws.findIndex((sc) => counts.get(sc.plate)! > 1 && screws.filter((o) => o.plate === sc.plate).indexOf(sc) === 1);
    screws.splice(ix >= 0 ? ix : screws.length - 1, 1);
  }
  screws.forEach((sc, i) => (sc.id = i));
  // find a legal removal order (topmost-first with some randomness), then colour screws in groups of three along it
  const sim: State = { level, plates: plates.map((p) => ({ ...p })), screws: screws.map((c) => ({ ...c })), queue: [], boxes: [], tray: [], won: false, lost: false, moves: 0, events: [] };
  const order: number[] = [];
  while (order.length < screws.length) {
    const free = sim.screws.filter((c) => !c.out && !covered(sim, c));
    const pick = free[Math.floor(rng() * free.length)]!;
    pick.out = true; order.push(pick.id);
    if (sim.screws.every((c) => c.plate !== pick.plate || c.out)) sim.plates[pick.plate]!.gone = true;
  }
  const groups = order.length / BOX_SLOTS, colorSeq: number[] = [];
  let last = -1;
  for (let g = 0; g < groups; g++) { let c = randInt(rng, 0, nColors - 1); if (c === last) c = (c + 1) % nColors; colorSeq.push(c); last = c; }
  // let neighbouring groups trade screws a little so the solution isn't simply "pick the next one"
  const colorOf = order.map((_, i) => colorSeq[Math.floor(i / BOX_SLOTS)]!);
  for (let i = 0; i + BOX_SLOTS < colorOf.length; i += BOX_SLOTS) if (rng() < 0.5) { const j = i + randInt(rng, 0, 2), k = i + BOX_SLOTS + randInt(rng, 0, 2); [colorOf[j], colorOf[k]] = [colorOf[k]!, colorOf[j]!]; }
  order.forEach((id, i) => (screws[id]!.color = colorOf[i]!));
  // queue = box colours in group order; the swaps above keep each pair of neighbouring groups' colour counts intact
  const s: State = { level, plates, screws, queue: colorSeq.slice(), boxes: [], tray: [], won: false, lost: false, moves: 0, events: [] };
  for (let i = 0; i < ACTIVE; i++) s.boxes.push(nextBox(s));
  return s;
}

function nextBox(s: State): Box | null {
  const c = s.queue.shift();
  if (c === undefined) return null;
  const b: Box = { color: c, filled: 0 };
  return b;
}

function settleTray(s: State) {
  let moved = true;
  while (moved) {
    moved = false;
    for (let bi = 0; bi < s.boxes.length; bi++) {
      const b = s.boxes[bi];
      if (!b) continue;
      const ti = s.tray.findIndex((id) => s.screws[id]!.color === b.color);
      if (ti >= 0 && b.filled < BOX_SLOTS) { s.tray.splice(ti, 1); b.filled++; moved = true; }
      if (b.filled >= BOX_SLOTS) { s.boxes[bi] = nextBox(s); s.events.push('full'); moved = true; }
    }
  }
}

export function tapScrew(s: State, id: number): boolean {
  if (s.won || s.lost) return false;
  const sc = s.screws[id];
  if (!sc || sc.out) return false;
  if (covered(s, sc)) { s.events.push('blocked'); return false; }
  sc.out = true; s.moves++; s.events.push('pick');
  const b = s.boxes.find((x) => x && x.color === sc.color && x.filled < BOX_SLOTS);
  if (b) { b.filled++; s.events.push('box'); } else { s.tray.push(id); s.events.push('tray'); }
  if (s.screws.every((c) => c.plate !== sc.plate || c.out)) { s.plates[sc.plate]!.gone = true; s.events.push('plate'); }
  settleTray(s);
  if (s.screws.every((c) => c.out) && s.tray.length === 0) { s.won = true; s.events.push('win'); }
  else if (s.tray.length >= TRAY) { s.lost = true; s.events.push('lose'); }
  return true;
}

/** Screw under the point that is the topmost one (screws on higher plates win). */
export function screwAt(s: State, x: number, y: number): number {
  let best = -1, bestPlate = -1;
  for (const sc of s.screws) {
    if (sc.out) continue;
    if (Math.hypot(sc.x - x, sc.y - y) <= SR + 10 && sc.plate > bestPlate) { best = sc.id; bestPlate = sc.plate; }
  }
  return best;
}
