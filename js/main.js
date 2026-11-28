import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { BAUTEILE, LED_FARBEN, MIKRO_STATUS, PROJEKT, START } from './content.js';
import { createOutline } from './voxel.js';
import { InfoPanel, Nameplate, Toast, fillComponentList, initListToggle, richText, whenKatex } from './ui.js';
import { createMessung } from './messung.js';
import { createQuiz } from './quiz.js';
import { createTour } from './tour.js';
import { createTable, TABLE } from './scene/table.js';
import { createLED } from './scene/led.js';
import { createNetzgeraet } from './scene/netzgeraet.js';
import { createSteckbrett, hole } from './scene/steckbrett.js';
import { createWiderstand } from './scene/widerstand.js';
import { createMultimeter } from './scene/multimeter.js';
import { createKabel, ROT, SCHWARZ } from './scene/kabel.js';
import { createSmartphone } from './scene/smartphone.js';
import { createGitterStation } from './scene/gitterstation.js';
import { createVersuch } from './versuch.js';
import { createLedAuswahl } from './scene/ledauswahl.js';
import { createMikro } from './scene/mikro.js';

// ---------- Renderer, Kamera ----------
const container = document.getElementById('viewport');
const isSmall = Math.min(window.innerWidth, window.innerHeight) < 600;
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const renderer = new THREE.WebGLRenderer({
  stencil: true, // für die Pixel-Outline
  antialias: window.devicePixelRatio < 2,
  powerPreference: 'high-performance',
});
const BASE_PR = Math.min(window.devicePixelRatio, isSmall ? 1.5 : 2);
renderer.setPixelRatio(BASE_PR);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
container.append(renderer.domElement);

const camera = new THREE.PerspectiveCamera(45, 1, 0.05, 100);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.screenSpacePanning = true;
const tmp = new THREE.Vector3();
controls.addEventListener('change', () => {
  // Ziel auf einen Bereich begrenzen, Kamera mitverschieben → man geht nicht "verloren"
  tmp.copy(controls.target);
  controls.target.clamp(active.panMin, active.panMax);
  camera.position.add(tmp.subVectors(controls.target, tmp));
});

// ---------- Welten: Labor (Makro) und Blick in die LED (Mikro) ----------
const anchors = new Map(); // Position der Namensschilder je Bauteil (Cache)
let nextStencilRef = 1;
function register(world, c) {
  for (const m of c.pickables) m.userData.componentId = c.id;
  if (c.group) {
    c.group.traverse((o) => (o.userData.componentId = c.id));
    if (!c.group.parent) world.scene.add(c.group); // Teile einer Station hängen schon in deren Gruppe
    c.group.updateMatrixWorld(true);
  }
  c.outline = createOutline(c.pickables, nextStencilRef++);
  world.components.set(c.id, c);
  world.pickables = [...world.components.values()].flatMap((x) => x.pickables);
  return c;
}

// ======================= Labor =======================
const labor = {
  name: 'labor',
  scene: new THREE.Scene(),
  components: new Map(),
  pickables: [],
  panMin: new THREE.Vector3(TABLE.minX, -1, TABLE.minZ),
  panMax: new THREE.Vector3(14, 4, TABLE.maxZ), // inkl. Gitter-Tisch rechts
  limits: { minDistance: 1.5, maxDistance: 40, maxPolarAngle: Math.PI * 0.47 },
  // Reihenfolge der Tastatur-Liste = sinnvolle Lernreihenfolge
  liste: ['netzgeraet', 'steckbrett', 'widerstand', 'led', 'ledauswahl', 'amperemeter', 'voltmeter', 'kabel', 'smartphone', 'spaltlampe', 'gitter', 'schirm'],
  // Übersicht: Abstand so wählen, dass der ganze Tisch ins Bild passt (auch im Hochformat)
  home() {
    // halbe Tischbreite + Rand; fitView berücksichtigt auch das Versuch-Panel
    return fitView({ target: new THREE.Vector3(0, 0.2, 0.3), dir: new THREE.Vector3(0, 0.55, 0.84), halfW: 7.2, halfH: 5.2 }, 10);
  },
};
{
  const s = labor.scene;
  s.background = new THREE.Color(0x232846);
  s.fog = new THREE.Fog(0x232846, 24, 48);
  s.add(new THREE.HemisphereLight(0xdfe8ff, 0x3a3050, 1.4));
  const sun = new THREE.DirectionalLight(0xfff4e0, 1.8);
  sun.position.set(-6, 12, 7);
  sun.castShadow = true;
  sun.shadow.mapSize.setScalar(isSmall ? 1024 : 2048);
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0005;
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  s.add(sun);
  s.add(createTable().group);
}
const reg = (c) => register(labor, c);

