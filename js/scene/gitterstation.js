// Station 2: Wellenlänge mit dem Beugungsgitter bestimmen (SIMULATION)
// Aufbau entlang −z: LED hinter Spalt → Gitter → Schirm mit Maßstab.
// Maßstab der Szene: 1 m = 4 Welteinheiten.
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';
import { textSprite } from '../textsprite.js';
import { beugungswinkel } from '../sim.js';
import { createGitter } from './gitter.js';

export const M = 4; // Welteinheiten pro Meter
const Y_STRAHL = 0.8; // Höhe des Lichtwegs über dem Tisch
const Z_SPALT = 2.3;
const Z_GITTER = 1.6;
const SCHIRM_HALB = 2.4; // halbe Schirmbreite (= 60 cm)
const FWHM_NM = 25; // spektrale Breite einer LED (typisch 20–30 nm) → verbreiterte Maxima

function rulerTexture() {
  const cv = document.createElement('canvas');
  cv.width = 1200; // 10 px pro cm, −60 … +60 cm
  cv.height = 70;
  const g = cv.getContext('2d');
  g.fillStyle = '#f7f1dc';
  g.fillRect(0, 0, cv.width, cv.height);
  g.fillStyle = '#1b1b1b';
  g.font = 'bold 20px monospace';
  g.textAlign = 'center';
  for (let cm = -60; cm <= 60; cm++) {
    const x = 600 + cm * 10;
    const len = cm % 10 === 0 ? 30 : cm % 5 === 0 ? 20 : 11;
    g.fillRect(x - 1, 0, 2, len);
    if (cm % 10 === 0) g.fillText(String(Math.abs(cm)), x, 56);
  }
  g.font = 'bold 16px monospace';
  g.textAlign = 'left';
  g.fillText('cm', 8, 56);
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export function createGitterStation(origin) {
  const station = new THREE.Group();
  station.position.copy(origin);
  const components = [];

  // --- Optiktisch ---
  const t = new VoxelBuilder(0.25);
  const plank = (x, y, z) => (Math.floor((z + 100) / 4) % 2 ? 0x7a6a5a : 0x6e5f50);
  t.box(-11, -2, -12, 10, -1, 11, plank);
  for (const [x, z] of [[-11, -12], [9, -12], [-11, 10], [9, 10]]) t.box(x, -16, z, x + 1, -3, z + 1, 0x4a3d31);
  const table = t.build({ jitter: 0.05 });
  station.add(table);

  // --- LED hinter Spalt ---
  const lampGroup = new THREE.Group();
  lampGroup.position.set(0, 0, Z_SPALT);
  const l = new VoxelBuilder(0.05);
  l.box(-6, 0, -4, 5, 20, 5, 0x3b4458);
  l.box(-7, 0, -5, 6, 1, 6, 0x2a3040);
  const housing = l.build();
  const slitMat = new THREE.MeshBasicMaterial({ color: 0xff3030, toneMapped: false });
  const slit = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.4, 0.02), slitMat);
  slit.position.set(0, Y_STRAHL, -0.21);
  slit.raycast = () => {};
  lampGroup.add(housing, slit);
  station.add(lampGroup);
  components.push({ id: 'spaltlampe', group: lampGroup, pickables: [housing], station: 'gitter', focus: { target: new THREE.Vector3(0, 0.5, 0), dir: new THREE.Vector3(0.6, 0.6, 1), zoom: 1.8 } });

  // --- Gitter (Modell aus gitter.js, Rahmenmitte auf Strahlhöhe) ---
  const gitter = createGitter(new THREE.Vector3(origin.x, 0, origin.z + Z_GITTER));
  gitter.group.position.y = Y_STRAHL - 0.78;
  gitter.station = 'gitter';

  // --- Schirm mit Maßstab (verschiebbar) ---
  const screenGroup = new THREE.Group();
  const s = new VoxelBuilder(0.1);
  s.box(-25, 2, -1, 24, 15, -1, 0xe8e4da);
  s.box(-26, 2, -1, -26, 16, -1, 0x55606e);
  s.box(25, 2, -1, 25, 16, -1, 0x55606e);
  s.box(-26, 16, -1, 25, 16, -1, 0x55606e);
  for (const x of [-24, 22]) s.box(x, 0, -3, x + 1, 1, 1, 0x55606e);
  s.box(-24, 1, -1, -23, 1, -1, 0x55606e);
  s.box(22, 1, -1, 23, 1, -1, 0x55606e);
  const screen = s.build({ jitter: 0.02, ao: 0.04 });
  const ruler = new THREE.Mesh(new THREE.PlaneGeometry(2 * SCHIRM_HALB, 0.28), new THREE.MeshBasicMaterial({ map: rulerTexture() }));
  ruler.position.set(0, 1.36, 0.005);
  ruler.raycast = () => {};
  screenGroup.add(screen, ruler);
  station.add(screenGroup);
  components.push({ id: 'schirm', group: screenGroup, pickables: [screen], station: 'gitter', focus: { target: new THREE.Vector3(0, 0.9, 0), dir: new THREE.Vector3(0.25, 0.35, 1), zoom: 1.05 } });

  // --- Lichtflecken (Maxima) auf dem Schirm ---
  const SAMPLES = 9;
  const ROWS = 8;
  const ORDERS = [-3, -2, -1, 0, 1, 2, 3];
  // Deckend statt additiv: additives Licht auf dem hellen Schirm würde alles weiß erscheinen lassen
  const spotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
  const spots = new THREE.InstancedMesh(new THREE.BoxGeometry(0.06, 0.06, 0.02), spotMat, ORDERS.length * SAMPLES * ROWS);
  spots.frustumCulled = false;
  spots.raycast = () => {};
  screenGroup.add(spots);

  // --- Strahlen ---
  const beamMat = new THREE.MeshBasicMaterial({ color: 0xff3030, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mkBeam = () => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 1), beamMat);
    b.raycast = () => {};
    station.add(b);
    return b;
  };
  const beamIn = mkBeam();
  const beams = ORDERS.map(mkBeam);
  function setBeam(b, from, to) {
    const len = from.distanceTo(to);
    b.visible = len > 0.01;
    b.position.copy(from).add(to).multiplyScalar(0.5);
    b.scale.set(1, 1, len);
    b.lookAt(to.clone().add(station.position));
  }

  // --- Maßpfeil „d“ vom 0. zum 1. Maximum ---
  const dBar = new THREE.Mesh(new THREE.BoxGeometry(1, 0.04, 0.02), new THREE.MeshBasicMaterial({ color: 0xffd23f }));
  dBar.raycast = () => {};
  const dLabel = textSprite('d', { height: 0.22, color: '#ffd23f' });
  screenGroup.add(dBar, dLabel);
  const lLabel = textSprite('L', { height: 0.22, color: '#ffd23f' });
  station.add(lLabel);

  const col = new THREE.Color();
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const zero = new THREE.Vector3(0, 0, 0);

  /**
   * @param {{linien: number, L: number, hex: string, lambdaNm: number}} p  L in Metern
   * @returns {{d1: number|null}}  Abstand 0. → 1. Maximum auf dem Schirm in Metern
   */
  function setParams({ linien, L, hex, lambdaNm }) {
    const zScreen = Z_GITTER - L * M;
    screenGroup.position.set(0, 0, zScreen);
    const color = new THREE.Color(hex);
    slitMat.color.copy(color);
    beamMat.color.copy(color);
    const sigma = FWHM_NM / 2.355;

    let n = 0;
    ORDERS.forEach((k, oi) => {
      const staerke = [1, 0.75, 0.4, 0.22][Math.abs(k)];
      for (let si = 0; si < SAMPLES; si++) {
        const dl = ((si / (SAMPLES - 1)) * 4 - 2) * sigma; // −2σ … +2σ
        const w = Math.exp(-(dl * dl) / (2 * sigma * sigma)) * staerke;
        const a = beugungswinkel(k, lambdaNm + dl, linien);
        const x = a == null ? null : L * M * Math.tan(a);
        for (let r = 0; r < ROWS; r++) {
          const visible = x != null && Math.abs(x) < SCHIRM_HALB - 0.05;
          // hellere (zentrale) Wellenlängen liegen vorne, damit die Mitte des Maximums sichtbar bleibt
          m4.compose(new THREE.Vector3(visible ? x : 0, Y_STRAHL - 0.21 + r * 0.06, 0.012 + w * 0.01), q, visible ? one : zero);
          spots.setMatrixAt(n, m4);
          spots.setColorAt(n, col.copy(color).multiplyScalar(0.35 + 0.65 * w));
          n++;
        }
      }
      // Strahl zur Mitte des Maximums
      const a = beugungswinkel(k, lambdaNm, linien);
      const x = a == null ? null : L * M * Math.tan(a);
      const sichtbar = x != null && Math.abs(x) < SCHIRM_HALB - 0.05;
      beams[oi].visible = sichtbar;
      if (sichtbar) setBeam(beams[oi], new THREE.Vector3(0, Y_STRAHL, Z_GITTER), new THREE.Vector3(x, Y_STRAHL, zScreen + 0.01));
    });
    spots.instanceMatrix.needsUpdate = true;
    spots.instanceColor.needsUpdate = true;
    setBeam(beamIn, new THREE.Vector3(0, Y_STRAHL, Z_SPALT - 0.22), new THREE.Vector3(0, Y_STRAHL, Z_GITTER));

    const a1 = beugungswinkel(1, lambdaNm, linien);
    const d1 = a1 == null ? null : L * Math.tan(a1);
    dBar.visible = dLabel.visible = d1 != null && d1 * M < SCHIRM_HALB;
    if (dBar.visible) {
      dBar.scale.x = d1 * M;
      dBar.position.set((d1 * M) / 2, Y_STRAHL - 0.36, 0.02);
      dLabel.position.set((d1 * M) / 2, Y_STRAHL - 0.52, 0.03);
    }
    lLabel.position.set(-0.35, Y_STRAHL + 0.35, (Z_GITTER + zScreen) / 2);
    return { d1 };
  }

  return {
    group: station,
    components: [...components, gitter],
    setParams,
    /** Kameraansicht der Station (Weltkoordinaten) */
    view: { target: origin.clone().add(new THREE.Vector3(0, 0.6, 0.2)), dir: new THREE.Vector3(0.45, 0.75, 1), halfW: 3.2, halfH: 2.4 },
  };
}
