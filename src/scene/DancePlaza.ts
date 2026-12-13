import * as THREE from 'three';
import type { BlessingLantern } from '../types';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from './CollisionSystem';
import { addMesh } from './GeometryFactories';
import { batchStaticMeshes } from './StaticBatcher';

export interface DancePlazaHandle {
  dancePlaza: THREE.Group;
  danceLight: THREE.PointLight;
  sharedLanternLight: THREE.PointLight;
  blessingLanterns: BlessingLantern[];
  lanternLocations: [number, number][];
  lightLantern: (lantern: BlessingLantern) => void;
  update: (playerPos: THREE.Vector3) => void;
}

export function buildDancePlazaAndLanterns(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  sharedRoseGeo: THREE.BufferGeometry,
  collision: CollisionWorld
): DancePlazaHandle {
  const dancePlaza = new THREE.Group();
  dancePlaza.position.set(-13.5, 0, 25.5);
  worldGroup.add(dancePlaza);

  // Spacious stepped circular Carrara marble dance floor with golden inlay rings
  addMesh(dancePlaza, new THREE.CylinderGeometry(7.2, 7.6, 0.36, 40), mats.marble, 0, 0.18, 0);
  addMesh(dancePlaza, new THREE.CylinderGeometry(6.6, 6.8, 0.18, 40), mats.stoneTrim, 0, 0.42, 0);
  addMesh(dancePlaza, new THREE.TorusGeometry(5.6, 0.06, 8, 48), mats.gold, 0, 0.52, 0, Math.PI / 2, 0, 0);
  addMesh(dancePlaza, new THREE.TorusGeometry(2.8, 0.05, 8, 36), mats.gold, 0, 0.52, 0, Math.PI / 2, 0, 0);

  // Warm romantic plaza uplight
  const danceLight = new THREE.PointLight(0xffcf96, 8.5, 22, 1.4);
  danceLight.position.set(0, 6.2, 1.5);
  dancePlaza.add(danceLight);

  // Rose-draped Marble Colonnade Terrace on the left side + collision registration
  const terraceColPositions: [number, number][] = [
    [-5.6, -2.6],
    [-6.2, 0.0],
    [-5.4, 2.6],
  ];
  terraceColPositions.forEach(([cx, cz]) => {
    addMesh(dancePlaza, new THREE.CylinderGeometry(0.32, 0.36, 5.4, 16), mats.marble, cx, 3.1, cz);
    addMesh(dancePlaza, new THREE.CylinderGeometry(0.46, 0.34, 0.36, 16), mats.marble, cx, 5.8, cz);
    addMesh(dancePlaza, new THREE.CylinderGeometry(0.44, 0.48, 0.42, 16), mats.marble, cx, 0.68, cz);
    collision.addCircle(-13.5 + cx, 25.5 + cz, 0.58);
    for (let r = 0; r < 7; r++) {
      const ra = r * 1.1;
      const ry = 1.1 + r * 0.62;
      addMesh(
        dancePlaza,
        sharedRoseGeo,
        r % 2 === 0 ? mats.roseRed : mats.rosePink,
        cx + Math.cos(ra) * 0.38,
        ry,
        cz + Math.sin(ra) * 0.38,
        0.7,
        ra,
        0
      );
    }
  });
  addMesh(dancePlaza, new THREE.BoxGeometry(0.28, 0.95, 5.4), mats.marble, -5.8, 0.95, 0);
  collision.addSegment(-19.3, 22.8, -19.3, 28.2, 0.35);

  // 5 Interactive Rose Blessing Lanterns placed clear of roads, fountains, and stroll routes
  const sharedLanternLight = new THREE.PointLight(0xffcf7a, 0, 18, 1.35);
  worldGroup.add(sharedLanternLight);

  const lanternLocations: [number, number][] = [
    [-21.5, 23.5],
    [-21.8, 9.2],
    [-3.5, 29.5],
    [21.8, 26.8],
    [21.2, 16.5],
  ];
  const blessingLanterns: BlessingLantern[] = [];
  lanternLocations.forEach(([lx, lz], idx) => {
    const lg = new THREE.Group();
    lg.position.set(lx, 0, lz);
    addMesh(lg, new THREE.CylinderGeometry(0.28, 0.38, 0.45, 10), mats.marble, 0, 0.22, 0);
    addMesh(lg, new THREE.CylinderGeometry(0.06, 0.08, 2.2, 8), mats.gold, 0, 1.5, 0);
    const orbMat = new THREE.MeshStandardMaterial({
      color: 0xffd1e0,
      emissive: 0xff6b9d,
      emissiveIntensity: 0.32,
      roughness: 0.2,
    });
    const orb = addMesh(lg, new THREE.OctahedronGeometry(0.32, 1), orbMat, 0, 2.75, 0);
    orb.userData.__noBatch = true;
    addMesh(lg, new THREE.ConeGeometry(0.36, 0.32, 6), mats.gold, 0, 3.16, 0);

    const haloMat = (mats.glowHaloPink as THREE.SpriteMaterial).clone();
    haloMat.opacity = 0.45;
    const halo = new THREE.Sprite(haloMat);
    halo.position.set(0, 2.75, 0);
    halo.scale.set(1.25, 1.25, 1);
    halo.userData.__isEffect = true;
    lg.add(halo);

    worldGroup.add(lg);
    batchStaticMeshes(lg);
    collision.addCircle(lx, lz, 0.52);
    blessingLanterns.push({ group: lg, orb, orbMat, halo, lit: false, id: idx, x: lx, z: lz });
  });

  batchStaticMeshes(dancePlaza);

  return {
    dancePlaza,
    danceLight,
    sharedLanternLight,
    blessingLanterns,
    lanternLocations,
    lightLantern(l: BlessingLantern) {
      l.lit = true;
      l.orbMat.emissive.setHex(0xffbe55);
      l.orbMat.emissiveIntensity = 2.6;
      const hm = l.halo.material as THREE.SpriteMaterial;
      hm.map = mats.glowHaloGold.map;
      hm.opacity = 0.92;
      hm.needsUpdate = true;
      l.halo.scale.set(2.9, 2.9, 1);
    },
    update(playerPos: THREE.Vector3) {
      let nearest: BlessingLantern | null = null;
      let bestD = 18;
      for (const l of blessingLanterns) {
        if (!l.lit) continue;
        const d = Math.hypot(playerPos.x - l.x, playerPos.z - l.z);
        if (d < bestD) {
          bestD = d;
          nearest = l;
        }
      }
      if (nearest) {
        sharedLanternLight.position.set(nearest.x, 2.85, nearest.z);
        sharedLanternLight.intensity = 16;
      } else {
        sharedLanternLight.intensity = 0;
      }
    },
  };
}
