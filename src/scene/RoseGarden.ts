import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { minDistToCurves, type CollisionWorld } from './CollisionSystem';
import { addMesh } from './GeometryFactories';
import { batchStaticMeshes } from './StaticBatcher';
import { getBaseTerrainHeight } from './WorldRegions';

export interface RoseGardenHandle {
  gardenGroup: THREE.Group;
  detailGroup: THREE.Group;
  update: (elapsed: number) => void;
}

interface FountainDropSpec {
  fx: number;
  fz: number;
  angle: number;
  phase: number;
}

export function buildRoseGarden(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  sharedRoseGeo: THREE.BufferGeometry,
  collision: CollisionWorld,
  clearPaths: THREE.Vector3[][],
  lanternLocations: [number, number][],
  isMobile = false
): RoseGardenHandle {
  const gardenGroup = new THREE.Group();
  worldGroup.add(gardenGroup);

  const staticGroup = new THREE.Group();
  gardenGroup.add(staticGroup);

  const detailGroup = new THREE.Group();
  gardenGroup.add(detailGroup);

  const isNearLantern = (x: number, z: number, minDist: number): boolean => {
    for (const [lx, lz] of lanternLocations) {
      if (Math.hypot(x - lx, z - lz) < minDist) return true;
    }
    return false;
  };

  // Ornate Lathe-Turned Multi-Tier Marble Fountains + 1 InstancedMesh Water Droplets
  const dropSpecs: FountainDropSpec[] = [];
  const fountainPts = [
    new THREE.Vector2(0.01, 0),
    new THREE.Vector2(0.82, 0),
    new THREE.Vector2(0.62, 0.45),
    new THREE.Vector2(0.42, 1.3),
    new THREE.Vector2(1.75, 1.95),
    new THREE.Vector2(1.82, 2.18),
    new THREE.Vector2(1.55, 2.2),
    new THREE.Vector2(0.46, 2.02),
    new THREE.Vector2(0.34, 2.85),
    new THREE.Vector2(0.95, 3.22),
    new THREE.Vector2(0.98, 3.36),
    new THREE.Vector2(0.25, 3.32),
    new THREE.Vector2(0.28, 3.85),
    new THREE.Vector2(0.02, 4.15),
  ];
  const fountainSculptGeo = new THREE.LatheGeometry(fountainPts, 24);
  const dropGeo = new THREE.SphereGeometry(0.1, 6, 6);
  const dropMat = new THREE.MeshBasicMaterial({ color: 0xe3f9ff, transparent: true, opacity: 0.88 });

  function buildMarbleFountain(fx: number, fz: number): void {
    const fg = new THREE.Group();
    fg.position.set(fx, 0, fz);
    addMesh(fg, new THREE.CylinderGeometry(3.85, 4.15, 0.72, 28), mats.marble, 0, 0.36, 0);
    addMesh(fg, new THREE.TorusGeometry(3.82, 0.18, 10, 28), mats.marble, 0, 0.72, 0, Math.PI / 2, 0, 0);
    const basinWater = addMesh(fg, new THREE.CylinderGeometry(3.55, 3.55, 0.55, 28), mats.water, 0, 0.46, 0);
    basinWater.userData.__noBatch = true;
    addMesh(fg, fountainSculptGeo, mats.marble, 0, 0.45, 0);
    for (let i = 0; i < 24; i++) {
      dropSpecs.push({ fx, fz, angle: (i / 24) * Math.PI * 2, phase: (i % 8) / 8 });
    }
    staticGroup.add(fg);
    collision.addCircle(fx, fz, 4.35);
  }
  buildMarbleFountain(-25.5, 14.5);
  buildMarbleFountain(26.5, 12.5);

  const dropInst = new THREE.InstancedMesh(dropGeo, dropMat, dropSpecs.length);
  dropInst.frustumCulled = false;
  dropInst.userData.__isEffect = true;
  detailGroup.add(dropInst);

  // Intricate Rose-Covered Garden Pergolas & Archways (relocated clear of Dance Plaza)
  const roseMats = [mats.roseRed, mats.rosePink, mats.roseWhite, mats.rosePeach];
  const pergolaPillars: [number, number][] = [];

  function buildRosePergola(ax: number, az: number, rotY: number): void {
    const ag = new THREE.Group();
    ag.position.set(ax, 0, az);
    ag.rotation.y = rotY;
    addMesh(ag, new THREE.TorusGeometry(2.6, 0.32, 10, 20, Math.PI), mats.hedge, 0, 2.35, 0);
    addMesh(ag, new THREE.CylinderGeometry(0.34, 0.42, 2.4, 10), mats.hedge, -2.6, 1.2, 0);
    addMesh(ag, new THREE.CylinderGeometry(0.34, 0.42, 2.4, 10), mats.hedge, 2.6, 1.2, 0);
    for (let r = 0; r < 24; r++) {
      const a = (r / 23) * Math.PI;
      const m = roseMats[r % roseMats.length];
      const zOff = r % 2 === 0 ? 0.32 : -0.32;
      addMesh(ag, sharedRoseGeo, m, Math.cos(a) * 2.66, 2.35 + Math.sin(a) * 2.66, zOff, Math.PI / 2, 0, a);
    }
    gardenGroup.add(ag);
    staticGroup.add(ag);

    // Register the two side pillars in CollisionWorld (allows walking under the arch)
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    for (const localX of [-2.6, 2.6]) {
      const px = ax + localX * cosY;
      const pz = az - localX * sinY;
      collision.addCircle(px, pz, 0.52);
      pergolaPillars.push([px, pz]);
    }
  }
  buildRosePergola(-19.6, 17.8, 0.62);
  buildRosePergola(-29, 3.5, 1.42);
  buildRosePergola(21, 22, -0.52);
  buildRosePergola(32, 3.5, -1.42);
  buildRosePergola(-1.5, 32.5, 0.06);

  const isNearPergolaPillar = (x: number, z: number, minDist: number): boolean => {
    for (const [px, pz] of pergolaPillars) {
      if (Math.hypot(x - px, z - pz) < minDist) return true;
    }
    return false;
  };

  // Manicured Boxwood Parterre Hedges (filtered clear of paths, road, plaza, fountains & lanterns)
  for (let i = 0; i < 18; i++) {
    const ang = (i / 18) * Math.PI * 2;
    if (ang > 0.65 && ang < 1.55) continue;
    const r = 24.8;
    const hx = Math.cos(ang) * r;
    const hz = Math.sin(ang) * r + 2;
    const rotY = -ang + Math.PI / 2;

    if (hz < -18) continue;
    if (Math.hypot(hx + 13.5, hz - 25.5) < 9.8) continue;
    if (Math.hypot(hx + 25.5, hz - 14.5) < 6.8) continue;
    if (Math.hypot(hx - 26.5, hz - 12.5) < 6.8) continue;
    if (collision.getDrivewayDistance(hx, hz) < 4.5) continue;
    if (isNearLantern(hx, hz, 2.5)) continue;
    if (minDistToCurves(hx, hz, clearPaths) < 2.8) continue;

    addMesh(staticGroup, new THREE.BoxGeometry(4.4, 1.15, 1.3), mats.hedge, hx, 0.58, hz, 0, rotY, 0);

    const halfLen = 2.0;
    const dx = Math.cos(rotY) * halfLen;
    const dz = -Math.sin(rotY) * halfLen;
    collision.addSegment(hx - dx, hz - dz, hx + dx, hz + dz, 0.78);
  }

  // Huge Rose Garden: Lush Bushes + 3D Instanced Roses (strictly clear of walk routes & props)
  const bushPositions: [number, number, number][] = [];
  for (let i = 0; i < 230; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 23.2 + Math.random() * 25.0;
    const bx = Math.cos(ang) * rad;
    const bz = Math.sin(ang) * rad + 4;
    if (bz < -21) continue;
    if (Math.hypot(bx, bz) < 24.2) continue;
    if (Math.hypot(bx + 25.5, bz - 14.5) < 6.0) continue;
    if (Math.hypot(bx - 26.5, bz - 12.5) < 6.0) continue;
    if (Math.hypot(bx + 13.5, bz - 25.5) < 9.8) continue;
    if (collision.getDrivewayDistance(bx, bz) < 4.6) continue;
    if (isNearLantern(bx, bz, 2.3)) continue;
    if (isNearPergolaPillar(bx, bz, 2.3)) continue;
    if (minDistToCurves(bx, bz, clearPaths) < 2.6) continue;
    const s = 0.85 + Math.random() * 0.95;
    bushPositions.push([bx, bz, s]);
    collision.addCircle(bx, bz, s * 0.98);
  }

  const bushGeo = new THREE.DodecahedronGeometry(1.0, 1);
  const bushInst = new THREE.InstancedMesh(bushGeo, mats.hedgeSway, bushPositions.length);
  bushInst.castShadow = true;
  bushInst.receiveShadow = true;
  const dummy = new THREE.Object3D();
  bushPositions.forEach(([bx, bz, s], i) => {
    dummy.position.set(bx, s * 0.5, bz);
    dummy.scale.set(s * 1.2, s * 0.78, s * 1.2);
    dummy.rotation.set(0, Math.random() * Math.PI, 0);
    dummy.updateMatrix();
    bushInst.setMatrixAt(i, dummy.matrix);
  });
  bushInst.instanceMatrix.needsUpdate = true;
  bushInst.computeBoundingSphere();
  gardenGroup.add(bushInst);

  // 4 Colors of Sculpted 3D Physical-Velvet Roses
  roseMats.forEach((rmat) => {
    const count = bushPositions.length * 2;
    const inst = new THREE.InstancedMesh(sharedRoseGeo, rmat, count);
    let idx = 0;
    bushPositions.forEach(([bx, bz, s]) => {
      for (let k = 0; k < 2; k++) {
        const ra = Math.random() * Math.PI * 2;
        const rr = Math.random() * s * 0.95;
        dummy.position.set(bx + Math.cos(ra) * rr, s * 0.56 + Math.random() * s * 0.55, bz + Math.sin(ra) * rr);
        const rs = 0.85 + Math.random() * 0.75;
        dummy.scale.set(rs, rs, rs);
        dummy.rotation.set((Math.random() - 0.5) * 0.9, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.9);
        dummy.updateMatrix();
        inst.setMatrixAt(idx++, dummy.matrix);
      }
    });
    inst.instanceMatrix.needsUpdate = true;
    inst.computeBoundingSphere();
    gardenGroup.add(inst);
  });

  // Sculpted Branching Storybook Oak, Blossom & Layered Cypress Trees
  function buildSculptedTree(
    parent: THREE.Object3D,
    tx: number,
    tz: number,
    type: 'cypress' | 'oak' | 'blossom',
    scale: number
  ): void {
    const ty = getBaseTerrainHeight(tx, tz);
    if (ty < 0.04) return; // Never spawn land trees inside river channels!
    const tg = new THREE.Group();
    tg.position.set(tx, ty, tz);
    tg.scale.setScalar(scale || 1.0);
    if (type === 'cypress') {
      addMesh(tg, new THREE.CylinderGeometry(0.22, 0.38, 1.8, 8), mats.woodDark, 0, 0.9, 0);
      for (let tier = 0; tier < 5; tier++) {
        const rad = 1.35 * (1 - tier * 0.17);
        const h = 2.6 - tier * 0.2;
        addMesh(tg, new THREE.ConeGeometry(rad, h, 10), tier % 2 === 0 ? mats.hedgeSway : mats.oakLeaf, 0, 2.2 + tier * 1.45, 0);
      }
    } else {
      addMesh(tg, new THREE.CylinderGeometry(0.26, 0.46, 3.4, 10), mats.woodDark, 0, 1.7, 0);
      addMesh(tg, new THREE.CylinderGeometry(0.12, 0.22, 2.1, 8), mats.woodDark, 0.55, 3.3, 0.2, 0.2, 0, -0.58);
      addMesh(tg, new THREE.CylinderGeometry(0.12, 0.22, 2.0, 8), mats.woodDark, -0.55, 3.2, -0.25, -0.25, 0, 0.6);
      const leafM = type === 'blossom' ? mats.blossom : mats.oakLeaf;
      const leafHi = type === 'blossom' ? mats.roseWhite : mats.oakLeafLight;
      const puffs: [number, number, number, number][] = [
        [0, 4.8, 0, 1.85],
        [-1.25, 4.1, 0.55, 1.35],
        [1.25, 4.2, -0.45, 1.4],
        [0.25, 4.3, 1.15, 1.3],
        [-0.45, 4.4, -1.1, 1.35],
        [0, 5.75, 0.15, 1.25],
      ];
      puffs.forEach(([px, py, pz, pr], pi) => {
        const m = addMesh(tg, new THREE.DodecahedronGeometry(pr, 1), pi % 3 === 0 ? leafHi : leafM, px, py, pz);
        m.scale.set(1.12, 0.85, 1.12);
      });
    }
    parent.add(tg);
    collision.addCircle(tx, tz, 0.65);
  }

  for (let t = 0; t < 32; t++) {
    const ang = (t / 32) * Math.PI * 2;
    const r = 47 + (t % 3) * 5.5;
    const tx = Math.cos(ang) * r;
    const tz = Math.sin(ang) * r;
    if (tz < -25 && tx > 4) continue;
    const kind = t % 5 === 0 ? 'blossom' : t % 2 === 0 ? 'oak' : 'cypress';
    buildSculptedTree(staticGroup, tx, tz, kind, 0.92 + (t % 4) * 0.14);
  }

  batchStaticMeshes(staticGroup);

  // 3D Wind-Swayed Instanced Grass Tufts (mobile scales count smoothly with fuller blades)
  const grassBladeCount = isMobile ? 960 : 1600;
  const bladeGeo = new THREE.ConeGeometry(isMobile ? 0.17 : 0.14, 0.94, 4);
  bladeGeo.translate(0, 0.47, 0);
  const grassTufts = new THREE.InstancedMesh(bladeGeo, mats.grassTuft, grassBladeCount);
  let gIdx = 0;
  for (let i = 0; i < grassBladeCount; i++) {
    const ang = Math.random() * Math.PI * 2;
    const rad = 22.5 + Math.random() * 30;
    const gx = Math.cos(ang) * rad;
    const gz = Math.sin(ang) * rad + 4;
    if (Math.hypot(gx + 13.5, gz - 25.5) < 7.8) continue;
    if (Math.hypot(gx + 25.5, gz - 14.5) < 4.5) continue;
    if (Math.hypot(gx - 26.5, gz - 12.5) < 4.5) continue;
    if (collision.getDrivewayDistance(gx, gz) < 3.6) continue;
    dummy.position.set(gx, 0.02, gz);
    dummy.scale.set(0.7 + Math.random() * 0.8, 0.6 + Math.random() * 1.1, 0.7 + Math.random() * 0.8);
    dummy.rotation.set((Math.random() - 0.5) * 0.35, Math.random() * Math.PI * 2, (Math.random() - 0.5) * 0.35);
    dummy.updateMatrix();
    grassTufts.setMatrixAt(gIdx++, dummy.matrix);
  }
  grassTufts.count = gIdx;
  grassTufts.instanceMatrix.needsUpdate = true;
  grassTufts.computeBoundingSphere();
  grassTufts.receiveShadow = true;
  detailGroup.add(grassTufts);

  // Pastel Meadow Wildflowers swaying gently in the grass
  const flowerGeo = new THREE.DodecahedronGeometry(0.14, 0);
  flowerGeo.translate(0, 0.42, 0);
  const flowerMats = [mats.wildflowerPink, mats.wildflowerGold, mats.wildflowerBlue];
  for (const fMat of flowerMats) {
    const fCount = isMobile ? 56 : 85;
    const fInst = new THREE.InstancedMesh(flowerGeo, fMat, fCount);
    let fIdx = 0;
    for (let i = 0; i < fCount; i++) {
      const ang = Math.random() * Math.PI * 2;
      const rad = 23.0 + Math.random() * 28;
      const fx = Math.cos(ang) * rad;
      const fz = Math.sin(ang) * rad + 4;
      if (Math.hypot(fx + 13.5, fz - 25.5) < 8.0) continue;
      if (Math.hypot(fx + 25.5, fz - 14.5) < 4.8) continue;
      if (Math.hypot(fx - 26.5, fz - 12.5) < 4.8) continue;
      if (collision.getDrivewayDistance(fx, fz) < 3.8) continue;
      dummy.position.set(fx, 0.02, fz);
      const fs = 0.75 + Math.random() * 0.65;
      dummy.scale.set(fs, fs, fs);
      dummy.rotation.set(0, Math.random() * Math.PI * 2, 0);
      dummy.updateMatrix();
      fInst.setMatrixAt(fIdx++, dummy.matrix);
    }
    fInst.count = fIdx;
    fInst.instanceMatrix.needsUpdate = true;
    fInst.computeBoundingSphere();
    detailGroup.add(fInst);
  }

  return {
    gardenGroup,
    detailGroup,
    update(elapsed: number) {
      if (!detailGroup.visible) return;
      for (let i = 0; i < dropSpecs.length; i++) {
        const dObj = dropSpecs[i];
        const t = (elapsed * 0.52 + dObj.phase) % 1;
        const r = 0.25 + t * 2.45;
        const y = 4.45 + Math.sin(t * Math.PI) * 1.4 - t * 3.85;
        dummy.position.set(
          dObj.fx + Math.cos(dObj.angle) * r,
          Math.max(0.65, y),
          dObj.fz + Math.sin(dObj.angle) * r
        );
        dummy.scale.setScalar(1);
        dummy.rotation.set(0, 0, 0);
        dummy.updateMatrix();
        dropInst.setMatrixAt(i, dummy.matrix);
      }
      dropInst.instanceMatrix.needsUpdate = true;
    },
  };
}
