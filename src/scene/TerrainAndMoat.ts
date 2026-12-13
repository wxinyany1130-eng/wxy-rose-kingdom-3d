import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from './CollisionSystem';
import { addMesh } from './GeometryFactories';
import { batchStaticMeshes } from './StaticBatcher';

export interface TerrainAndMoatHandle {
  drivewayCurve: THREE.CatmullRomCurve3;
  townRoadCurve: THREE.CatmullRomCurve3;
  update: (dt: number, elapsed: number) => void;
}

interface SwanEntry {
  group: THREE.Group;
  angle: number;
  radius: number;
  speed: number;
}

export function buildTerrainAndMoat(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  collision: CollisionWorld
): TerrainAndMoatHandle {
  // Walkable Valley Road connecting NE Rose Garden -> River Stone Bridge -> Rose Valley Town
  const townRoadCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(21.0, 0.12, -21.0),
    new THREE.Vector3(23.5, 0.48, -30.0),
    new THREE.Vector3(26.2, 1.24, -39.5),
    new THREE.Vector3(31.0, 1.06, -46.5),
    new THREE.Vector3(34.8, 1.02, -50.8),
  ]);
  collision.setTownRoadCurve(townRoadCurve);

  // Undulating meadow terrain (flat in castle garden & Rose Valley Town plaza)
  const terrainGeo = new THREE.PlaneGeometry(340, 340, 96, 96);
  terrainGeo.rotateX(-Math.PI / 2);
  const tPos = terrainGeo.attributes.position;
  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const distFromCastle = Math.hypot(x, z - 4);
    const distTown = Math.hypot(x - 38, z + 58);
    let h = 0;
    if (distFromCastle > 46) {
      const blend = Math.min(1, (distFromCastle - 46) / 38);
      h =
        (Math.sin(x * 0.045) * Math.cos(z * 0.04) * 7.5 +
          Math.sin(x * 0.022 + z * 0.028) * 5.5 +
          3.2) *
        blend;
      const riverZ = -34 - Math.sin((x + 20) * 0.035) * 14 - Math.max(0, x - 20) * 0.42;
      const distRiver = Math.abs(z - riverZ);
      if (distRiver < 11 && distTown > 22) {
        h *= Math.pow(distRiver / 11, 1.8);
      }
      if (distTown <= 24.5) {
        h = 0.96;
      } else if (distTown < 33) {
        const t = (distTown - 24.5) / 8.5;
        h = 0.96 + (h - 0.96) * (t * t * (3 - 2 * t));
      }
    }
    tPos.setY(i, h);
  }
  terrainGeo.computeVertexNormals();
  const terrainMesh = new THREE.Mesh(terrainGeo, mats.grass);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // Sparkling winding river across the valley
  const riverCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(-120, 0.14, -28),
    new THREE.Vector3(-55, 0.14, -38),
    new THREE.Vector3(-5, 0.14, -30),
    new THREE.Vector3(24, 0.14, -38),
    new THREE.Vector3(58, 0.14, -54),
    new THREE.Vector3(105, 0.14, -84),
  ]);
  const rPts = riverCurve.getPoints(72);
  const rVerts: number[] = [];
  const rIdx: number[] = [];
  for (let i = 0; i < rPts.length; i++) {
    const p = rPts[i];
    const next = rPts[Math.min(i + 1, rPts.length - 1)];
    const prev = rPts[Math.max(i - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(5.2);
    rVerts.push(p.x + perp.x, 0.15, p.z + perp.z);
    rVerts.push(p.x - perp.x, 0.15, p.z - perp.z);
    if (i < rPts.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const dI = a + 3;
      rIdx.push(a, b, c, b, dI, c);
    }
  }
  const riverGeo = new THREE.BufferGeometry();
  riverGeo.setAttribute('position', new THREE.Float32BufferAttribute(rVerts, 3));
  riverGeo.setIndex(rIdx);
  riverGeo.computeVertexNormals();
  const riverMesh = new THREE.Mesh(riverGeo, mats.water);
  riverMesh.receiveShadow = true;
  worldGroup.add(riverMesh);

  const trimBatchGroup = new THREE.Group();
  worldGroup.add(trimBatchGroup);

  // Castle elevated stone plinth & moat
  addMesh(trimBatchGroup, new THREE.CylinderGeometry(16.8, 18.2, 1.5, 40), mats.stone, 0, 0.75, 0);
  addMesh(trimBatchGroup, new THREE.CylinderGeometry(17.2, 17.0, 0.35, 40), mats.stoneTrim, 0, 1.55, 0);

  const moat = new THREE.Mesh(new THREE.RingGeometry(17.2, 22.0, 64), mats.water);
  moat.rotation.x = -Math.PI / 2;
  moat.position.set(0, 0.16, 0);
  moat.receiveShadow = true;
  worldGroup.add(moat);

  const moatRim = new THREE.Mesh(new THREE.TorusGeometry(22.2, 0.48, 12, 56), mats.stoneTrim);
  moatRim.rotation.x = Math.PI / 2;
  moatRim.position.set(0, 0.42, 0);
  moatRim.castShadow = true;
  moatRim.receiveShadow = true;
  trimBatchGroup.add(moatRim);

  // Graceful 3D White Swans gliding peacefully on the castle moat
  const swans: SwanEntry[] = [];
  [0.42, 2.35].forEach((startAng, si) => {
    const sg = new THREE.Group();
    sg.userData.__noBatch = true;
    const body = addMesh(sg, new THREE.SphereGeometry(0.55, 14, 12), mats.horseWhite, 0, 0.35, 0);
    body.scale.set(0.85, 0.72, 1.35);
    const neckCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.45, 0.55),
      new THREE.Vector3(0, 1.05, 0.72),
      new THREE.Vector3(0, 1.38, 0.52),
      new THREE.Vector3(0, 1.28, 0.84),
    ]);
    addMesh(sg, new THREE.TubeGeometry(neckCurve, 12, 0.1, 8, false), mats.horseWhite, 0, 0, 0);
    addMesh(sg, new THREE.ConeGeometry(0.08, 0.22, 6), mats.gold, 0, 1.24, 0.96, Math.PI / 2, 0, 0);
    addMesh(sg, new THREE.SphereGeometry(0.42, 10, 8), mats.horseWhite, -0.32, 0.52, -0.1, 0, 0, 0.35);
    addMesh(sg, new THREE.SphereGeometry(0.42, 10, 8), mats.horseWhite, 0.32, 0.52, -0.1, 0, 0, -0.35);
    worldGroup.add(sg);
    swans.push({ group: sg, angle: startAng, radius: 19.4 + si * 0.6, speed: 0.042 + si * 0.014 });
  });

  // Sweeping curved stone carriage road & arched parapet walls leading up to the castle gate
  const drivewayCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(24, 0.22, 37),
    new THREE.Vector3(16.5, 0.35, 29),
    new THREE.Vector3(7.5, 0.68, 22.5),
    new THREE.Vector3(1.6, 1.25, 16.5),
    new THREE.Vector3(0, 1.65, 10.6),
  ]);
  collision.setDrivewayCurve(drivewayCurve);
  const dPts = drivewayCurve.getPoints(56);
  const dVerts: number[] = [];
  const dUvs: number[] = [];
  const dIdx: number[] = [];
  const roadW = 2.8;
  for (let i = 0; i < dPts.length; i++) {
    const p = dPts[i];
    const next = dPts[Math.min(i + 1, dPts.length - 1)];
    const prev = dPts[Math.max(i - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(roadW);
    dVerts.push(p.x + perp.x, p.y, p.z + perp.z);
    dVerts.push(p.x - perp.x, p.y, p.z - perp.z);
    dUvs.push(0, i * 0.22, 1, i * 0.22);
    if (i < dPts.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const dI = a + 3;
      dIdx.push(a, c, b, b, c, dI);
    }
  }
  const roadGeo = new THREE.BufferGeometry();
  roadGeo.setAttribute('position', new THREE.Float32BufferAttribute(dVerts, 3));
  roadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(dUvs, 2));
  roadGeo.setIndex(dIdx);
  roadGeo.computeVertexNormals();
  const roadMesh = new THREE.Mesh(roadGeo, mats.cobble);
  roadMesh.receiveShadow = true;
  trimBatchGroup.add(roadMesh);

  // Continuous low stone parapet walls & carved pillars flanking the curved driveway
  const parapetL: THREE.Vector3[] = [];
  const parapetR: THREE.Vector3[] = [];
  dPts.forEach((p, idx) => {
    const next = dPts[Math.min(idx + 1, dPts.length - 1)];
    const prev = dPts[Math.max(idx - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(roadW + 0.25);
    parapetL.push(new THREE.Vector3(p.x + perp.x, p.y + 0.45, p.z + perp.z));
    parapetR.push(new THREE.Vector3(p.x - perp.x, p.y + 0.45, p.z - perp.z));
    if (idx % 7 === 0 && idx > 3 && idx < 52) {
      [1, -1].forEach((side) => {
        const lx = p.x + perp.x * side;
        const lz = p.z + perp.z * side;
        addMesh(trimBatchGroup, new THREE.BoxGeometry(0.55, 1.25, 0.55), mats.stoneTrim, lx, p.y + 0.55, lz);
        if (idx % 14 === 0) {
          addMesh(trimBatchGroup, new THREE.CylinderGeometry(0.06, 0.09, 2.3, 8), mats.gold, lx, p.y + 2.3, lz);
          addMesh(trimBatchGroup, new THREE.OctahedronGeometry(0.26, 0), mats.windowGlow, lx, p.y + 3.55, lz);
          addMesh(trimBatchGroup, new THREE.ConeGeometry(0.32, 0.32, 6), mats.gold, lx, p.y + 3.88, lz);
        } else {
          addMesh(trimBatchGroup, new THREE.SphereGeometry(0.24, 10, 8), mats.stoneTrim, lx, p.y + 1.28, lz);
        }
      });
    }
  });

  const wallCurveL = new THREE.CatmullRomCurve3(parapetL);
  const wallCurveR = new THREE.CatmullRomCurve3(parapetR);
  addMesh(trimBatchGroup, new THREE.TubeGeometry(wallCurveL, 48, 0.24, 6, false), mats.stoneTrim, 0, 0, 0);
  addMesh(trimBatchGroup, new THREE.TubeGeometry(wallCurveR, 48, 0.24, 6, false), mats.stoneTrim, 0, 0, 0);
  collision.addPolyline(parapetL, 0.45);
  collision.addPolyline(parapetR, 0.45);

  // Garden concentric cobblestone path
  const gardenRing = new THREE.Mesh(new THREE.RingGeometry(28.0, 31.2, 64), mats.cobble);
  gardenRing.rotation.x = -Math.PI / 2;
  gardenRing.position.set(0, 0.08, 4);
  gardenRing.receiveShadow = true;
  trimBatchGroup.add(gardenRing);

  // Continuous Cobblestone Town Valley Road + Low Curb Railings over the River Bridge
  const trPts = townRoadCurve.getPoints(48);
  const trVerts: number[] = [];
  const trUvs: number[] = [];
  const trIdx: number[] = [];
  const trHalfW = 2.65;
  for (let i = 0; i < trPts.length; i++) {
    const p = trPts[i];
    const next = trPts[Math.min(i + 1, trPts.length - 1)];
    const prev = trPts[Math.max(i - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(trHalfW);
    trVerts.push(p.x + perp.x, p.y, p.z + perp.z);
    trVerts.push(p.x - perp.x, p.y, p.z - perp.z);
    trUvs.push(0, i * 0.25, 1, i * 0.25);
    if (i < trPts.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const dI = a + 3;
      trIdx.push(a, c, b, b, c, dI);
    }
  }
  const townRoadGeo = new THREE.BufferGeometry();
  townRoadGeo.setAttribute('position', new THREE.Float32BufferAttribute(trVerts, 3));
  townRoadGeo.setAttribute('uv', new THREE.Float32BufferAttribute(trUvs, 2));
  townRoadGeo.setIndex(trIdx);
  townRoadGeo.computeVertexNormals();
  const townRoadMesh = new THREE.Mesh(townRoadGeo, mats.cobble);
  townRoadMesh.receiveShadow = true;
  trimBatchGroup.add(townRoadMesh);

  for (let i = 6; i < trPts.length - 6; i += 8) {
    const p = trPts[i];
    const next = trPts[Math.min(i + 1, trPts.length - 1)];
    const prev = trPts[Math.max(i - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(trHalfW + 0.3);
    [-1, 1].forEach((side) => {
      const lx = p.x + perp.x * side;
      const lz = p.z + perp.z * side;
      addMesh(trimBatchGroup, new THREE.CylinderGeometry(0.06, 0.09, 2.0, 8), mats.gold, lx, p.y + 1.0, lz);
      addMesh(trimBatchGroup, new THREE.OctahedronGeometry(0.22, 0), mats.crystalGlow, lx, p.y + 2.15, lz);
    });
  }

  batchStaticMeshes(trimBatchGroup);

  return {
    drivewayCurve,
    townRoadCurve,
    update(dt: number, elapsed: number) {
      for (const sw of swans) {
        sw.angle += dt * sw.speed;
        const sx = Math.cos(sw.angle) * sw.radius;
        const sz = Math.sin(sw.angle) * sw.radius;
        sw.group.position.set(sx, 0.12 + Math.sin(elapsed * 1.4 + sw.angle) * 0.03, sz);
        sw.group.rotation.y = -sw.angle;
      }
    },
  };
}
