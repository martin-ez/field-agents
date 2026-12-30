import * as THREE from 'three';
import { center, COLS, isDoor, type Point, roomAtTile, ROOM_IDS, ROOMS, type RoomId, ROWS, TILE } from '../shared/world';

const WALL = 1.1;
const FOV = 14;
const VIEW = 19;

export class Stage {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(FOV, 1, 20, 160);
  readonly renderer = new THREE.WebGLRenderer({ antialias: true });
  private floors = {} as Record<RoomId, THREE.MeshStandardMaterial>;
  private sun = new THREE.DirectionalLight(0xfff0dc, 2.6);
  private focus = new THREE.Vector3(16, 0, 11);
  private angle = Math.PI / 4;
  private turn = 0;
  private rings: { mesh: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>; age: number; reach: number }[] = [];

  constructor(host: HTMLElement) {
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    host.append(this.renderer.domElement);
    this.scene.background = new THREE.Color(0x1d1a2b);
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8877aa, 1.7), this.sun, this.sun.target);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.normalBias = 0.04;
    Object.assign(this.sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 70 });
    this.build();
    addEventListener('resize', () => this.resize());
    this.resize();
  }

  private build() {
    for (const id of ROOM_IDS) this.floors[id] = new THREE.MeshStandardMaterial({ color: ROOMS[id].color, roughness: 1 });
    const wall = new THREE.MeshStandardMaterial({ color: 0xf7efe4, roughness: 1, flatShading: true });
    const addWall = (x: number, z: number, w: number, d: number) => {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, WALL, d), wall);
      m.position.set(x, WALL / 2, z);
      m.castShadow = m.receiveShadow = true;
      this.scene.add(m);
    };
    for (let r = -1; r < ROWS; r++)
      for (let c = -1; c < COLS; c++) {
        const room = roomAtTile(c, r);
        const { x, z } = center(c, r);
        if (room) {
          const tile = new THREE.Mesh(new THREE.BoxGeometry(TILE, 0.5, TILE), this.floors[room]);
          tile.position.set(x, -0.25, z);
          tile.receiveShadow = true;
          this.scene.add(tile);
        }
        if (room !== roomAtTile(c + 1, r) && !isDoor(c, r, c + 1, r)) addWall(x + TILE / 2, z, 0.18, TILE + 0.18);
        if (room !== roomAtTile(c, r + 1) && !isDoor(c, r, c, r + 1)) addWall(x, z + TILE / 2, TILE + 0.18, 0.18);
      }
  }

  private resize() {
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
  }

  rotate(steps: number) {
    this.turn += (steps * Math.PI) / 2;
  }

  get heading() {
    return this.angle;
  }

  light(room: RoomId) {
    for (const id of ROOM_IDS) this.floors[id].color.setHex(ROOMS[id].color).multiplyScalar(id === room ? 1 : 0.28);
  }

  ring(at: Point, color: number, reach: number) {
    const mesh = new THREE.Mesh(new THREE.RingGeometry(0.94, 1, 48), new THREE.MeshBasicMaterial({ color, transparent: true }));
    mesh.rotation.x = -Math.PI / 2;
    mesh.position.set(at.x, 0.06, at.z);
    this.scene.add(mesh);
    this.rings.push({ mesh, age: 0, reach });
  }

  project(p: THREE.Vector3) {
    const v = p.clone().project(this.camera);
    return { x: ((v.x + 1) / 2) * innerWidth, y: ((1 - v.y) / 2) * innerHeight };
  }

  render(dt: number, target: Point) {
    const step = this.turn * Math.min(1, dt * 9);
    this.turn -= step;
    this.angle += step;
    this.focus.lerp(new THREE.Vector3(target.x, 0.8, target.z), Math.min(1, dt * 5));
    const distance = VIEW / 2 / Math.tan((FOV * Math.PI) / 360) / Math.min(1, this.camera.aspect);
    const tilt = 0.66;
    this.camera.position.set(
      this.focus.x + Math.sin(this.angle) * Math.cos(tilt) * distance, this.focus.y + Math.sin(tilt) * distance,
      this.focus.z + Math.cos(this.angle) * Math.cos(tilt) * distance);
    this.camera.lookAt(this.focus);
    this.sun.target.position.copy(this.focus);
    this.sun.position.copy(this.focus).add(new THREE.Vector3(-12, 26, 8));
    this.rings = this.rings.filter((r) => {
      r.age += dt;
      const k = r.age / 1.3;
      r.mesh.scale.setScalar(0.5 + r.reach * (1 - (1 - Math.min(1, k)) ** 3));
      r.mesh.material.opacity = Math.max(0, 1 - k);
      if (k >= 1) this.scene.remove(r.mesh);
      return k < 1;
    });
    this.renderer.render(this.scene, this.camera);
  }
}
