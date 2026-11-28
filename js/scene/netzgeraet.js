// Regelbares Netzgerät mit Drehregler, Display und Buchsen
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';
import { createDisplay } from '../display.js';

export function createNetzgeraet(position) {
  const group = new THREE.Group();
  group.name = 'netzgeraet';
  group.position.copy(position);

  const S = 0.1;
  const b = new VoxelBuilder(S);
  // Gehäuse: 2,2 × 1,3 × 1,4
  b.box(-11, 0, -7, 10, 12, 5, 0x3b4458);
  b.box(-11, 0, 6, 10, 12, 6, 0x56627c); // Frontplatte
  b.box(-11, 12, -7, 10, 12, 6, 0x333b4d); // Deckel
  // Lüftungsschlitze oben
  for (let x = -8; x <= 7; x += 3) b.box(x, 12, -5, x, 12, 2, 0x1c212c);
  // Füße
  for (const [x, z] of [[-10, -6], [9, -6], [-10, 5], [9, 5]]) b.voxel(x, -1, z, 0x1a1a1a);
  // Displayrahmen
  b.box(-10, 6, 7, -1, 10, 7, 0x222733);
  const caseMesh = b.build();
  caseMesh.position.y = S; // Füße stehen auf dem Tisch

  // Display
  const display = createDisplay({ width: 0.8, height: 0.32, digits: 4, unit: 'V' });
  display.mesh.position.set(-0.55, 0.95, 0.81);
  display.set('0.00');

  // Drehregler (dreht sich mit der Spannung)
  const knobPivot = new THREE.Group();
  knobPivot.position.set(0.55, 0.9, 0.78);
  const k = new VoxelBuilder(0.07);
  for (let x = -3; x <= 2; x++)
    for (let y = -3; y <= 2; y++) {
      const d = (x + 0.5) ** 2 + (y + 0.5) ** 2;
      if (d <= 9) for (let z = 0; z <= 1; z++) k.voxel(x, y, z, d <= 4 ? 0x2b2b2b : 0x1b1b1b);
    }
  k.box(0, 1, 2, 0, 2, 2, 0xf3f1ea); // Zeiger
  k.box(-1, 1, 2, -1, 2, 2, 0xf3f1ea);
  const knob = k.build({ jitter: 0.02 });
  knobPivot.add(knob);

  // Buchsen: − (schwarz) links, + (rot) rechts
  const t = new VoxelBuilder(0.05);
  t.box(0, 0, 0, 2, 2, 2, 0x1a1a1a);
  t.box(10, 0, 0, 12, 2, 2, 0xc62828);
  const jacks = t.build({ jitter: 0.02 });
  jacks.position.set(0.1, 0.22, 0.7);

  group.add(caseMesh, display.mesh, knobPivot, jacks);

  const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).add(position);

  return {
    id: 'netzgeraet',
    group,
    pickables: [caseMesh, knob, jacks],
    focus: { target: new THREE.Vector3(0, 0.7, 0.3), dir: new THREE.Vector3(0.6, 0.55, 1.4) },
    terminals: {
      minus: toWorld(0.175, 0.295, 0.85),
      plus: toWorld(0.675, 0.295, 0.85),
    },
    setVoltage(u) {
      display.set(u == null ? '--.--' : u.toFixed(2));
      // 0 V → Anschlag links, 5 V → Anschlag rechts
      knobPivot.rotation.z = 0.75 * Math.PI - ((u ?? 0) / 5) * 1.5 * Math.PI;
    },
  };
}
