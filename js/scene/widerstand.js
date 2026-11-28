// Vorwiderstand mit Farbringen – umschaltbar (100 / 220 / 330 Ω oder „ohne“ = Drahtbrücke)
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';

const FARBE = { schwarz: 0x1b1b1b, braun: 0x6d3b1a, rot: 0xd32f2f, orange: 0xef7d1a, gold: 0xd4a017 };
// Farbcode: 1. Ziffer, 2. Ziffer, Multiplikator, Toleranz
export const WIDERSTAENDE = {
  100: ['braun', 'schwarz', 'braun', 'gold'],
  220: ['rot', 'rot', 'braun', 'gold'],
  330: ['orange', 'orange', 'braun', 'gold'],
};
const RING_POS = [-5, -3, -1, 4]; // Lage der Ringe entlang des Körpers (Voxel)
const KOERPER = new THREE.Color(0xd9c08a);

/**
 * @param {THREE.Vector3} a  Loch für das linke Bein
 * @param {THREE.Vector3} b  Loch für das rechte Bein (gleiche Reihe z)
 */
export function createWiderstand(a, b) {
  const group = new THREE.Group();
  group.name = 'widerstand';
  const mid = a.clone().add(b).multiplyScalar(0.5);
  group.position.copy(mid);

  const S = 0.05;
  const half = Math.round((b.x - a.x) / 2 / S); // Beinabstand in Voxeln
  const H = 4; // Körpermitte über dem Brett (Voxel)

  // --- Widerstand ---
  const v = new VoxelBuilder(S);
  // Körper: 16 Voxel lang, 5×5 mit abgerundeten Kanten
  for (let i = -8; i <= 7; i++)
    for (let y = H - 2; y <= H + 2; y++)
      for (let z = -2; z <= 2; z++) {
        if (Math.abs(y - H) === 2 && Math.abs(z) === 2) continue;
        const end = i === -8 || i === 7;
        if (end && (Math.abs(y - H) === 2 || Math.abs(z) === 2)) continue;
        v.voxel(i, y, z, KOERPER);
      }
  // Beine: waagrecht aus dem Körper, dann senkrecht ins Brett
  v.box(-half, H, 0, -9, H, 0, 0xb9bec8);
  v.box(8, H, 0, half, H, 0, 0xb9bec8);
  v.box(-half, 0, 0, -half, H, 0, 0xb9bec8);
  v.box(half, 0, 0, half, H, 0, 0xb9bec8);
  const mesh = v.build({ jitter: 0.03 });
  mesh.position.set(-S / 2, 0, -S / 2); // Voxelmitten der Beine genau über den Löchern
  const resistorGroup = new THREE.Group();
  resistorGroup.add(mesh);

  // Welche Instanzen gehören zu welchem Ring? (aus den Positionen zurückrechnen)
  const ringInstances = RING_POS.map(() => []);
  const baseColors = [];
  const m4 = new THREE.Matrix4();
  const p = new THREE.Vector3();
  const c = new THREE.Color();
  for (let n = 0; n < mesh.count; n++) {
    mesh.getMatrixAt(n, m4);
    p.setFromMatrixPosition(m4);
    const i = Math.round(p.x / S - 0.5);
    const y = Math.round(p.y / S - 0.5);
    mesh.getColorAt(n, c);
    baseColors[n] = c.clone();
    const r = RING_POS.indexOf(i);
    if (r >= 0 && Math.abs(y - H) <= 2 && Math.abs(p.z / S) < 3) ringInstances[r].push(n);
  }

  // --- Drahtbrücke (für „ohne Widerstand“) ---
  const w = new VoxelBuilder(S);
  w.box(-half, 1, 0, half, 1, 0, 0x9fa6b2);
  w.box(-half, 0, 0, -half, 0, 0, 0x9fa6b2);
  w.box(half, 0, 0, half, 0, 0, 0x9fa6b2);
  const bridge = w.build({ jitter: 0.02 });
  bridge.position.copy(mesh.position);
  const bridgeGroup = new THREE.Group();
  bridgeGroup.add(bridge);
  bridgeGroup.visible = false;

  group.add(resistorGroup, bridgeGroup);

  function setWert(R) {
    const ohne = !WIDERSTAENDE[R];
    resistorGroup.visible = !ohne;
    bridgeGroup.visible = ohne;
    if (ohne) return;
    WIDERSTAENDE[R].forEach((name, r) => {
      for (const n of ringInstances[r]) {
        // Helligkeitsvariation (AO/Jitter) des Körpers übernehmen
        const shade = baseColors[n].r / KOERPER.r;
        mesh.setColorAt(n, c.setHex(FARBE[name]).multiplyScalar(shade));
      }
    });
    mesh.instanceColor.needsUpdate = true;
  }
  setWert(220);

  return {
    id: 'widerstand',
    group,
    pickables: [mesh, bridge],
    focus: { target: new THREE.Vector3(0, 0.2, 0), dir: new THREE.Vector3(0.4, 0.9, 1.2), zoom: 1.6 },
    setWert,
  };
}
