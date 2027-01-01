// Melody Tiles: an original tap-the-tiles rhythm game using public-domain tunes. Pure logic, no DOM.
export const LANES = 4;

export interface Song { id: string; title: string; bpm: number; notes: string }
// Public-domain melodies, written as note names with optional length suffix ("E4", "D4:2" = two beats). "-" is a rest.
export const SONGS: Song[] = [
  { id: 'twinkle', title: 'Twinkle, Twinkle', bpm: 100, notes: 'C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2 G4 G4 F4 F4 E4 E4 D4:2 G4 G4 F4 F4 E4 E4 D4:2 C4 C4 G4 G4 A4 A4 G4:2 F4 F4 E4 E4 D4 D4 C4:2' },
  { id: 'joy', title: 'Ode to Joy', bpm: 110, notes: 'E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 E4 D4 D4:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4:2 D4 D4 E4 C4 D4 E4 F4 E4 C4 D4 E4 F4 E4 D4 C4 D4 G3:2 E4 E4 F4 G4 G4 F4 E4 D4 C4 C4 D4 E4 D4 C4 C4:2' },
  { id: 'saints', title: 'When the Saints', bpm: 120, notes: 'C4 E4 F4 G4:4 C4 E4 F4 G4:4 C4 E4 F4 G4:2 E4:2 C4:2 E4:2 D4:4 E4 E4 D4 C4:3 C4 E4 G4:2 G4 F4:3 E4 F4 G4:2 E4:2 C4:2 D4:2 C4:4' },
  { id: 'greensleeves', title: 'Greensleeves', bpm: 120, notes: 'A3 C4:2 D4 E4 F4 E4 D4:2 B3 G3 A3 B3 C4:2 A3 A3 G#3 A3 B3:2 G#3 E3:2 A3 C4:2 D4 E4 F4 E4 D4:2 B3 G3 A3 B3 C4 B3 A3 G#3 F#3 G#3 A3:4' },
  { id: 'canon', title: 'Canon Theme', bpm: 96, notes: 'F#5:2 E5:2 D5:2 C#5:2 B4:2 A4:2 B4:2 C#5:2 D5 C#5 B4 A4 G4 F#4 G4 E4 D4 F#4 A4 G4 F#4 D4 F#4 E4 D4 B3 D4 A4 G4 B4 A4 G4' },
  { id: 'elise', title: 'Für Elise (theme)', bpm: 130, notes: 'E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 C4 E4 A4 B4:2 E4 G#4 B4 C5:2 E4 E5 D#5 E5 D#5 E5 B4 D5 C5 A4:2 C4 E4 A4 B4:2 E4 C5 B4 A4:3' },
];

const SEMI: Record<string, number> = { C: 0, 'C#': 1, D: 2, 'D#': 3, E: 4, F: 5, 'F#': 6, G: 7, 'G#': 8, A: 9, 'A#': 10, B: 11 };
export function freq(note: string): number {
  const m = /^([A-G]#?)(\d)$/.exec(note);
  if (!m) return 0;
  const n = SEMI[m[1]!]! + (Number(m[2]) + 1) * 12; // MIDI number
  return 440 * Math.pow(2, (n - 69) / 12);
}

export interface Tile { i: number; lane: number; beat: number; len: number; note: string; hit: boolean }

/** Turn a song into tiles: one per note, lanes chosen so no two tiles in a row share a lane. */
export function chart(song: Song, rng: () => number): Tile[] {
  const tiles: Tile[] = [];
  let beat = 0, last = -1;
  for (const tok of song.notes.split(/\s+/)) {
    const [note, l] = tok.split(':');
    const len = Number(l ?? 1);
    if (note !== '-') {
      let lane = Math.floor(rng() * LANES);
      if (lane === last) lane = (lane + 1 + Math.floor(rng() * (LANES - 1))) % LANES;
      tiles.push({ i: tiles.length, lane, beat, len, note: note!, hit: false });
      last = lane;
    }
    beat += len;
  }
  return tiles;
}

export interface Run { tiles: Tile[]; next: number; speed: number; pos: number; started: boolean; over: boolean; won: boolean; score: number; missLane: number; laps: number; song: Song; events: string[] }

/** `pos` is the scroll position in beats; a tile is tappable while its beat is within the hit window of pos. */
export function newRun(song: Song, rng: () => number): Run {
  return { tiles: chart(song, rng), next: 0, speed: song.bpm / 60, pos: -2, started: false, over: false, won: false, score: 0, missLane: -1, laps: 0, song, events: [] };
}

export const WINDOW = 1.6; // beats visible below the hit line before a tile counts as missed

export function step(r: Run, dt: number): void {
  if (!r.started || r.over) return;
  r.pos += dt * r.speed;
  const t = r.tiles[r.next];
  if (t && r.pos > t.beat + WINDOW) { r.over = true; r.missLane = t.lane; r.events.push('miss'); }
}

/** Tap a lane. Only the next tile counts; tapping an empty lane ends the run. */
export function tapLane(r: Run, lane: number, rng: () => number): boolean {
  if (r.over) return false;
  const t = r.tiles[r.next];
  if (!t) return false;
  if (!r.started) { if (lane !== t.lane) return false; r.started = true; r.pos = t.beat - 0.5; }
  if (lane !== t.lane) { r.over = true; r.missLane = lane; r.events.push('wrong'); return false; }
  t.hit = true; r.next++; r.score++; r.events.push('hit:' + t.note);
  if (r.next >= r.tiles.length) {
    // Loop the song faster, like an encore.
    r.laps++;
    const base = r.tiles[r.tiles.length - 1]!.beat + r.tiles[r.tiles.length - 1]!.len + 2;
    const more = chart(r.song, rng).map((x, k) => ({ ...x, i: r.tiles.length + k, beat: x.beat + base }));
    r.tiles.push(...more);
    r.speed *= 1.18;
    r.events.push('lap');
  }
  return true;
}
