// Steckplatine (Breadboard) mit Lochraster
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';

export const BREADBOARD = {
  S: 0.1,
  top: 0.3, // Oberkante über der Tischplatte
  // Kontaktstreifen verlaufen in z-Richtung (je 5 Löcher), getrennt durch den Mittelsteg
  frontRows: [2, 4, 6, 8, 10],
  backRows: [-3, -5, -7, -9, -11],
};

/** Weltposition eines Lochs (Spalte i, Reihe j in Voxel-Indizes) */
export function hole(i, j, origin = new THREE.Vector3()) {
  const S = BREADBOARD.S;
  return new THREE.Vector3((i + 0.5) * S, BREADBOARD.top, (j + 0.5) * S).add(origin);
}

export function createSteckbrett(position) {
  const group = new THREE.Group();
  group.name = 'steckbrett';
  group.position.copy(position);

  const { S, frontRows, backRows } = BREADBOARD;
  const b = new VoxelBuilder(S);
  // 4,4 × 0,3 × 3,2
  b.box(-22, 0, -16, 21, 1, 15, 0xe9e4d6);
  for (let i = -22; i <= 21; i++) {
    for (let j = -16; j <= 15; j++) {
      let c = 0xf1ede1;
      const inGrid = i >= -20 && i <= 19 && i % 2 === 0;
      if (inGrid && (frontRows.includes(j) || backRows.includes(j))) c = 0x3b3b3b;
      if (i >= -20 && i <= 19 && i % 2 === 0 && (j === 14 || j === -15)) c = 0x3b3b3b; // Versorgungsschienen
      if (j === 12 || j === -13) c = i % 4 === 0 ? 0xf1ede1 : j === 12 ? 0xd32f2f : 0x1e63c4; // + / − Linien
      if (j === -1 || j === 0) continue; // Mittelsteg (Rinne)
      b.voxel(i, 2, j, c);
    }
  }
  const mesh = b.build({ jitter: 0.02, ao: 0.05 });
  group.add(mesh);

  return {
    id: 'steckbrett',
    group,
    pickables: [mesh],
    focus: { target: new THREE.Vector3(0, 0.3, 0), dir: new THREE.Vector3(0.2, 1.6, 1.1), zoom: 1.05 },
  };
}