const board = reg(createSteckbrett(new THREE.Vector3(0, 0, 0)));
// Knoten (Kontaktreihen) auf dem Steckbrett – vgl. Schaltplan im Panel „Verkabelung“
const K = {
  A: (j) => hole(-16, j), // Netzgerät + / Widerstand links
  B: (j) => hole(-4, j), //  Widerstand rechts / Amperemeter
  C: (j) => hole(2, j), //   Amperemeter / LED-Anode / Voltmeter +
  D: (j) => hole(6, j), //   LED-Kathode / Voltmeter − / Netzgerät −
};

const psu = reg(createNetzgeraet(new THREE.Vector3(-4.6, 0, -0.9)));
reg(createWiderstand(K.A(4), K.B(4)));

const led = createLED();
led.group.position.set(0.5, board.group.position.y + 0.3, 0.5);
led.group.rotation.y = Math.PI; // Anode (langes Bein) links in Reihe C, Kathode rechts in Reihe D
reg(led);

const amp = reg(createMultimeter({ id: 'amperemeter', position: new THREE.Vector3(-2.2, 0, -2.1), unit: 'µA' }));
const volt = reg(createMultimeter({ id: 'voltmeter', position: new THREE.Vector3(2.3, 0, -2.1), unit: 'V' }));

const v = (x, y, z) => new THREE.Vector3(x, y, z);
const P = psu.terminals;
const up = (p, y) => v(p.x, y, p.z);
reg(
  createKabel([
    // Netzgerät (+) → Widerstand
    { farbe: ROT, punkte: [P.plus, v(P.plus.x, P.plus.y, 0.15), v(P.plus.x, 0.04, 0.15), v(P.plus.x, 0.04, 1.8), v(K.A(10).x, 0.04, 1.8), v(K.A(10).x, 0.45, 1.8), up(K.A(10), 0.45), K.A(10)] },
    // Widerstand → Amperemeter (Eingang)
    { farbe: ROT, punkte: [K.B(2), up(K.B(2), 0.55), v(K.B(2).x, 0.55, -1.5), v(amp.terminals.input.x, 0.55, -1.5), v(amp.terminals.input.x, amp.terminals.input.y, -1.5), amp.terminals.input] },
    // Amperemeter (COM) → LED-Anode
    { farbe: ROT, punkte: [amp.terminals.com, v(amp.terminals.com.x, amp.terminals.com.y, -1.35), v(amp.terminals.com.x, 0.75, -1.35), v(K.C(2).x, 0.75, -1.35), up(K.C(2), 0.75), K.C(2)] },
    // LED-Kathode → Netzgerät (−)
    { farbe: SCHWARZ, punkte: [K.D(10), up(K.D(10), 0.4), v(K.D(10).x, 0.4, 1.95), v(K.D(10).x, 0.04, 1.95), v(P.minus.x, 0.04, 1.95), v(P.minus.x, 0.04, 0.15), v(P.minus.x, P.minus.y, 0.15), P.minus] },
    // Voltmeter parallel: + an die Anode …
    { farbe: ROT, punkte: [K.C(8), up(K.C(8), 0.5), v(K.C(8).x, 0.5, 1.35), v(1.75, 0.5, 1.35), v(1.75, 0.5, -1.45), v(volt.terminals.input.x, 0.5, -1.45), v(volt.terminals.input.x, volt.terminals.input.y, -1.45), volt.terminals.input] },
    // … und − an die Kathode
    { farbe: SCHWARZ, punkte: [K.D(8), up(K.D(8), 0.6), v(K.D(8).x, 0.6, 1.25), v(1.6, 0.6, 1.25), v(1.6, 0.6, -1.35), v(volt.terminals.com.x, 0.6, -1.35), v(volt.terminals.com.x, volt.terminals.com.y, -1.35), volt.terminals.com] },
  ]),
);

