// Text als Sprite (immer zur Kamera gedreht) – für Beschriftungen in der 3D-Szene
import * as THREE from 'three';

export function textSprite(text, { height = 0.45, color = '#f3f1ea', bg = 'rgba(12,14,28,0.78)' } = {}) {
  const cv = document.createElement('canvas');
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthWrite: false, transparent: true }));
  sprite.raycast = () => {};
  sprite.renderOrder = 20;
  function draw(t) {
    const px = 44;
    const font = `800 ${px}px Nunito, system-ui, sans-serif`;
    g.font = font;
    const w = Math.ceil(g.measureText(t).width) + 28;
    cv.width = w;
    cv.height = px + 20;
    g.font = font;
    if (bg) {
      g.fillStyle = bg;
      g.fillRect(0, 0, cv.width, cv.height);
    }
    g.fillStyle = color;
    g.textBaseline = 'middle';
    g.fillText(t, 14, cv.height / 2 + 2);
    tex.needsUpdate = true;
    sprite.scale.set((height * cv.width) / cv.height, height, 1);
  }
  draw(text);
  sprite.userData.setText = draw;
  return sprite;
}
