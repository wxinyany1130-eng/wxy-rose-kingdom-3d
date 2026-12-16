import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { createVolumetricSunbeamMaterial } from '../materials/StylizedShading';
import type { CollisionWorld } from './CollisionSystem';
import { createNameplateSprite } from '../characters/FaceAndHeadBuilder';
import { addMesh, createGothicArchWall } from './GeometryFactories';
import { batchStaticMeshes } from './StaticBatcher';
import {
  getBaseTerrainHeight,
  ROSECULI_SPOTS,
  SAKURA_POND_WATER_LEVEL,
  TREASURE_CHEST_SPOTS,
  WIND_CURRENTS,
  WORLD_WAYPOINTS,
  type ChestDef,
  type RoseculusDef,
  type WaypointDef,
  type WindCurrentDef,
} from './WorldRegions';

export interface WaypointInstance {
  def: WaypointDef;
  group: THREE.Group;
  crystal: THREE.Mesh;
  crystalMat: THREE.MeshStandardMaterial;
  ring: THREE.Mesh;
  lit: boolean;
  worldPos: THREE.Vector3;
}

export interface RoseculusInstance {
  def: RoseculusDef;
  group: THREE.Group;
  collected: boolean;
  baseY: number;
  worldPos: THREE.Vector3;
}

export interface ChestInstance {
  def: ChestDef;
  group: THREE.Group;
  lidPivot: THREE.Group;
  glowMat: THREE.MeshStandardMaterial;
  opened: boolean;
  openAnim: number;
  worldPos: THREE.Vector3;
}

export interface OpenWorldLandmarksHandle {
  rootGroup: THREE.Group;
  waypoints: WaypointInstance[];
  roseculi: RoseculusInstance[];
  chests: ChestInstance[];
  windCurrents: WindCurrentDef[];
  activateWaypoint: (wp: WaypointInstance) => boolean;
  collectRoseculus: (rc: RoseculusInstance) => boolean;
  openChest: (ch: ChestInstance) => boolean;
  setBeacon: (x: number, z: number) => void;
  clearBeacon: () => void;
  getBeaconPos: () => THREE.Vector3 | null;
  getWindLiftAt: (pos: THREE.Vector3) => number;
  getRegionExplorationPercent: (regionId: string) => number;
  update: (dt: number, elapsed: number, playerPos: THREE.Vector3, onRoseculusPickup?: (rc: RoseculusInstance) => void) => void;
  dispose: () => void;
}

