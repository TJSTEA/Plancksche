// Kleine Pixel-Displays (Siebensegment-Look) als CanvasTexture auf einer Fläche
import * as THREE from 'three';

// Segmente: a b c d e f g
const SEG = {
  0: 'abcdef', 1: 'bc', 2: 'abged', 3: 'abgcd', 4: 'fgbc', 5: 'afgcd',
  6: 'afgedc', 7: 'abc', 8: 'abcdefg', 9: 'abcdfg', '-': 'g', ' ': '',
};

/**
 * @param {object} o
 * @param {number} o.width  Breite in Welteinheiten
 * @param {number} o.height Höhe in Welteinheiten
 * @param {number} o.digits Anzahl Ziffernstellen
 * @param {string} o.unit   Einheit, rechts klein angezeigt (bei set() änderbar, z. B. µA ↔ mA)
 */
export function createDisplay({ width, height, digits = 4, unit = '', unitChars = unit.length, bg = '#9fc18a', ink = '#1f2a1a' }) {
  const DW = 12; // Pixel pro Ziffer
  const W = digits * DW + 4 + (unitChars ? unitChars * 7 + 4 : 0);
  const H = 22;
  const cv = document.createElement('canvas');
  cv.width = W;
  cv.height = H;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.NearestFilter;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = false;

  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }),
  );
  mesh.raycast = () => {};

  function digit(ch, x, y) {
    const s = SEG[ch] ?? '';
    const w = 8, h = 7, t = 2; // Segmentlänge / Dicke
    const r = (xx, yy, ww, hh) => g.fillRect(x + xx, y + yy, ww, hh);
    if (s.includes('a')) r(t, 0, w - t, t);
    if (s.includes('b')) r(w, t, t, h - t);
    if (s.includes('c')) r(w, h + t, t, h - t);
    if (s.includes('d')) r(t, 2 * h, w - t, t);
    if (s.includes('e')) r(0, h + t, t, h - t);
    if (s.includes('f')) r(0, t, t, h - t);
    if (s.includes('g')) r(t, h, w - t, t);
  }

  /** text z. B. "1.97" oder "--.--"; Punkte sitzen zwischen den Ziffern */
  function set(text, u = unit) {
    g.fillStyle = bg;
    g.fillRect(0, 0, W, H);
    g.fillStyle = ink;
    const chars = [];
    for (const ch of String(text)) {
      if (ch === '.' && chars.length) chars[chars.length - 1].dot = true;
      else chars.push({ ch, dot: false });
    }
    while (chars.length < digits) chars.unshift({ ch: ' ', dot: false });
    chars.slice(-digits).forEach(({ ch, dot }, i) => {
      const x = 3 + i * DW;
      digit(ch, x, 2);
      if (dot) g.fillRect(x + DW - 2, 2 + 14, 2, 2);
    });
    if (u) {
      g.font = 'bold 9px monospace';
      g.textBaseline = 'bottom';
      g.fillText(u, digits * DW + 5, H - 2);
    }
    tex.needsUpdate = true;
  }

  set(''.padStart(digits, ' '));
  return { mesh, set };
}
