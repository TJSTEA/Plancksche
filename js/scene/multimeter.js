// Multimeter – wird zweimal verwendet: als Amperemeter und als Voltmeter
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';
import { createDisplay } from '../display.js';

/**
 * @param {object} o
 * @param {'amperemeter'|'voltmeter'} o.id
 * @param {THREE.Vector3} o.position
 * @param {string} o.unit  Einheit im Display
 */
export function createMultimeter({ id, position, unit }) {
  const group = new THREE.Group();
  group.name = id;
  group.position.copy(position);

  const S = 0.1;
  const b = new VoxelBuilder(S);
  // Gummirahmen (gelb) und dunkle Front: 1,0 × 1,6 × 0,4
  b.box(-5, 0, -2, 4, 15, 1, 0xf2b705);
  b.box(-4, 1, 1, 3, 14, 1, 0x2a2d34);
  // Drehschalter
  for (let x = -3; x <= 2; x++)
    for (let y = 5; y <= 10; y++) {
      const d = (x + 0.5) ** 2 + (y - 7.5) ** 2;
      if (d <= 9) b.voxel(x, y, 2, d <= 3 ? 0x444a55 : 0x1b1d22);
    }
  // Zeiger des Drehschalters: nach links (A) oder rechts (V)
  if (id === 'amperemeter') b.box(-3, 8, 3, -1, 8, 3, 0xf3f1ea);
  else b.box(0, 8, 3, 2, 8, 3, 0xf3f1ea);
  // Stellungsmarken am Schalter: rot = gewählt
  b.voxel(-4, 8, 2, id === 'amperemeter' ? 0xe53935 : 0x777777);
  b.voxel(3, 8, 2, id === 'voltmeter' ? 0xe53935 : 0x777777);
  const bodyMesh = b.build();

  // Buchsen unten: COM (schwarz) links, Messeingang (rot) rechts
  const t = new VoxelBuilder(0.05);
  t.box(0, 0, 0, 2, 2, 1, 0x111111);
  t.box(8, 0, 0, 10, 2, 1, 0xc62828);
  const jacks = t.build({ jitter: 0.02 });
  jacks.position.set(-0.28, 0.15, 0.2);

  const display = createDisplay({ width: 0.72, height: 0.3, digits: 4, unit, unitChars: 2 });
  display.mesh.position.set(-0.05, 1.2, 0.201);
  display.set('--.--');

  group.add(bodyMesh, jacks, display.mesh);

  const toWorld = (x, y, z) => new THREE.Vector3(x, y, z).add(position);

  return {
    id,
    group,
    pickables: [bodyMesh, jacks],
    // schräg von oben, damit Smartphone/LED nicht im Blick stehen
    focus: { target: new THREE.Vector3(0, 0.85, 0), dir: new THREE.Vector3(id === 'voltmeter' ? -0.25 : 0.25, 0.75, 1.2), zoom: 1.35 },
    terminals: {
      com: toWorld(-0.205, 0.225, 0.3),
      input: toWorld(0.195, 0.225, 0.3),
    },
    setValue(text, u) {
      display.set(text, u);
    },
  };
}
