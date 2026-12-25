import { THREE, ball, box, cyl, group, mat, torus, type Col } from '../../lib/stage3d';
import { bake } from '../../lib/kart3d';
import type { Job, Kind } from '@magic-games/tro-bac';

/** Everything is modelled here from simple shapes; no outside art. Each limb is merged into one or two meshes. */
const lit = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.7, metalness: 0.12, flatShading: true });
const glow = new THREE.MeshBasicMaterial({ vertexColors: true });
const flash = new THREE.MeshBasicMaterial({ color: '#FFF3DC' });
const gold = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, metalness: 0.15, flatShading: true, emissive: '#FF7A1A', emissiveIntensity: 0.22 });

type Limb = 'body' | 'armL' | 'armR' | 'legL' | 'legR';
type P3 = [number, number, number];
interface Part { at: P3; solid: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null }
type Kit = Partial<Record<Limb, Part>>;
const part = (at: P3, ...m: THREE.Object3D[]): Part => ({ at, ...bake(group(...m)) });
const turn = <T extends THREE.Object3D>(o: T, x = 0, y = 0, z = 0): T => { o.rotation.set(x, y, z); return o; };
const flat = <T extends THREE.Object3D>(o: T, x: number, y: number, z: number): T => { o.scale.set(x, y, z); return o; };
const hot = (c: Col) => mat(c, { glow: 1 });
const EMBER = '#FF9A3D', PALE = '#CFE6FF';