export function buildOpenWorldLandmarks(
  extSceneGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  sharedRoseGeo: THREE.BufferGeometry,
  collision: CollisionWorld,
  nameplates: THREE.Sprite[]
): OpenWorldLandmarksHandle {
  const rootGroup = new THREE.Group();
  extSceneGroup.add(rootGroup);

  const staticGroup = new THREE.Group();
  rootGroup.add(staticGroup);

  const dynamicGroup = new THREE.Group();
  rootGroup.add(dynamicGroup);

  const ownedMaterials: THREE.Material[] = [];
  const ownedGeos: THREE.BufferGeometry[] = [];
  const trackMat = <T extends THREE.Material>(m: T): T => {
    ownedMaterials.push(m);
    return m;
  };
  const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
    ownedGeos.push(g);
    return g;
  };

  // Dedicated AAA theme materials
  const neonPinkMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff70c8,
      emissive: 0xff3ba8,
      emissiveIntensity: 1.65,
      roughness: 0.25,
    })
  );
  const neonCyanMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x62f2ff,
      emissive: 0x1dd8ff,
      emissiveIntensity: 1.55,
      roughness: 0.22,
    })
  );
  const iceCrystalMat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xd2f4ff,
      emissive: 0x4cc4ff,
      emissiveIntensity: 0.42,
      roughness: 0.08,
      metalness: 0.14,
      clearcoat: 1.0,
      clearcoatRoughness: 0.06,
      envMapIntensity: 1.85,
      transparent: true,
      opacity: 0.86,
    })
  );
  const snowCapMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf4f9ff,
      roughness: 0.78,
      metalness: 0.04,
    })
  );
  const toriiRedMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd93848,
      roughness: 0.48,
      metalness: 0.1,
    })
  );
  const sakuraCrystalMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd99eff,
      emissive: 0x9b48f5,
      emissiveIntensity: 1.1,
      roughness: 0.2,
      metalness: 0.25,
    })
  );
  const palmLeafMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x3f9b54,
      roughness: 0.72,
      side: THREE.DoubleSide,
    })
  );
  const sailCanvasMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff4e0,
      emissive: 0x3b2a1e,
      emissiveIntensity: 0.12,
      roughness: 0.82,
      side: THREE.DoubleSide,
    })
  );
  const terracottaMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd97348,
      roughness: 0.72,
    })
  );
  const lavenderMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x9c6ce6,
      roughness: 0.8,
    })
  );
  const sunflowerGoldMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffcf33,
      emissive: 0x5c3c00,
      emissiveIntensity: 0.16,
      roughness: 0.65,
    })
  );

  // =========================================================================
  // 1. VICE ROSE RIVIERA (SW GTA 6 Neon Palm Beach & Ocean Pier)
  // =========================================================================
  const pierGroup = new THREE.Group();
  // Boardwalk deck from (-112, 108) -> (-112, 162) at y=1.35
  addMesh(pierGroup, new THREE.BoxGeometry(6.4, 0.28, 54), mats.woodDark, -112, 1.24, 135);
  // Pier ramp from shoreline up to deck
  addMesh(pierGroup, new THREE.BoxGeometry(6.4, 0.24, 7.2), mats.woodDark, -112, 0.96, 105.5, 0.1, 0, 0);
  // Support pilings into ocean bay
  for (let pz = 112; pz <= 160; pz += 6.8) {
    addMesh(pierGroup, new THREE.CylinderGeometry(0.24, 0.28, 3.0, 8), mats.woodDark, -114.8, -0.1, pz);
    addMesh(pierGroup, new THREE.CylinderGeometry(0.24, 0.28, 3.0, 8), mats.woodDark, -109.2, -0.1, pz);
    // Neon Vice City archways along the boardwalk
    if (Math.round((pz - 112) / 6.8) % 2 === 0) {
      const archMat = Math.round(pz) % 4 === 0 ? neonPinkMat : neonCyanMat;
      addMesh(pierGroup, new THREE.TorusGeometry(3.2, 0.09, 8, 22, Math.PI), archMat, -112, 2.2, pz);
      addMesh(pierGroup, new THREE.CylinderGeometry(0.08, 0.09, 1.0, 8), mats.gold, -115.2, 1.75, pz);
      addMesh(pierGroup, new THREE.CylinderGeometry(0.08, 0.09, 1.0, 8), mats.gold, -108.8, 1.75, pz);
    }
  }
  // Sunset Music Pavilion Deck at pier tip (-112, 158)
  addMesh(pierGroup, new THREE.CylinderGeometry(8.2, 8.6, 0.34, 28), mats.woodDark, -112, 1.22, 158);
  addMesh(pierGroup, new THREE.TorusGeometry(8.1, 0.14, 8, 36), neonPinkMat, -112, 1.44, 158, Math.PI / 2, 0, 0);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2;
    const px = -112 + Math.cos(a) * 6.8;
    const pz = 158 + Math.sin(a) * 6.8;
    addMesh(pierGroup, new THREE.CylinderGeometry(0.18, 0.22, 5.0, 10), mats.marble, px, 3.8, pz);
  }
  addMesh(pierGroup, new THREE.ConeGeometry(8.2, 2.8, 12), mats.shopAwningPink, -112, 7.6, 158);
  addMesh(pierGroup, new THREE.TorusGeometry(7.9, 0.14, 8, 32), neonCyanMat, -112, 6.25, 158, Math.PI / 2, 0, 0);
  const pierSign = createNameplateSprite('🌴 绯红日落观海栈桥', 'rgba(218, 42, 140, 0.9)');
  pierSign.position.set(-112, 10.0, 158);
  dynamicGroup.add(pierSign);
  nameplates.push(pierSign);
  staticGroup.add(pierGroup);

  // Art Deco Vice Rose Beach Club Villa at (-82, 78)
  const clubY = getBaseTerrainHeight(-82, 78);
  const club = new THREE.Group();
  club.position.set(-82, clubY, 78);
  club.rotation.y = 0.22;
  addMesh(club, new THREE.BoxGeometry(14, 6.2, 8.5), mats.wallPink, 0, 3.1, 0);
  addMesh(club, new THREE.BoxGeometry(7.5, 9.2, 6.5), mats.clinicWhite, 0, 4.6, -0.4);
  addMesh(club, new THREE.BoxGeometry(14.4, 0.28, 8.9), neonCyanMat, 0, 6.25, 0);
  addMesh(club, new THREE.BoxGeometry(7.9, 0.28, 6.9), neonPinkMat, 0, 9.25, -0.4);
  addMesh(club, new THREE.BoxGeometry(5.6, 0.35, 3.2), mats.shopAwningPink, 0, 3.2, 5.4, 0.15, 0, 0);
  [-4.4, 4.4].forEach((wx) => {
    addMesh(club, new THREE.BoxGeometry(2.6, 2.0, 0.2), mats.windowGlow, wx, 3.8, 4.28);
  });
  staticGroup.add(club);
  collision.addBoxObstacle(-90, -74, 73, 83, 9.5);
  const clubSign = createNameplateSprite('🏖 绯红日落超跑俱乐部', 'rgba(182, 40, 134, 0.92)');
  clubSign.position.set(-82, clubY + 11.2, 78);
  dynamicGroup.add(clubSign);
  nameplates.push(clubSign);

  // Beach Umbrellas along golden shoreline
  for (let u = 0; u < 8; u++) {
    const ux = -66 - u * 13;
    const uz = 104 + Math.sin(u * 1.4) * 5;
    const uy = getBaseTerrainHeight(ux, uz);
    if (uy < 0.2) continue;
    addMesh(staticGroup, new THREE.CylinderGeometry(0.06, 0.08, 2.6, 6), mats.gold, ux, uy + 1.3, uz);
    addMesh(
      staticGroup,
      new THREE.ConeGeometry(2.0, 0.85, 8),
      u % 2 === 0 ? mats.shopAwningPink : mats.kinderBlue,
      ux,
      uy + 2.65,
      uz
    );
  }

  // Instanced Tropical Palm Trees along Vice Rose Riviera (36 lush palms!)
  const palmSpots: [number, number, number][] = [];
  for (let i = 0; i < 36; i++) {
    const px = -34 - (i % 12) * 12.2 + Math.sin(i * 2.1) * 4.5;
    const pz = 84 + Math.floor(i / 12) * 14.5 + Math.cos(i * 1.7) * 5.0;
    if (Math.hypot(px + 82, pz - 78) < 12) continue;
    if (Math.abs(px + 112) < 6.5 && pz > 96) continue;
    if (collision.getRingRoadDistance(px, pz) < 6.5) continue;
    const py = getBaseTerrainHeight(px, pz);
    if (py < 0.28) continue;
    palmSpots.push([px, py, pz]);
    collision.addCircle(px, pz, 0.55, 7.5);
  }
  const palmTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.2, 0.36, 7.8, 8));
  palmTrunkGeo.translate(0, 3.9, 0);
  const palmTrunkInst = new THREE.InstancedMesh(palmTrunkGeo, mats.woodDark, palmSpots.length);
  palmTrunkInst.castShadow = true;
  const frondGeo = trackGeo(new THREE.ConeGeometry(1.15, 4.2, 5));
  frondGeo.scale(1, 1, 0.22);
  frondGeo.rotateX(Math.PI * 0.42);
  frondGeo.translate(0, 0, 1.85);
  const palmFrondInst = new THREE.InstancedMesh(frondGeo, palmLeafMat, palmSpots.length * 6);
  const dummy = new THREE.Object3D();
  let fCounter = 0;
  palmSpots.forEach(([px, py, pz], idx) => {
    const s = 0.85 + (idx % 4) * 0.14;
    const leanX = Math.sin(idx * 1.9) * 0.11;
    const leanZ = Math.cos(idx * 2.3) * 0.11;
    dummy.position.set(px, py, pz);
    dummy.rotation.set(leanX, idx * 0.8, leanZ);
    dummy.scale.setScalar(s);
    dummy.updateMatrix();
    palmTrunkInst.setMatrixAt(idx, dummy.matrix);

    const topX = px + Math.sin(leanZ) * -7.4 * s;
    const topY = py + 7.5 * s;
    const topZ = pz + Math.sin(leanX) * 7.4 * s;
    for (let f = 0; f < 6; f++) {
      dummy.position.set(topX, topY, topZ);
      dummy.rotation.set(0.28, (f / 6) * Math.PI * 2 + idx * 0.4, 0);
      dummy.scale.setScalar(s);
      dummy.updateMatrix();
      palmFrondInst.setMatrixAt(fCounter++, dummy.matrix);
    }
  });
  palmTrunkInst.instanceMatrix.needsUpdate = true;
  palmFrondInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(palmTrunkInst, palmFrondInst);

  // =========================================================================
  // 2. WINDWHISPER HIGHLANDS (NW Genshin Mondstadt Twin Windmills & Ruins)
  // =========================================================================
  const windmillRotors: { group: THREE.Group; speed: number }[] = [];

  const buildGiantWindmill = (wx: number, wz: number, scale: number, rotY: number, label?: string) => {
    const wy = getBaseTerrainHeight(wx, wz);
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.rotation.y = rotY;
    wg.scale.setScalar(scale);

    // Tapered masonry windmill tower + rose-gold dome roof
    addMesh(wg, new THREE.CylinderGeometry(3.4, 4.6, 15.5, 20), mats.stone, 0, 7.75, 0);
    addMesh(wg, new THREE.TorusGeometry(3.6, 0.24, 8, 20), mats.stoneTrim, 0, 15.2, 0, Math.PI / 2, 0, 0);
    addMesh(wg, new THREE.ConeGeometry(4.1, 6.2, 20), mats.roofTeal, 0, 18.6, 0);
    addMesh(wg, new THREE.SphereGeometry(0.45, 10, 8), mats.gold, 0, 21.8, 0);
    // Glowing doorway & arched windows
    addMesh(wg, new THREE.BoxGeometry(2.1, 3.2, 0.5), mats.woodDark, 0, 1.6, 4.3);
    addMesh(wg, new THREE.BoxGeometry(1.4, 1.9, 0.4), mats.windowGlow, 0, 8.6, 3.9);
    addMesh(wg, new THREE.BoxGeometry(1.4, 1.9, 0.4), mats.windowGlow, 3.9, 10.6, 0, 0, Math.PI / 2, 0);
    staticGroup.add(wg);
    collision.addCircle(wx, wz, 4.8 * scale, 22 * scale);

    // Animated spinning 4-sail rotor hub!
    const rotorHub = new THREE.Group();
    rotorHub.position.set(wx, wy + 13.8 * scale, wz);
    rotorHub.rotation.y = rotY;
    const blades = new THREE.Group();
    blades.position.set(0, 0, 3.95 * scale);
    addMesh(blades, new THREE.CylinderGeometry(0.55 * scale, 0.55 * scale, 1.1 * scale, 12), mats.gold, 0, 0, 0, Math.PI / 2, 0, 0);
    for (let b = 0; b < 4; b++) {
      const arm = new THREE.Group();
      arm.rotation.z = (b * Math.PI) / 2;
      addMesh(arm, new THREE.BoxGeometry(0.28 * scale, 9.8 * scale, 0.24 * scale), mats.woodDark, 0, 4.9 * scale, 0);
      addMesh(
        arm,
        new THREE.PlaneGeometry(2.1 * scale, 7.6 * scale),
        sailCanvasMat,
        1.12 * scale,
        5.5 * scale,
        0.08 * scale,
        0,
        0.14,
        0
      );
      blades.add(arm);
    }
    batchStaticMeshes(blades);
    rotorHub.add(blades);
    dynamicGroup.add(rotorHub);
    windmillRotors.push({ group: blades, speed: 0.58 / Math.sqrt(scale) });

    if (label) {
      const sp = createNameplateSprite(label, 'rgba(34, 126, 98, 0.9)');
      sp.position.set(wx, wy + 24.5 * scale, wz);
      dynamicGroup.add(sp);
      nameplates.push(sp);
    }
  };

  buildGiantWindmill(-128, -96, 1.0, 0.62, '🌬 风语圣崖大风车');
  buildGiantWindmill(-146, -80, 0.72, 0.95);

  // Starsnatch Ancient Marble Colonnade Ruins overlooking the castle at (-98, -74)
  const ruinY = getBaseTerrainHeight(-98, -74);
  const ruinG = new THREE.Group();
  ruinG.position.set(-98, ruinY, -74);
  addMesh(ruinG, new THREE.CylinderGeometry(8.5, 9.2, 0.6, 24), mats.marble, 0, 0.3, 0);
  addMesh(ruinG, new THREE.TorusGeometry(7.8, 0.14, 8, 32), mats.gold, 0, 0.65, 0, Math.PI / 2, 0, 0);
  for (let c = 0; c < 6; c++) {
    const a = -Math.PI * 0.75 + (c / 5) * Math.PI * 1.1;
    const cx = Math.cos(a) * 7.2;
    const cz = Math.sin(a) * 7.2;
    const ch = c === 2 || c === 3 ? 6.4 : 4.8;
    addMesh(ruinG, new THREE.CylinderGeometry(0.4, 0.46, ch, 12), mats.marble, cx, 0.6 + ch * 0.5, cz);
    addMesh(ruinG, new THREE.BoxGeometry(1.1, 0.36, 1.1), mats.stoneTrim, cx, 0.6 + ch, cz);
    collision.addCircle(-98 + cx, -74 + cz, 0.6, ch + 1);
  }
  staticGroup.add(ruinG);

  // =========================================================================
  // 3. STARLIGHT SAKURA GROVE (East Genshin Inazuma/Sumeru Crystal Forest)
  // =========================================================================
  // Starlight Mirror Pond water surface at (142, 22)
  const mirrorPond = new THREE.Mesh(new THREE.CircleGeometry(14.4, 48), mats.water);
  mirrorPond.rotation.x = -Math.PI / 2;
  mirrorPond.position.set(142, SAKURA_POND_WATER_LEVEL, 22);
  mirrorPond.receiveShadow = true;
  rootGroup.add(mirrorPond);
  addMesh(
    staticGroup,
    new THREE.TorusGeometry(14.6, 0.42, 10, 48),
    mats.marble,
    142,
    SAKURA_POND_WATER_LEVEL + 0.12,
    22,
    Math.PI / 2,
    0,
    0
  );

  // Central Sanctuary Island & Giant Luminous Mother Sakura Tree at (142, 22)
  const motherG = new THREE.Group();
  motherG.position.set(142, SAKURA_POND_WATER_LEVEL - 0.1, 22);
  addMesh(motherG, new THREE.CylinderGeometry(4.6, 5.4, 0.9, 24), mats.marble, 0, 0.4, 0);
  addMesh(motherG, new THREE.CylinderGeometry(0.85, 1.55, 8.6, 14), mats.woodDark, 0, 4.6, 0);
  const motherPuffs: [number, number, number, number][] = [
    [0, 10.2, 0, 5.4],
    [-4.2, 8.6, 2.2, 3.8],
    [4.4, 8.8, -1.8, 4.0],
    [1.8, 9.2, 4.2, 3.6],
    [-2.4, 9.4, -3.8, 3.8],
    [0, 13.0, 0, 3.4],
  ];
  motherPuffs.forEach(([px, py, pz, pr], pi) => {
    const m = addMesh(
      motherG,
      new THREE.DodecahedronGeometry(pr, 1),
      pi % 2 === 0 ? mats.blossom : mats.rosePink,
      px,
      py,
      pz
    );
    m.scale.set(1.18, 0.78, 1.18);
  });
  staticGroup.add(motherG);
  collision.addCircle(142, 22, 1.7, 10);

  // Orbiting Starlight Rune Rings around Mother Sakura
  const sakuraRuneRing = new THREE.Mesh(
    trackGeo(new THREE.TorusGeometry(7.2, 0.11, 8, 42)),
    sakuraCrystalMat
  );
  sakuraRuneRing.position.set(142, SAKURA_POND_WATER_LEVEL + 8.5, 22);
  sakuraRuneRing.rotation.x = Math.PI * 0.42;
  dynamicGroup.add(sakuraRuneRing);

  const sakuraSign = createNameplateSprite('🌸 樱雪星镜神树秘境', 'rgba(148, 56, 172, 0.92)');
  sakuraSign.position.set(142, SAKURA_POND_WATER_LEVEL + 17.5, 22);
  dynamicGroup.add(sakuraSign);
  nameplates.push(sakuraSign);

  // Vermilion & Gold Torii Archway Avenue leading from West entrance (114, 22) -> (128, 22)
  [114, 121, 127].forEach((tx) => {
    const ty = getBaseTerrainHeight(tx, 22);
    const tg = new THREE.Group();
    tg.position.set(tx, ty, 22);
    tg.rotation.y = Math.PI / 2;
    addMesh(tg, new THREE.CylinderGeometry(0.28, 0.34, 6.2, 10), toriiRedMat, -2.6, 3.1, 0);
    addMesh(tg, new THREE.CylinderGeometry(0.28, 0.34, 6.2, 10), toriiRedMat, 2.6, 3.1, 0);
    addMesh(tg, new THREE.BoxGeometry(7.4, 0.45, 0.65), toriiRedMat, 0, 6.3, 0);
    addMesh(tg, new THREE.BoxGeometry(8.0, 0.25, 0.78), mats.gold, 0, 6.62, 0);
    addMesh(tg, new THREE.BoxGeometry(5.6, 0.3, 0.45), toriiRedMat, 0, 5.1, 0);
    staticGroup.add(tg);
    collision.addCircle(tx, 22 - 2.6, 0.45, 6.5);
    collision.addCircle(tx, 22 + 2.6, 0.45, 6.5);
  });

  // Glowing Amethyst Crystal Monoliths in Sakura Forest
  for (let c = 0; c < 14; c++) {
    const a = (c / 14) * Math.PI * 2 + 0.2;
    const r = 19 + (c % 3) * 10;
    const cx = 142 + Math.cos(a) * r;
    const cz = 22 + Math.sin(a) * r;
    if (Math.abs(cz - 22) < 5 && cx < 134) continue;
    const cy = getBaseTerrainHeight(cx, cz);
    const h = 2.6 + (c % 4) * 0.9;
    addMesh(staticGroup, new THREE.ConeGeometry(0.65, h, 6), sakuraCrystalMat, cx, cy + h * 0.5, cz, 0.1, a, -0.08);
    collision.addCircle(cx, cz, 0.75, h);
  }

  // Instanced Sakura Forest (42 lush blossom trees!)
  const sakuraSpots: [number, number, number, number][] = [];
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + (i % 3) * 0.18;
    const r = 20 + (i % 5) * 9.5;
    const sx = 142 + Math.cos(a) * r;
    const sz = 22 + Math.sin(a) * r;
    if (Math.abs(sz - 22) < 5.2 && sx < 134) continue;
    if (collision.getRingRoadDistance(sx, sz) < 6.5) continue;
    const sy = getBaseTerrainHeight(sx, sz);
    sakuraSpots.push([sx, sy, sz, 0.85 + (i % 4) * 0.18]);
    collision.addCircle(sx, sz, 0.6, 6.5);
  }
  const sTrunkGeo = trackGeo(new THREE.CylinderGeometry(0.24, 0.42, 4.2, 8));
  sTrunkGeo.translate(0, 2.1, 0);
  const sCrownGeo = trackGeo(new THREE.DodecahedronGeometry(2.4, 1));
  sCrownGeo.scale(1.2, 0.76, 1.2);
  sCrownGeo.translate(0, 4.8, 0);
  const sakTrunkInst = new THREE.InstancedMesh(sTrunkGeo, mats.woodDark, sakuraSpots.length);
  const sakCrownInst = new THREE.InstancedMesh(sCrownGeo, mats.blossom, sakuraSpots.length);
  sakCrownInst.castShadow = true;
  sakuraSpots.forEach(([sx, sy, sz, sc], idx) => {
    dummy.position.set(sx, sy, sz);
    dummy.rotation.set(0, idx * 1.1, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    sakTrunkInst.setMatrixAt(idx, dummy.matrix);
    sakCrownInst.setMatrixAt(idx, dummy.matrix);
  });
  sakTrunkInst.instanceMatrix.needsUpdate = true;
  sakCrownInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(sakTrunkInst, sakCrownInst);

  // =========================================================================
  // 4. FROSTCRYSTAL ALPINE PEAK (North 26m Snow Sanctuary & Gliding Launchpad)
  // =========================================================================
  const frostY = getBaseTerrainHeight(8, -172);
  const frostPalace = new THREE.Group();
  frostPalace.position.set(8, frostY, -172);
  addMesh(frostPalace, new THREE.CylinderGeometry(11.5, 13.0, 0.8, 24), mats.marble, 0, 0.4, 0);
  addMesh(frostPalace, new THREE.TorusGeometry(11.2, 0.22, 8, 36), iceCrystalMat, 0, 0.86, 0, Math.PI / 2, 0, 0);
  for (let p = 0; p < 8; p++) {
    const a = (p / 8) * Math.PI * 2;
    const px = Math.cos(a) * 9.2;
    const pz = Math.sin(a) * 9.2;
    addMesh(frostPalace, new THREE.CylinderGeometry(0.42, 0.52, 9.2, 8), iceCrystalMat, px, 5.0, pz);
    addMesh(frostPalace, new THREE.OctahedronGeometry(0.65, 0), neonCyanMat, px, 10.1, pz);
    collision.addCircle(8 + px, -172 + pz, 0.65, 11);
  }
  addMesh(frostPalace, new THREE.ConeGeometry(10.6, 8.5, 8), iceCrystalMat, 0, 14.2, 0);
  addMesh(frostPalace, new THREE.OctahedronGeometry(1.1, 0), neonCyanMat, 0, 19.2, 0);
  // Dramatic South-facing Gliding Launch Ramp overlooking the entire 720m kingdom!
  addMesh(frostPalace, new THREE.BoxGeometry(5.2, 0.45, 12.0), mats.marble, 0, 0.72, 13.0, -0.06, 0, 0);
  addMesh(frostPalace, new THREE.BoxGeometry(0.24, 0.8, 12.0), neonCyanMat, -2.5, 1.15, 13.0);
  addMesh(frostPalace, new THREE.BoxGeometry(0.24, 0.8, 12.0), neonCyanMat, 2.5, 1.15, 13.0);
  staticGroup.add(frostPalace);

  // Floating spinning Frost Core Crystal inside the summit pavilion
  const frostCore = new THREE.Mesh(trackGeo(new THREE.OctahedronGeometry(1.85, 0)), neonCyanMat);
  frostCore.position.set(8, frostY + 5.2, -172);
  dynamicGroup.add(frostCore);

  const frostSign = createNameplateSprite('❄️ 凛冬雪晶冰宫峰 · 26m滑翔圣巅', 'rgba(34, 118, 178, 0.92)');
  frostSign.position.set(8, frostY + 21.5, -172);
  dynamicGroup.add(frostSign);
  nameplates.push(frostSign);

  // Instanced Snow-Dusted Alpine Pines (48 trees blanketing the northern peak!)
  const pineSpots: [number, number, number, number][] = [];
  for (let i = 0; i < 48; i++) {
    const a = (i / 48) * Math.PI * 2 + (i % 5) * 0.14;
    const r = 20 + (i % 6) * 10.5;
    const px = 8 + Math.cos(a) * r;
    const pz = -172 + Math.sin(a) * r;
    if (Math.abs(px - 8) < 6 && pz > -168 && pz < -140) continue;
    if (collision.getRingRoadDistance(px, pz) < 6.5) continue;
    const py = getBaseTerrainHeight(px, pz);
    if (py < 3.0) continue;
    pineSpots.push([px, py, pz, 0.9 + (i % 4) * 0.22]);
    collision.addCircle(px, pz, 0.65, 8.0);
  }
  const pineBodyGeo = trackGeo(new THREE.ConeGeometry(1.9, 6.2, 7));
  pineBodyGeo.translate(0, 3.6, 0);
  const pineSnowGeo = trackGeo(new THREE.ConeGeometry(1.35, 3.1, 7));
  pineSnowGeo.translate(0, 5.4, 0);
  const pineBodyInst = new THREE.InstancedMesh(pineBodyGeo, mats.hedge, pineSpots.length);
  const pineSnowInst = new THREE.InstancedMesh(pineSnowGeo, snowCapMat, pineSpots.length);
  pineSpots.forEach(([px, py, pz, sc], idx) => {
    dummy.position.set(px, py, pz);
    dummy.rotation.set(0, idx * 0.7, 0);
    dummy.scale.setScalar(sc);
    dummy.updateMatrix();
    pineBodyInst.setMatrixAt(idx, dummy.matrix);
    pineSnowInst.setMatrixAt(idx, dummy.matrix);
  });
  pineBodyInst.instanceMatrix.needsUpdate = true;
  pineSnowInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(pineBodyInst, pineSnowInst);

  // =========================================================================
  // 5. GOLDEN SUNFIELD & LAVENDER ESTATES (SE Provence Villa + Hot-Air Balloons!)
  // =========================================================================
  const villaY = getBaseTerrainHeight(126, 136);
  const villa = new THREE.Group();
  villa.position.set(126, villaY, 136);
  villa.rotation.y = -0.6;
  addMesh(villa, new THREE.BoxGeometry(12.5, 5.4, 9.0), mats.wallCream, 0, 2.7, 0);
  addMesh(villa, new THREE.ConeGeometry(8.8, 3.6, 4), terracottaMat, 0, 7.2, 0, 0, Math.PI / 4, 0);
  // Rustic Tuscan Bell Tower
  addMesh(villa, new THREE.BoxGeometry(3.4, 11.2, 3.4), mats.stone, 5.6, 5.6, -2.5);
  addMesh(villa, new THREE.ConeGeometry(2.8, 3.0, 4), terracottaMat, 5.6, 12.6, -2.5, 0, Math.PI / 4, 0);
  addMesh(villa, new THREE.BoxGeometry(2.4, 2.2, 0.2), mats.windowGlow, -2.8, 3.2, 4.55);
  addMesh(villa, new THREE.BoxGeometry(2.4, 2.2, 0.2), mats.windowGlow, 2.8, 3.2, 4.55);
  addMesh(villa, createGothicArchWall(3.8, 3.8, 2.2, 3.0, 0.8), mats.stoneTrim, 0, 0, 4.7);
  staticGroup.add(villa);
  collision.addBoxObstacle(118, 134, 129, 143, 12);
  const villaSign = createNameplateSprite('🌻 黄金花海薰衣草庄园', 'rgba(176, 118, 20, 0.92)');
  villaSign.position.set(126, villaY + 14.5, 136);
  dynamicGroup.add(villaSign);
  nameplates.push(villaSign);

  // Instanced Sunflowers (180 blooms) & Lavender Tufts (240 tufts) across SE Sunfield
  const sfStemGeo = trackGeo(new THREE.CylinderGeometry(0.06, 0.08, 1.55, 5));
  sfStemGeo.translate(0, 0.77, 0);
  const sfHeadGeo = trackGeo(new THREE.CylinderGeometry(0.44, 0.44, 0.14, 10));
  sfHeadGeo.rotateX(Math.PI / 2 - 0.3);
  sfHeadGeo.translate(0, 1.58, 0.08);
  const sfStemInst = new THREE.InstancedMesh(sfStemGeo, mats.hedgeLight, 180);
  const sfHeadInst = new THREE.InstancedMesh(sfHeadGeo, sunflowerGoldMat, 180);

  const lavGeo = trackGeo(new THREE.ConeGeometry(0.45, 1.2, 6));
  lavGeo.translate(0, 0.6, 0);
  const lavInst = new THREE.InstancedMesh(lavGeo, lavenderMat, 240);

  let sfCount = 0;
  let lavCount = 0;
  for (let i = 0; i < 420; i++) {
    const ang = (i * 2.39996) % (Math.PI * 2);
    const rad = 16 + Math.sqrt(i / 420) * 52;
    const fx = 126 + Math.cos(ang) * rad;
    const fz = 136 + Math.sin(ang) * rad;
    if (collision.getRingRoadDistance(fx, fz) < 5.5) continue;
    const fy = getBaseTerrainHeight(fx, fz);
    if (fy < 0.6) continue;
    const stripe = Math.sin((fx + fz) * 0.16);
    dummy.position.set(fx, fy, fz);
    dummy.rotation.set(0, ang, 0);
    if (stripe > 0 && sfCount < 180) {
      dummy.scale.setScalar(0.85 + (i % 4) * 0.12);
      dummy.updateMatrix();
      sfStemInst.setMatrixAt(sfCount, dummy.matrix);
      sfHeadInst.setMatrixAt(sfCount, dummy.matrix);
      sfCount++;
    } else if (lavCount < 240) {
      dummy.scale.set(0.9 + (i % 3) * 0.25, 0.8 + (i % 4) * 0.18, 0.9 + (i % 3) * 0.25);
      dummy.updateMatrix();
      lavInst.setMatrixAt(lavCount, dummy.matrix);
      lavCount++;
    }
  }
  sfStemInst.count = sfCount;
  sfHeadInst.count = sfCount;
  lavInst.count = lavCount;
  sfStemInst.instanceMatrix.needsUpdate = true;
  sfHeadInst.instanceMatrix.needsUpdate = true;
  lavInst.instanceMatrix.needsUpdate = true;
  rootGroup.add(sfStemInst, sfHeadInst, lavInst);

  // 3 Giant Scenic Drifting Hot-Air Balloons Floating Across the Open World Sky!
  const balloons: { group: THREE.Group; cx: number; cz: number; orbitR: number; baseY: number; speed: number; phase: number }[] = [];
  const balloonConfigs = [
    { cx: 112, cz: 118, orbitR: 28, baseY: 44, speed: 0.055, phase: 0.0, mat: mats.shopAwningPink },
    { cx: -88, cz: 78, orbitR: 34, baseY: 50, speed: 0.048, phase: 2.1, mat: mats.kinderYellow },
    { cx: -42, cz: -72, orbitR: 38, baseY: 56, speed: 0.042, phase: 4.3, mat: mats.kuromiPurple },
  ];
  balloonConfigs.forEach((cfg) => {
    const bg = new THREE.Group();
    const env = addMesh(bg, new THREE.SphereGeometry(5.6, 18, 14), cfg.mat, 0, 7.6, 0);
    env.scale.set(1, 1.24, 1);
    addMesh(bg, new THREE.TorusGeometry(5.55, 0.22, 8, 24), mats.gold, 0, 7.6, 0, Math.PI / 2, 0, 0);
    addMesh(bg, new THREE.CylinderGeometry(1.5, 1.1, 1.8, 12), mats.gold, 0, 1.5, 0);
    addMesh(bg, new THREE.BoxGeometry(2.2, 1.6, 2.2), mats.woodDark, 0, -1.6, 0);
    addMesh(bg, new THREE.SphereGeometry(0.48, 8, 8), mats.windowGlow, 0, 0.4, 0);
    batchStaticMeshes(bg);
    dynamicGroup.add(bg);
    balloons.push({ group: bg, cx: cfg.cx, cz: cfg.cz, orbitR: cfg.orbitR, baseY: cfg.baseY, speed: cfg.speed, phase: cfg.phase });
  });

  // =========================================================================
  // 6. GENSHIN-STYLE TELEPORT WAYPOINTS (8 Glowing Obelisk Pillars — Bases Batched!)
  // =========================================================================
  const waypoints: WaypointInstance[] = [];
  WORLD_WAYPOINTS.forEach((def) => {
    const wy = collision.getGroundHeight(def.x, def.z);
    // Static stone pedestal batched into staticGroup (saves 16 draw calls!)
    addMesh(staticGroup, new THREE.CylinderGeometry(1.35, 1.65, 0.45, 8), mats.stoneTrim, def.x, wy + 0.22, def.z);
    addMesh(staticGroup, new THREE.CylinderGeometry(0.32, 0.55, 2.4, 6), mats.marble, def.x, wy + 1.5, def.z);

    const wg = new THREE.Group();
    wg.position.set(def.x, wy, def.z);

    const lit = Boolean(def.defaultLit);
    const crystalMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: lit ? 0x7ef3ff : 0xffc6df,
        emissive: lit ? 0x26d4ff : 0xd4608c,
        emissiveIntensity: lit ? 1.8 : 0.45,
        roughness: 0.18,
        metalness: 0.25,
      })
    );
    const crystal = addMesh(wg, new THREE.OctahedronGeometry(0.62, 0), crystalMat, 0, 3.65, 0);
    crystal.scale.set(0.85, 1.55, 0.85);
    const ring = addMesh(wg, new THREE.TorusGeometry(1.15, 0.06, 8, 24), crystalMat, 0, 3.65, 0, Math.PI / 2, 0, 0);

    const label = createNameplateSprite(`🌀 ${def.name}`, lit ? 'rgba(26, 134, 176, 0.9)' : 'rgba(136, 62, 102, 0.85)');
    label.position.set(0, 5.3, 0);
    wg.add(label);
    nameplates.push(label);

    dynamicGroup.add(wg);
    collision.addCircle(def.x, def.z, 1.15, 4.5);
    waypoints.push({
      def,
      group: wg,
      crystal,
      crystalMat,
      ring,
      lit,
      worldPos: new THREE.Vector3(def.x, wy, def.z),
    });
  });

  // =========================================================================
  // 7. GENSHIN / ZELDA RISING WIND CURRENTS (GPU Instanced Rings = 2 Draw Calls Total!)
  // =========================================================================
  const windRingMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xaefce8,
      transparent: true,
      opacity: 0.46,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const windCylMat = trackMat(createVolumetricSunbeamMaterial(0x8efae0, 0.16));
  const windColGeo = trackGeo(new THREE.CylinderGeometry(0.9, 0.55, 1.0, 14, 1, true));
  windColGeo.translate(0, 0.5, 0);
  const windColInst = new THREE.InstancedMesh(windColGeo, windCylMat, WIND_CURRENTS.length);
  windColInst.frustumCulled = false;
  windColInst.userData.__isEffect = true;

  const RINGS_PER_CURRENT = 5;
  const windRingGeo = trackGeo(new THREE.TorusGeometry(0.72, 0.024, 6, 18));
  windRingGeo.rotateX(Math.PI / 2);
  const windRingInst = new THREE.InstancedMesh(
    windRingGeo,
    windRingMat,
    WIND_CURRENTS.length * RINGS_PER_CURRENT
  );
  windRingInst.frustumCulled = false;
  windRingInst.userData.__isEffect = true;

  const windMeta: { x: number; baseY: number; z: number; radius: number; height: number }[] = [];
  WIND_CURRENTS.forEach((wc, idx) => {
    const wy = getBaseTerrainHeight(wc.x, wc.z);
    windMeta.push({ x: wc.x, baseY: wy, z: wc.z, radius: wc.radius, height: wc.height });
    dummy.position.set(wc.x, wy, wc.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(wc.radius, wc.height, wc.radius);
    dummy.updateMatrix();
    windColInst.setMatrixAt(idx, dummy.matrix);
  });
  windColInst.instanceMatrix.needsUpdate = true;
  dynamicGroup.add(windColInst, windRingInst);

  // =========================================================================
  // 8. COLLECTIBLE ROSECULI (GPU Instanced Cores & Orbits = 2 Draw Calls Total!)
  // =========================================================================
  const roseculusMat = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffb3dc,
      emissive: 0xff4fa8,
      emissiveIntensity: 1.9,
      roughness: 0.15,
      metalness: 0.35,
    })
  );
  const roseCoreInst = new THREE.InstancedMesh(sharedRoseGeo, roseculusMat, ROSECULI_SPOTS.length);
  roseCoreInst.frustumCulled = false;
  const roseOrbitGeo = trackGeo(new THREE.TorusGeometry(0.95, 0.055, 8, 18));
  const roseOrbitInst = new THREE.InstancedMesh(roseOrbitGeo, mats.gold, ROSECULI_SPOTS.length);
  roseOrbitInst.frustumCulled = false;
  roseOrbitInst.userData.__isEffect = true;
  dynamicGroup.add(roseCoreInst, roseOrbitInst);

  const roseculi: RoseculusInstance[] = [];
  ROSECULI_SPOTS.forEach((def, idx) => {
    const gy = collision.getGroundHeight(def.x, def.z);
    const baseY = gy + def.yOffset;
    const g = new THREE.Group();
    g.position.set(def.x, baseY, def.z);

    const halo = new THREE.Sprite(mats.glowHaloPink);
    halo.scale.set(3.2, 3.2, 1);
    halo.userData.__isEffect = true;
    g.add(halo);

    dynamicGroup.add(g);
    dummy.position.set(def.x, baseY, def.z);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.setScalar(1.35);
    dummy.updateMatrix();
    roseCoreInst.setMatrixAt(idx, dummy.matrix);
    dummy.scale.setScalar(1.0);
    dummy.updateMatrix();
    roseOrbitInst.setMatrixAt(idx, dummy.matrix);

    roseculi.push({
      def,
      group: g,
      collected: false,
      baseY,
      worldPos: new THREE.Vector3(def.x, baseY, def.z),
    });
  });
  roseCoreInst.instanceMatrix.needsUpdate = true;
  roseOrbitInst.instanceMatrix.needsUpdate = true;

  // =========================================================================
  // 9. TREASURE CHESTS (Static Bases Batched! Only Lids Dynamic = Saves 48+ Draw Calls!)
  // =========================================================================
  const chests: ChestInstance[] = [];
  TREASURE_CHEST_SPOTS.forEach((def) => {
    const cy = collision.getGroundHeight(def.x, def.z);
    // Static lower box & clasp batched into staticGroup
    addMesh(staticGroup, new THREE.BoxGeometry(1.45, 0.68, 0.95), mats.carriageVelvet, def.x, cy + 0.34, def.z);
    addMesh(staticGroup, new THREE.BoxGeometry(1.52, 0.1, 1.02), mats.imperialGold, def.x, cy + 0.68, def.z);
    addMesh(staticGroup, new THREE.BoxGeometry(0.24, 0.28, 0.12), mats.gold, def.x, cy + 0.62, def.z + 0.5);

    const g = new THREE.Group();
    g.position.set(def.x, cy, def.z);

    const lidPivot = new THREE.Group();
    lidPivot.position.set(0, 0.68, -0.47);
    addMesh(lidPivot, new THREE.BoxGeometry(1.48, 0.34, 0.96), mats.carriageVelvet, 0, 0.17, 0.47);
    addMesh(lidPivot, new THREE.BoxGeometry(1.54, 0.08, 1.02), mats.imperialGold, 0, 0.34, 0.47);
    g.add(lidPivot);

    const glowMat = trackMat(
      new THREE.MeshStandardMaterial({
        color: 0xffe488,
        emissive: 0xffb833,
        emissiveIntensity: 1.8,
      })
    );
    addMesh(g, new THREE.OctahedronGeometry(0.32, 0), glowMat, 0, 0.95, 0);

    dynamicGroup.add(g);
    collision.addCircle(def.x, def.z, 0.95, 1.6);
    chests.push({
      def,
      group: g,
      lidPivot,
      glowMat,
      opened: false,
      openAnim: 0,
      worldPos: new THREE.Vector3(def.x, cy, def.z),
    });
  });

  // Soft Fresnel-Feathered Tyndall Volumetric God-Rays over Mother Sakura & Frostcrystal Summit
  const sunbeamMat = trackMat(createVolumetricSunbeamMaterial(0xffe8be, 0.16));
  const sakuraBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.8, 11.5, 36, 18, 1, true)), sunbeamMat);
  sakuraBeam.position.set(142, SAKURA_POND_WATER_LEVEL + 17.5, 22);
  sakuraBeam.rotation.z = 0.16;
  sakuraBeam.userData.__isEffect = true;
  const frostBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(2.4, 10.5, 36, 18, 1, true)), sunbeamMat);
  frostBeam.position.set(8, frostY + 17.5, -172);
  frostBeam.rotation.z = -0.14;
  frostBeam.userData.__isEffect = true;
  dynamicGroup.add(sakuraBeam, frostBeam);

  // =========================================================================
  // 10. GTA / GENSHIN 3D MAP WAYPOINT BEACON (Sky-High Navigation Pillar!)
  // =========================================================================
  const beaconGroup = new THREE.Group();
  beaconGroup.visible = false;
  const beaconMat = trackMat(
    new THREE.MeshBasicMaterial({
      color: 0xff9ad5,
      transparent: true,
      opacity: 0.36,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    })
  );
  const beaconBeam = new THREE.Mesh(trackGeo(new THREE.CylinderGeometry(0.55, 1.45, 160, 14, 1, true)), beaconMat);
  beaconBeam.position.y = 80;
  beaconBeam.userData.__isEffect = true;
  const beaconRing = new THREE.Mesh(trackGeo(new THREE.TorusGeometry(2.8, 0.14, 8, 28)), neonPinkMat);
  beaconRing.rotation.x = Math.PI / 2;
  beaconRing.position.y = 0.6;
  beaconRing.userData.__isEffect = true;
  beaconGroup.add(beaconBeam, beaconRing);
  dynamicGroup.add(beaconGroup);

  let activeBeaconPos: THREE.Vector3 | null = null;

  batchStaticMeshes(staticGroup);

  return {
    rootGroup,
    waypoints,
    roseculi,
    chests,
    windCurrents: WIND_CURRENTS,

    activateWaypoint(wp: WaypointInstance): boolean {
      if (wp.lit) return false;
      wp.lit = true;
      wp.crystalMat.color.setHex(0x7ef3ff);
      wp.crystalMat.emissive.setHex(0x26d4ff);
      wp.crystalMat.emissiveIntensity = 2.0;
      return true;
    },

    collectRoseculus(rc: RoseculusInstance): boolean {
      if (rc.collected) return false;
      rc.collected = true;
      rc.group.visible = false;
      return true;
    },

    openChest(ch: ChestInstance): boolean {
      if (ch.opened) return false;
      ch.opened = true;
      ch.glowMat.emissiveIntensity = 0.25;
      return true;
    },

    setBeacon(x: number, z: number) {
      const y = getBaseTerrainHeight(x, z);
      activeBeaconPos = new THREE.Vector3(x, y, z);
      beaconGroup.position.copy(activeBeaconPos);
      beaconGroup.visible = true;
    },

    clearBeacon() {
      activeBeaconPos = null;
      beaconGroup.visible = false;
    },

    getBeaconPos() {
      return activeBeaconPos;
    },

    getWindLiftAt(pos: THREE.Vector3): number {
      for (const wc of WIND_CURRENTS) {
        const d = Math.hypot(pos.x - wc.x, pos.z - wc.z);
        if (d <= wc.radius) {
          const baseY = getBaseTerrainHeight(wc.x, wc.z);
          if (pos.y >= baseY - 1.5 && pos.y <= baseY + wc.height) {
            return wc.liftSpeed;
          }
        }
      }
      return 0;
    },

    getRegionExplorationPercent(regionId: string): number {
      let total = 0;
      let done = 0;
      for (const w of waypoints) {
        if (w.def.region === regionId) {
          total += 2;
          if (w.lit) done += 2;
        }
      }
      for (const r of roseculi) {
        if (r.def.region === regionId) {
          total += 1;
          if (r.collected) done += 1;
        }
      }
      for (const c of chests) {
        if (c.def.region === regionId) {
          total += 2;
          if (c.opened) done += 2;
        }
      }
      if (total === 0) return 100;
      return Math.round((done / total) * 100);
    },

    update(dt: number, elapsed: number, playerPos: THREE.Vector3, onRoseculusPickup) {
      // Spin windmills
      for (const w of windmillRotors) {
        w.group.rotation.z -= dt * w.speed;
      }

      // Spin Sakura rune ring & Frostcrystal peak core
      sakuraRuneRing.rotation.z = elapsed * 0.45;
      frostCore.rotation.y = elapsed * 0.8;
      frostCore.position.y = frostY + 5.2 + Math.sin(elapsed * 1.8) * 0.4;

      // Drift scenic hot-air balloons
      for (const b of balloons) {
        const ang = elapsed * b.speed + b.phase;
        b.group.position.set(
          b.cx + Math.cos(ang) * b.orbitR,
          b.baseY + Math.sin(elapsed * 0.65 + b.phase) * 2.4,
          b.cz + Math.sin(ang) * b.orbitR
        );
        b.group.rotation.y = -ang;
      }

      // Animate Waypoints
      for (const wp of waypoints) {
        wp.crystal.rotation.y = elapsed * (wp.lit ? 1.4 : 0.6);
        wp.crystal.position.y = 3.65 + Math.sin(elapsed * 2.2) * 0.16;
        wp.ring.rotation.z = elapsed * 0.9;
      }

      // Animate Wind Current instanced rings (1 draw call for all 40 rings!)
      let wrIdx = 0;
      for (const wm of windMeta) {
        for (let r = 0; r < RINGS_PER_CURRENT; r++) {
          const t = (elapsed * 0.65 + r / RINGS_PER_CURRENT) % 1;
          const sc = wm.radius * (0.65 + t * 0.65);
          dummy.position.set(wm.x, wm.baseY + t * wm.height, wm.z);
          dummy.rotation.set(0, elapsed * 2.4 + r, 0);
          dummy.scale.set(sc, wm.radius, sc);
          dummy.updateMatrix();
          windRingInst.setMatrixAt(wrIdx++, dummy.matrix);
        }
      }
      windRingInst.instanceMatrix.needsUpdate = true;

      // Animate & Auto-collect Roseculi via GPU InstancedMesh + Distance Halo Culling!
      for (let i = 0; i < roseculi.length; i++) {
        const rc = roseculi[i];
        if (rc.collected) {
          dummy.position.set(0, -500, 0);
          dummy.scale.setScalar(0.0001);
          dummy.updateMatrix();
          roseCoreInst.setMatrixAt(i, dummy.matrix);
          roseOrbitInst.setMatrixAt(i, dummy.matrix);
          continue;
        }
        const yNow = rc.baseY + Math.sin(elapsed * 2.6 + rc.def.x) * 0.35;
        rc.group.position.y = yNow;
        const distHoriz = Math.hypot(playerPos.x - rc.def.x, playerPos.z - rc.def.z);
        rc.group.visible = distHoriz < 145;

        dummy.position.set(rc.def.x, yNow, rc.def.z);
        dummy.rotation.set(0, elapsed * 1.9 + i, 0);
        dummy.scale.setScalar(1.35);
        dummy.updateMatrix();
        roseCoreInst.setMatrixAt(i, dummy.matrix);

        dummy.rotation.set(0.35, elapsed * 1.4 + i, elapsed * 0.8);
        dummy.scale.setScalar(1.0);
        dummy.updateMatrix();
        roseOrbitInst.setMatrixAt(i, dummy.matrix);

        const d3 = Math.hypot(
          playerPos.x - rc.def.x,
          (playerPos.y + 1.5) - yNow,
          playerPos.z - rc.def.z
        );
        if (d3 < 3.1) {
          rc.collected = true;
          rc.group.visible = false;
          if (onRoseculusPickup) onRoseculusPickup(rc);
        }
      }
      roseCoreInst.instanceMatrix.needsUpdate = true;
      roseOrbitInst.instanceMatrix.needsUpdate = true;

      // Smoothly swing open chest lids + distance-cull distant tiny lids
      for (const ch of chests) {
        const distCh = Math.hypot(playerPos.x - ch.def.x, playerPos.z - ch.def.z);
        ch.group.visible = distCh < 150;
        if (ch.opened && ch.openAnim < 1) {
          ch.openAnim = Math.min(1, ch.openAnim + dt * 2.8);
          ch.lidPivot.rotation.x = -ch.openAnim * Math.PI * 0.62;
        }
      }

      // Distance-cull distant non-hero floral instanced fields to keep Mobile GPU silky smooth
      const distSunfield = Math.hypot(playerPos.x - 126, playerPos.z - 136);
      const showSunFlowers = distSunfield < 235;
      sfStemInst.visible = showSunFlowers;
      sfHeadInst.visible = showSunFlowers;
      lavInst.visible = showSunFlowers;

      // Beacon pulse & auto-clear on arrival
      if (activeBeaconPos && beaconGroup.visible) {
        beaconRing.rotation.z = elapsed * 1.8;
        const pulse = 0.85 + Math.sin(elapsed * 4.0) * 0.18;
        beaconRing.scale.set(pulse, pulse, 1);
        if (Math.hypot(playerPos.x - activeBeaconPos.x, playerPos.z - activeBeaconPos.z) < 5.5) {
          activeBeaconPos = null;
          beaconGroup.visible = false;
        }
      }
    },

    dispose() {
      for (const m of ownedMaterials) m.dispose();
      for (const g of ownedGeos) g.dispose();
    },
  };
}