reg(createSmartphone(new THREE.Vector3(2.9, 0, 0.6), -Math.PI / 4));

// Station 2: Gitterversuch auf einem zweiten Tisch rechts
const gitterStation = createGitterStation(new THREE.Vector3(11, 0, 0));
labor.scene.add(gitterStation.group);
gitterStation.group.updateMatrixWorld(true);
for (const c of gitterStation.components) reg(c);
const auswahl = reg(createLedAuswahl(new THREE.Vector3(0, 0, 2.35), LED_FARBEN));

// ======================= Mikro (wird beim ersten Besuch gebaut) =======================
let mikro = null;
const mikroWelt = {
  name: 'mikro',
  scene: null,
  components: new Map(),
  pickables: [],
  panMin: new THREE.Vector3(-6, -1, -3),
  panMax: new THREE.Vector3(6, 6, 3),
  limits: { minDistance: 3, maxDistance: 48, maxPolarAngle: Math.PI * 0.62 }, // weit genug fürs Hochformat
  liste: ['pgebiet', 'raumladungszone', 'ngebiet', 'elektron', 'loch', 'photon', 'bandluecke'],
  home: () => fitView(mikro.home(camera.aspect)),
};
function mikroBauen() {
  if (mikro) return;
  mikro = createMikro();
  mikroWelt.scene = mikro.scene;
  for (const c of mikro.components) register(mikroWelt, c);
  aktualisiereMikro();
}

let active = labor;

// ---------- Messwerte & LED-Farbwahl ----------
const toast = new Toast(document.getElementById('toast'));
let messdaten = null;
let aktiveFarbe = 'rot';

function farbDaten(key) {
  const f = LED_FARBEN.find((x) => x.key === key);
  const m = messdaten?.messungen?.find((x) => x.farbe === key);
  return { f, Us: m?.U_s_V ?? null, lambdaNm: m?.lambda_nm ?? f.lambdaTyp };
}

function setzeLED(key, { melden = true } = {}) {
  const { f, Us } = farbDaten(key);
  if (!f) return;
  aktiveFarbe = key;
  led.setColor(f.hex);
  auswahl.setActive(key);
  versuch?.refresh(); // Messgeräte, Helligkeit, Gitter neu berechnen (Simulation)
  aktualisiereMikro();
  if (melden) {
    const wert = Us != null ? ` – Uₛ = ${Us.toFixed(2).replace('.', ',')} V` : '';
    toast.show(`${f.name} eingesetzt${wert}${messdaten?.platzhalter ? ' (Beispielwert)' : ''}`);
  }
}

auswahl.onClick = (hit) => {
  const key = hit.object.userData.ledKey;
  if (!key) return false;
  setzeLED(key);
  return true;
};
auswahl.actions = LED_FARBEN.map((f) => ({ label: `${f.name} einsetzen`, onClick: () => setzeLED(f.key) }));
led.actions = [{ label: 'In die LED zoomen →', onClick: () => betreteMikro() }];

