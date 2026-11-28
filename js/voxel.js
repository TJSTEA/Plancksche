// Voxel-Hilfsfunktionen: Modelle werden Würfel für Würfel beschrieben
// und am Ende als ein einziges InstancedMesh gezeichnet (1 Draw-Call pro Modell).
import * as THREE from 'three';

const UNIT_BOX = new THREE.BoxGeometry(1, 1, 1);
const key = (x, y, z) => `${x},${y},${z}`;

// Deterministisches "Rauschen" pro Voxel, damit Flächen leicht lebendig wirken
function hash(x, y, z) {
  let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
}

export class VoxelBuilder {
  /**
   * @param {number} size Kantenlänge eines Voxels in Welteinheiten
   */
  constructor(size = 0.1) {
    this.size = size;
    this.cells = new Map();
  }

  /** Setzt einen Würfel an Gitterposition (x, y, z). farbe: Hex-Zahl oder CSS-String. */
  voxel(x, y, z, farbe) {
    this.cells.set(key(x, y, z), { x, y, z, color: new THREE.Color(farbe) });
    return this;
  }

  /** Füllt einen Quader von (x0,y0,z0) bis einschließlich (x1,y1,z1). */
  box(x0, y0, z0, x1, y1, z1, farbe) {
    for (let x = Math.min(x0, x1); x <= Math.max(x0, x1); x++)
      for (let y = Math.min(y0, y1); y <= Math.max(y0, y1); y++)
        for (let z = Math.min(z0, z1); z <= Math.max(z0, z1); z++)
          this.voxel(x, y, z, typeof farbe === 'function' ? farbe(x, y, z) : farbe);
    return this;
  }

  remove(x, y, z) {
    this.cells.delete(key(x, y, z));
    return this;
  }

  has(x, y, z) {
    return this.cells.has(key(x, y, z));
  }

  /**
   * Erzeugt das InstancedMesh.
   * - Voxel, die komplett eingeschlossen sind, werden weggelassen (unsichtbar).
   * - Kanten- und Eck-Voxel werden etwas dunkler gefärbt (Ambient-Occlusion-Look).
   */
  build({ material, jitter = 0.04, ao = 0.09, castShadow = true, receiveShadow = true } = {}) {
    const visible = [];
    for (const c of this.cells.values()) {
      const px = this.has(c.x + 1, c.y, c.z), nx = this.has(c.x - 1, c.y, c.z);
      const py = this.has(c.x, c.y + 1, c.z), ny = this.has(c.x, c.y - 1, c.z);
      const pz = this.has(c.x, c.y, c.z + 1), nz = this.has(c.x, c.y, c.z - 1);
      if (px && nx && py && ny && pz && nz) continue;
      const exposedAxes = (!px || !nx) + (!py || !ny) + (!pz || !nz);
      visible.push({ c, exposedAxes });
    }

    const mat = material ?? new THREE.MeshLambertMaterial({ color: 0xffffff, flatShading: true });
    const mesh = new THREE.InstancedMesh(UNIT_BOX, mat, visible.length);
    const m = new THREE.Matrix4();
    const col = new THREE.Color();
    const s = this.size;

    visible.forEach(({ c, exposedAxes }, i) => {
      m.makeScale(s, s, s).setPosition((c.x + 0.5) * s, (c.y + 0.5) * s, (c.z + 0.5) * s);
      mesh.setMatrixAt(i, m);
      const shade = (1 - ao * Math.max(0, exposedAxes - 1)) * (1 - jitter + 2 * jitter * hash(c.x, c.y, c.z));
      mesh.setColorAt(i, col.copy(c.color).multiplyScalar(shade));
    });

    mesh.instanceMatrix.needsUpdate = true;
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    mesh.userData.voxelSize = s;
    mesh.computeBoundingBox();
    mesh.computeBoundingSphere();
    return mesh;
  }
}

/**
 * Pixel-Outline per "Inverted Hull": eine etwas größere Kopie jedes Voxels,
 * nur die Rückseiten gezeichnet. Damit die Hüllen nicht zwischen den Voxeln
 * durchblitzen, markiert das Bauteil seine Pixel im Stencil-Puffer (ref) und
 * die Hülle wird nur *außerhalb* davon gezeichnet → Rand nur an der Silhouette.
 * @param {THREE.Mesh[]} meshes  Voxel-Meshes des Bauteils (müssen schon in der Szene-Hierarchie hängen)
 * @param {number} ref  eindeutige Stencil-Nummer des Bauteils (1–255)
 */
export const OUTLINE_COLOR = new THREE.Color(0xffd23f);

export function createOutline(meshes, ref, thickness = 0.035) {
  const hullMaterial = new THREE.MeshBasicMaterial({
    color: OUTLINE_COLOR,
    side: THREE.BackSide,
    stencilWrite: true,
    stencilRef: ref,
    stencilFunc: THREE.NotEqualStencilFunc,
    stencilFail: THREE.KeepStencilOp,
    stencilZFail: THREE.KeepStencilOp,
    stencilZPass: THREE.KeepStencilOp,
  });
  // Nur Voxel-Modelle (InstancedMesh) bekommen eine Hülle; unsichtbare Klickflächen nicht
  const hulls = meshes.filter((m) => m.isInstancedMesh).map((mesh) => {
    const m = mesh.material;
    m.stencilWrite = true;
    m.stencilRef = ref;
    m.stencilFunc = THREE.AlwaysStencilFunc;
    m.stencilZPass = THREE.ReplaceStencilOp;

    const s = mesh.userData.voxelSize ?? 1;
    const f = 1 + (2 * thickness) / s;
    const hull = new THREE.InstancedMesh(new THREE.BoxGeometry(f, f, f), hullMaterial, mesh.count);
    hull.instanceMatrix = mesh.instanceMatrix; // gleiche Positionen, kein Kopieren nötig
    hull.raycast = () => {}; // Outline soll nie angeklickt werden
    hull.frustumCulled = mesh.frustumCulled; // bewegte Teilchen: nie wegclippen
    hull.renderOrder = 10; // nach dem Bauteil zeichnen, damit der Stencil schon gesetzt ist
    hull.position.copy(mesh.position);
    hull.quaternion.copy(mesh.quaternion);
    hull.scale.copy(mesh.scale);
    hull.visible = false;
    mesh.parent.add(hull); // als Geschwister → bewegt sich mit (z. B. Drehknopf)
    return hull;
  });
  let visible = false;
  return {
    get visible() {
      return visible;
    },
    set visible(v) {
      visible = v;
      for (const h of hulls) h.visible = v;
    },
  };
}
