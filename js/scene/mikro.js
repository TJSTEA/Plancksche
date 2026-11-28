// Mikro-Ebene: Blick in die LED.
//  - Ansicht "pn": p-Gebiet | Raumladungszone | n-Gebiet mit Elektronen, Löchern, Rekombination, Photonen
//  - Ansicht "band": Bändermodell mit Valenzband, Leitungsband und Bandlücke
// Alles ist ein anschauliches Modell (keine Simulation) – die Zusammenhänge stimmen qualitativ.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { VoxelBuilder } from '../voxel.js';
import { textSprite } from '../textsprite.js';

const P_COLOR = new THREE.Color(0xc4566e);
const N_COLOR = new THREE.Color(0x3d6fd1);
const ZONE_COLOR = new THREE.Color(0x5b5578);
const ELECTRON_COLOR = 0x49c6ff;
const HOLE_COLOR = 0xff9db0;

const X_MAX = 5.8; // Kristall reicht von −6 bis +6
const Z_MAX = 1.7;
const Y_PART = 0.35; // Höhe der Teilchen über der Platte
const W0 = 1.7; // halbe Breite der Raumladungszone ohne Spannung
const EV_TO_UNITS = 1.6; // Höhe der Bandlücke in Welteinheiten pro eV

const rand = (a, b) => a + Math.random() * (b - a);
const clamp = THREE.MathUtils.clamp;

/** Rekombinationen pro Sekunde: unterhalb U_s praktisch null, darüber etwa exponentiell (Diodenkennlinie) */
export function rekombinationsrate(U, Us) {
  if (U < Us - 0.25) return 0;
  return Math.min(14, 0.3 * Math.exp((U - Us) / 0.15));
}

/** Halbe Breite der Raumladungszone: schrumpft mit wachsender Durchlassspannung */
function zonenBreite(U, Us) {
  return W0 * Math.sqrt(Math.max(0.05, 1 - U / (Us + 0.25)));
}

// ---------- kleine Helfer ----------
function glowTexture() {
  const n = 32;
  const cv = document.createElement('canvas');
  cv.width = cv.height = n;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, n, n);
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = tex.minFilter = THREE.NearestFilter;
  return tex;
}

/** Hohlwürfel (nur die 12 Kanten) für Löcher */
function hollowCube(size, t) {
  const parts = [];
  const h = size / 2 - t / 2;
  for (const a of [-h, h])
    for (const b of [-h, h]) {
      parts.push(new THREE.BoxGeometry(size, t, t).translate(0, a, b));
      parts.push(new THREE.BoxGeometry(t, size, t).translate(a, 0, b));
      parts.push(new THREE.BoxGeometry(t, t, size).translate(a, b, 0));
    }
  return mergeGeometries(parts);
}

function particleMesh(geometry, color, count, emissive = 0.35) {
  const mat = new THREE.MeshLambertMaterial({ color, emissive: new THREE.Color(color).multiplyScalar(emissive) });
  const mesh = new THREE.InstancedMesh(geometry, mat, count);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.frustumCulled = false; // Teilchen bewegen sich – nie wegclippen
  mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 30); // Raycast immer zulassen
  mesh.userData.voxelSize = 0.3;
  return mesh;
}

const M = new THREE.Matrix4();
const Q = new THREE.Quaternion();
const V = new THREE.Vector3();
const SC = new THREE.Vector3();
const POS = new THREE.Vector3();
function place(mesh, i, x, y, z, s = 1) {
  mesh.setMatrixAt(i, M.compose(POS.set(x, y, z), Q, SC.setScalar(s)));
}

