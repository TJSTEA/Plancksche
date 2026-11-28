// LED-Sortiment: vier kleine LEDs zum Auswählen. Die eingesetzte LED fehlt in der Ablage.
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';
import { buildLEDModel } from './led.js';

/**
 * @param {THREE.Vector3} position
 * @param {{key: string, name: string, hex: string}[]} farben
 */
export function createLedAuswahl(position, farben) {
  const group = new THREE.Group();
  group.name = 'ledauswahl';
  group.position.copy(position);

  const n = farben.length;
  const gap = 0.6;
  const tray = new VoxelBuilder(0.05);
  const halfW = Math.round(((n * gap) / 2) / 0.05);
  tray.box(-halfW, 0, -5, halfW - 1, 1, 4, 0x4a5578);
  tray.box(-halfW, 2, -5, halfW - 1, 2, -5, 0x3b4461); // Rückkante
  const trayMesh = tray.build();
  group.add(trayMesh);

  const slots = new Map();
  const pickables = [trayMesh];
  farben.forEach((f, idx) => {
    const slot = new THREE.Group();
    slot.position.set((idx - (n - 1) / 2) * gap, 0.1, 0);
    const { legMesh, bodyMesh } = buildLEDModel(0.03, f.hex);
    legMesh.userData.ledKey = bodyMesh.userData.ledKey = f.key;
    slot.add(legMesh, bodyMesh);
    group.add(slot);
    slots.set(f.key, slot);
    pickables.push(legMesh, bodyMesh);
  });

  return {
    id: 'ledauswahl',
    group,
    pickables,
    focus: { target: new THREE.Vector3(0, 0.35, 0), dir: new THREE.Vector3(0, 0.8, 1.3), zoom: 1.2 },
    /** Hover-Text je nach getroffenem Objekt */
    label(hit) {
      const key = hit?.object.userData.ledKey;
      const f = farben.find((x) => x.key === key);
      return f ? `${f.name} einsetzen` : null;
    },
    setActive(key) {
      for (const [k, slot] of slots) slot.visible = k !== key;
    },
  };
}