export type Actor = Kind | Job | 'healer';
const GLASS = '#7FE3DA', STAR = '#E9C8FF';
const kits = new Map<Actor, Kit>();
function build(k: Actor): Kit {
  const S = '#B8C2D0', D = '#2B2F3C', K = '#15161D';
  switch (k) {
    case 'bow': return {
      body: part([0, 0.92, 0], cyl(0.27, 0.23, 0.6, '#4A5A45', [0, 0.35, 0], 8), box(0.52, 0.12, 0.36, '#3B2A1E', [0, 0.05, 0], 0.03), turn(box(0.1, 0.72, 0.06, '#6B4A2F', [0, 0.36, 0.26]), 0, 0, 0.6), cyl(0.3, 0.44, 0.34, '#2F3B32', [0, 0.62, -0.02], 7), ball(0.2, '#E8C9A8', [0, 0.92, 0.03], 2), turn(cyl(0.05, 0.31, 0.56, '#2F3B32', [0, 1.02, -0.07], 7), -0.35), box(0.26, 0.1, 0.06, '#B03C14', [0, 0.84, 0.2], 0.02), box(0.04, 0.04, 0.02, hot(EMBER), [0.07, 0.95, 0.22]), box(0.04, 0.04, 0.02, hot(EMBER), [-0.07, 0.95, 0.22]),
        turn(cyl(0.12, 0.1, 0.62, '#5A3A22', [0.12, 0.44, -0.3], 7), 0, 0, -0.45), ...[0, 1, 2].map((i) => turn(cyl(0.02, 0.02, 0.3, hot(EMBER), [0.24 + i * 0.05, 0.78 - i * 0.02, -0.3 + (i % 2) * 0.06], 4), 0, 0, -0.45)), ...[-1, 1].map((i) => turn(cyl(0.06, 0.19, 0.78, '#3A4A3C', [i * 0.12, 0.02, -0.26], 5), 0.18, 0, i * 0.12))),
      armL: part([-0.36, 1.46, 0], cyl(0.08, 0.09, 0.5, '#4A5A45', [0, -0.25, 0], 7), ball(0.1, '#6B4A2F', [0, -0.52, 0], 1)), armR: part([0.36, 1.46, 0], cyl(0.08, 0.09, 0.5, '#4A5A45', [0, -0.25, 0], 7), ball(0.1, '#6B4A2F', [0, -0.52, 0], 1)),
      legL: part([-0.14, 0.9, 0], cyl(0.11, 0.09, 0.55, '#3B2A1E', [0, -0.3, 0], 7), box(0.19, 0.34, 0.28, '#5A3A22', [0, -0.72, 0.03], 0.05)), legR: part([0.14, 0.9, 0], cyl(0.11, 0.09, 0.55, '#3B2A1E', [0, -0.3, 0], 7), box(0.19, 0.34, 0.28, '#5A3A22', [0, -0.72, 0.03], 0.05)),
    };
    case 'lamp': return {
      body: part([0, 0.92, 0], cyl(0.24, 0.5, 1.35, '#4B4468', [0, -0.08, 0], 9), cyl(0.26, 0.24, 0.34, '#EDE4CF', [0, 0.52, 0], 8), box(0.12, 1.05, 0.05, '#D6A84E', [0, 0, 0.38], 0.02), torus(0.29, 0.05, '#D6A84E', [0, 0.36, 0]), ball(0.21, '#E8C9A8', [0, 0.92, 0.02], 2), cyl(0.55, 0.6, 0.06, '#EDE4CF', [0, 1.08, 0], 10), cyl(0.03, 0.32, 0.4, '#D6A84E', [0, 1.28, 0], 8), ball(0.07, hot('#FFE7A8'), [0, 1.52, 0], 1), box(0.04, 0.05, 0.02, K, [0.07, 0.94, 0.21]), box(0.04, 0.05, 0.02, K, [-0.07, 0.94, 0.21]), ...[-1, 1].map((i) => turn(box(0.13, 0.9, 0.04, '#EDE4CF', [i * 0.24, 0.05, -0.36], 0.02), 0.2, 0, i * 0.1))),
      armL: part([-0.32, 1.5, 0], turn(cyl(0.08, 0.17, 0.52, '#4B4468', [0, -0.24, 0], 7), 0), ball(0.09, '#E8C9A8', [0, -0.52, 0], 1)), armR: part([0.32, 1.5, 0], cyl(0.08, 0.17, 0.52, '#4B4468', [0, -0.24, 0], 7), ball(0.09, '#E8C9A8', [0, -0.52, 0], 1)),
      legL: part([-0.14, 0.4, 0], box(0.18, 0.16, 0.32, '#3B2A1E', [0, -0.3, 0.05], 0.04)), legR: part([0.14, 0.4, 0], box(0.18, 0.16, 0.32, '#3B2A1E', [0, -0.3, 0.05], 0.04)),
    };
    case 'crab': return {
      body: part([0, 0.5, 0], flat(ball(0.78, '#2C6F78', [0, 0.05, 0], 1), 1.15, 0.62, 0.95), ...[0, 1, 2, 3, 4].map((i) => turn(cyl(0, 0.2, 0.62 + (i % 2) * 0.24, i % 2 ? hot(GLASS) : '#BFEFF0', [Math.cos(i * 1.257) * 0.36, 0.6, Math.sin(i * 1.257) * 0.3 - 0.08], 5), Math.sin(i * 1.257) * 0.5, 0, -Math.cos(i * 1.257) * 0.5)), cyl(0.03, 0.03, 0.3, '#2C6F78', [0.2, 0.35, 0.62], 5), cyl(0.03, 0.03, 0.3, '#2C6F78', [-0.2, 0.35, 0.62], 5), ball(0.09, hot('#FFE7A8'), [0.2, 0.54, 0.62], 1), ball(0.09, hot('#FFE7A8'), [-0.2, 0.54, 0.62], 1)),
      armL: part([-0.7, 0.55, 0.35], turn(cyl(0.1, 0.12, 0.5, '#24565E', [-0.08, 0, 0.2], 6), Math.PI / 2), flat(ball(0.3, '#3E8E96', [-0.08, 0.02, 0.6], 0), 0.8, 0.8, 1.2), turn(cyl(0, 0.12, 0.45, '#BFEFF0', [-0.02, 0.06, 0.95], 4), Math.PI / 2)), armR: part([0.7, 0.55, 0.35], turn(cyl(0.1, 0.12, 0.5, '#24565E', [0.08, 0, 0.2], 6), Math.PI / 2), flat(ball(0.38, '#3E8E96', [0.08, 0.02, 0.65], 0), 0.8, 0.8, 1.2), turn(cyl(0, 0.15, 0.55, '#BFEFF0', [0.02, 0.06, 1.08], 4), Math.PI / 2)),
      legL: part([-0.6, 0.45, 0], ...[-0.38, -0.05, 0.25].map((z) => turn(cyl(0.07, 0.03, 0.66, '#24565E', [-0.24, -0.16, z], 5), 0, 0, -0.85))), legR: part([0.6, 0.45, 0], ...[-0.38, -0.05, 0.25].map((z) => turn(cyl(0.07, 0.03, 0.66, '#24565E', [0.24, -0.16, z], 5), 0, 0, 0.85))),
    };
    case 'moth': return {
      body: part([0, 1.25, 0], turn(cyl(0.14, 0.06, 0.8, '#5C6B8F', [0, 0, -0.15], 7), Math.PI / 2 - 0.2), ball(0.2, '#8FA3CC', [0, 0.1, 0.3], 1), ball(0.08, hot('#FFE7A8'), [0.1, 0.14, 0.45], 1), ball(0.08, hot('#FFE7A8'), [-0.1, 0.14, 0.45], 1), turn(cyl(0.01, 0.03, 0.4, '#C9D6F2', [0.12, 0.38, 0.4], 4), 0.5, 0, -0.4), turn(cyl(0.01, 0.03, 0.4, '#C9D6F2', [-0.12, 0.38, 0.4], 4), 0.5, 0, 0.4)),
      armL: part([-0.1, 1.35, 0], flat(ball(0.6, '#A8E6E1', [-0.62, 0, 0.12], 1), 1, 0.06, 0.62), flat(ball(0.4, '#7FB9D6', [-0.48, 0, -0.42], 1), 1, 0.06, 0.7), flat(ball(0.17, hot(GLASS), [-0.75, 0.05, 0.14], 1), 1, 0.3, 1)), armR: part([0.1, 1.35, 0], flat(ball(0.6, '#A8E6E1', [0.62, 0, 0.12], 1), 1, 0.06, 0.62), flat(ball(0.4, '#7FB9D6', [0.48, 0, -0.42], 1), 1, 0.06, 0.7), flat(ball(0.17, hot(GLASS), [0.75, 0.05, 0.14], 1), 1, 0.3, 1)),
    };
    case 'smith': return {
      body: part([0, 0.95, 0], cyl(0.58, 0.46, 1.05, '#4A2E24', [0, 0.45, 0], 8), box(0.62, 0.86, 0.1, '#7A4A2A', [0, 0.28, 0.5], 0.03), box(0.3, 0.2, 0.06, hot('#FF5A1A'), [0, 0.62, 0.56], 0.02), ball(0.33, '#33343C', [0, 1.22, 0.1], 1), cyl(0.36, 0.36, 0.16, '#5B606E', [0, 1.2, 0.1], 8), box(0.4, 0.07, 0.06, hot('#FFB45A'), [0, 1.2, 0.47]), ...[-1, 1].map((i) => turn(cyl(0.1, 0.13, 0.7, '#5B606E', [i * 0.28, 1.2, -0.42], 6), -0.3)), ball(0.09, hot('#FF6A1A'), [0.28, 1.56, -0.52], 1), ball(0.09, hot('#FF6A1A'), [-0.28, 1.56, -0.52], 1)),
      armL: part([-0.68, 1.75, 0], cyl(0.16, 0.2, 0.8, '#4A2E24', [0, -0.4, 0], 7), ball(0.22, '#33343C', [0, -0.85, 0], 1)), armR: part([0.68, 1.75, 0], cyl(0.18, 0.22, 0.8, '#4A2E24', [0, -0.4, 0], 7), ball(0.24, '#33343C', [0, -0.85, 0], 1), turn(cyl(0.05, 0.05, 1.4, '#6B4A2F', [0, -0.85, 0.5], 6), Math.PI / 2), box(0.42, 0.62, 0.42, '#6A7082', [0, -0.85, 1.15], 0.05), box(0.44, 0.1, 0.44, hot('#FF7A1A'), [0, -1.1, 1.15])),
      legL: part([-0.27, 0.95, 0], cyl(0.19, 0.2, 0.7, '#33343C', [0, -0.35, 0], 7), box(0.34, 0.24, 0.5, '#5B606E', [0, -0.82, 0.06], 0.05)), legR: part([0.27, 0.95, 0], cyl(0.19, 0.2, 0.7, '#33343C', [0, -0.35, 0], 7), box(0.34, 0.24, 0.5, '#5B606E', [0, -0.82, 0.06], 0.05)),
    };
    case 'spark': return {
      body: part([0, 0.55, 0], ball(0.34, '#3A1A12', [0, 0, 0], 0), ball(0.24, hot('#FF6A1A'), [0, 0.02, 0.14], 0), turn(cyl(0, 0.24, 0.7, hot('#FF8A2A'), [0, 0.42, -0.14], 5), -0.5), turn(cyl(0, 0.12, 0.42, hot('#FFE2A8'), [0.12, 0.38, 0], 4), -0.3, 0, -0.3), ball(0.06, K, [0.1, 0.08, 0.36], 1), ball(0.06, K, [-0.1, 0.08, 0.36], 1), box(0.2, 0.05, 0.05, K, [0, -0.09, 0.35])),
      legL: part([-0.16, 0.36, 0], cyl(0.05, 0.03, 0.36, '#3A1A12', [0, -0.18, 0], 5)), legR: part([0.16, 0.36, 0], cyl(0.05, 0.03, 0.36, '#3A1A12', [0, -0.18, 0], 5)),
    };
    case 'mother': return {
      body: part([0, 1.5, 0], cyl(0.42, 1.25, 2.1, '#2A2348', [0, 0.05, 0], 9), cyl(0.5, 0.42, 0.8, '#5A4C8C', [0, 1.42, 0], 8), ball(0.26, hot(STAR), [0, 1.46, 0.42], 1), ball(0.36, '#F2E9FF', [0, 2.16, 0.02], 2), box(0.13, 0.05, 0.05, hot('#B388FF'), [0.13, 2.18, 0.36]), box(0.13, 0.05, 0.05, hot('#B388FF'), [-0.13, 2.18, 0.36]), flat(ball(0.46, '#3B2F6B', [0, 2.26, -0.2], 1), 1, 1.1, 0.8),
        ...[...Array(9)].map((_, i) => { const a = (i - 4) * 0.36; return turn(cyl(0, 0.1, i % 2 ? 0.7 : 1.15, i % 2 ? '#CDB8F5' : hot(STAR), [Math.sin(a) * 0.92, 2.3 + Math.cos(a) * 0.92, -0.2], 4), 0, 0, -a); }), ...[0, 1, 2, 3, 4, 5].map((i) => box(0.09, 0.5, 0.09, hot(STAR), [Math.sin(i * 1.047) * 0.95, -0.5, Math.cos(i * 1.047) * 0.95]))),
      armL: part([-0.6, 3.2, 0], turn(cyl(0.12, 0.34, 1.35, '#5A4C8C', [-0.18, -0.6, 0.1], 7), -0.1, 0, -0.25), ball(0.16, '#F2E9FF', [-0.34, -1.3, 0.16], 1), ball(0.24, hot(STAR), [-0.36, -1.62, 0.3], 0)), armR: part([0.6, 3.2, 0], turn(cyl(0.12, 0.34, 1.35, '#5A4C8C', [0.18, -0.6, 0.1], 7), -0.1, 0, 0.25), ball(0.16, '#F2E9FF', [0.34, -1.3, 0.16], 1), ball(0.24, hot(STAR), [0.36, -1.62, 0.3], 0)),
    };
    case 'blade': return {
      body: part([0, 0.92, 0], cyl(0.34, 0.27, 0.62, S, [0, 0.36, 0], 8), box(0.62, 0.16, 0.42, '#7C2D12', [0, 0.05, 0], 0.04), box(0.36, 0.3, 0.08, '#E2E8F0', [0, 0.46, 0.3], 0.03), ball(0.09, hot(EMBER), [0, 0.48, 0.36], 1),
        ball(0.22, '#E2E8F0', [0.42, 0.62, 0], 1), ball(0.22, '#E2E8F0', [-0.42, 0.62, 0], 1), cyl(0.12, 0.14, 0.12, D, [0, 0.72, 0], 8), ball(0.25, S, [0, 0.95, 0], 2), box(0.32, 0.07, 0.1, K, [0, 0.95, 0.21]), box(0.05, 0.05, 0.02, hot(EMBER), [0.08, 0.95, 0.27]), box(0.05, 0.05, 0.02, hot(EMBER), [-0.08, 0.95, 0.27]),
        turn(cyl(0.02, 0.09, 0.42, hot('#FF7A1A'), [0, 1.3, -0.1], 5), -0.5), ...[-1, 0, 1].map((i) => turn(cyl(0.1, 0.21, 1.12, i ? '#8F2F10' : '#B03C14', [i * 0.2, 0.06, -0.34 + Math.abs(i) * 0.05], 5), 0.2, 0, i * 0.13)), turn(box(0.56, 0.12, 0.2, '#C2410C', [0, 0.6, -0.2], 0.04), 0.2)),
      armL: part([-0.44, 1.5, 0], cyl(0.09, 0.11, 0.5, D, [0, -0.25, 0], 7), ball(0.12, S, [0, -0.52, 0], 1), turn(cyl(0.36, 0.36, 0.08, S, [-0.12, -0.42, 0.06], 8), 0, 0, Math.PI / 2), turn(cyl(0.16, 0.16, 0.1, hot(EMBER), [-0.14, -0.42, 0.06], 8), 0, 0, Math.PI / 2)),
      armR: part([0.44, 1.5, 0], cyl(0.09, 0.11, 0.5, D, [0, -0.25, 0], 7), ball(0.12, S, [0, -0.52, 0], 1)),
      legL: part([-0.17, 0.9, 0], cyl(0.13, 0.1, 0.55, D, [0, -0.3, 0], 7), box(0.22, 0.3, 0.32, S, [0, -0.74, 0.04], 0.05)),
      legR: part([0.17, 0.9, 0], cyl(0.13, 0.1, 0.55, D, [0, -0.3, 0], 7), box(0.22, 0.3, 0.32, S, [0, -0.74, 0.04], 0.05)),
    };
    case 'healer': return {
      body: part([0, 0, 0], cyl(0.22, 0.52, 1.15, '#4D7C5A', [0, 0.58, 0], 8), cyl(0.3, 0.3, 0.1, '#D6B98C', [0, 0.72, 0], 8), ball(0.22, '#E8C9A8', [0, 1.34, 0.02], 2), flat(ball(0.29, '#365E45', [0, 1.42, -0.06], 2), 1, 1, 1), ball(0.1, '#E5E7EB', [0, 1.16, 0.18], 1), turn(cyl(0.04, 0.05, 1.7, '#6B4A2F', [0.5, 0.85, 0.15], 6), 0, 0, 0.05), ball(0.13, hot('#7CF5B0'), [0.46, 1.76, 0.15], 1)),
    };
    case 'beetle': return {
      body: part([0, 0.4, 0], flat(ball(0.55, '#262A36', [0, 0.05, -0.1], 1), 1, 0.72, 1.2), box(0.05, 0.05, 1.1, hot(EMBER), [0, 0.44, -0.1]), turn(box(0.7, 0.04, 0.05, hot(EMBER), [0, 0.4, 0.05]), 0, 0, 0), turn(box(0.6, 0.04, 0.05, hot(EMBER), [0, 0.34, -0.42]), 0.4), ball(0.26, '#3B4152', [0, -0.04, 0.58], 1), ball(0.06, hot('#FFD08A'), [0.13, 0.05, 0.78], 1), ball(0.06, hot('#FFD08A'), [-0.13, 0.05, 0.78], 1),
        turn(cyl(0.01, 0.07, 0.4, '#8B93A7', [0.16, -0.08, 0.92], 5), 1.4, 0, 0.3), turn(cyl(0.01, 0.07, 0.4, '#8B93A7', [-0.16, -0.08, 0.92], 5), 1.4, 0, -0.3)),
      legL: part([-0.4, 0.38, 0], ...[-0.35, 0, 0.35].map((z) => turn(cyl(0.05, 0.03, 0.5, '#1B1E27', [-0.18, -0.16, z], 5), 0, 0, -0.75))),
      legR: part([0.4, 0.38, 0], ...[-0.35, 0, 0.35].map((z) => turn(cyl(0.05, 0.03, 0.5, '#1B1E27', [0.18, -0.16, z], 5), 0, 0, 0.75))),
    };
    case 'wolf': return {
      body: part([0, 0.72, 0], turn(cyl(0.3, 0.24, 1.15, '#7B8496', [0, 0, -0.05], 7), Math.PI / 2 - 0.05), ball(0.34, '#A3ACBD', [0, 0.06, 0.42], 1), ball(0.24, '#8C95A8', [0, 0.28, 0.72], 1), turn(cyl(0.07, 0.14, 0.34, '#6B7385', [0, 0.2, 0.98], 6), Math.PI / 2), turn(cyl(0, 0.09, 0.26, '#565D6E', [0.13, 0.52, 0.66], 4), -0.2), turn(cyl(0, 0.09, 0.26, '#565D6E', [-0.13, 0.52, 0.66], 4), -0.2),
        ball(0.045, hot(EMBER), [0.12, 0.34, 0.92], 1), ball(0.045, hot(EMBER), [-0.12, 0.34, 0.92], 1), turn(cyl(0.04, 0.13, 0.7, '#A3ACBD', [0, 0.16, -0.85], 6), -1.05), ...[0.25, 0, -0.25].map((z) => turn(cyl(0, 0.08, 0.3, '#565D6E', [0, 0.36, z], 4), -0.5))),
      legL: part([0, 0.68, 0], cyl(0.09, 0.06, 0.66, '#6B7385', [-0.18, -0.33, 0.42], 6), cyl(0.1, 0.06, 0.66, '#6B7385', [0.18, -0.33, -0.45], 6)),
      legR: part([0, 0.68, 0], cyl(0.09, 0.06, 0.66, '#6B7385', [0.18, -0.33, 0.42], 6), cyl(0.1, 0.06, 0.66, '#6B7385', [-0.18, -0.33, -0.45], 6)),
    };
    case 'stump': return {
      body: part([0, 0.5, 0], cyl(0.46, 0.62, 1.35, '#2D2622', [0, 0.6, 0], 7), torus(0.42, 0.06, hot('#FF7A1A'), [0, 1.27, 0]), ...[0, 1.6, 3.2, 4.6].map((a) => turn(cyl(0.02, 0.12, 0.7, '#3B312B', [Math.cos(a) * 0.36, 1.5, Math.sin(a) * 0.36], 5), Math.sin(a) * 0.5, 0, -Math.cos(a) * 0.5)), box(0.14, 0.1, 0.06, hot(EMBER), [0.18, 0.86, 0.5]), box(0.14, 0.1, 0.06, hot(EMBER), [-0.18, 0.86, 0.5]), box(0.34, 0.07, 0.06, hot('#FF5A1A'), [0, 0.58, 0.55])),
      armL: part([-0.55, 1.35, 0], turn(cyl(0.12, 0.2, 1.1, '#3B312B', [-0.1, -0.5, 0.05], 6), 0, 0, -0.15), ball(0.27, '#2D2622', [-0.2, -1.05, 0.05], 0)),
      armR: part([0.55, 1.35, 0], turn(cyl(0.12, 0.2, 1.1, '#3B312B', [0.1, -0.5, 0.05], 6), 0, 0, 0.15), ball(0.27, '#2D2622', [0.2, -1.05, 0.05], 0)),
      legL: part([-0.28, 0.55, 0], cyl(0.2, 0.26, 0.55, '#241E1B', [0, -0.27, 0], 6)), legR: part([0.28, 0.55, 0], cyl(0.2, 0.26, 0.55, '#241E1B', [0, -0.27, 0], 6)),
    };
    case 'hollow': return {
      body: part([0, 0.95, 0], cyl(0.42, 0.28, 0.72, '#4A5568', [0, 0.36, 0], 7), box(0.1, 0.5, 0.05, hot('#8FD0FF'), [0, 0.4, 0.37]), box(0.7, 0.14, 0.5, '#2D3340', [0, 0, 0], 0.04), ball(0.24, '#64748B', [0.48, 0.68, 0], 0), ball(0.24, '#64748B', [-0.48, 0.68, 0], 0), cyl(0.26, 0.3, 0.46, '#4A5568', [0, 1.02, 0], 6), box(0.4, 0.08, 0.1, hot('#8FD0FF'), [0, 1.02, 0.25]), turn(cyl(0, 0.08, 0.3, '#64748B', [0, 1.38, 0], 4), 0)),
      armL: part([-0.5, 1.55, 0], cyl(0.09, 0.12, 0.6, '#374151', [0, -0.3, 0], 6), box(0.1, 0.8, 0.6, '#556074', [-0.12, -0.45, 0.12], 0.04), box(0.03, 0.4, 0.08, hot('#8FD0FF'), [-0.19, -0.45, 0.12])),
      armR: part([0.5, 1.55, 0], cyl(0.09, 0.12, 0.6, '#374151', [0, -0.3, 0], 6), box(0.09, 0.08, 1.25, '#94A3B8', [0, -0.6, 0.65]), box(0.36, 0.09, 0.09, '#374151', [0, -0.6, 0.1])),
      legL: part([-0.2, 0.92, 0], cyl(0.13, 0.12, 0.85, '#374151', [0, -0.45, 0], 6)), legR: part([0.2, 0.92, 0], cyl(0.13, 0.12, 0.85, '#374151', [0, -0.45, 0], 6)),
    };
    case 'smoke': return {
      body: part([0, 0.55, 0], cyl(0.2, 0.55, 1.1, '#3A3550', [0, 0.4, 0], 7), turn(cyl(0.3, 0.02, 0.6, '#2A2640', [0, -0.35, -0.1], 7), 0.3), ball(0.34, '#4A4468', [0, 1.05, 0], 1), ball(0.26, K, [0, 1.02, 0.14], 1), ball(0.06, hot('#C9A7FF'), [0.1, 1.06, 0.38], 1), ball(0.06, hot('#C9A7FF'), [-0.1, 1.06, 0.38], 1), turn(cyl(0, 0.2, 0.5, '#4A4468', [0, 1.4, -0.16], 6), -0.6)),
      armL: part([-0.35, 1.35, 0], turn(cyl(0.06, 0.15, 0.6, '#4A4468', [0, -0.25, 0.12], 6), -0.4)), armR: part([0.35, 1.35, 0], turn(cyl(0.06, 0.15, 0.6, '#4A4468', [0, -0.25, 0.12], 6), -0.4), ball(0.14, hot('#C9A7FF'), [0, -0.5, 0.3], 1)),
    };
    case 'king': return {
      body: part([0, 1.7, 0], cyl(0.95, 0.62, 1.45, '#3A3F4E', [0, 0.75, 0], 8), box(0.9, 0.9, 0.2, '#565E72', [0, 0.95, 0.72], 0.06), ball(0.24, hot('#FF6A1A'), [0, 1, 0.85], 1), box(1.5, 0.3, 1.05, '#6B2A12', [0, 0, 0], 0.08), ...[-1, 1].flatMap((s) => [ball(0.52, '#4B5265', [s * 1.02, 1.45, 0], 1), turn(cyl(0, 0.16, 0.75, '#C9D2E0', [s * 1.15, 1.95, 0], 5), 0, 0, -s * 0.35)]),
        ball(0.42, '#2A2D38', [0, 1.92, 0.08], 1), box(0.16, 0.08, 0.06, hot('#FFB45A'), [0.15, 1.95, 0.46]), box(0.16, 0.08, 0.06, hot('#FFB45A'), [-0.15, 1.95, 0.46]), cyl(0.42, 0.38, 0.18, '#D8DEE9', [0, 2.22, 0.05], 8), ...[...Array(7)].map((_, i) => cyl(0, 0.09, 0.42, i % 2 ? '#D8DEE9' : hot('#FF8A2A'), [Math.sin(i / 7 * 6.283) * 0.36, 2.48, 0.05 + Math.cos(i / 7 * 6.283) * 0.36], 4)), turn(box(1.9, 2.3, 0.1, '#2B1A20', [0, 0.3, -0.85], 0.04), 0.16)),
      armL: part([-1.12, 3, 0], cyl(0.24, 0.3, 1.15, '#2F3442', [0, -0.55, 0], 7), ball(0.36, '#4B5265', [0, -1.2, 0], 1)),
      armR: part([1.12, 3, 0], cyl(0.24, 0.3, 1.15, '#2F3442', [0, -0.55, 0], 7), ball(0.36, '#4B5265', [0, -1.2, 0], 1), turn(cyl(0.09, 0.09, 2.6, '#5B4636', [0, -1.2, 0.8], 6), Math.PI / 2), box(0.9, 1.1, 0.8, '#59627A', [0, -1.2, 2], 0.1), box(0.94, 0.16, 0.84, hot('#FF6A1A'), [0, -1.2, 2]), box(0.94, 1.14, 0.1, hot('#FF6A1A'), [0, -1.2, 2])),
      legL: part([-0.42, 1.65, 0], cyl(0.3, 0.28, 1.1, '#2F3442', [0, -0.55, 0], 7), box(0.6, 0.5, 0.85, '#4B5265', [0, -1.4, 0.1], 0.1)), legR: part([0.42, 1.65, 0], cyl(0.3, 0.28, 1.1, '#2F3442', [0, -0.55, 0], 7), box(0.6, 0.5, 0.85, '#4B5265', [0, -1.4, 0.1], 0.1)),
    };
  }
}

