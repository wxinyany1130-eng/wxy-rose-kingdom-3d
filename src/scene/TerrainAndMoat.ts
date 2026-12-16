import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { createTerrainDetailMap } from '../materials/PbrTextureGenerator';
import { applyGenshinStylizedShading, applyGenshinTerrainShading } from '../materials/StylizedShading';
import type { CollisionWorld } from './CollisionSystem';
import { addMesh } from './GeometryFactories';
import { batchStaticMeshes } from './StaticBatcher';
import {
  createGrandRingCurve,
  getBaseTerrainHeight,
  getRiverCenterZ,
  getRivieraShoreZ,
  WATER_LEVEL,
  WORLD_HALF_SIZE,
} from './WorldRegions';

export interface TerrainAndMoatHandle {
  drivewayCurve: THREE.CatmullRomCurve3;
  townRoadCurve: THREE.CatmullRomCurve3;
  ringRoadCurve: THREE.CatmullRomCurve3;
  update: (dt: number, elapsed: number) => void;
}

interface SwanEntry {
  group: THREE.Group;
  angle: number;
  radius: number;
  speed: number;
}

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
}

/**
 * Helper to build a smooth continuous road ribbon along a 3D curve.
 */
function buildRoadRibbonMesh(
  curve: THREE.CatmullRomCurve3,
  samples: number,
  halfWidth: number,
  material: THREE.Material,
  uvScale = 0.22,
  yOffset = 0.06
): { mesh: THREE.Mesh; points: THREE.Vector3[] } {
  const pts = curve.getPoints(samples);
  const verts: number[] = [];
  const uvs: number[] = [];
  const idx: number[] = [];

  for (let i = 0; i < pts.length; i++) {
    const p = pts[i];
    const next = pts[Math.min(i + 1, pts.length - 1)];
    const prev = pts[Math.max(i - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev);
    tan.y = 0;
    if (tan.lengthSq() < 1e-6) tan.set(0, 0, 1);
    else tan.normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(halfWidth);
    verts.push(p.x + perp.x, p.y + yOffset, p.z + perp.z);
    verts.push(p.x - perp.x, p.y + yOffset, p.z - perp.z);
    uvs.push(0, i * uvScale, 1, i * uvScale);
    if (i < pts.length - 1) {
      const a = i * 2;
      const b = a + 1;
      const c = a + 2;
      const d = a + 3;
      idx.push(a, c, b, b, c, d);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(verts, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  const mesh = new THREE.Mesh(geo, material);
  mesh.receiveShadow = true;
  return { mesh, points: pts };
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
    new THREE.Vector3(26.2, 1.32, -39.5),
    new THREE.Vector3(31.0, 1.08, -46.5),
    new THREE.Vector3(34.8, 1.02, -50.8),
  ]);
  collision.setTownRoadCurve(townRoadCurve);

  // Grand 1.1 km Scenic Ring Boulevard linking all 8 open-world regions!
  const ringRoadCurve = createGrandRingCurve();
  collision.setRingRoadCurve(ringRoadCurve);

  // 720m x 720m High-Resolution Biome-Colored Seamless Open-World Terrain
  const terrainSize = WORLD_HALF_SIZE * 2;
  const terrainGeo = new THREE.PlaneGeometry(terrainSize, terrainSize, 160, 160);
  terrainGeo.rotateX(-Math.PI / 2);

  // Scale UVs so grass PBR micro-detail stays sharp across 720m world
  const uvAttr = terrainGeo.attributes.uv;
  for (let i = 0; i < uvAttr.count; i++) {
    uvAttr.setXY(i, uvAttr.getX(i) * 4.2, uvAttr.getY(i) * 4.2);
  }

  const tPos = terrainGeo.attributes.position;
  const colors = new Float32Array(tPos.count * 3);
  const cTmp = new THREE.Color();
  const cGrass = new THREE.Color(0x6da856);
  const cMeadowHi = new THREE.Color(0x96c86c);
  const cSand = new THREE.Color(0xf4d89e);
  const cSeabed = new THREE.Color(0x45a4b8);
  const cSnow = new THREE.Color(0xf0f6ff);
  const cAlpineRock = new THREE.Color(0x8e9eb5);
  const cSakuraMoss = new THREE.Color(0xdca9cb);
  const cLavender = new THREE.Color(0xa988d6);
  const cSunGold = new THREE.Color(0xe6c864);

  for (let i = 0; i < tPos.count; i++) {
    const x = tPos.getX(i);
    const z = tPos.getZ(i);
    const h = getBaseTerrainHeight(x, z);
    tPos.setY(i, h);

    // Compute smooth painterly biome vertex tint
    cTmp.copy(cGrass);
    const hillGlow = clamp01((h - 2.0) / 14.0);
    cTmp.lerp(cMeadowHi, hillGlow * 0.55);

    // Vice Rose Riviera golden sand beach & coastal seabed
    if (x < 16 && z > 66) {
      const shoreZ = getRivieraShoreZ(x);
      const beachWeight =
        (1 - smoothstep(-14, 14, x)) * smoothstep(shoreZ - 26, shoreZ - 8, z);
      if (beachWeight > 0.001) {
        cTmp.lerp(cSand, beachWeight * 0.92);
        if (h < WATER_LEVEL - 0.1) {
          const deepT = smoothstep(WATER_LEVEL - 0.1, -1.2, h);
          cTmp.lerp(cSeabed, deepT * beachWeight * 0.85);
        }
      }
    }

    // Starlight Sakura Grove petal-dusted meadow
    const distSakura = Math.hypot(x - 142, z - 22);
    if (distSakura < 70) {
      const sakT = 1 - smoothstep(24, 70, distSakura);
      cTmp.lerp(cSakuraMoss, sakT * 0.55);
    }

    // Golden Sunfield & Lavender Estates striped Provence meadow
    const distSunfield = Math.hypot(x - 126, z - 136);
    if (distSunfield < 78) {
      const sfT = 1 - smoothstep(32, 78, distSunfield);
      const stripe = 0.5 + 0.5 * Math.sin((x + z) * 0.16);
      cTmp.lerp(stripe > 0.5 ? cSunGold : cLavender, sfT * 0.62);
    }

    // Frostcrystal Alpine Peak & Distant Snowy Mountain Rim
    const distFrost = Math.hypot(x - 8, z + 172);
    const frostT = 1 - smoothstep(36, 86, distFrost);
    const altSnow = smoothstep(14.5, 21.5, h);
    const rockBand = smoothstep(11.0, 16.5, h) * (1 - altSnow * 0.7);
    if (rockBand > 0.01 && distFrost < 95) {
      cTmp.lerp(cAlpineRock, rockBand * 0.65);
    }
    const totalSnow = clamp01(Math.max(frostT * smoothstep(6.0, 14.0, h), altSnow * 0.92));
    if (totalSnow > 0.01) {
      cTmp.lerp(cSnow, totalSnow);
    }

    colors[i * 3] = cTmp.r;
    colors[i * 3 + 1] = cTmp.g;
    colors[i * 3 + 2] = cTmp.b;
  }

  terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  terrainGeo.computeVertexNormals();

  const terrainMat = applyGenshinTerrainShading(mats.grass.clone(), mats.stylizedUniforms);
  const grassImg = mats.grass.map?.image as { width?: number } | undefined;
  terrainMat.map = createTerrainDetailMap((grassImg?.width ?? 1024) <= 512);
  terrainMat.color.setHex(0xffffff);
  terrainMat.vertexColors = true;
  terrainMat.roughness = 0.88;
  const terrainMesh = new THREE.Mesh(terrainGeo, terrainMat);
  terrainMesh.receiveShadow = true;
  worldGroup.add(terrainMesh);

  // Sparkling Winding Valley River spanning the entire northern valley
  const riverCtrlPts: THREE.Vector3[] = [];
  for (let rx = -240; rx <= 220; rx += 22) {
    riverCtrlPts.push(new THREE.Vector3(rx, WATER_LEVEL, getRiverCenterZ(rx)));
  }
  const riverCurve = new THREE.CatmullRomCurve3(riverCtrlPts);
  const rPts = riverCurve.getPoints(120);
  const rVerts: number[] = [];
  const rIdx: number[] = [];
  for (let i = 0; i < rPts.length; i++) {
    const p = rPts[i];
    const next = rPts[Math.min(i + 1, rPts.length - 1)];
    const prev = rPts[Math.max(i - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(6.4);
    rVerts.push(p.x + perp.x, WATER_LEVEL, p.z + perp.z);
    rVerts.push(p.x - perp.x, WATER_LEVEL, p.z - perp.z);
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

  // Expansive Turquoise Sunset Ocean Bay (South-West Vice Rose Riviera Horizon)
  const oceanGeo = new THREE.PlaneGeometry(390, 275, 28, 22);
  oceanGeo.rotateX(-Math.PI / 2);
  const oceanMesh = new THREE.Mesh(oceanGeo, mats.water);
  oceanMesh.position.set(-165, WATER_LEVEL - 0.01, 225);
  oceanMesh.receiveShadow = true;
  worldGroup.add(oceanMesh);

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

  const moatRim = new THREE.Mesh(new THREE.TorusGeometry(22.2, 0.44, 12, 56), mats.stoneTrim);
  moatRim.rotation.x = Math.PI / 2;
  moatRim.position.set(0, 0.38, 0);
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
  const { mesh: roadMesh, points: dPts } = buildRoadRibbonMesh(drivewayCurve, 56, 2.8, mats.cobble, 0.22, 0.0);
  trimBatchGroup.add(roadMesh);

  // Continuous low stone parapet walls & carved pillars flanking the curved driveway
  const parapetL: THREE.Vector3[] = [];
  const parapetR: THREE.Vector3[] = [];
  dPts.forEach((p, idx) => {
    const next = dPts[Math.min(idx + 1, dPts.length - 1)];
    const prev = dPts[Math.max(idx - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(3.05);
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

  addMesh(trimBatchGroup, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(parapetL), 48, 0.24, 6, false), mats.stoneTrim, 0, 0, 0);
  addMesh(trimBatchGroup, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(parapetR), 48, 0.24, 6, false), mats.stoneTrim, 0, 0, 0);
  collision.addPolyline(parapetL, 0.42, 1.5);
  collision.addPolyline(parapetR, 0.42, 1.5);

  // Garden concentric cobblestone path
  const gardenRing = new THREE.Mesh(new THREE.RingGeometry(28.0, 31.2, 64), mats.cobble);
  gardenRing.rotation.x = -Math.PI / 2;
  gardenRing.position.set(0, 0.08, 4);
  gardenRing.receiveShadow = true;
  trimBatchGroup.add(gardenRing);

  // Continuous Cobblestone Town Valley Road + Lamps over River Bridge
  const { mesh: townRoadMesh, points: trPts } = buildRoadRibbonMesh(townRoadCurve, 48, 2.65, mats.cobble, 0.25, 0.0);
  trimBatchGroup.add(townRoadMesh);

  for (let i = 6; i < trPts.length - 6; i += 8) {
    const p = trPts[i];
    const next = trPts[Math.min(i + 1, trPts.length - 1)];
    const prev = trPts[Math.max(i - 1, 0)];
    const tan = new THREE.Vector3().subVectors(next, prev).normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x).multiplyScalar(2.95);
    [-1, 1].forEach((side) => {
      const lx = p.x + perp.x * side;
      const lz = p.z + perp.z * side;
      addMesh(trimBatchGroup, new THREE.CylinderGeometry(0.06, 0.09, 2.0, 8), mats.gold, lx, p.y + 1.0, lz);
      addMesh(trimBatchGroup, new THREE.OctahedronGeometry(0.22, 0), mats.crystalGlow, lx, p.y + 2.15, lz);
    });
  }

  // Grand 1.1 km Kingdom Ring Boulevard (warm sunlit rose-slate highway with golden center dashes & viaduct piers)
  const boulevardMat = applyGenshinStylizedShading(
    new THREE.MeshStandardMaterial({
      color: 0x5c5e74,
      normalMap: mats.cobble.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughness: 0.66,
      metalness: 0.1,
    }),
    mats.stylizedUniforms,
    { rimStrength: 0.16, rimPower: 3.8, shadowLift: 0.14, cacheTag: 'boulevard' }
  );
  const { mesh: ringRoadMesh, points: ringPts } = buildRoadRibbonMesh(
    ringRoadCurve,
    220,
    3.6,
    boulevardMat,
    0.35,
    0.06
  );
  trimBatchGroup.add(ringRoadMesh);

  // Terrain-hugging connector avenue linking Castle South Garden -> Grand Ring Boulevard (zero underground clipping!)
  const southPts: THREE.Vector3[] = [];
  for (let sz = 32; sz <= 76; sz += 4) {
    southPts.push(new THREE.Vector3(0, getBaseTerrainHeight(0, sz) + 0.08, sz));
  }
  const southConnector = new THREE.CatmullRomCurve3(southPts);
  const { mesh: southConnMesh } = buildRoadRibbonMesh(southConnector, 24, 3.0, mats.cobble, 0.25, 0.04);
  trimBatchGroup.add(southConnMesh);

  // Scenic boulevard golden streetlights, dashed road markers & bridge/viaduct piers over water or valleys
  for (let i = 0; i < ringPts.length - 1; i++) {
    const p = ringPts[i];
    const next = ringPts[(i + 1) % ringPts.length];
    const tan = new THREE.Vector3().subVectors(next, p);
    tan.y = 0;
    if (tan.lengthSq() < 1e-6) continue;
    tan.normalize();
    const perp = new THREE.Vector3(-tan.z, 0, tan.x);
    const yaw = Math.atan2(tan.x, tan.z);

    // Subtle golden center dash every 2 segments
    if (i % 2 === 0) {
      addMesh(trimBatchGroup, new THREE.BoxGeometry(0.18, 0.03, 1.85), mats.gold, p.x, p.y + 0.1, p.z, 0, yaw, 0);
    }

    // Bridge & Viaduct piers + stone parapets whenever road crosses water OR rises >0.5m above valley floor
    const groundUnder = getBaseTerrainHeight(p.x, p.z);
    const clearance = p.y - groundUnder;
    if (groundUnder < WATER_LEVEL + 0.15 || clearance > 0.52) {
      const pierH = Math.max(1.2, clearance + 0.9);
      addMesh(trimBatchGroup, new THREE.BoxGeometry(7.6, 0.35, 2.4), mats.stoneTrim, p.x, p.y - 0.12, p.z, 0, yaw, 0);
      if (i % 2 === 0) {
        [-3.4, 3.4].forEach((side) => {
          const px = p.x + perp.x * side;
          const pz = p.z + perp.z * side;
          addMesh(trimBatchGroup, new THREE.CylinderGeometry(0.32, 0.42, pierH, 8), mats.stone, px, p.y - pierH * 0.5, pz);
          addMesh(trimBatchGroup, new THREE.BoxGeometry(0.28, 0.85, 2.3), mats.stoneTrim, px, p.y + 0.44, pz, 0, yaw, 0);
        });
      }
    }

    // Scenic Boulevard Streetlamps every 11 segments
    if (i % 11 === 0) {
      const side = (i / 11) % 2 === 0 ? 4.25 : -4.25;
      const lx = p.x + perp.x * side;
      const lz = p.z + perp.z * side;
      const isRiviera = lx < -30 && lz > 64;
      const bulbMat = isRiviera ? mats.kuromiPink : mats.crystalGlow;
      addMesh(trimBatchGroup, new THREE.CylinderGeometry(0.14, 0.22, 0.35, 8), mats.stoneTrim, lx, p.y + 0.15, lz);
      addMesh(trimBatchGroup, new THREE.CylinderGeometry(0.06, 0.09, 3.6, 8), mats.gold, lx, p.y + 1.95, lz);
      addMesh(trimBatchGroup, new THREE.OctahedronGeometry(0.26, 0), bulbMat, lx, p.y + 3.9, lz);
    }
  }

  batchStaticMeshes(trimBatchGroup);

  return {
    drivewayCurve,
    townRoadCurve,
    ringRoadCurve,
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
