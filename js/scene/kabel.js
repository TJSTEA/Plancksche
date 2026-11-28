// Kabel als Voxel-Linien. Jede Leitung ist eine Liste von Wegpunkten (Weltkoordinaten);
// zwischen zwei Punkten wird achsenparallel "gelaufen" – wie ein Minecraft-Redstone-Draht.
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';

export const ROT = 0xd62828;
export const SCHWARZ = 0x26272b;

/**
 * @param {{farbe: number, punkte: THREE.Vector3[]}[]} leitungen
 */
export function createKabel(leitungen) {
  const group = new THREE.Group();
  group.name = 'kabel';
  const S = 0.06;
  const idx = (v) => Math.round(v / S - 0.5);

  const meshes = leitungen.map(({ farbe, punkte }) => {
    const b = new VoxelBuilder(S);
    let [x, y, z] = [idx(punkte[0].x), idx(punkte[0].y), idx(punkte[0].z)];
    b.voxel(x, y, z, farbe);
    for (const p of punkte.slice(1)) {
      const [tx, ty, tz] = [idx(p.x), idx(p.y), idx(p.z)];
      while (x !== tx) b.voxel((x += Math.sign(tx - x)), y, z, farbe);
      while (y !== ty) b.voxel(x, (y += Math.sign(ty - y)), z, farbe);
      while (z !== tz) b.voxel(x, y, (z += Math.sign(tz - z)), farbe);
    }
    const m = b.build({ jitter: 0.06, ao: 0 });
    group.add(m);
    return m;
  });

  return {
    id: 'kabel',
    group,
    pickables: meshes,
    focus: { target: new THREE.Vector3(-0.8, 0.3, -0.3), dir: new THREE.Vector3(0, 1.4, 1.0), zoom: 1.0 },
  };
}