/** A jointed figure that is posed every frame from the simulation. */
export class Puppet {
  readonly root = group();
  readonly limb: Partial<Record<Limb, THREE.Group>> = {};
  private readonly solids: THREE.Mesh[] = [];
  private lean = 0; private draw = 0; walk = 0; fall = 0;
  constructor(readonly kind: Actor, private readonly elite = false) {
    let kit = kits.get(kind); if (!kit) { kit = build(kind); kits.set(kind, kit); }
    for (const [k, p] of Object.entries(kit) as [Limb, Part][]) {
      const g = group(); g.position.set(...p.at);
      if (p.solid) { const m = new THREE.Mesh(p.solid, elite ? gold : lit); m.castShadow = true; g.add(m); this.solids.push(m); }
      if (p.glow) g.add(new THREE.Mesh(p.glow, glow));
      this.limb[k] = g; this.root.add(g);
    }
    if (elite) this.root.scale.setScalar(1.3);
  }
  /** swing: 0 to 1 through a blow, or -1. */
  pose(dt: number, o: { x: number; y?: number; z: number; a: number; moving: boolean; speed: number; swing: number; combo?: number; hurt?: boolean; spin?: number; clock: number }): void {
    const { armL, armR, legL, legR, body } = this.limb;
    this.root.position.set(o.x, o.y ?? 0, o.z); this.root.rotation.y = o.a + (o.spin ?? 0);
    this.walk += dt * o.speed * (this.kind === 'king' || this.kind === 'smith' ? 1.3 : 2.1) * (o.moving ? 1 : 0);
    const s = o.moving ? Math.sin(this.walk) : 0, sw = o.swing;
    if (legL) legL.rotation.x += (s * 0.75 - legL.rotation.x) * Math.min(1, dt * 18);
    if (legR) legR.rotation.x += (-s * 0.75 - legR.rotation.x) * Math.min(1, dt * 18);
    if (armL) armL.rotation.x += ((sw >= 0 && this.kind === 'stump' ? -2.2 * Math.min(1, sw * 1.4) : -s * 0.5) - armL.rotation.x) * Math.min(1, dt * 16);
    if (this.kind === 'bow' || this.kind === 'lamp') {
      // Bow: the left arm holds it out, the right hand draws back and lets go. Lantern: the right arm lifts and throws the light.
      const aim = sw >= 0 ? 1 : 0; this.draw += (aim - this.draw) * Math.min(1, dt * (aim ? 26 : 7)); const d = this.draw;
      if (armL) { if (this.kind === 'bow') armL.rotation.set(-0.35 * (1 - d) - 1.5 * d + s * 0.2 * (1 - d), 0.35 * d, 0); else armL.rotation.x += (-s * 0.4 - armL.rotation.x) * Math.min(1, dt * 16); }
      if (armR) { if (this.kind === 'bow') armR.rotation.set(s * 0.4 * (1 - d) - 1.45 * d, -0.55 * d * (sw >= 0 && sw < 0.4 ? 1 : 0.4), 0); else armR.rotation.set(-0.75 - d * (sw >= 0 ? 0.4 + Math.sin(Math.min(1, sw * 1.6) * Math.PI) * 1.1 : 0.2) + s * 0.08, 0, 0); }
    } else if (this.kind === 'moth') { const f = Math.sin(o.clock * 17 + o.x) * 0.7; if (armL) armL.rotation.z = -f; if (armR) armR.rotation.z = f; } else if (this.kind === 'mother') { const u = sw >= 0 ? -1.9 * Math.min(1, sw * 1.6) : Math.sin(o.clock * 1.4) * 0.12; for (const a of [armL, armR]) if (a) a.rotation.x += (u - a.rotation.x) * Math.min(1, dt * 12); } else if (armR) {
      // Raise, then bring the weapon down in the last third.
      const raise = this.kind === 'blade' ? 0 : sw < 0 ? s * 0.5 : sw < 0.72 ? -2.5 * (sw / 0.72) : -2.5 + (sw - 0.72) / 0.28 * 3;
      if (this.kind === 'blade') {
        const c = o.combo ?? 0;
        if (sw >= 0) { const k = Math.min(1, sw * 1.5), e = 1 - (1 - k) ** 3; armR.rotation.set(-1.35 + (c === 2 ? -1.5 + e * 2.3 : 0), c === 0 ? 1.5 - e * 2.8 : c === 1 ? -1.3 + e * 2.8 : 0, 0); } else { armR.rotation.x += (s * 0.35 - 0.35 - armR.rotation.x) * Math.min(1, dt * 14); armR.rotation.y *= 1 - Math.min(1, dt * 14); }
      } else armR.rotation.x += (raise - armR.rotation.x) * Math.min(1, dt * (sw >= 0.72 ? 40 : 16));
    }
    this.lean += ((o.moving ? 0.12 : 0) + (sw > 0.72 ? 0.25 : sw >= 0 && !['blade', 'bow', 'lamp'].includes(this.kind) ? -0.16 : 0) - this.lean) * Math.min(1, dt * 12);
    if (body) { body.rotation.x = this.lean; const idle = this.kind === 'smoke' || this.kind === 'moth' || this.kind === 'mother' ? Math.sin(o.clock * 2.4 + o.x) * 0.14 : o.moving ? Math.abs(Math.cos(this.walk)) * 0.06 : Math.sin(o.clock * 2 + o.x) * 0.015; this.root.position.y += idle; }
    if ((this.kind === 'beetle' || this.kind === 'wolf' || this.kind === 'spark') && body) body.position.z = sw >= 0.72 ? 0.45 : sw >= 0 ? -0.2 : body.position.z * 0.85;
    this.root.rotation.x = -this.fall * 1.45;
    const m = o.hurt ? flash : this.elite ? gold : lit; for (const q of this.solids) if (q.material !== m) q.material = m;
  }
}

