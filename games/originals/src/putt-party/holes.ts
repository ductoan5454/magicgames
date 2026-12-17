import type { Hole } from './logic';

const box = (x1: number, y1: number, x2: number, y2: number): Array<[number, number]> => [[x1, y1], [x2, y1], [x2, y2], [x1, y2]];

/** Nine hand-made holes. Each one is checked by a shot search in the tests. */
export const HOLES: Hole[] = [
  { par: 2, start: [300, 690], cup: [300, 190], walls: [box(190, 120, 410, 750)], sand: [], water: [] },
  { par: 3, start: [200, 690], cup: [450, 230], walls: [[[110, 750], [290, 750], [290, 380], [530, 380], [530, 140], [110, 140]]], sand: [], water: [] },
  { par: 2, start: [300, 700], cup: [300, 170], walls: [box(110, 120, 490, 750)], sand: [], water: [], bumpers: [[300, 430, 34], [190, 330, 22], [410, 330, 22], [230, 560, 18], [370, 560, 18]] },
  { par: 3, start: [160, 700], cup: [440, 190], walls: [box(90, 120, 510, 750)], sand: [{ x: 90, y: 360, w: 300, h: 110 }, { x: 330, y: 560, w: 180, h: 80 }], water: [] },
  { par: 3, start: [300, 700], cup: [300, 180], walls: [box(110, 120, 490, 750)], sand: [], water: [{ x: 110, y: 400, w: 160, h: 90 }, { x: 330, y: 400, w: 160, h: 90 }] },
  { par: 4, start: [150, 700], cup: [450, 190], walls: [[[90, 750], [330, 750], [330, 590], [510, 590], [510, 120], [270, 120], [270, 280], [90, 280]]].map((p) => p as Array<[number, number]>).concat([box(200, 400, 400, 470)]), sand: [], water: [] },
  { par: 3, start: [300, 710], cup: [300, 170], walls: [box(90, 120, 510, 760), box(180, 380, 420, 430)], sand: [{ x: 90, y: 600, w: 120, h: 160 }], water: [] },
  { par: 3, start: [300, 720], cup: [300, 160], walls: [[[90, 120], [510, 120], [510, 420], [340, 760], [260, 760], [90, 420]]], sand: [], water: [{ x: 250, y: 300, w: 100, h: 60 }], bumpers: [[200, 240, 20], [400, 240, 20]] },
  { par: 4, start: [140, 720], cup: [460, 170], walls: [box(80, 120, 520, 770), box(80, 470, 380, 510)], sand: [{ x: 380, y: 560, w: 140, h: 120 }], water: [{ x: 80, y: 260, w: 200, h: 90 }], bumpers: [[400, 340, 26], [300, 220, 18]] },
];