// ---------- Virtueller Versuch (Simulation) ----------
const widerstandC = labor.components.get('widerstand');
const phone = labor.components.get('smartphone');
let versuch = null;
versuch = createVersuch({
  led,
  psu,
  amp,
  volt,
  widerstand: widerstandC,
  phone,
  gitterStation,
  toast,
  setzeFarbe: (key) => setzeLED(key),
  aktuell: (key = aktiveFarbe) => ({
    ...farbDaten(key),
    iKrit: (messdaten?.strom_kriterium_uA ?? 10) * 1e-6,
    platzhalter: !!messdaten?.platzhalter,
  }),
  onStation(name) {
    if (active !== labor) return;
    schliessePanel();
    const h = name === 'gitter' ? fitView(gitterStation.view) : labor.home();
    flyTo(h.pos, h.target);
  },
});
versuch.refresh();

// In offline.html sind die Messwerte fest eingebaut (unter file:// darf der Browser keine Dateien nachladen)
const messwerteLaden = window.__MESSWERTE__
  ? Promise.resolve(window.__MESSWERTE__)
  : fetch('data/messwerte.json').then((r) => (r.ok ? r.json() : Promise.reject(new Error(r.statusText))));
messwerteLaden
  .then((d) => {
    messdaten = d;
    document.getElementById('platzhalter-badge').hidden = !d.platzhalter;
  })
  .catch((err) => console.info('Messwerte nicht geladen:', err.message))
  .finally(() => setzeLED(aktiveFarbe, { melden: false }));

// ---------- Mikro-Steuerleiste ----------
const ui = {
  root: document.getElementById('mikro-ui'),
  slider: document.getElementById('u-slider'),
  wert: document.getElementById('u-wert'),
  status: document.getElementById('mikro-status'),
  farben: document.getElementById('mikro-farben'),
  modeBtns: [...document.querySelectorAll('#mikro-ui [data-mode]')],
};
const US_ERSATZ = 2.0; // falls keine Messwerte vorliegen
const komma = (x) => x.toFixed(2).replace('.', ',');

ui.farben.replaceChildren(
  ...LED_FARBEN.map((f) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'btn farbe-btn';
    b.style.setProperty('--c', f.hex);
    b.dataset.key = f.key;
    b.setAttribute('aria-label', f.name);
    b.title = f.name;
    b.addEventListener('click', () => setzeLED(f.key));
    return b;
  }),
);

let statusKey = '';
function aktualisiereMikro() {
  const { f, Us, lambdaNm } = farbDaten(aktiveFarbe);
  const us = Us ?? US_ERSATZ;
  const U = Number(ui.slider.value);
  ui.slider.style.setProperty('--us', `${(us / Number(ui.slider.max)) * 100}%`);
  ui.wert.textContent = `${komma(U)} V   (Uₛ = ${komma(us)} V)`;
  ui.slider.setAttribute('aria-valuetext', `${komma(U)} Volt, Schwellenspannung ${komma(us)} Volt`);
  for (const b of ui.farben.children) b.setAttribute('aria-pressed', String(b.dataset.key === aktiveFarbe));
  const key = U < 0.05 ? 'aus' : U < us - 0.25 ? 'unter' : U < us + 0.05 ? 'schwelle' : 'ueber';
  if (key !== statusKey) {
    statusKey = key;
    ui.status.textContent = MIKRO_STATUS[key];
  }
  if (!mikro) return;
  mikro.setFarbe({ hex: f.hex, Us: us, lambdaNm });
  mikro.setVoltage(U);
}
ui.slider.addEventListener('input', aktualisiereMikro);

function setzeAnsicht(mode, { fliegen = true } = {}) {
  if (!mikro || mikro.mode === mode) return;
  mikro.setMode(mode);
  for (const b of ui.modeBtns) b.setAttribute('aria-pressed', String(b.dataset.mode === mode));
  if (fliegen && !selected) {
    const h = fitView(mikro.home(camera.aspect));
    flyTo(h.pos, h.target, 800);
  }
}
for (const b of ui.modeBtns) b.addEventListener('click', () => setzeAnsicht(b.dataset.mode));
document.getElementById('mikro-zurueck').addEventListener('click', () => verlasseMikro());

