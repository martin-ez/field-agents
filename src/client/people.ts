import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Look } from '../shared/world';

const CLOTHES: Record<string, number> = { red: 0xd9353f, blue: 0x2f6fd6, green: 0x2f9e62, white: 0xfaf7f0 };
const SKIN = [0xf2c9a5, 0xd9a074, 0xa86f45, 0x6f452b];
const DARK = 0x2a2733;

type At = { x?: number; y?: number; z?: number; rx?: number; ry?: number; rz?: number };

function part(geometry: THREE.BufferGeometry, color: number, { x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0 }: At = {}) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  g.deleteAttribute('uv');
  g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new THREE.Vector3(1, 1, 1)));
  const c = new THREE.Color(color);
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(Array.from({ length: g.attributes.position.count }, () => [c.r, c.g, c.b]).flat()), 3));
  return g;
}
const box = (w: number, h: number, d: number) => new THREE.BoxGeometry(w, h, d);
const tube = (top: number, bottom: number, h: number, sides = 7) => new THREE.CylinderGeometry(top, bottom, h, sides);
const cone = (r: number, h: number, sides = 5) => new THREE.ConeGeometry(r, h, sides);

function clothes(cut: string, color: number) {
  const shade = new THREE.Color(color).multiplyScalar(0.72).getHex();
  const legs = [part(box(0.15, 0.6, 0.18), DARK, { x: -0.1, y: 0.3 }), part(box(0.15, 0.6, 0.18), DARK, { x: 0.1, y: 0.3 })];
  const arms = [part(box(0.12, 0.55, 0.14), shade, { x: -0.3, y: 0.92, rz: -0.15 }), part(box(0.12, 0.55, 0.14), shade, { x: 0.3, y: 0.92, rz: 0.15 })];
  if (cut === 'gown') return [part(tube(0.14, 0.5, 0.85, 9), color, { y: 0.43 }), part(tube(0.2, 0.14, 0.4), color, { y: 1.03 }), ...arms];
  if (cut === 'cape') return [...legs, part(tube(0.2, 0.2, 0.65), DARK, { y: 0.9 }), part(tube(0.2, 0.52, 1.05, 6), color, { y: 0.72, z: -0.12 })];
  if (cut === 'tails')
    return [...legs, ...arms, part(tube(0.24, 0.19, 0.62), color, { y: 0.9 }), part(box(0.15, 0.62, 0.05), color, { x: -0.11, y: 0.42, z: -0.2, rx: 0.15 }),
      part(box(0.15, 0.62, 0.05), color, { x: 0.11, y: 0.42, z: -0.2, rx: 0.15 }), part(box(0.12, 0.4, 0.04), 0xffffff, { y: 0.98, z: 0.2 })];
  return [...legs, ...arms, part(tube(0.27, 0.25, 0.42), color, { y: 1.0 }), part(tube(0.2, 0.17, 0.2), DARK, { y: 0.7 })];
}

function mask(kind: string) {
  const y = 1.5;
  if (kind === 'fox')
    return [part(cone(0.17, 0.34, 4), 0xf07a24, { y: y - 0.02, z: 0.28, rx: Math.PI / 2 }), part(cone(0.1, 0.26, 4), 0xf07a24, { x: -0.16, y: y + 0.28, z: 0.06 }),
      part(cone(0.1, 0.26, 4), 0xf07a24, { x: 0.16, y: y + 0.28, z: 0.06 })];
  if (kind === 'owl')
    return [part(tube(0.13, 0.13, 0.08, 10), 0xffd34d, { x: -0.12, y: y + 0.05, z: 0.22, rx: Math.PI / 2 }), part(tube(0.13, 0.13, 0.08, 10), 0xffd34d, { x: 0.12, y: y + 0.05, z: 0.22, rx: Math.PI / 2 }),
      part(tube(0.05, 0.05, 0.1, 8), 0x201a18, { x: -0.12, y: y + 0.05, z: 0.24, rx: Math.PI / 2 }), part(tube(0.05, 0.05, 0.1, 8), 0x201a18, { x: 0.12, y: y + 0.05, z: 0.24, rx: Math.PI / 2 }),
      part(cone(0.06, 0.18, 4), 0x6b4a2f, { y: y - 0.08, z: 0.26, rx: Math.PI * 0.8 })];
  if (kind === 'moon') {
    const s = new THREE.Shape();
    s.absarc(0, 0, 0.36, Math.PI * 0.35, Math.PI * 1.65, false);
    s.absarc(0.17, 0, 0.33, Math.PI * 1.5, Math.PI * 0.5, true);
    return [part(new THREE.ExtrudeGeometry(s, { depth: 0.08, bevelEnabled: false, curveSegments: 8 }), 0xbfe3ff, { x: 0.02, y, z: 0.2 })];
  }
  const horn = (side: number) => [
    part(box(0.05, 0.42, 0.05), 0x7a4b26, { x: side * 0.25, y: y + 0.32, rz: -side * 0.5 }), part(box(0.045, 0.24, 0.045), 0x7a4b26, { x: side * 0.42, y: y + 0.42, rz: -side * 1.3 }),
    part(box(0.045, 0.24, 0.045), 0x7a4b26, { x: side * 0.3, y: y + 0.56, rz: side * 0.35 })];
  return [part(box(0.24, 0.3, 0.1), 0x9a6337, { y: y - 0.02, z: 0.2 }), ...horn(-1), ...horn(1)];
}

