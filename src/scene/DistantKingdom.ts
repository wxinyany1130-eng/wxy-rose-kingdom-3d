import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from './CollisionSystem';
import { createNameplateSprite } from '../characters/FaceAndHeadBuilder';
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
  mats: PbrMaterialLibrary,
  extCollision: CollisionWorld,
  nameplates: THREE.Sprite[]
): DistantKingdomHandle {
  const kingdomGroup = new THREE.Group();
  kingdomGroup.position.set(38, 0, -58);
  worldGroup.add(kingdomGroup);

  const plazaY = 1.0;

  // Walkable Rose Valley Town Square Cobblestone Plaza
  const townSquare = new THREE.Mesh(new THREE.CylinderGeometry(22.4, 22.8, 0.16, 48), mats.cobble);
  townSquare.position.set(0, plazaY - 0.04, 0);
  townSquare.receiveShadow = true;
  kingdomGroup.add(townSquare);
  addMesh(kingdomGroup, new THREE.TorusGeometry(22.4, 0.28, 10, 48), mats.stoneTrim, 0, plazaY + 0.12, 0, Math.PI / 2, 0, 0);

  // Central Town Fountain (local 0, 0 -> world 38, -58)
  const fountain = new THREE.Group();
  fountain.position.set(0, plazaY, 0);
  addMesh(fountain, new THREE.CylinderGeometry(2.3, 2.5, 0.55, 24), mats.marble, 0, 0.28, 0);
  addMesh(fountain, new THREE.CylinderGeometry(2.05, 2.05, 0.1, 24), mats.water, 0, 0.56, 0);
  addMesh(fountain, new THREE.CylinderGeometry(0.42, 0.55, 1.5, 16), mats.marble, 0, 1.2, 0);
  addMesh(fountain, new THREE.CylinderGeometry(1.15, 0.75, 0.35, 20), mats.marble, 0, 1.95, 0);
  addMesh(fountain, new THREE.OctahedronGeometry(0.32, 0), mats.crystalGlow, 0, 2.45, 0);
  kingdomGroup.add(fountain);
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

    // Front doorway & illuminated shop windows
    addMesh(g, new THREE.BoxGeometry(1.15, 2.0, 0.16), mats.woodDark, 0, 1.0, opts.d * 0.5 + 0.04);
    addMesh(g, new THREE.BoxGeometry(0.95, 0.95, 0.16), mats.windowGlow, -opts.w * 0.28, opts.h * 0.56, opts.d * 0.5 + 0.04);
    addMesh(g, new THREE.BoxGeometry(0.95, 0.95, 0.16), mats.windowGlow, opts.w * 0.28, opts.h * 0.56, opts.d * 0.5 + 0.04);

    if (opts.extra) opts.extra(g);

    const sign = createNameplateSprite(opts.signText, opts.signColor);
    sign.position.set(0, opts.h + opts.h * 0.78 + 1.0, 0);
    g.add(sign);
    nameplates.push(sign);
    kingdomGroup.add(g);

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
  kingdomGroup.add(slide);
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
      g.add(puff);
      smokePuffs.push({ mesh: puff, baseY: 6.4, phase: 0.3 });
    },
  });

  // Scenic Perimeter Trees framing the town edge outside walkable plaza
  for (let k = 0; k < 20; k++) {
    const ka = (k / 20) * Math.PI * 2;
    if (ka > 1.45 && ka < 2.25) continue; // Keep south entrance valley road open!
    const kr = 24.5 + (k % 3) * 2.2;
    const kx = Math.cos(ka) * kr;
    const kz = Math.sin(ka) * kr;
    addMesh(kingdomGroup, new THREE.ConeGeometry(1.15, 4.0, 8), mats.hedge, kx, 2.8, kz);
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