// ---------- Tweens: Kamera-Flug und Pixel-Übergang ----------
const ease = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const tweens = new Set();
function tween(duration, fn) {
  return new Promise((resolve) => {
    if (reducedMotion) duration = 1;
    tweens.add({ start: performance.now(), duration, fn, resolve });
  });
}
function updateTweens(now) {
  for (const tw of tweens) {
    const t = Math.min(1, (now - tw.start) / tw.duration);
    tw.fn(t);
    if (t >= 1) {
      tweens.delete(tw);
      tw.resolve();
    }
  }
}

let fliegt = 0;
function flyTo(pos, target, duration = 1000) {
  const fromPos = camera.position.clone();
  const fromTarget = controls.target.clone();
  controls.enabled = false;
  fliegt++;
  return tween(duration, (t) => {
    const k = ease(t);
    camera.position.lerpVectors(fromPos, pos, k);
    controls.target.lerpVectors(fromTarget, target, k);
  }).then(() => {
    if (--fliegt === 0) controls.enabled = true;
  });
}

// Pixel-Auflösungseffekt: Renderauflösung stufenweise senken (Canvas wird pixelig hochskaliert)
function setPixelFactor(k) {
  renderer.setPixelRatio(BASE_PR / k);
}
const pixelUp = (ms) => tween(ms, (t) => setPixelFactor(1 + Math.round(t * t * 23)));
const pixelDown = (ms) => tween(ms, (t) => setPixelFactor(1 + Math.round((1 - t) * (1 - t) * 23))).then(() => setPixelFactor(1));

let wechselt = false;
async function betreteMikro() {
  if (active === mikroWelt || wechselt) return;
  wechselt = true;
  schliessePanel();
  setHover(null);
  // 1. Kamera fliegt in die Kuppel der LED, dabei zerfällt das Bild in Pixel
  const dome = led.group.localToWorld(new THREE.Vector3(0, 2.2, 0));
  const dir = camera.position.clone().sub(dome).setY(0.4).normalize();
  await Promise.all([flyTo(dome.clone().addScaledVector(dir, 0.35), dome, 1100), new Promise((r) => setTimeout(r, 450)).then(() => pixelUp(650))]);
  // 2. Szene tauschen
  mikroBauen();
  setzeWelt(mikroWelt);
  const h = fitView(mikro.home(camera.aspect));
  camera.position.copy(h.target).add(new THREE.Vector3(0, 0.6, 1.2));
  controls.target.copy(h.target);
  // 3. herauszoomen und scharf werden
  await Promise.all([flyTo(h.pos, h.target, 1100), pixelDown(700)]);
  wechselt = false;
  ui.slider.focus({ preventScroll: true });
}

async function verlasseMikro() {
  if (active !== mikroWelt || wechselt) return;
  wechselt = true;
  schliessePanel();
  setHover(null);
  await pixelUp(450);
  setzeWelt(labor);
  const dome = led.group.localToWorld(new THREE.Vector3(0, 2.2, 0));
  camera.position.copy(dome).add(new THREE.Vector3(0.3, 0.2, 0.4));
  controls.target.copy(dome);
  const h = labor.home();
  await Promise.all([flyTo(h.pos, h.target, 1200), pixelDown(700)]);
  wechselt = false;
}

function setzeWelt(w) {
  active = w;
  Object.assign(controls, w.limits);
  document.body.dataset.world = w.name;
  ui.root.hidden = w !== mikroWelt;
  anchors.clear();
  fillComponentList(
    document.getElementById('bauteil-liste'),
    w.liste.filter((id) => w.components.has(id)).map((id) => ({ id, name: BAUTEILE[id].name })),
    (id) => {
      schliesseMenue();
      select(id, menuToggle); // Fokus kehrt danach zum Menü-Button zurück
    },
  );
}