function headwear(kind: string) {
  if (kind === 'tophat') return [part(tube(0.34, 0.34, 0.05, 10), DARK, { y: 1.71 }), part(tube(0.22, 0.2, 0.42, 10), DARK, { y: 1.93 })];
  if (kind === 'feather') return [part(box(0.05, 0.75, 0.16), 0xff5fae, { y: 2.02, z: -0.14, rx: -0.35 }), part(box(0.42, 0.07, 0.42), 0xff5fae, { y: 1.7 })];
  if (kind === 'bun') return [part(new THREE.IcosahedronGeometry(0.25, 0), 0x3a2418, { y: 1.6, z: -0.08 }), part(new THREE.IcosahedronGeometry(0.17, 0), 0x3a2418, { y: 1.86, z: -0.12 })];
  return [];
}

function held(kind: string) {
  if (kind === 'cane') return [part(tube(0.025, 0.025, 1.0, 5), 0x4a2d1a, { x: 0.45, y: 0.5, z: 0.16 }), part(new THREE.IcosahedronGeometry(0.07, 0), 0xf5c542, { x: 0.45, y: 1.03, z: 0.16 })];
  if (kind === 'fan') return [part(new THREE.CylinderGeometry(0.32, 0.32, 0.03, 9, 1, false, 0, Math.PI), 0xf5c542, { x: 0.42, y: 0.92, z: 0.26, rx: Math.PI / 2, rz: Math.PI / 2 })];
  if (kind === 'rose') return [part(tube(0.02, 0.02, 0.4, 4), 0x2f7a3d, { x: 0.4, y: 1.0, z: 0.24 }), part(new THREE.IcosahedronGeometry(0.12, 0), 0xe0203f, { x: 0.4, y: 1.25, z: 0.24 })];
  return [part(tube(0.12, 0.02, 0.18, 7), 0xffe9a8, { x: 0.4, y: 1.24, z: 0.26 }), part(tube(0.015, 0.015, 0.16, 4), 0xffffff, { x: 0.4, y: 1.08, z: 0.26 })];
}

const material = new THREE.MeshStandardMaterial({ vertexColors: true, flatShading: true, roughness: 0.85 });

export function guestMesh(look: Look, seed: number) {
  const head = part(new THREE.IcosahedronGeometry(0.23, 1), SKIN[seed % SKIN.length], { y: 1.48 });
  const mesh = new THREE.Mesh(mergeGeometries([...clothes(look.cut, CLOTHES[look.colour]), head, ...mask(look.mask), ...headwear(look.head), ...held(look.item)]), material);
  mesh.castShadow = true;
  return mesh;
}

export function playerMesh() {
  const mesh = new THREE.Mesh(
    mergeGeometries([
      ...clothes('jacket', 0x34303f), part(new THREE.IcosahedronGeometry(0.23, 1), 0xd9a074, { y: 1.48 }),
      part(box(0.4, 0.13, 0.12), 0x111016, { y: 1.52, z: 0.19 }), part(tube(0.24, 0.24, 0.1, 9), 0x111016, { y: 1.68 }),
    ]),
    material,
  );
  mesh.castShadow = true;
  return mesh;
}
