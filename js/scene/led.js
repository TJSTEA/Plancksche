// Die Haupt-LED – bewusst viel größer als real, damit sie der Blickfang ist.
import * as THREE from 'three';
import { VoxelBuilder } from '../voxel.js';

const R_BODY = 5.5;
const LEG = 12; // Beinlänge in Voxeln
const BODY_TOP = LEG + 2 + 8; // Kragen (2) + Zylinder (8)

/**
 * Baut das Voxel-Modell einer 5-mm-LED (auch für das LED-Sortiment genutzt).
 * Anode (langes Bein, +) liegt bei +x, Kathode (abgeflachter Kragen, −) bei −x.
 * @param {number} S Voxelgröße
 */
export function buildLEDModel(S, colorHex) {
  const legs = new VoxelBuilder(S);
  legs.box(-2, 0, 0, -2, LEG - 1, 0, 0xb9bec8); // Kathode
  legs.box(2, 0, 0, 2, LEG - 1, 0, 0xd5d9e0); // Anode
  legs.box(3, 4, 0, 3, 5, 0, 0xd5d9e0); // Knick an der Anode (längeres Bein)
  const legMesh = legs.build({ jitter: 0.02 });

  const body = new VoxelBuilder(S);
  const r = R_BODY;
  for (let x = -7; x <= 7; x++) {
    for (let z = -7; z <= 7; z++) {
      const d2 = (x + 0.5) ** 2 + (z + 0.5) ** 2;
      // Kragen mit abgeflachter Seite = Kathode (wie bei echten LEDs)
      if (d2 <= (r + 1) ** 2 && x >= -6) {
        body.voxel(x, LEG, z, 0xdddddd).voxel(x, LEG + 1, z, 0xdddddd);
      }
      if (d2 <= r * r) {
        for (let y = LEG + 2; y < BODY_TOP; y++) body.voxel(x, y, z, 0xd8d8d8);
      }
      for (let y = 0; y <= r + 1; y++) {
        if (d2 + (y + 0.5) ** 2 <= r * r) {
          const highlight = y > r - 3 && x > -1 && x < 3 && z > -1;
          body.voxel(x, BODY_TOP + y, z, highlight ? 0xffffff : 0xe6e6e6);
        }
      }
    }
  }
  const epoxyMat = new THREE.MeshLambertMaterial({ color: colorHex, emissive: 0x000000, flatShading: true });
  const bodyMesh = body.build({ material: epoxyMat, jitter: 0.03, ao: 0.07 });

  return {
    legMesh,
    bodyMesh,
    epoxyMat,
    domeCenter: new THREE.Vector3(0, (BODY_TOP + 1) * S, 0),
    height: (BODY_TOP + R_BODY + 1) * S,
  };
}

function makeGlowTexture() {
  // Bewusst kleine Canvas + NearestFilter → "verpixelter" Leuchtschein
  const n = 32;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.25, 'rgba(255,255,255,0.55)');
  grad.addColorStop(0.6, 'rgba(255,255,255,0.12)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, n, n);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createLED() {
  const group = new THREE.Group();
  group.name = 'led';
  const S = 0.1;
  const { legMesh, bodyMesh, epoxyMat, domeCenter, height } = buildLEDModel(S, 0xff3030);
  const inner = new THREE.Group(); // hüpft beim Farbwechsel (samt Outline)
  inner.add(legMesh, bodyMesh);
  group.add(inner);

  // --- Licht: PointLight + Glow-Sprite ---
  const light = new THREE.PointLight(0xff3030, 0, 7, 1.6);
  light.position.copy(domeCenter);
  inner.add(light);

  const glow = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: makeGlowTexture(),
      color: 0xff3030,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    }),
  );
  glow.scale.setScalar(3.2);
  glow.position.copy(domeCenter);
  glow.raycast = () => {};
  inner.add(glow);

  // Rauch beim Durchbrennen: ein paar graue Voxel, die aufsteigen
  const smoke = new THREE.InstancedMesh(new THREE.BoxGeometry(0.14, 0.14, 0.14), new THREE.MeshLambertMaterial({ color: 0x8a8f99, transparent: true, opacity: 0.8 }), 14);
  smoke.frustumCulled = false;
  smoke.raycast = () => {};
  smoke.visible = false;
  group.add(smoke);
  const puffs = Array.from({ length: 14 }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), age: 0 }));
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const sc = new THREE.Vector3();

  const state = { color: new THREE.Color(0xff3030), level: 0, defekt: false, t: 0, pop: 0, smokeT: 0 };
  const white = new THREE.Color(0xffffff);
  const burnt = new THREE.Color(0x3a2a22);

  function applyMaterial() {
    if (state.defekt) {
      epoxyMat.color.copy(burnt);
      epoxyMat.emissive.setRGB(0, 0, 0);
      return;
    }
    // Epoxid leicht aufgehellt; Eigenleuchten wächst mit der Helligkeit
    epoxyMat.color.copy(state.color).lerp(white, 0.25);
    epoxyMat.emissive.copy(state.color).multiplyScalar(state.level > 0 ? 0.06 + 0.6 * state.level : 0);
  }

  function setColor(hex) {
    state.color.set(hex);
    light.color.copy(state.color);
    glow.material.color.copy(state.color);
    state.pop = 1; // kleiner "Einsetz"-Hüpfer
    applyMaterial();
  }

  /** Helligkeit 0…1 (aus dem Strom berechnet) */
  function setLevel(b) {
    state.level = state.defekt ? 0 : b;
    light.intensity = 8 * state.level * state.level;
    glow.visible = state.level > 0.04;
    glow.material.opacity = Math.min(1, state.level * 1.3);
    applyMaterial();
  }

  function setDefekt(d) {
    state.defekt = d;
    if (d) {
      state.smokeT = 3;
      smoke.visible = true;
      puffs.forEach((pf, i) => {
        pf.p.copy(domeCenter).add(new THREE.Vector3((Math.random() - 0.5) * 0.6, Math.random() * 0.3, (Math.random() - 0.5) * 0.6));
        pf.v.set((Math.random() - 0.5) * 0.3, 0.6 + Math.random() * 0.6, (Math.random() - 0.5) * 0.3);
        pf.age = -i * 0.12;
      });
    }
    setLevel(d ? 0 : state.level);
  }

  function update(dt) {
    state.t += dt;
    if (state.pop > 0) {
      state.pop = Math.max(0, state.pop - dt * 3);
      inner.position.y = Math.sin(state.pop * Math.PI) * 0.12;
    }
    if (glow.visible) glow.scale.setScalar((1.6 + 2.2 * state.level) * (1 + 0.05 * Math.sin(state.t * 3)));
    if (state.smokeT > 0) {
      state.smokeT -= dt;
      puffs.forEach((pf, i) => {
        pf.age += dt;
        const alive = pf.age > 0 && state.smokeT > 0;
        if (alive) pf.p.addScaledVector(pf.v, dt);
        const s = alive ? 0.6 + pf.age * 0.9 : 0;
        smoke.setMatrixAt(i, m4.compose(pf.p, q, sc.setScalar(s)));
      });
      smoke.instanceMatrix.needsUpdate = true;
      if (state.smokeT <= 0) smoke.visible = false;
    }
  }

  setColor(0xff3030);
  state.pop = 0;
  setLevel(0);

  return {
    id: 'led',
    group,
    pickables: [legMesh, bodyMesh],
    focus: { target: new THREE.Vector3(0, height * 0.55, 0), dir: new THREE.Vector3(2.2, 1.3, 3.4) },
    setColor,
    setLevel,
    setDefekt,
    update,
  };
}