const TINT = ['#B8C2D0', '#9FE8BE', '#A8CBFF', '#FFC58A'], heat = (plus: number): string | null => (plus >= 9 ? '#FFF1C9' : plus >= 6 ? '#FFB45A' : plus >= 3 ? '#FF7A2A' : null);
const halo = (geo: THREE.BufferGeometry, c: string, o: number): THREE.Mesh => new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false }));
/** What a hero carries, and in which hand. */
export const weapon = (job: Job, rar: number, plus: number): { g: THREE.Group; hand: 'armL' | 'armR' } => (job === 'bow' ? { g: bowOf(rar, plus), hand: 'armL' } : job === 'lamp' ? { g: lantern(rar, plus), hand: 'armR' } : { g: sword(rar, plus), hand: 'armR' });
function bowOf(rar: number, plus: number): THREE.Group {
  const c = TINT[rar]!, edge = heat(plus), k = 1 + rar * 0.07, g = group(cyl(0.05, 0.05, 0.26, '#3B2A1E', [0, 0, 0], 6));
  for (const y of [-1, 1]) { g.add(turn(cyl(0.035, 0.05, 0.5 * k, '#7C5A2E', [0, y * 0.34 * k, -0.07], 6), y * -0.3), turn(cyl(0.02, 0.035, 0.42 * k, c, [0, y * 0.7 * k, -0.24], 6), y * -0.62), box(0.012, 0.86 * k, 0.012, '#E2E8F0', [0, y * 0.43 * k, -0.36]), ball(0.05, hot(EMBER), [0, y * 0.87 * k, -0.36], 0)); if (edge) g.add(turn(box(0.03, 0.4 * k, 0.09, hot(edge), [0, y * 0.68 * k, -0.2]), y * -0.62)); }
  if (edge) { const h = halo(new THREE.TorusGeometry(0.85 * k, 0.13, 4, 14, 2.2), edge, 0.1 + plus * 0.02); h.rotation.set(0, -Math.PI / 2, 0); h.rotation.z = -1.1; h.position.z = -0.75; g.add(h); }
  // Held upright while the arm points forward.
  g.position.set(0, -0.6, 0); g.rotation.x = Math.PI / 2; return g;
}
function lantern(rar: number, plus: number): THREE.Group {
  const c = TINT[rar]!, edge = heat(plus), k = 1 + rar * 0.08, g = group(turn(cyl(0.035, 0.04, 1.5, '#6B4A2F', [0, 0, 0.35], 6), Math.PI / 2), turn(torus(0.13, 0.025, c, [0, -0.08, 1.12]), 0, Math.PI / 2, 0), cyl(0.05, 0.19 * k, 0.14, c, [0, -0.24, 1.12], 6), ball(0.14 * k, hot('#FFE7A8'), [0, -0.42, 1.12], 1), cyl(0.19 * k, 0.16 * k, 0.08, c, [0, -0.6, 1.12], 6));
  for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.78; g.add(cyl(0.018, 0.018, 0.34, c, [Math.cos(a) * 0.15 * k, -0.42, 1.12 + Math.sin(a) * 0.15 * k], 4)); }
  const h = halo(new THREE.IcosahedronGeometry(0.34 * k + plus * 0.02, 1), edge ?? '#FFC46B', 0.16 + plus * 0.03); h.position.set(0, -0.42, 1.12); g.add(h);
  g.position.set(0, -0.54, 0); g.rotation.x = 0.75; return g;
}
/** The hero's sword grows and burns brighter with rarity and forging. */
export function sword(rar: number, plus: number): THREE.Group {
  const c = TINT[rar]!, edge = heat(plus), L = 1.25 + rar * 0.12, w = 0.13 + rar * 0.02;
  const g = group(box(w, 0.05, L, c, [0, 0, 0.18 + L / 2]), turn(cyl(0, w * 0.7, 0.24, c, [0, 0, 0.28 + L], 4), Math.PI / 2), box(0.42 + rar * 0.05, 0.08, 0.1, '#7C5A2E', [0, 0, 0.15]), box(0.07, 0.07, 0.3, '#3B2A1E', [0, 0, -0.04]), ball(0.07, hot(EMBER), [0, 0, -0.22], 1));
  if (edge) { g.add(box(w * 0.35, 0.09, L * 0.95, hot(edge), [0, 0, 0.18 + L / 2])); const h = new THREE.Mesh(new THREE.BoxGeometry(w * 2.6, 0.2, L * 1.12), new THREE.MeshBasicMaterial({ color: edge, transparent: true, opacity: 0.12 + plus * 0.025, blending: THREE.AdditiveBlending, depthWrite: false })); h.position.z = 0.2 + L / 2; g.add(h); }
  g.position.set(0, -0.54, 0.05); return g;
}