// ---------- Kamera-Framing ----------
// Wie weit Bedienleisten das Bild verdecken (Pixel): unten (Mikro-Leiste, Handy-Blatt) bzw. links (Versuch-Panel)
function uiCoverage() {
  const el = active === mikroWelt ? ui.root : versuch?.root;
  if (!el || el.hidden || getComputedStyle(el).display === 'none') return { left: 0, bottom: 0 };
  const r = el.getBoundingClientRect();
  const mobil = window.matchMedia('(max-width: 760px)').matches;
  if (active === labor && !mobil) return { left: r.right + 8, bottom: 0 };
  return { left: 0, bottom: Math.max(0, container.clientHeight - r.top + 8) };
}
const uiCoverageY = () => uiCoverage().bottom;

/** Kamera so weit weg, dass halfW × halfH um target in den freien Bildbereich passt */
function fitView({ target, dir, halfW, halfH }, minDist = 0) {
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const H = container.clientHeight;
  const W = container.clientWidth;
  const cov = uiCoverage();
  const freeH = Math.max(0.3, (H - cov.bottom) / H);
  const freeW = Math.max(0.3, (W - cov.left) / W);
  const dist = Math.max(minDist, halfW / (tanV * camera.aspect * freeW), halfH / (tanV * freeH));
  return { target, pos: target.clone().addScaledVector(dir.clone().normalize(), dist) };
}

const box3 = new THREE.Box3();
const sphere = new THREE.Sphere();
function worldBox(c) {
  box3.makeEmpty();
  for (const m of c.pickables) box3.expandByObject(m);
  return box3;
}

// Kameraposition, bei der das Bauteil gut in den *freien* Bildbereich passt
// (Desktop: links vom Panel, Handy: über dem Bottom-Sheet).
function framing(c) {
  const target = c.group.localToWorld(c.focus.target.clone());
  worldBox(c).getBoundingSphere(sphere);
  const free = panel.expectedFreeArea();
  free.w = Math.max(0.25, free.w - uiCoverage().left / container.clientWidth);
  const tanV = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  const fitTan = Math.min(tanV * free.h, tanV * camera.aspect * free.w);
  const dist = (sphere.radius * (c.focus.zoom ?? 1.25)) / fitTan;
  // focus.dir ist eine Blickrichtung in Weltkoordinaten (von der Mitte zur Kamera)
  return { target, pos: target.clone().add(c.focus.dir.clone().normalize().multiplyScalar(dist)) };
}

// ---------- Auswahl & Info-Panel ----------
const nameplate = new Nameplate(document.getElementById('nameplate'));
let selected = null;
let lastTrigger = null; // Button, der das Panel geöffnet hat (für Fokus-Rückgabe)

const panel = new InfoPanel(document.getElementById('info-panel'), { onBack: goHome });

function highlight(c, on) {
  if (c.setHighlight) c.setHighlight(on);
  c.outline.visible = on;
}

function select(id, trigger = null) {
  const c = active.components.get(id);
  if (!c || wechselt) return;
  if (selected && selected !== c) highlight(selected, false);
  selected = c;
  lastTrigger = trigger;
  setHover(null);
  highlight(c, true);
  // In der Mikro-Welt gehört manches nur zu einer Ansicht → ggf. umschalten
  if (active === mikroWelt && c.mode) setzeAnsicht(c.mode, { fliegen: false });
  // Bauteil gehört zu einer Station → passenden Reiter im Versuch-Panel zeigen
  if (active === labor && versuch.station !== (c.station ?? 'strom')) versuch.setStation(c.station ?? 'strom', false);
  if (c.focus) {
    const { pos, target } = framing(c);
    flyTo(pos, target);
  }
  panel.open(BAUTEILE[id], c.actions ?? []);
}

function schliessePanel() {
  if (selected) highlight(selected, false);
  selected = null;
  panel.close();
}

