import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { addMesh } from './GeometryFactories';

export interface DistantKingdomHandle {
  kingdomGroup: THREE.Group;
  update: (elapsed: number) => void;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

export function buildDistantKingdom(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary
): DistantKingdomHandle {
  const kingdomGroup = new THREE.Group();
  kingdomGroup.position.set(38, 0, -58);
  worldGroup.add(kingdomGroup);

  // Cute stone footbridge crossing the winding river toward the distant kingdom
  const bridge = new THREE.Group();
  bridge.position.set(22, 0.5, -37.5);
  bridge.rotation.y = 0.38;
  addMesh(bridge, new THREE.BoxGeometry(3.2, 0.45, 11.5), mats.stoneTrim, 0, 0.5, 0);
  addMesh(bridge, new THREE.BoxGeometry(0.32, 0.9, 11.5), mats.stoneTrim, -1.45, 1.0, 0);
  addMesh(bridge, new THREE.BoxGeometry(0.32, 0.9, 11.5), mats.stoneTrim, 1.45, 1.0, 0);
  worldGroup.add(bridge);

  const smokePuffs: SmokePuff[] = [];
  const cottages: [number, number, number, number, number, boolean][] = [
    [0, 0, 3.0, 3.6, 3.0, true],
    [-7.2, 3.8, 3.4, 2.3, 2.8, false],
    [6.4, 4.4, 3.6, 2.4, 2.9, false],
    [-10.2, -2.5, 3.1, 2.1, 2.6, false],
    [10.4, -1.8, 3.3, 2.2, 2.7, false],
    [-3.8, -7.2, 3.7, 2.5, 2.9, false],
    [4.8, -7.6, 3.2, 2.1, 2.7, false],
    [12.5, 5.5, 2.8, 2.0, 2.4, false],
    [-12.4, 6.2, 2.9, 2.0, 2.5, false],
    [-1.4, 8.8, 3.0, 2.1, 2.5, false],
    [8.2, -10.5, 2.8, 1.9, 2.4, false],
    [-8.6, -9.8, 2.9, 2.0, 2.5, false],
    [14.2, -6.4, 2.6, 1.9, 2.3, false],
    [-14.5, 1.2, 2.7, 1.9, 2.4, false],
  ];

  cottages.forEach(([cx, cz, w, h, dLen, isSpire], idx) => {
    const cg = new THREE.Group();
    const knollY = Math.max(1.2, (1 - Math.hypot(cx, cz) / 26) * 4.2 + 1.1);
    cg.position.set(cx, knollY, cz);
    cg.rotation.y = (idx * 0.72) % Math.PI;
    if (isSpire) {
      addMesh(cg, new THREE.BoxGeometry(2.6, 6.8, 2.6), mats.cottageWall, 0, 3.4, 0);
      addMesh(cg, new THREE.ConeGeometry(2.3, 5.0, 4), mats.roofTeal, 0, 9.3, 0, 0, Math.PI / 4, 0);
      addMesh(cg, new THREE.CylinderGeometry(0.05, 0.08, 1.4, 6), mats.gold, 0, 12.4, 0);
      addMesh(cg, new THREE.BoxGeometry(0.75, 1.2, 2.72), mats.windowGlow, 0, 4.6, 0);
    } else {
      addMesh(cg, new THREE.BoxGeometry(w, h, dLen), mats.cottageWall, 0, h / 2, 0);
      addMesh(cg, new THREE.BoxGeometry(w + 0.08, 0.16, dLen + 0.08), mats.woodDark, 0, h * 0.92, 0);
      const rMat = idx % 2 === 0 ? mats.cottageRoof1 : mats.cottageRoof2;
      const roof = addMesh(
        cg,
        new THREE.ConeGeometry(Math.max(w, dLen) * 0.8, h * 0.98, 4),
        rMat,
        0,
        h + h * 0.46,
        0,
        0,
        Math.PI / 4,
        0
      );
      roof.scale.set(1, 1, dLen / w);
      if (idx % 3 === 0) {
        addMesh(cg, new THREE.BoxGeometry(0.45, 1.4, 0.45), mats.stone, w * 0.25, h + 0.85, 0);
        const puff = new THREE.Mesh(
          new THREE.SphereGeometry(0.32, 8, 8),
          new THREE.MeshBasicMaterial({ color: 0xfff5ec, transparent: true, opacity: 0.45 })
        );
        puff.position.set(w * 0.25, h + 1.8, 0);
        cg.add(puff);
        smokePuffs.push({ mesh: puff, baseY: h + 1.8, phase: idx * 0.4 });
      }
      addMesh(cg, new THREE.BoxGeometry(0.55, 0.68, dLen + 0.08), mats.windowGlow, -w * 0.22, h * 0.54, 0);
      addMesh(cg, new THREE.BoxGeometry(0.55, 0.68, dLen + 0.08), mats.windowGlow, w * 0.22, h * 0.54, 0);
    }
    kingdomGroup.add(cg);
  });

  // Village miniature pine & round trees
  for (let k = 0; k < 24; k++) {
    const ka = (k / 24) * Math.PI * 2;
    const kr = 12 + (k % 4) * 3.2;
    const kx = Math.cos(ka) * kr;
    const kz = Math.sin(ka) * kr;
    const ky = Math.max(1.2, (1 - kr / 26) * 4.2 + 1.1);
    addMesh(kingdomGroup, new THREE.ConeGeometry(1.0, 3.6, 8), mats.hedge, kx, ky + 1.8, kz);
  }

  return {
    kingdomGroup,
    update(elapsed: number) {
      for (const sp of smokePuffs) {
        const st = (elapsed * 0.35 + sp.phase) % 1;
        sp.mesh.position.y = sp.baseY + st * 2.8;
        sp.mesh.scale.setScalar(0.7 + st * 1.3);
        (sp.mesh.material as THREE.MeshBasicMaterial).opacity = (1 - st) * 0.45;
      }
    },
  };
}