// ---------------------------------------------------------------- scenery
export function beacon(): { root: THREE.Group; fire: THREE.Group } {
  const g = group(cyl(2.1, 2.4, 0.3, '#4B5160', [0, 0.15, 0], 8), cyl(1.5, 1.7, 0.3, '#5B6273', [0, 0.45, 0], 8), cyl(0.4, 0.62, 1.5, '#6B7488', [0, 1.3, 0], 6), cyl(0.95, 0.45, 0.5, '#434959', [0, 2.2, 0], 8), torus(0.92, 0.07, '#98A2B6', [0, 2.45, 0]));
  g.children.at(-1)!.rotation.x = Math.PI / 2;
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + 0.78; g.add(cyl(0.14, 0.2, 1.5, '#5B6273', [Math.cos(a) * 1.9, 0.9, Math.sin(a) * 1.9], 5)); }
  const { solid } = bake(g), root = group(new THREE.Mesh(solid!, lit)); root.children[0]!.castShadow = true;
  const fire = flame(1.15); fire.position.y = 2.3; root.add(fire);
  return { root, fire };
}
export function flame(k = 1): THREE.Group {
  const g = group();
  [['#F9561A', 0.62, 1.7, 0.72], ['#FF9A2E', 0.42, 1.25, 0.88], ['#FFF0B8', 0.22, 0.75, 0.95]].forEach(([c, r, h, o], i) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r as number * k, h as number * k, 7, 1).translate(0, h as number * k / 2, 0), new THREE.MeshBasicMaterial({ color: c as string, transparent: true, opacity: o as number, depthWrite: false })); m.renderOrder = i; g.add(m);
  });
  return g;
}
export function flicker(f: THREE.Group, clock: number): void { f.children.forEach((c, i) => { c.scale.set(1 + Math.sin(clock * 9 + i * 2) * 0.1, 1 + Math.sin(clock * 13 + i) * 0.16, 1 + Math.cos(clock * 10 + i) * 0.1); c.rotation.y = clock * (i + 1); c.rotation.z = Math.sin(clock * 5 + i * 2) * 0.06; }); }