function goHome() {
  schliessePanel();
  const h = active.home();
  flyTo(h.pos, h.target);
  lastTrigger?.focus();
  lastTrigger = null;
}

// ---------- Menü, Messung, Quiz, Tour, Startbildschirm ----------
const menuToggle = document.getElementById('nav-toggle');
const menuPanel = document.getElementById('menu-panel');
initListToggle(menuPanel, menuToggle);
function schliesseMenue() {
  menuToggle.setAttribute('aria-expanded', 'false');
  menuPanel.hidden = true;
}

const messung = createMessung({
  dialog: document.getElementById('dlg-messung'),
  messdaten: () => messdaten,
  simWerte: () => versuch.zustand.usSim,
});
const quiz = createQuiz(document.getElementById('dlg-quiz'));
const tour = createTour({
  select: (id) => select(id),
  welt: () => active.name,
  betreteMikro,
  verlasseMikro,
  setzeAnsicht,
  setzeSpannung: (U) => {
    ui.slider.value = U;
    aktualisiereMikro();
  },
  us: () => farbDaten(aktiveFarbe).Us ?? US_ERSATZ,
  oeffneMessung: () => messung.open(),
  goHome: () => goHome(),
});

document.getElementById('btn-tour').addEventListener('click', () => {
  schliesseMenue();
  tour.start();
});
document.getElementById('btn-messung').addEventListener('click', () => {
  schliesseMenue();
  messung.open();
});
document.getElementById('btn-quiz').addEventListener('click', () => {
  schliesseMenue();
  quiz.open();
});

const startScreen = document.getElementById('start');
function schliesseStart() {
  startScreen.hidden = true;
  menuToggle.focus({ preventScroll: true });
}
whenKatex().then(() => {
  document.getElementById('start-kicker').textContent = `Physik · ${PROJEKT.klasse}`;
  document.getElementById('start-titel').textContent = PROJEKT.titel;
  document.getElementById('start-gruppe').textContent = `Gruppe: ${PROJEKT.gruppe.join(', ')}`;
  document.getElementById('start-text').innerHTML = richText(START.text);
});
startScreen.hidden = false;
document.getElementById('start-los').focus({ preventScroll: true });
document.getElementById('start-los').addEventListener('click', schliesseStart);
document.getElementById('start-tour').addEventListener('click', () => {
  schliesseStart();
  tour.start();
});

window.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape' || wechselt) return;
  if (document.querySelector('dialog[open]')) return; // Dialoge schließen sich selbst mit Esc
  if (!startScreen.hidden) return schliesseStart();
  if (selected) goHome();
  else if (tour.aktiv) tour.beenden();
  else if (active === mikroWelt) verlasseMikro();
});

// ---------- Picking: Hover + Klick/Tap ----------
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = null;
let hoverHit = null;
let down = null;

function isShown(o) {
  for (; o; o = o.parent) if (!o.visible) return false;
  return true;
}

function pick(clientX, clientY) {
  const r = renderer.domElement.getBoundingClientRect();
  pointer.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
  raycaster.setFromCamera(pointer, camera);
  const hit = raycaster.intersectObjects(active.pickables, false).find((h) => isShown(h.object));
  return hit ? { c: active.components.get(hit.object.userData.componentId), hit } : { c: null, hit: null };
}

function setHover(c, hit = null) {
  hoverHit = hit;
  if (hovered === c) return;
  if (hovered && hovered !== selected) highlight(hovered, false);
  hovered = c;
  if (c) highlight(c, true);
  renderer.domElement.style.cursor = c ? 'pointer' : '';
  if (!c) nameplate.hide();
}