export function createMikro() {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x10142a);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a2440, 1.5));
  const sun = new THREE.DirectionalLight(0xffffff, 1.3);
  sun.position.set(-4, 10, 8);
  scene.add(sun);
  const glowLight = new THREE.PointLight(0xff3030, 0, 12, 1.5);
  glowLight.position.set(0, 1.6, 1.2);
  scene.add(glowLight);

  const state = {
    U: 0,
    Us: 2.0,
    color: new THREE.Color(0xff3030),
    lambdaNm: 630,
    gapH: 1.97 * EV_TO_UNITS,
    gapTarget: 1.97 * EV_TO_UNITS,
    mode: 'pn',
    w: W0,
    acc: 0,
    activity: 0,
    t: 0,
    highlight: new Set(),
  };

  const pn = new THREE.Group();
  const band = new THREE.Group();
  band.visible = false;
  scene.add(pn, band);

  // =====================================================================
  //  Ansicht pn-Übergang
  // =====================================================================
  const SLAB_S = 0.25;
  const slabCells = [];
  for (let i = -24; i < 24; i++)
    for (let k = -8; k < 8; k++)
      for (let j = -2; j < 0; j++) slabCells.push({ x: (i + 0.5) * SLAB_S, y: (j + 0.5) * SLAB_S, z: (k + 0.5) * SLAB_S, top: j === -1, i, k });
  const slab = new THREE.InstancedMesh(new THREE.BoxGeometry(SLAB_S, SLAB_S, SLAB_S), new THREE.MeshLambertMaterial(), slabCells.length);
  slabCells.forEach((c, n) => place(slab, n, c.x, c.y, c.z));
  pn.add(slab);
  const slabCol = new THREE.Color();

  function colorizeSlab() {
    const hp = state.highlight.has('pgebiet');
    const hn = state.highlight.has('ngebiet');
    const hz = state.highlight.has('raumladungszone');
    slabCells.forEach((c, n) => {
      const inZone = Math.abs(c.x) < state.w;
      const base = inZone ? ZONE_COLOR : c.x < 0 ? P_COLOR : N_COLOR;
      const lit = inZone ? hz : c.x < 0 ? hp : hn;
      // Gitter-Muster (Kristall) + dunklere Unterseite
      const checker = (c.i + c.k) % 2 === 0 ? 1 : 0.9;
      slabCol.copy(base).multiplyScalar(checker * (c.top ? 1 : 0.7) * (lit ? 1.45 : 1));
      slab.setColorAt(n, slabCol);
    });
    slab.instanceColor.needsUpdate = true;
  }

  // Kontakte an den Enden: links + (Anode, p-Seite), rechts − (Kathode, n-Seite)
  const contacts = new VoxelBuilder(0.25);
  contacts.box(-26, -2, -8, -25, 1, 7, 0xb33a3a);
  contacts.box(24, -2, -8, 25, 1, 7, 0x2b2d33);
  pn.add(contacts.build({ jitter: 0.03 }));

  // Ortsfeste Ionen in der Raumladungszone: Akzeptoren (−) im p-Teil, Donatoren (+) im n-Teil
  const ions = [];
  const ionTex = (sign) => {
    const cv = document.createElement('canvas');
    cv.width = cv.height = 16;
    const g = cv.getContext('2d');
    g.fillStyle = sign === '+' ? '#9fd0ff' : '#ffc0cc';
    g.fillRect(3, 7, 10, 2);
    if (sign === '+') g.fillRect(7, 3, 2, 10);
    const t = new THREE.CanvasTexture(cv);
    t.magFilter = t.minFilter = THREE.NearestFilter;
    return t;
  };
  const minusMat = new THREE.SpriteMaterial({ map: ionTex('−'), depthWrite: false });
  const plusMat = new THREE.SpriteMaterial({ map: ionTex('+'), depthWrite: false });
  for (const x of [0.25, 0.65, 1.05, 1.45])
    for (const z of [-1.4, -0.7, 0, 0.7, 1.4])
      for (const sgn of [-1, 1]) {
        const s = new THREE.Sprite(sgn < 0 ? minusMat : plusMat);
        s.position.set(sgn * x, 0.12, z);
        s.scale.setScalar(0.32);
        s.raycast = () => {};
        pn.add(s);
        ions.push(s);
      }

  // Klickflächen für die Gebiete (unsichtbar, passen sich der Zonenbreite an)
  const proxyMat = new THREE.MeshBasicMaterial({ visible: false });
  const mkProxy = () => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1), proxyMat);
    pn.add(m);
    return m;
  };
  const pBox = mkProxy();
  const nBox = mkProxy();
  const zBox = mkProxy();
  function updateProxies() {
    const w = state.w;
    const len = 6 - w;
    pBox.scale.set(len, 0.6, 4);
    pBox.position.set(-(w + len / 2), -0.2, 0);
    nBox.scale.set(len, 0.6, 4);
    nBox.position.set(w + len / 2, -0.2, 0);
    zBox.scale.set(2 * w, 0.6, 4);
    zBox.position.set(0, -0.2, 0);
  }

  // Beschriftungen
  const lblP = textSprite('p-Gebiet (Löcher)', { color: '#ffc0cc' });
  lblP.position.set(-3.6, 1.5, -1.9);
  const lblN = textSprite('n-Gebiet (Elektronen)', { color: '#9fd0ff' });
  lblN.position.set(3.6, 1.5, -1.9);
  const lblZ = textSprite('Raumladungszone', { color: '#e0dcff' });
  lblZ.position.set(0, 2.3, -1.9);
  const lblPlus = textSprite('+ Anode', { height: 0.38, color: '#ff8a80' });
  lblPlus.position.set(-6.25, 1.35, 0);
  const lblMinus = textSprite('− Kathode', { height: 0.38, color: '#cfd8dc' });
  lblMinus.position.set(6.25, 1.35, 0);
  pn.add(lblP, lblN, lblZ, lblPlus, lblMinus);

  // Teilchen
  const NE = 34;
  const electronGeo = new THREE.BoxGeometry(0.28, 0.28, 0.28);
  const holeGeo = hollowCube(0.34, 0.07);
  const electrons = particleMesh(electronGeo, ELECTRON_COLOR, NE, 0.45);
  const holes = particleMesh(holeGeo, HOLE_COLOR, NE, 0.35);
  pn.add(electrons, holes);

  const mkParticle = (sign) => ({
    sign, // +1 = Elektron (von rechts), −1 = Loch (von links)
    x: sign * rand(2, X_MAX),
    z: rand(-Z_MAX, Z_MAX),
    vx: 0,
    vz: 0,
    mode: 'frei', // frei | wandert | weg
    tx: 0,
    tz: 0,
    wait: 0,
    ph: Math.random() * 6,
  });
  const eList = Array.from({ length: NE }, () => mkParticle(1));
  const hList = Array.from({ length: NE }, () => mkParticle(-1));

  function stepFree(p, dt, drive) {
    // Zittern (Wärmebewegung) + Drift zur Grenze, stärker bei höherer Spannung
    p.vx += (rand(-1, 1) * 2.2 - p.sign * drive * 1.2) * dt;
    p.vz += rand(-1, 1) * 2.2 * dt;
    p.vx *= 0.96;
    p.vz *= 0.96;
    p.x += p.vx * dt;
    p.z += p.vz * dt;
    // Die Raumladungszone ist eine Sperre für freie Teilchen
    const inner = state.w + 0.2;
    if (p.sign > 0 && p.x < inner) (p.x = inner), (p.vx = Math.abs(p.vx));
    if (p.sign < 0 && p.x > -inner) (p.x = -inner), (p.vx = -Math.abs(p.vx));
    if (Math.abs(p.x) > X_MAX) (p.x = p.sign * X_MAX), (p.vx = -p.vx);
    if (Math.abs(p.z) > Z_MAX) (p.z = Math.sign(p.z) * Z_MAX), (p.vz = -p.vz);
  }

  function nearest(list) {
    let best = null;
    for (const p of list) if (p.mode === 'frei' && (!best || Math.abs(p.x) < Math.abs(best.x))) best = p;
    return best;
  }

  const pairs = [];
  function startRecombination() {
    const e = nearest(eList);
    const h = nearest(hList);
    if (!e || !h) return;
    const mx = rand(-0.6, 0.6) * state.w;
    const mz = (e.z + h.z) / 2;
    for (const p of [e, h]) Object.assign(p, { mode: 'wandert', tx: mx, tz: mz });
    pairs.push({ e, h, x: mx, z: mz });
  }

  function updatePn(dt) {
    const drive = clamp(state.U / state.Us, 0, 1.5);
    for (const list of [eList, hList])
      for (const p of list) {
        if (p.mode === 'frei') stepFree(p, dt, drive);
        else if (p.mode === 'wandert') {
          const dx = p.tx - p.x;
          const dz = p.tz - p.z;
          const d = Math.hypot(dx, dz);
          const step = Math.min(d, 3.2 * dt);
          if (d > 1e-4) (p.x += (dx / d) * step), (p.z += (dz / d) * step);
        } else if (p.mode === 'weg') {
          p.wait -= dt;
          if (p.wait <= 0) {
            // Nachschub vom Kontakt (das Netzgerät hält den Strom aufrecht)
            Object.assign(p, { mode: 'frei', x: p.sign * X_MAX, z: rand(-Z_MAX, Z_MAX), vx: 0, vz: 0 });
          }
        }
      }
    for (let i = pairs.length - 1; i >= 0; i--) {
      const { e, h, x, z } = pairs[i];
      if (Math.hypot(e.x - x, e.z - z) < 0.05 && Math.hypot(h.x - x, h.z - z) < 0.05) {
        pairs.splice(i, 1);
        e.mode = h.mode = 'weg';
        e.wait = rand(0.4, 1.2);
        h.wait = rand(0.4, 1.2);
        emitPhoton(V.set(x, Y_PART, z), new THREE.Vector3(rand(-0.4, 0.4), 1, rand(-0.2, 0.35)));
        flash(x, Y_PART, z);
      }
    }
    eList.forEach((p, i) => {
      const bob = Math.sin(state.t * 5 + p.ph) * 0.04;
      place(electrons, i, p.x, Y_PART + bob, p.z, p.mode === 'weg' ? 0 : 1);
    });
    hList.forEach((p, i) => {
      const bob = Math.sin(state.t * 5 + p.ph) * 0.04;
      place(holes, i, p.x, Y_PART + bob, p.z, p.mode === 'weg' ? 0 : 1);
    });
    electrons.instanceMatrix.needsUpdate = true;
    holes.instanceMatrix.needsUpdate = true;
  }

  // =====================================================================
  //  Ansicht Bändermodell
  // =====================================================================
  const shelf = (color) => {
    const b = new VoxelBuilder(0.25);
    b.box(-20, -2, -6, 19, -1, 5, color);
    return b.build({ jitter: 0.05 });
  };
  const vb = shelf(0xa84a5c); // Oberkante bei y = 0
  band.add(vb);
  const cbGroup = new THREE.Group(); // wird auf Höhe der Bandlücke geschoben
  const cb = shelf(0x3a66c4);
  cb.position.y = 0.5; // Unterkante bei y = 0 im Gruppen-Koordinatensystem
  cbGroup.add(cb);
  band.add(cbGroup);

  const gapBox = new THREE.Mesh(
    new THREE.BoxGeometry(10, 1, 3),
    new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.05, depthWrite: false }),
  );
  band.add(gapBox);

  // Energie-Pfeil für E_g und Energieachse
  const arrowMat = new THREE.MeshBasicMaterial({ color: 0xffd23f });
  const arrowShaft = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1, 0.12), arrowMat);
  const arrowTop = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.12), arrowMat);
  const arrowBot = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.12), arrowMat);
  const arrow = new THREE.Group();
  arrow.add(arrowShaft, arrowTop, arrowBot);
  arrow.position.set(-5.6, 0, 1.6);
  band.add(arrow);
  const lblGap = textSprite('E_g', { color: '#ffd23f' });
  band.add(lblGap);
  const axis = new VoxelBuilder(0.12);
  axis.box(0, -4, 0, 0, 60, 0, 0xcfd8dc);
  axis.box(-1, 58, 0, 1, 58, 0, 0xcfd8dc);
  axis.box(-2, 57, 0, 2, 57, 0, 0xcfd8dc);
  const axisMesh = axis.build({ jitter: 0 });
  axisMesh.position.set(-6.8, 0, 1.6);
  band.add(axisMesh);
  const lblE = textSprite('Energie E', { height: 0.38 });
  band.add(lblE);
  const lblCB = textSprite('Leitungsband', { color: '#9fd0ff' });
  const lblVB = textSprite('Valenzband', { color: '#ffc0cc' });
    band.add(lblCB, lblVB);

  // Elektronen im Valenzband (fast voll besetzt) – freie Plätze sind Löcher
  const slots = [];
  for (let x = -4.5; x <= 4.51; x += 0.5) for (const z of [-0.6, 0.6]) slots.push({ x, z, besetzt: true, ziel: false });
  const vbElectrons = particleMesh(electronGeo, ELECTRON_COLOR, slots.length, 0.45);
  const vbHoles = particleMesh(holeGeo, HOLE_COLOR, slots.length, 0.35);
  const NCB = 8;
  const cbElectrons = particleMesh(electronGeo, ELECTRON_COLOR, NCB, 0.45);
  band.add(vbElectrons, vbHoles, cbElectrons);
  const cbList = Array.from({ length: NCB }, () => ({ aktiv: false, x: 0, z: 0, y: 0, phase: 'schwebt', slot: null, vx: 0 }));

  function spawnPair() {
    const e = cbList.find((c) => !c.aktiv);
    const freeSlots = slots.filter((s) => s.besetzt);
    if (!e || !freeSlots.length) return;
    // neues Elektron kommt von rechts (n-Seite) ins Leitungsband …
    Object.assign(e, { aktiv: true, x: 5, z: rand(-0.8, 0.8), phase: 'schwebt', slot: null, vx: -rand(0.5, 1.2) });
    // … und ein Loch entsteht links im Valenzband (von der p-Seite)
    const leftish = freeSlots.filter((s) => s.x < 1);
    const s = (leftish.length ? leftish : freeSlots)[Math.floor(Math.random() * (leftish.length || freeSlots.length))];
    s.besetzt = false;
  }

  function updateBand(dt) {
    state.gapH += (state.gapTarget - state.gapH) * Math.min(1, dt * 4);
    const g = state.gapH;
    cbGroup.position.y = g;
    gapBox.scale.y = Math.max(0.01, g);
    gapBox.position.y = g / 2;
    arrowShaft.scale.y = Math.max(0.01, g - 0.2);
    arrowShaft.position.y = g / 2;
    arrowTop.position.y = g - 0.06;
    arrowBot.position.y = 0.06;
    lblGap.position.set(-5.6 + lblGap.scale.x / 2 + 0.35, g / 2, 1.6);
    lblE.position.set(-6.8 + lblE.scale.x / 2 + 0.3, g + 0.9, 1.6);
    // Beschriftungen rechts neben den Bändern
    lblCB.position.set(5.3 + lblCB.scale.x / 2, g + 0.25, 0);
    lblVB.position.set(5.3 + lblVB.scale.x / 2, -0.25, 0);

    const yCB = g + 0.5 + 0.2;
    const yVB = 0.2;
    for (const e of cbList) {
      if (!e.aktiv) continue;
      if (e.phase === 'schwebt') {
        e.x += e.vx * dt;
        if (e.x < -4.6) e.vx = Math.abs(e.vx);
        if (e.x > 5) e.vx = -Math.abs(e.vx);
        e.y = yCB;
        // freies Loch suchen → darüber fahren und hinunterfallen
        if (!e.slot) {
          const s = slots.find((q) => !q.besetzt && !q.ziel);
          if (s) (e.slot = s), (s.ziel = true);
        }
        if (e.slot) {
          const dx = e.slot.x - e.x;
          e.x += Math.sign(dx) * Math.min(Math.abs(dx), 2.5 * dt);
          e.z += (e.slot.z - e.z) * Math.min(1, dt * 3);
          if (Math.abs(dx) < 0.02) e.phase = 'faellt';
        }
      } else if (e.phase === 'faellt') {
        e.y -= 7 * dt;
        if (e.y <= yVB) {
          e.aktiv = false;
          e.slot.besetzt = true;
          e.slot.ziel = false;
          emitPhoton(V.set(e.x, yVB + 0.1, e.z), new THREE.Vector3(0.55, 0.45, 0.35));
          flash(e.x, yVB, e.z);
        }
      }
    }
    slots.forEach((s, i) => {
      place(vbElectrons, i, s.x, yVB, s.z, s.besetzt ? 1 : 0);
      place(vbHoles, i, s.x, yVB, s.z, s.besetzt ? 0 : 1);
    });
    cbList.forEach((e, i) => place(cbElectrons, i, e.x, e.y, e.z, e.aktiv ? 1 : 0));
    vbElectrons.instanceMatrix.needsUpdate = true;
    vbHoles.instanceMatrix.needsUpdate = true;
    cbElectrons.instanceMatrix.needsUpdate = true;
  }

  // =====================================================================
  //  Photonen (leuchtender Würfel + Wellen-Schweif) und Blitze
  // =====================================================================
  const TRAIL = 16;
  const glowTex = glowTexture();
  const photonMat = new THREE.MeshBasicMaterial({ color: 0xff3030, toneMapped: false });
  const photons = Array.from({ length: 18 }, () => {
    const grp = new THREE.Group();
    const head = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.22, 0.22), photonMat);
    const trail = new THREE.InstancedMesh(new THREE.BoxGeometry(0.09, 0.09, 0.09), photonMat, TRAIL);
    trail.frustumCulled = false;
    trail.raycast = () => {};
    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xff3030, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    );
    glow.scale.setScalar(1.2);
    glow.raycast = () => {};
    grp.add(head, trail, glow);
    grp.visible = false;
    scene.add(grp);
    return { grp, head, trail, glow, pos: new THREE.Vector3(), dir: new THREE.Vector3(), perp: new THREE.Vector3(), age: 0, life: 3 };
  });

  function emitPhoton(pos, dir) {
    const p = photons.find((q) => !q.grp.visible) ?? photons.reduce((a, b) => (a.age > b.age ? a : b));
    p.pos.copy(pos);
    p.dir.copy(dir).normalize();
    const ref = Math.abs(p.dir.z) < 0.9 ? new THREE.Vector3(0, 0, 1) : new THREE.Vector3(0, 1, 0);
    p.perp.crossVectors(p.dir, ref).normalize();
    p.age = 0;
    p.grp.visible = true;
    state.activity += 1;
  }

  function updatePhotons(dt) {
    // Sichtbare Wellenlänge des Schweifs proportional zur echten Wellenlänge (rot lang, blau kurz)
    const lam = 1.0 * (state.lambdaNm / 630);
    const k = (2 * Math.PI) / lam;
    for (const p of photons) {
      if (!p.grp.visible) continue;
      p.age += dt;
      if (p.age > p.life) {
        p.grp.visible = false;
        continue;
      }
      p.pos.addScaledVector(p.dir, 2.6 * dt);
      const fade = p.age > p.life - 0.5 ? (p.life - p.age) / 0.5 : 1;
      const hl = state.highlight.has('photon') ? 1.5 : 1;
      p.head.position.copy(p.pos);
      p.head.scale.setScalar(Math.max(0.01, fade * hl));
      p.head.rotation.set(state.t * 2, state.t * 3, 0);
      p.glow.position.copy(p.pos);
      p.glow.scale.setScalar(1.0 * fade * hl);
      const len = Math.min(p.age * 2.6, 2.4);
      for (let i = 0; i < TRAIL; i++) {
        const s = (i / (TRAIL - 1)) * len;
        V.copy(p.pos)
          .addScaledVector(p.dir, -s - 0.2)
          .addScaledVector(p.perp, 0.22 * Math.sin(k * s - state.t * 10));
        place(p.trail, i, V.x, V.y, V.z, Math.max(0.01, fade * (1 - i / TRAIL)));
      }
      p.trail.instanceMatrix.needsUpdate = true;
    }
  }

  const flashes = Array.from({ length: 8 }, () => {
    const s = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTex, color: 0xffffff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true }),
    );
    s.visible = false;
    s.raycast = () => {};
    s.userData.age = 0;
    scene.add(s);
    return s;
  });
  function flash(x, y, z) {
    const f = flashes.find((q) => !q.visible) ?? flashes[0];
    f.position.set(x, y, z);
    f.userData.age = 0;
    f.visible = true;
  }
  function updateFlashes(dt) {
    for (const f of flashes) {
      if (!f.visible) continue;
      f.userData.age += dt;
      const a = f.userData.age / 0.35;
      if (a >= 1) f.visible = false;
      f.scale.setScalar(0.4 + a * 2.2);
      f.material.opacity = 1 - a;
    }
  }

  // =====================================================================
  //  Steuerung
  // =====================================================================
  function setVoltage(U) {
    state.U = U;
  }

  function setFarbe({ hex, Us, lambdaNm }) {
    state.color.set(hex);
    state.Us = Us;
    state.lambdaNm = lambdaNm;
    const Eg = 1239.84 / lambdaNm; // Photonenenergie in eV: E = h·c/λ
    state.gapTarget = Eg * EV_TO_UNITS;
    photonMat.color.copy(state.color);
    for (const p of photons) p.glow.material.color.copy(state.color);
    glowLight.color.copy(state.color);
    lblGap.userData.setText(`Bandlücke E_g ≈ ${Eg.toFixed(2).replace('.', ',')} eV`);
  }

  function setMode(mode) {
    state.mode = mode;
    pn.visible = mode === 'pn';
    band.visible = mode === 'band';
    for (const p of photons) p.grp.visible = false;
    if (mode === 'pn') refreshZone();
  }

  function refreshZone() {
    colorizeSlab();
    updateProxies();
    for (const s of ions) s.visible = Math.abs(s.position.x) < state.w;
  }

  function update(dt) {
    state.t += dt;
    const w = zonenBreite(state.U, state.Us);
    if (Math.abs(w - state.w) > 0.002) {
      state.w += (w - state.w) * Math.min(1, dt * 6);
      if (state.mode === 'pn') refreshZone();
    }
    // Zufällige Ereignisse mit der aktuellen Rate
    state.acc += rekombinationsrate(state.U, state.Us) * dt;
    while (state.acc >= 1) {
      state.acc -= 1;
      if (state.mode === 'pn') startRecombination();
      else spawnPair();
    }
    if (state.mode === 'pn') updatePn(dt);
    else updateBand(dt);
    updatePhotons(dt);
    updateFlashes(dt);
    state.activity *= Math.exp(-dt * 1.5);
    glowLight.intensity = Math.min(9, state.activity * 2.2);
  }

  function highlight(id, on) {
    if (on) state.highlight.add(id);
    else state.highlight.delete(id);
    if (['pgebiet', 'ngebiet', 'raumladungszone'].includes(id)) colorizeSlab();
  }

  colorizeSlab();
  updateProxies();

  const hl = (id) => (v) => highlight(id, v);
  const components = [
    { id: 'pgebiet', pickables: [pBox], setHighlight: hl('pgebiet'), mode: 'pn' },
    { id: 'raumladungszone', pickables: [zBox], setHighlight: hl('raumladungszone'), mode: 'pn' },
    { id: 'ngebiet', pickables: [nBox], setHighlight: hl('ngebiet'), mode: 'pn' },
    { id: 'elektron', pickables: [electrons, vbElectrons, cbElectrons] },
    { id: 'loch', pickables: [holes, vbHoles] },
    { id: 'photon', pickables: photons.map((p) => p.head), setHighlight: hl('photon') },
    { id: 'bandluecke', pickables: [vb, cb, gapBox], mode: 'band' },
  ];
  for (const c of components) c.labelAtHit = true;

  return {
    scene,
    components,
    get mode() {
      return state.mode;
    },
    /** Kamera-Übersicht: Zielpunkt, Blickrichtung und halbe Breite/Höhe, die sichtbar sein soll */
    home(aspect = 1.6) {
      // Hochformat (Handy): von oben schauen und so drehen, dass p- und n-Gebiet übereinander liegen –
      // dann nutzt die lange Seite des Kristalls die Bildschirmhöhe
      if (state.mode === 'pn' && aspect < 0.8) {
        return { target: new THREE.Vector3(0, 0.3, 0), dir: new THREE.Vector3(1, 2.6, 0.02), halfW: 3.4, halfH: 7.2 };
      }
      if (state.mode === 'band') {
        // Ausschnitt für die größte Bandlücke (blau) – so bleibt beim Farbwechsel alles im Bild
        const gMax = 2.9 * EV_TO_UNITS;
        return { target: new THREE.Vector3(0.35, gMax / 2 + 0.1, 0), dir: new THREE.Vector3(0.05, 0.2, 1), halfW: 8.0, halfH: gMax / 2 + 1.3 };
      }
      return { target: new THREE.Vector3(0, 0.4, 0), dir: new THREE.Vector3(0, 0.55, 0.84), halfW: 7.9, halfH: 2.7 };
    },
    setVoltage,
    setFarbe,
    setMode,
    update,
  };
}
