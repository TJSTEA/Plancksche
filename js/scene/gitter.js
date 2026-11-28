// Beugungsgitter (Dia im Halter) – klein am Tischrand
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';

export function createGitter(position) {
  const group = new THREE.Group();
  group.name = 'gitter';
  group.position.copy(position);

  const v = new VoxelBuilder(0.05);
  v.box(-5, 0, -3, 4, 1, 2, 0x4b5563); // Fuß
  v.box(-1, 2, -1, 0, 9, 0, 0x9ca3af); // Stange
  // Rahmen
  v.box(-6, 10, -1, 5, 10, 0, 0x2a2d34);
  v.box(-6, 21, -1, 5, 21, 0, 0x2a2d34);
  v.box(-6, 11, -1, -6, 20, 0, 0x2a2d34);
  v.box(5, 11, -1, 5, 20, 0, 0x2a2d34);
  // Gitterfläche: schillernde Streifen andeuten
  const rainbow = [0x8e7cc3, 0x6fa8dc, 0x93c47d, 0xffd966, 0xf6b26b, 0xe06666];
  for (let x = -5; x <= 4; x++)
    for (let y = 11; y <= 20; y++) v.voxel(x, y, 0, x % 2 ? 0xcfd8e3 : rainbow[(y + x + 20) % rainbow.length]);
  const mesh = v.build({ jitter: 0.02 });
  group.add(mesh);

  return {
    id: 'gitter',
    group,
    pickables: [mesh],
    focus: { target: new THREE.Vector3(0, 0.55, 0), dir: new THREE.Vector3(0.4, 0.4, 1.3), zoom: 1.6 },
  };
}