export type Prop = 'tree' | 'rock' | 'pillar' | 'grave' | 'shard' | 'tent' | 'crystal' | 'fence' | 'glass' | 'anvil' | 'lava' | 'star';
export function propGeo(k: Prop, v = 0): { solid: THREE.BufferGeometry | null; glow: THREE.BufferGeometry | null } {
  const g = group();
  if (k === 'tree') {
    g.add(turn(cyl(0.14, 0.38, 3.2, '#2A2523', [0, 1.6, 0], 6), 0.06 * v, 0, 0.05));
    for (let i = 0; i < 5; i++) { const a = i * 2.3 + v, h = 1.7 + i * 0.36, b = turn(cyl(0.02, 0.1, 1.3 - i * 0.12, '#332C29', [Math.cos(a) * 0.45, h + 0.35, Math.sin(a) * 0.45], 5), Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); g.add(b); }
    if (v % 2) g.add(box(0.05, 0.7, 0.05, hot('#FF6A1A'), [0.12, 1.1, 0.3]), box(0.05, 0.4, 0.05, hot('#FF8A2A'), [-0.16, 0.7, 0.3]));
  } else if (k === 'rock') g.add(turn(flat(ball(0.8, '#5A6070', [0, 0.4, 0], 0), 1.1, 0.95, 0.9), 0.3 * v, v), turn(flat(ball(0.5, '#6E7688', [0.55, 0.22, 0.3], 0), 1, 0.8, 1), v));
  else if (k === 'pillar') { g.add(box(1.3, 0.3, 1.3, '#6B7282', [0, 0.15, 0], 0.05), cyl(0.44, 0.5, v ? 3 : 1.6, '#8A92A4', [0, v ? 1.8 : 1.1, 0], 8)); if (v) g.add(box(1.2, 0.3, 1.2, '#7A8294', [0, 3.4, 0], 0.05)); else g.add(turn(cyl(0.44, 0.44, 1.2, '#7A8294', [1, 0.42, 0.6], 8), 0, 0.5, Math.PI / 2)); } else if (k === 'grave') { g.add(box(0.8, 1, 0.22, '#7D8596', [0, 0.5, 0], 0.08), flat(cyl(0.4, 0.4, 0.22, '#7D8596', [0, 1, 0], 10), 1, 1, 1), box(1.1, 0.14, 0.5, '#565D6C', [0, 0.07, 0.05])); g.children[1]!.rotation.x = Math.PI / 2; if (v) g.add(box(0.1, 0.42, 0.06, hot('#8FD0FF'), [0, 0.72, 0.1])); } else if (k === 'shard') g.add(turn(cyl(0, 0.55, 3 + v, '#C3CEE0', [0, 1.3, 0], 5), 0.22, v, 0.2), turn(cyl(0, 0.34, 1.7, '#DCE5F2', [0.6, 0.7, 0.2], 5), -0.2, 0, -0.35), cyl(0, 0.16, 1.1, hot('#FF8A2A'), [-0.42, 0.5, 0.35], 4));
  else if (k === 'glass') g.add(turn(cyl(0.12, 0.5, 2.4 + v * 0.7, '#6FC9C6', [0, 1.1, 0], 5), 0.14, v, 0.1), turn(cyl(0.05, 0.3, 1.5, '#A8E6E1', [0.55, 0.62, 0.1], 5), 0, v, -0.4), turn(cyl(0.03, 0.2, 1, hot(GLASS), [-0.42, 0.42, 0.3], 4), 0.4, 0, 0.5));
  else if (k === 'anvil') g.add(box(1.1, 0.5, 0.9, '#3A2E2B', [0, 0.25, 0], 0.05), box(0.5, 0.4, 0.4, '#4D525F', [0, 0.65, 0], 0.04), box(1.3, 0.34, 0.56, '#666C7C', [0, 0.98, 0], 0.05), turn(cyl(0.02, 0.24, 0.6, '#666C7C', [0.92, 1, 0], 6), 0, 0, -1.57), box(0.5, 0.05, 0.12, hot('#FF6A1A'), [0, 1.18, 0]));
  else if (k === 'lava') g.add(turn(flat(ball(0.85, '#2A2322', [0, 0.45, 0], 0), 1.1, 1.1, 0.9), 0.2 * v, v), turn(flat(ball(0.5, '#3A2E2B', [0.6, 0.3, 0.2], 0), 1, 1.2, 1), v), box(0.08, 0.7, 0.08, hot('#FF5A1A'), [0.35, 0.5, 0.42]), box(0.5, 0.06, 0.08, hot('#FF8A2A'), [0.1, 0.32, 0.72]));
  else if (k === 'star') g.add(turn(cyl(0, 0.42, 3.4 + v, '#8F7BC9', [0, 1.5, 0], 4), 0.1, v, -0.28), turn(cyl(0, 0.24, 1.7, '#CDB8F5', [0.55, 0.7, 0.2], 4), 0, 0, -0.5), turn(cyl(0, 0.13, 1.1, hot(STAR), [-0.4, 0.5, 0.25], 4), 0, 0, 0.45));
  else if (k === 'crystal') g.add(turn(cyl(0, 0.12, 0.6, '#C3CEE0', [0, 0.26, 0], 5), 0.2, v, 0.3), turn(cyl(0, 0.08, 0.36, hot(EMBER), [0.16, 0.14, 0.05], 5), 0, 0, -0.4));
  else if (k === 'tent') { const t = cyl(0, 2, 2.2, '#8A5A3A', [0, 1.1, 0], 4); t.rotation.y = 0.78; g.add(t, turn(cyl(0, 0.7, 1.5, K2, [0, 0.72, 1], 3), 0.1, 0.5), cyl(0.05, 0.05, 2.7, '#4A3626', [0, 1.35, 0], 5), box(0.5, 0.3, 0.02, '#C2410C', [0.27, 2.55, 0])); } else g.add(turn(cyl(0.06, 0.09, 1.3, '#4A3B30', [0, 0.6, 0], 5), 0.1, 0, 0.12), turn(cyl(0.05, 0.05, 3.3, '#5A493B', [1.5, 0.86, 0], 5), 0, 0, 1.55), turn(cyl(0.05, 0.05, 3.3, '#4F4034', [1.5, 0.42, 0.02], 5), 0, 0, 1.6));
  return bake(g);
}
const K2 = '#1A1210';
export const propMat = lit, glowMat = glow;

