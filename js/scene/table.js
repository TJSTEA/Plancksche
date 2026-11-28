// Labortisch + Fußboden (nur Kulisse, nicht anklickbar)
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';

export const TABLE = { minX: -6, maxX: 6, minZ: -3, maxZ: 3, top: 0, floor: -4 };

export function createTable() {
  const group = new THREE.Group();
  group.name = 'table';

  const S = 0.25;
  const t = new VoxelBuilder(S);
  const plank = (x, y, z) => (Math.floor((z + 100) / 4) % 2 ? 0x9a6a3c : 0x8a5d33);
  // Tischplatte: x -24..23, z -12..11 → 12 × 6 Einheiten, Oberkante bei y = 0
  t.box(-24, -2, -12, 23, -1, 11, plank);
  // Zarge (dunkler Rahmen unter der Platte)
  for (const z of [-11, 10]) t.box(-22, -3, z, 21, -3, z, 0x5e3d20);
  for (const x of [-23, 22]) t.box(x, -3, -11, x, -3, 10, 0x5e3d20);
  // Beine bis zum Boden (y = -4 → Voxel -16)
  for (const [x, z] of [[-23, -11], [21, -11], [-23, 9], [21, 9]]) {
    t.box(x, -16, z, x + 1, -3, z + 1, 0x6b4526);
  }
  group.add(t.build({ jitter: 0.05 }));

  // Boden: großes Schachbrett im Pixel-Look (eine Plane mit winziger Textur)
  const cv = document.createElement('canvas');
  cv.width = cv.height = 2;
  const g = cv.getContext('2d');
  g.fillStyle = '#3a4063';
  g.fillRect(0, 0, 2, 2);
  g.fillStyle = '#343a5b';
  g.fillRect(0, 0, 1, 1);
  g.fillRect(1, 1, 1, 1);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(30, 30);
  tex.colorSpace = THREE.SRGBColorSpace;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 60), new THREE.MeshLambertMaterial({ map: tex }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = TABLE.floor;
  floor.receiveShadow = true;
  group.add(floor);

  return { group };
}
