/**
 * Wobble Wheels: side-view hill driving. The car is a rigid body on two spring wheels; the ground is a smooth,
 * seeded curve that gets steeper the further you drive. Units are pixels and seconds, y points down.
 */
export const WB = 34, WH = 20, R = 15, HEAD_Y = -30;
export const GRAV = 900, K = 5200, DAMP = 90, MAXV = 560, ENGINE = 760, MU = 1.2, INERTIA = 1500;
export const FUEL_MAX = 100, FUEL_GAP = 3000;

export interface Pickup { x: number; kind: 'coin' | 'fuel'; taken: boolean }
export interface Car {
  seed: number;
  x: number; y: number; a: number; vx: number; vy: number; w: number;
  fuel: number; best: number; coins: number;
  contact: [boolean, boolean]; spin: number;
  over: boolean; reason: '' | 'flip' | 'fuel';
  stall: number; air: number; flips: number; airTurn: number;
  pickups: Pickup[]; nextPick: number; nextFuel: number; fuelCount: number;
  events: string[];
}

export function ground(seed: number, x: number): number {
  const k = Math.min(1, Math.max(0, x) / 24000);
  const ramp = x < 0 ? 0 : x > 700 ? 1 : (x / 700) * (x / 700) * (3 - 2 * (x / 700));
  const p1 = (seed % 997) / 97, p2 = (seed % 613) / 61, p3 = (seed % 389) / 39;
  return 400 + ramp * (Math.sin(x / 280 + p1) * (34 + 70 * k) + Math.sin(x / 120 + p2) * (10 + 26 * k) + Math.sin(x / 57 + p3) * (3 + 9 * k)) - ramp * 34 * Math.sin(p1);
}
export const slope = (seed: number, x: number) => (ground(seed, x + 1) - ground(seed, x - 1)) / 2;

export function createCar(seed: number): Car {
  const c: Car = {
    seed, x: 150, y: ground(seed, 150) - WH - R - 2, a: 0, vx: 0, vy: 0, w: 0,
    fuel: FUEL_MAX, best: 150, coins: 0, contact: [true, true], spin: 0,
    over: false, reason: '', stall: 0, air: 0, flips: 0, airTurn: 0,
    pickups: [], nextPick: 500, nextFuel: FUEL_GAP, fuelCount: 0, events: [],
  };
  spawnPickups(c);
  return c;
}

function spawnPickups(c: Car) {
  // Runs of coins, and fuel cans that get further apart the further you drive.
  while (c.nextPick < c.x + 2000) {
    const x = c.nextPick;
    if (x >= c.nextFuel) { c.pickups.push({ x, kind: 'fuel', taken: false }); c.fuelCount++; c.nextFuel += FUEL_GAP + c.fuelCount * 700; }
    else for (let i = 0; i < 4; i++) c.pickups.push({ x: x + i * 34, kind: 'coin', taken: false });
    c.nextPick += 520;
  }
  c.pickups = c.pickups.filter((p) => p.x > c.x - 600);
}

export const wheelPos = (c: Car, i: 0 | 1) => {
  const lx = i === 0 ? -WB : WB, ca = Math.cos(c.a), sa = Math.sin(c.a);
  return { x: c.x + ca * lx - sa * WH, y: c.y + sa * lx + ca * WH };
};
export const headPos = (c: Car) => ({ x: c.x - Math.sin(c.a) * HEAD_Y, y: c.y + Math.cos(c.a) * HEAD_Y });
export const meters = (c: Car) => Math.max(0, Math.floor((c.best - 150) / 20));
export const score = (c: Car) => meters(c) + c.coins * 2 + c.flips * 50;

/** throttle: 1 = gas, -1 = brake / reverse, 0 = coast. */
export function step(c: Car, throttle: number, dt: number): void {
  if (c.over) return;
  if (c.fuel <= 0) throttle = 0;
  let fx = 0, fy = GRAV, tq = 0;
  let grounded = 0;
  for (const i of [0, 1] as const) {
    const p = wheelPos(c, i);
    const rx = p.x - c.x, ry = p.y - c.y;
    const d = slope(c.seed, p.x), len = Math.hypot(1, d);
    const nx = d / len, ny = -1 / len; // ground normal, pointing up out of the ground
    const tx = 1 / len, ty = d / len;  // ground tangent, pointing forward
    const pen = R - (ground(c.seed, p.x) - p.y) / len;
    c.contact[i] = pen > -1;
    if (pen <= 0) continue;
    grounded++;
    const pvx = c.vx - c.w * ry, pvy = c.vy + c.w * rx;
    const vn = pvx * nx + pvy * ny, vt = pvx * tx + pvy * ty;
    const fn = Math.max(0, K * pen - DAMP * vn);
    let ft: number;
    if (throttle > 0) ft = Math.min(ENGINE, Math.max(0, (MAXV - vt) * 5)) * throttle;
    else if (throttle < 0) ft = vt > 20 ? -ENGINE * 1.2 : Math.max(-ENGINE * 0.6, (-MAXV * 0.4 - vt) * 4);
    else ft = -vt * 0.35;
    ft /= 2; // two wheels share the engine
    ft = Math.max(-MU * fn, Math.min(MU * fn, ft));
    const Fx = nx * fn + tx * ft, Fy = ny * fn + ty * ft;
    fx += Fx; fy += Fy; tq += rx * Fy - ry * Fx;
  }
  if (!grounded) {
    // In the air the gas tips the nose up, the brake tips it down.
    c.w += -throttle * 5.2 * dt;
    c.air += dt;
  } else {
    if (c.air > 0.35 && Math.abs(c.airTurn) > Math.PI * 1.6) { c.flips++; c.events.push('flip'); }
    c.air = 0; c.airTurn = 0;
  }
  c.vx += fx * dt; c.vy += fy * dt; c.w += (tq / INERTIA) * dt;
  c.w *= Math.exp(-(grounded ? 2.2 : 0.4) * dt);
  c.vx *= Math.exp(-0.05 * dt);
  c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.w * dt;
  if (!grounded) c.airTurn += c.w * dt;
  c.spin += (c.vx / R) * dt;
  c.fuel = Math.max(0, c.fuel - (throttle !== 0 ? 5.5 : 1) * dt);
  if (c.x > c.best) c.best = c.x;

  // Pickups.
  for (const p of c.pickups) {
    if (p.taken) continue;
    const py = ground(c.seed, p.x) - (p.kind === 'fuel' ? 34 : 46);
    if (Math.abs(p.x - c.x) < 46 && Math.abs(py - c.y) < 60) {
      p.taken = true;
      if (p.kind === 'coin') { c.coins++; c.events.push('coin'); } else { c.fuel = FUEL_MAX; c.events.push('fuel'); }
    }
  }
  if (c.x + 1500 > c.nextPick) spawnPickups(c);

  // The driver's head touching the ground ends the run; so does running dry and rolling to a stop.
  const h = headPos(c);
  if (ground(c.seed, h.x) - h.y < 6) { c.over = true; c.reason = 'flip'; c.events.push('crash'); return; }
  if (c.fuel <= 0 && Math.hypot(c.vx, c.vy) < 12) { c.stall += dt; if (c.stall > 1.5) { c.over = true; c.reason = 'fuel'; c.events.push('empty'); } }
  else c.stall = 0;
}