export type Loot = 'gold' | 'stone' | 'potion' | 'ember' | 'weapon' | 'bow' | 'lamp' | 'armor' | 'helm' | 'charm';
const lootGeo = new Map<Loot, ReturnType<typeof bake>>();
export function loot(k: Loot): THREE.Group {
  let b = lootGeo.get(k);
  if (!b) {
    const g = group();
    if (k === 'gold') [[0, 0], [0.2, 0.08], [-0.12, 0.18]].forEach(([x, z], i) => g.add(cyl(0.16, 0.16, 0.05, '#FACC15', [x!, 0.05 + i * 0.05, z!], 10)));
    else if (k === 'stone') g.add(turn(ball(0.24, '#D3DCEB', [0, 0.24, 0], 0), 0.4), ball(0.12, hot(PALE), [0, 0.3, 0.12], 0));
    else if (k === 'potion') g.add(cyl(0.16, 0.2, 0.3, hot('#F43F5E'), [0, 0.18, 0], 8), cyl(0.07, 0.07, 0.16, '#E2E8F0', [0, 0.4, 0], 6));
    else if (k === 'ember') g.add(ball(0.2, hot('#FF8A2A'), [0, 0.45, 0], 1), ball(0.11, hot('#FFF0B8'), [0, 0.52, 0.1], 1));
    else if (k === 'weapon') { const s = sword(1, 0); s.position.set(0, 0.35, -0.6); g.add(s); } else if (k === 'bow') { const b = bowOf(1, 0); b.position.set(0, 0.5, 0); b.rotation.set(0, 0, 0.5); g.add(b); } else if (k === 'lamp') g.add(cyl(0.05, 0.22, 0.16, '#9FE8BE', [0, 0.72, 0], 6), ball(0.17, hot('#FFE7A8'), [0, 0.5, 0], 1), cyl(0.22, 0.18, 0.1, '#9FE8BE', [0, 0.28, 0], 6)); else if (k === 'armor') g.add(box(0.6, 0.6, 0.3, '#A9B4C6', [0, 0.4, 0], 0.08), box(0.9, 0.2, 0.32, '#7C879B', [0, 0.62, 0], 0.06)); else if (k === 'helm') g.add(ball(0.3, '#A9B4C6', [0, 0.34, 0], 1), box(0.4, 0.08, 0.1, K2, [0, 0.34, 0.26])); else g.add(torus(0.22, 0.05, '#D6B25E', [0, 0.36, 0]), ball(0.13, hot('#FF8A2A'), [0, 0.36, 0], 1));
    b = bake(g); lootGeo.set(k, b);
  }
  const out = group(); if (b.solid) out.add(new THREE.Mesh(b.solid, lit)); if (b.glow) out.add(new THREE.Mesh(b.glow, glow));
  return out;
}
