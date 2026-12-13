import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from './CollisionSystem';
import { createContactShadowDisc, createNameplateSprite } from '../characters/FaceAndHeadBuilder';
import { addMesh, createGothicArchWall } from './GeometryFactories';
import { batchStaticMeshes } from './StaticBatcher';

export interface DistantKingdomHandle {
  kingdomGroup: THREE.Group;
  detailGroup: THREE.Group;
  update: (elapsed: number) => void;
}

interface SmokePuff {
  mesh: THREE.Mesh;
  baseY: number;
  phase: number;
}

export function buildDistantKingdom(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  extCollision: CollisionWorld,
  nameplates: THREE.Sprite[]
): DistantKingdomHandle {
  const kingdomGroup = new THREE.Group();
  kingdomGroup.position.set(38, 0, -58);
  worldGroup.add(kingdomGroup);

  const plazaY = 1.0;

  const baseGroup = new THREE.Group();
  kingdomGroup.add(baseGroup);

  const detailGroup = new THREE.Group();
  kingdomGroup.add(detailGroup);

  // Walkable Rose Valley Town Square Cobblestone Plaza
  const townSquare = new THREE.Mesh(new THREE.CylinderGeometry(22.4, 22.8, 0.16, 48), mats.cobble);
  townSquare.position.set(0, plazaY - 0.04, 0);
  townSquare.receiveShadow = true;
  baseGroup.add(townSquare);
  addMesh(baseGroup, new THREE.TorusGeometry(22.4, 0.28, 10, 48), mats.stoneTrim, 0, plazaY + 0.12, 0, Math.PI / 2, 0, 0);

  // Central Town Fountain (local 0, 0 -> world 38, -58)
  const fountain = new THREE.Group();
  fountain.position.set(0, plazaY, 0);
  addMesh(fountain, new THREE.CylinderGeometry(2.3, 2.5, 0.55, 24), mats.marble, 0, 0.28, 0);
  const fWater = addMesh(fountain, new THREE.CylinderGeometry(2.05, 2.05, 0.1, 24), mats.water, 0, 0.56, 0);
  fWater.userData.__noBatch = true;
  addMesh(fountain, new THREE.CylinderGeometry(0.42, 0.55, 1.5, 16), mats.marble, 0, 1.2, 0);
  addMesh(fountain, new THREE.CylinderGeometry(1.15, 0.75, 0.35, 20), mats.marble, 0, 1.95, 0);
  addMesh(fountain, new THREE.OctahedronGeometry(0.32, 0), mats.crystalGlow, 0, 2.45, 0);
  const fShadow = createContactShadowDisc(mats.contactShadow, 2.85);
  fShadow.position.y = 0.05;
  fountain.add(fShadow);
  baseGroup.add(fountain);
  extCollision.addCircle(38, -58, 2.65);

  const smokePuffs: SmokePuff[] = [];

  const addTownBuilding = (opts: {
    lx: number;
    lz: number;
    ry: number;
    w: number;
    h: number;
    d: number;
    wallMat: THREE.Material;
    roofMat: THREE.Material;
    signText: string;
    signColor: string;
    extra?: (g: THREE.Group) => void;
  }) => {
    const g = new THREE.Group();
    g.position.set(opts.lx, plazaY, opts.lz);
    g.rotation.y = opts.ry;

    addMesh(g, new THREE.BoxGeometry(opts.w, opts.h, opts.d), opts.wallMat, 0, opts.h * 0.5, 0);
    addMesh(g, new THREE.BoxGeometry(opts.w + 0.18, 0.24, opts.d + 0.18), mats.gold, 0, opts.h - 0.08, 0);
    const roof = addMesh(
      g,
      new THREE.ConeGeometry(Math.max(opts.w, opts.d) * 0.78, opts.h * 0.78, 4),
      opts.roofMat,
      0,
      opts.h + opts.h * 0.38,
      0,
      0,
      Math.PI / 4,
      0
    );
    roof.scale.set(1, 1, opts.d / opts.w);

    // Front doorway, warm threshold step & illuminated shop windows + sconce halos
    addMesh(g, new THREE.BoxGeometry(1.15, 2.0, 0.16), mats.woodDark, 0, 1.0, opts.d * 0.5 + 0.04);
    addMesh(g, new THREE.BoxGeometry(1.5, 0.12, 0.55), mats.stoneTrim, 0, 0.06, opts.d * 0.5 + 0.26);
    addMesh(g, new THREE.BoxGeometry(0.95, 0.95, 0.16), mats.windowGlow, -opts.w * 0.28, opts.h * 0.56, opts.d * 0.5 + 0.04);
    addMesh(g, new THREE.BoxGeometry(0.95, 0.95, 0.16), mats.windowGlow, opts.w * 0.28, opts.h * 0.56, opts.d * 0.5 + 0.04);

    if (opts.extra) opts.extra(g);

    const sign = createNameplateSprite(opts.signText, opts.signColor);
    sign.position.set(0, opts.h + opts.h * 0.78 + 1.0, 0);
    g.add(sign);
    nameplates.push(sign);
    baseGroup.add(g);

    // Decorative front flower planter boxes inside detailGroup (tucked tightly within building margin)
    const fwBox = new THREE.Group();
    fwBox.position.set(opts.lx, plazaY, opts.lz);
    fwBox.rotation.y = opts.ry;
    [-opts.w * 0.34, opts.w * 0.34].forEach((fx) => {
      addMesh(fwBox, new THREE.BoxGeometry(0.9, 0.36, 0.42), mats.stoneTrim, fx, 0.18, opts.d * 0.5 + 0.28);
      addMesh(fwBox, new THREE.DodecahedronGeometry(0.24, 0), mats.rosePink, fx - 0.16, 0.46, opts.d * 0.5 + 0.28);
      addMesh(fwBox, new THREE.DodecahedronGeometry(0.22, 0), mats.wildflowerGold, fx + 0.16, 0.44, opts.d * 0.5 + 0.28);
    });
    detailGroup.add(fwBox);

    // Register AABB collision in world coordinates
    const wx = 38 + opts.lx;
    const wz = -58 + opts.lz;
    const hw = opts.w * 0.54;
    const hd = opts.d * 0.54;
    extCollision.addBoxObstacle(wx - hw, wx + hw, wz - hd, wz + hd);
  };

  // 1. 🛍 魔法服饰商店 (South-West Square)
  addTownBuilding({
    lx: -11.5,
    lz: 4.0,
    ry: 0.45,
    w: 5.0,
    h: 3.6,
    d: 4.4,
    wallMat: mats.wallPink,
    roofMat: mats.shopAwningPink,
    signText: '🛍 魔法服饰商店',
    signColor: 'rgba(186, 56, 122, 0.9)',
    extra: (g) => {
      addMesh(g, new THREE.BoxGeometry(5.2, 0.32, 1.35), mats.shopAwningPink, 0, 2.35, 2.75, 0.26, 0, 0);
      addMesh(g, new THREE.ConeGeometry(0.45, 1.1, 12), mats.rosePink, -1.7, 0.75, 2.75);
      addMesh(g, new THREE.SphereGeometry(0.18, 10, 8), mats.gold, -1.7, 1.4, 2.75);
    },
  });

  // 2. 🏥 圣玫瑰童话医院 (South-East Square)
  addTownBuilding({
    lx: 11.5,
    lz: 4.0,
    ry: -0.45,
    w: 5.2,
    h: 3.8,
    d: 4.4,
    wallMat: mats.clinicWhite,
    roofMat: mats.clinicMint,
    signText: '🏥 圣玫瑰童话医院',
    signColor: 'rgba(34, 124, 108, 0.9)',
    extra: (g) => {
      // Glowing crimson Red-Cross medical emblem above entrance
      addMesh(g, new THREE.BoxGeometry(0.36, 1.05, 0.2), mats.clinicCrossRed, 0, 3.05, 2.32);
      addMesh(g, new THREE.BoxGeometry(1.05, 0.36, 0.2), mats.clinicCrossRed, 0, 3.05, 2.32);
    },
  });

  // 3. 🧸 向日葵幼儿园 (North-West Square) + Playground Slide
  addTownBuilding({
    lx: -10.5,
    lz: -9.8,
    ry: 0.35,
    w: 5.4,
    h: 3.4,
    d: 4.4,
    wallMat: mats.kinderYellow,
    roofMat: mats.kinderBlue,
    signText: '🧸 向日葵幼儿园',
    signColor: 'rgba(202, 128, 22, 0.92)',
    extra: (g) => {
      addMesh(g, new THREE.SphereGeometry(0.38, 12, 10), mats.gold, -1.6, 2.9, 2.3);
      addMesh(g, new THREE.SphereGeometry(0.38, 12, 10), mats.gold, 1.6, 2.9, 2.3);
    },
  });
  // Cute Colorful Kindergarten Slide in front (local -6.6, -6.2 -> world 31.4, -64.2)
  const slide = new THREE.Group();
  slide.position.set(-6.6, plazaY, -6.2);
  addMesh(slide, new THREE.BoxGeometry(0.75, 1.45, 0.75), mats.kinderYellow, -0.5, 0.72, 0);
  addMesh(slide, new THREE.BoxGeometry(0.68, 0.14, 1.9), mats.kinderBlue, 0.35, 0.7, 0, 0, Math.PI / 2, -0.52);
  detailGroup.add(slide);
  extCollision.addCircle(31.4, -64.2, 1.15);

  // 4. 🧁 草莓甜品屋 (North-East Square)
  addTownBuilding({
    lx: 10.5,
    lz: -9.8,
    ry: -0.35,
    w: 5.2,
    h: 3.5,
    d: 4.4,
    wallMat: mats.bakeryPeach,
    roofMat: mats.rosePink,
    signText: '🧁 草莓甜品屋',
    signColor: 'rgba(182, 82, 62, 0.92)',
    extra: (g) => {
      // Giant Macaron roof emblem
      addMesh(g, new THREE.CylinderGeometry(0.75, 0.75, 0.28, 18), mats.rosePink, 0, 3.0, 2.35);
      addMesh(g, new THREE.CylinderGeometry(0.78, 0.78, 0.16, 18), mats.eggCream, 0, 3.2, 2.35);
      addMesh(g, new THREE.CylinderGeometry(0.75, 0.75, 0.28, 18), mats.rosePink, 0, 3.4, 2.35);
    },
  });

  // 5. 🏛 玫瑰谷镇长厅 (North Center)
  addTownBuilding({
    lx: 0,
    lz: -14.8,
    ry: 0,
    w: 5.4,
    h: 4.8,
    d: 4.8,
    wallMat: mats.cottageWall,
    roofMat: mats.roofTeal,
    signText: '🏛 玫瑰谷镇长厅',
    signColor: 'rgba(56, 86, 118, 0.92)',
    extra: (g) => {
      addMesh(g, new THREE.CylinderGeometry(0.68, 0.68, 0.16, 18), mats.crystalGlow, 0, 4.15, 2.48, Math.PI / 2, 0, 0);
      addMesh(g, new THREE.TorusGeometry(0.72, 0.08, 8, 18), mats.gold, 0, 4.15, 2.5);
      addMesh(g, new THREE.BoxGeometry(0.55, 1.5, 0.55), mats.stone, 1.5, 5.4, -0.6);
      const puff = new THREE.Mesh(
        new THREE.SphereGeometry(0.38, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0xfff5ec, transparent: true, opacity: 0.45 })
      );
      puff.position.set(1.5, 6.4, -0.6);
      puff.userData.__noBatch = true;
      g.add(puff);
      smokePuffs.push({ mesh: puff, baseY: 6.4, phase: 0.3 });
    },
  });

  // Town Welcome Archway framing the South valley road entrance (5.4m wide clear walkway)
  const welcomeArch = new THREE.Group();
  welcomeArch.position.set(-3.2, plazaY, 8.8);
  welcomeArch.rotation.y = -0.35;
  addMesh(welcomeArch, createGothicArchWall(6.6, 5.4, 5.2, 4.4, 0.65), mats.stoneTrim, 0, 0, 0);
  addMesh(welcomeArch, new THREE.BoxGeometry(6.9, 0.25, 0.8), mats.imperialGold, 0, 5.45, 0);
  addMesh(welcomeArch, new THREE.OctahedronGeometry(0.36, 0), mats.rosePink, 0, 4.95, 0.42);
  [-2.85, 2.85].forEach((ax) => {
    const lampHalo = new THREE.Sprite(mats.glowHaloGold);
    lampHalo.position.set(ax, 3.25, 0.46);
    lampHalo.scale.set(1.85, 1.85, 1);
    lampHalo.userData.__isEffect = true;
    welcomeArch.add(lampHalo);
    addMesh(welcomeArch, new THREE.OctahedronGeometry(0.18, 0), mats.crystalGlow, ax, 3.25, 0.44);
  });
  const archSign = createNameplateSprite('🌸 玫瑰谷欢迎您', 'rgba(156, 62, 108, 0.9)');
  archSign.position.set(0, 6.1, 0);
  welcomeArch.add(archSign);
  nameplates.push(archSign);
  detailGroup.add(welcomeArch);

  // 6 Warm Fairy Streetlamps + 4 Cozy Plaza Benches along outer square rim
  const streetLampAngles = [0.35, 1.25, 2.38, 3.12, 4.08, 5.38];
  streetLampAngles.forEach((sa) => {
    const lr = 16.8;
    const lx = Math.cos(sa) * lr;
    const lz = Math.sin(sa) * lr;
    addMesh(detailGroup, new THREE.CylinderGeometry(0.16, 0.24, 0.35, 10), mats.stoneTrim, lx, plazaY + 0.18, lz);
    addMesh(detailGroup, new THREE.CylinderGeometry(0.06, 0.08, 2.8, 8), mats.gold, lx, plazaY + 1.6, lz);
    addMesh(detailGroup, new THREE.OctahedronGeometry(0.24, 0), mats.crystalGlow, lx, plazaY + 3.12, lz);
    const halo = new THREE.Sprite(mats.glowHaloGold);
    halo.position.set(lx, plazaY + 3.12, lz);
    halo.scale.set(1.75, 1.75, 1);
    halo.userData.__isEffect = true;
    detailGroup.add(halo);
    extCollision.addCircle(38 + lx, -58 + lz, 0.45);
  });

  // 4 Cozy Town Benches framing the Fountain ring (clear of inner 2.65 fountain & 12m outer walk lanes)
  [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75].forEach((ba) => {
    const br = 6.2;
    const bx = Math.cos(ba) * br;
    const bz = Math.sin(ba) * br;
    const bench = new THREE.Group();
    bench.position.set(bx, plazaY, bz);
    bench.rotation.y = -ba + Math.PI / 2;
    addMesh(bench, new THREE.BoxGeometry(1.75, 0.12, 0.62), mats.woodDark, 0, 0.46, 0);
    addMesh(bench, new THREE.BoxGeometry(1.75, 0.48, 0.1), mats.woodDark, 0, 0.72, -0.26);
    addMesh(bench, new THREE.BoxGeometry(0.14, 0.46, 0.56), mats.gold, -0.78, 0.23, 0);
    addMesh(bench, new THREE.BoxGeometry(0.14, 0.46, 0.56), mats.gold, 0.78, 0.23, 0);
    detailGroup.add(bench);
    extCollision.addCircle(38 + bx, -58 + bz, 0.85);
  });

  // Overhead Pastel Festive Bunting Strings high above square (y = 4.55m, zero head clearance issues)
  const stringPairs: [number, number, number, number][] = [
    [-10.5, -9.8, 0, -14.8],
    [0, -14.8, 10.5, -9.8],
  ];
  stringPairs.forEach(([ax, az, bx, bz]) => {
    for (let i = 1; i <= 7; i++) {
      const t = i / 8;
      const sx = ax + (bx - ax) * t;
      const sz = az + (bz - az) * t;
      const sag = Math.sin(t * Math.PI) * 0.65;
      addMesh(
        detailGroup,
        new THREE.OctahedronGeometry(0.16, 0),
        i % 2 === 0 ? mats.rosePink : mats.wildflowerGold,
        sx,
        plazaY + 4.45 - sag,
        sz
      );
    }
  });

  // Scenic Perimeter Trees framing the town edge outside walkable plaza
  for (let k = 0; k < 20; k++) {
    const ka = (k / 20) * Math.PI * 2;
    if (ka > 1.45 && ka < 2.25) continue; // Keep south entrance valley road open!
    const kr = 24.5 + (k % 3) * 2.2;
    const kx = Math.cos(ka) * kr;
    const kz = Math.sin(ka) * kr;
    addMesh(detailGroup, new THREE.ConeGeometry(1.15, 4.0, 8), mats.hedge, kx, 2.8, kz);
  }

  batchStaticMeshes(baseGroup);
  batchStaticMeshes(detailGroup);

  return {
    kingdomGroup,
    detailGroup,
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
