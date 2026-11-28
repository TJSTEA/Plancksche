// Smartphone auf einem Ständer, Bildschirm zeigt die phyphox-Lichtsensor-Ansicht
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';

/** phyphox-Ansicht „Licht“ – zeigt die (simulierte) Beleuchtungsstärke und ihren Verlauf */
function makeScreen() {
  const W = 72, H = 144;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;
  const verlauf = [];

  function draw(lux) {
    g.fillStyle = '#202020';
    g.fillRect(0, 0, W, H);
    g.fillStyle = '#ff7e22';
    g.fillRect(0, 0, W, 16);
    g.fillStyle = '#fff';
    g.font = 'bold 9px monospace';
    g.textBaseline = 'middle';
    g.fillText('phyphox', 4, 8);
    g.fillStyle = '#e0e0e0';
    g.font = '8px monospace';
    g.fillText('Licht', 4, 26);
    g.fillStyle = '#8a8a8a';
    g.fillText('Simulation', 4, 34);
    // Verlauf (logarithmisch, damit kleine und große Werte sichtbar sind)
    g.strokeStyle = '#666';
    g.strokeRect(4.5, 40.5, W - 9, 56);
    g.fillStyle = '#ff7e22';
    verlauf.forEach((v, i) => {
      const y = Math.min(52, Math.max(0, (Math.log10(Math.max(v, 0.1)) + 1) * 13));
      g.fillRect(6 + i, 94 - Math.round(y), 1, 2);
    });
    g.fillStyle = '#e0e0e0';
    g.fillText('Beleuchtungs-', 4, 108);
    g.fillText('stärke', 4, 118);
    g.font = 'bold 10px monospace';
    g.fillText(lux == null ? '– lx' : `${lux < 10 ? lux.toFixed(1) : Math.round(lux)} lx`, 4, 132);
    tex.needsUpdate = true;
  }
  draw(null);
  return {
    tex,
    setLux(lux) {
      verlauf.push(lux);
      if (verlauf.length > W - 12) verlauf.shift();
      draw(lux);
    },
  };
}

export function createSmartphone(position, rotationY) {
  const group = new THREE.Group();
  group.name = 'smartphone';
  group.position.copy(position);
  group.rotation.y = rotationY;

  // Ständer
  const st = new VoxelBuilder(0.05);
  st.box(-6, 0, -5, 5, 1, 4, 0x6b7280);
  st.box(-6, 2, -5, 5, 9, -4, 0x6b7280); // Rückenstütze
  st.box(-6, 2, 3, 5, 3, 4, 0x6b7280); // vordere Kante
  const stand = st.build();

  // Telefon (leicht nach hinten gekippt)
  const tilt = new THREE.Group();
  tilt.position.set(0, 0.1, 0.1);
  tilt.rotation.x = -0.28;
  const p = new VoxelBuilder(0.05);
  p.box(-8, 0, 0, 7, 31, 1, 0x17181c);
  p.voxel(-5, 29, 2, 0x3a3f4a); // Lichtsensor neben der Frontkamera
  p.voxel(-3, 29, 2, 0x0d0d0d);
  const phone = p.build();
  const display = makeScreen();
  const screen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.66, 1.32),
    new THREE.MeshBasicMaterial({ map: display.tex, toneMapped: false }),
  );
  screen.position.set(0, 0.8, 0.101);
  screen.raycast = () => {};
  tilt.add(phone, screen);

  group.add(stand, tilt);

  return {
    id: 'smartphone',
    group,
    pickables: [stand, phone],
    focus: { target: new THREE.Vector3(0, 0.8, 0), dir: new THREE.Vector3(0.1, 0.35, 1.2) },
    setLux: display.setLux,
  };
}