renderer.domElement.addEventListener('pointerdown', (e) => {
  down = { x: e.clientX, y: e.clientY, t: performance.now() };
});
renderer.domElement.addEventListener('pointerup', (e) => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  const quick = performance.now() - down.t < 500;
  down = null;
  if (moved > 6 || !quick || fliegt || wechselt) return;
  const { c, hit } = pick(e.clientX, e.clientY);
  if (!c) return;
  if (c.onClick?.(hit)) return;
  if (c !== selected) select(c.id);
});
renderer.domElement.addEventListener('pointermove', (e) => {
  if (e.pointerType !== 'mouse' || fliegt || wechselt || e.buttons) return;
  const { c, hit } = pick(e.clientX, e.clientY);
  setHover(c, hit);
});
renderer.domElement.addEventListener('pointerleave', () => setHover(null));

// ---------- Größe & Panel-Verschiebung ----------
// Ist das Info-Panel offen, wird das Bild per ViewOffset verschoben,
// sodass das Bauteil in der Mitte des *freien* Bereichs liegt.
const shift = { x: 0, y: 0 };
function resize() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  applyViewOffset();
}
function applyViewOffset() {
  const w = container.clientWidth;
  const h = container.clientHeight;
  camera.setViewOffset(w, h, shift.x, shift.y, w, h);
  camera.updateProjectionMatrix();
}
new ResizeObserver(resize).observe(container);
resize();

setzeWelt(labor);
{
  const h = labor.home();
  camera.position.copy(h.pos);
  controls.target.copy(h.target);
  controls.update();
}

// ---------- Loop ----------
const timer = new THREE.Timer();
timer.connect(document);
const labelPos = new THREE.Vector3();
function anchorOf(c) {
  // Namensschild über der Oberkante des Bauteils
  if (!anchors.has(c.id)) {
    const b = worldBox(c);
    anchors.set(c.id, new THREE.Vector3((b.min.x + b.max.x) / 2, b.max.y, (b.min.z + b.max.z) / 2));
  }
  return anchors.get(c.id);
}

renderer.setAnimationLoop((time) => {
  timer.update(time);
  const dt = Math.min(timer.getDelta(), 0.1);

  updateTweens(performance.now());
  if (!fliegt) controls.update();

  const cov = panel.coverage();
  const ui2 = uiCoverage();
  const tx = (cov.x - ui2.left) / 2;
  const ty = Math.max(cov.y, ui2.bottom) / 2;
  if (Math.abs(shift.x - tx) > 0.5 || Math.abs(shift.y - ty) > 0.5) {
    shift.x += (tx - shift.x) * Math.min(1, dt * 8);
    shift.y += (ty - shift.y) * Math.min(1, dt * 8);
    applyViewOffset();
  }

  if (active === labor) {
    for (const c of labor.components.values()) c.update?.(dt);
    versuch.update(dt);
  }
  else mikro.update(dt);

  if (hovered && hovered !== selected && hoverHit) {
    const custom = hovered.label?.(hoverHit);
    labelPos.copy(custom || hovered.labelAtHit ? hoverHit.point : anchorOf(hovered)).project(camera);
    const r = renderer.domElement.getBoundingClientRect();
    nameplate.show(custom ?? BAUTEILE[hovered.id].kurz, (labelPos.x * 0.5 + 0.5) * r.width, (-labelPos.y * 0.5 + 0.5) * r.height);
  } else {
    nameplate.hide();
  }

  renderer.render(active.scene, camera);
});

document.body.classList.add('ready');
document.getElementById('startup-error').hidden = true;
// Für Tests/Debugging (und später die geführte Tour) in der Konsole erreichbar
window.__planck = {
  tour,
  messung,
  quiz,
  schliesseStart,
  get versuch() {
    return versuch;
  },
  camera,
  controls,
  get welt() {
    return active.name;
  },
  components: labor.components,
  mikroComponents: mikroWelt.components,
  select,
  goHome,
  setzeLED,
  betreteMikro,
  verlasseMikro,
  setzeAnsicht,
  setzeSpannung(U) {
    ui.slider.value = U;
    aktualisiereMikro();
  },
};
