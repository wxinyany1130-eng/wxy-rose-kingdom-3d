import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { RoomId, SceneZone } from '../types';
import { createNameplateSprite } from '../characters/FaceAndHeadBuilder';
import { CollisionWorld } from './CollisionSystem';
import { addMesh, createGothicArchWall } from './GeometryFactories';

export interface CastleInteriorHandle {
  interiorGroup: THREE.Group;
  collision: CollisionWorld;
  pianoPos: THREE.Vector3;
  gameTablePos: THREE.Vector3;
  exitPortalPos: THREE.Vector3;
  getRoomAt: (zone: SceneZone, x: number, z: number) => RoomId;
  getRoomDisplayName: (room: RoomId) => string;
  update: (elapsed: number) => void;
  dispose: () => void;
}

export const ROOM_SPAWNS: Record<RoomId, { x: number; z: number; yaw: number; label: string }> = {
  garden: { x: 0, z: 11.2, yaw: 0, label: '🌹 室外玫瑰花园' },
  hall: { x: 0, z: 4.5, yaw: Math.PI, label: '🏛 城堡玫瑰大厅' },
  suite_queen: { x: 0, z: -14.5, yaw: Math.PI, label: '👑 女王与黄尚泽金碧主套房' },
  suite_dandan: { x: -18.8, z: 2.0, yaw: -Math.PI / 2, label: '🌸 蛋蛋与潘文鑫唯美花蛋房' },
  suite_shanshan: { x: 18.8, z: 2.0, yaw: Math.PI / 2, label: '💎 珊珊与金王子紫粉库洛米房' },
  town: { x: 34.0, z: -48.0, yaw: Math.PI, label: '🏘 玫瑰谷活力小镇' },
};

export function getRoomAtPosition(zone: SceneZone, x: number, z: number): RoomId {
  if (zone === 'exterior') {
    return Math.hypot(x - 38, z + 58) <= 26.5 ? 'town' : 'garden';
  }
  if (z < -8.0 && Math.abs(x) <= 10.6) return 'suite_queen';
  if (x < -10.8) return 'suite_dandan';
  if (x > 10.8) return 'suite_shanshan';
  return 'hall';
}

export function getRoomLabel(room: RoomId): string {
  return ROOM_SPAWNS[room].label;
}

export function buildCastleInterior(
  parent: THREE.Object3D,
  mats: PbrMaterialLibrary,
  sharedRoseGeo: THREE.BufferGeometry,
  nameplates: THREE.Sprite[]
): CastleInteriorHandle {
  const interiorGroup = new THREE.Group();
  interiorGroup.visible = false;
  parent.add(interiorGroup);

  const collision = new CollisionWorld('interior');

  // Walkable interior rects with generous 3.5m overlap across every doorway so players NEVER snag
  collision.addWalkableRect(-10.4, 10.4, -7.5, 12.6); // Grand Hall
  collision.addWalkableRect(-2.8, 2.8, -12.5, -4.5); // North doorway (deep overlap)
  collision.addWalkableRect(-9.4, 9.4, -22.4, -8.5); // Queen & Shangze Suite
  collision.addWalkableRect(-15.0, -7.0, 0.4, 5.6); // West doorway (deep overlap)
  collision.addWalkableRect(-26.4, -11.5, -6.4, 10.4); // Dandan & Wenxing Suite
  collision.addWalkableRect(7.0, 15.0, 0.4, 5.6); // East doorway (deep overlap)
  collision.addWalkableRect(11.5, 26.4, -6.4, 10.4); // Shanshan & Jin Suite

  const hallGround = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 70),
    new THREE.MeshStandardMaterial({ color: 0x1a1324, roughness: 0.95 })
  );
  hallGround.rotation.x = -Math.PI / 2;
  hallGround.position.set(0, -0.08, -4);
  interiorGroup.add(hallGround);

  const addWall = (
    w: number,
    h: number,
    d: number,
    mat: THREE.Material,
    x: number,
    z: number,
    ry = 0
  ) => {
    const wg = new THREE.Group();
    wg.position.set(x, 0, z);
    wg.rotation.y = ry;
    addMesh(wg, new THREE.BoxGeometry(w, h, d), mat, 0, h * 0.5, 0);
    addMesh(wg, new THREE.BoxGeometry(w + 0.08, 0.35, d + 0.08), mats.stoneTrim, 0, 0.18, 0);
    addMesh(wg, new THREE.BoxGeometry(w + 0.14, 0.28, d + 0.14), mats.imperialGold, 0, h - 0.14, 0);
    interiorGroup.add(wg);
  };

  // Adorable Kuromi-inspired purple-pink plush/figurine helper
  const buildKuromiPlush = (
    scale: number,
    x: number,
    y: number,
    z: number,
    ry = 0
  ) => {
    const kg = new THREE.Group();
    kg.position.set(x, y, z);
    kg.rotation.y = ry;
    kg.scale.setScalar(scale);

    // Body + purple jester ruffle collar
    addMesh(kg, new THREE.SphereGeometry(0.24, 14, 12), mats.kuromiBlack, 0, 0.22, 0);
    addMesh(kg, new THREE.TorusGeometry(0.22, 0.06, 8, 16), mats.kuromiPurple, 0, 0.4, 0.02, Math.PI / 2, 0, 0);
    addMesh(kg, new THREE.SphereGeometry(0.08, 8, 8), mats.kuromiPink, -0.18, 0.24, 0.12);
    addMesh(kg, new THREE.SphereGeometry(0.08, 8, 8), mats.kuromiPink, 0.18, 0.24, 0.12);
    // Cute round face & hood
    addMesh(kg, new THREE.SphereGeometry(0.26, 16, 14), mats.kuromiBlack, 0, 0.68, -0.02);
    addMesh(kg, new THREE.SphereGeometry(0.21, 14, 12), mats.eggCream, 0, 0.66, 0.09);
    // Eyes, blush & pink skull-bow emblem on forehead
    [-0.08, 0.08].forEach((ex) => {
      addMesh(kg, new THREE.SphereGeometry(0.032, 8, 8), mats.kuromiBlack, ex, 0.66, 0.27);
      addMesh(kg, new THREE.SphereGeometry(0.035, 8, 8), mats.kuromiPink, ex * 1.45, 0.61, 0.24);
    });
    addMesh(kg, new THREE.SphereGeometry(0.055, 8, 8), mats.kuromiPink, 0, 0.85, 0.24);
    // Twin pointed jester ears with pink pom-pom tips
    [-1, 1].forEach((side) => {
      const ear = addMesh(
        kg,
        new THREE.ConeGeometry(0.11, 0.42, 10),
        mats.kuromiBlack,
        side * 0.22,
        1.04,
        -0.02,
        0,
        0,
        -side * 0.42
      );
      ear.scale.z = 0.72;
      addMesh(kg, new THREE.SphereGeometry(0.06, 8, 8), mats.kuromiPink, side * 0.31, 1.22, -0.02);
    });

    interiorGroup.add(kg);
  };

  // Sculpted pastel decorative Egg helper (smooth Lathe egg shell + ribbon + optional face)
  const eggPts: THREE.Vector2[] = [];
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const ang = t * Math.PI;
    const rx = Math.sin(ang) * (0.29 - t * 0.05);
    const py = t * 0.68;
    eggPts.push(new THREE.Vector2(rx, py));
  }
  const sharedEggGeo = new THREE.LatheGeometry(eggPts, 20);

  const buildCuteEgg = (
    scale: number,
    x: number,
    y: number,
    z: number,
    shellMat: THREE.Material,
    ribbonMat: THREE.Material,
    withFace: boolean,
    ry = 0
  ) => {
    const eg = new THREE.Group();
    eg.position.set(x, y, z);
    eg.rotation.y = ry;
    eg.scale.setScalar(scale);
    addMesh(eg, sharedEggGeo, shellMat, 0, 0, 0);
    addMesh(eg, new THREE.TorusGeometry(0.27, 0.035, 8, 18), ribbonMat, 0, 0.26, 0, Math.PI / 2, 0, 0);
    addMesh(eg, new THREE.ConeGeometry(0.08, 0.14, 6), mats.eggGold, 0, 0.72, 0);
    if (withFace) {
      [-0.08, 0.08].forEach((ex) => {
        addMesh(eg, new THREE.SphereGeometry(0.026, 8, 8), mats.woodDark, ex, 0.42, 0.25);
        addMesh(eg, new THREE.SphereGeometry(0.032, 8, 8), mats.rosePink, ex * 1.4, 0.36, 0.23);
      });
    }
    interiorGroup.add(eg);
  };

  // Ornate Canopy Bed builder
  const buildCanopyBed = (
    cx: number,
    cz: number,
    yaw: number,
    spreadMat: THREE.Material,
    trimMat: THREE.Material,
    canopyMat: THREE.Material,
    elevatedDais = false
  ) => {
    const bed = new THREE.Group();
    bed.position.set(cx, 0.08, cz);
    bed.rotation.y = yaw;

    const baseLift = elevatedDais ? 0.34 : 0;
    if (elevatedDais) {
      addMesh(bed, new THREE.BoxGeometry(5.1, 0.34, 5.2), mats.imperialRed, 0, 0.17, 0.2);
      addMesh(bed, new THREE.BoxGeometry(5.26, 0.08, 5.36), mats.imperialGold, 0, 0.34, 0.2);
    }

    addMesh(bed, new THREE.BoxGeometry(4.2, 0.42, 4.4), mats.woodDark, 0, 0.21 + baseLift, 0);
    addMesh(bed, new THREE.BoxGeometry(3.85, 0.4, 4.05), mats.jewelPearl, 0, 0.58 + baseLift, 0.05);
    addMesh(bed, new THREE.BoxGeometry(3.92, 0.44, 2.9), spreadMat, 0, 0.62 + baseLift, 0.55);
    addMesh(bed, new THREE.BoxGeometry(3.98, 0.08, 0.24), trimMat, 0, 0.86 + baseLift, -0.82);

    addMesh(bed, new THREE.BoxGeometry(1.45, 0.26, 0.82), mats.jewelPearl, -0.92, 0.88 + baseLift, -1.42, 0.12, 0, 0);
    addMesh(bed, new THREE.BoxGeometry(1.45, 0.26, 0.82), mats.jewelPearl, 0.92, 0.88 + baseLift, -1.42, 0.12, 0, 0);

    addMesh(bed, new THREE.BoxGeometry(4.2, 2.35, 0.28), mats.woodDark, 0, 1.35 + baseLift, -2.06);
    addMesh(bed, new THREE.BoxGeometry(3.75, 1.68, 0.12), spreadMat, 0, 1.48 + baseLift, -1.91);
    addMesh(bed, new THREE.TorusGeometry(0.58, 0.07, 8, 18), trimMat, 0, 2.58 + baseLift, -1.96);

    [
      [-1.98, -2.04],
      [1.98, -2.04],
      [-1.98, 2.04],
      [1.98, 2.04],
    ].forEach(([px, pz]) => {
      addMesh(bed, new THREE.CylinderGeometry(0.09, 0.11, 3.85, 10), trimMat, px, 1.92 + baseLift, pz);
      addMesh(bed, new THREE.SphereGeometry(0.15, 10, 8), trimMat, px, 3.88 + baseLift, pz);
    });
    addMesh(bed, new THREE.BoxGeometry(4.15, 0.14, 4.26), trimMat, 0, 3.78 + baseLift, 0);
    addMesh(bed, new THREE.ConeGeometry(2.88, 0.98, 4), canopyMat, 0, 4.32 + baseLift, 0, 0, Math.PI / 4, 0);

    interiorGroup.add(bed);
  };

  const buildSofaLounge = (
    cx: number,
    cz: number,
    yaw: number,
    fabricMat: THREE.Material,
    trimMat: THREE.Material,
    flowerMat: THREE.Material
  ) => {
    const sg = new THREE.Group();
    sg.position.set(cx, 0.08, cz);
    sg.rotation.y = yaw;
    addMesh(sg, new THREE.BoxGeometry(2.9, 0.42, 1.25), fabricMat, 0, 0.32, -0.45);
    addMesh(sg, new THREE.BoxGeometry(2.9, 0.85, 0.28), fabricMat, 0, 0.85, -0.95);
    addMesh(sg, new THREE.BoxGeometry(0.28, 0.72, 1.25), trimMat, -1.45, 0.45, -0.45);
    addMesh(sg, new THREE.BoxGeometry(0.28, 0.72, 1.25), trimMat, 1.45, 0.45, -0.45);
    addMesh(sg, new THREE.CylinderGeometry(0.85, 0.85, 0.1, 18), mats.marble, 0, 0.65, 1.15);
    addMesh(sg, new THREE.CylinderGeometry(0.12, 0.28, 0.6, 12), trimMat, 0, 0.32, 1.15);
    addMesh(sg, new THREE.CylinderGeometry(0.14, 0.18, 0.24, 12), trimMat, -0.22, 0.82, 1.15);
    addMesh(sg, sharedRoseGeo, flowerMat, -0.22, 1.04, 1.15).scale.setScalar(0.46);
    interiorGroup.add(sg);
  };

  const buildVanitySet = (
    cx: number,
    cz: number,
    yaw: number,
    accentMat: THREE.Material,
    trimMat: THREE.Material
  ) => {
    const vg = new THREE.Group();
    vg.position.set(cx, 0.08, cz);
    vg.rotation.y = yaw;
    addMesh(vg, new THREE.BoxGeometry(2.2, 0.14, 1.05), mats.marble, 0, 0.92, 0);
    [
      [-0.95, -0.4],
      [0.95, -0.4],
      [-0.95, 0.4],
      [0.95, 0.4],
    ].forEach(([lx, lz]) => {
      addMesh(vg, new THREE.CylinderGeometry(0.06, 0.04, 0.9, 8), trimMat, lx, 0.45, lz);
    });
    addMesh(vg, new THREE.TorusGeometry(0.75, 0.08, 10, 24), trimMat, 0, 1.85, -0.35);
    addMesh(vg, new THREE.CircleGeometry(0.7, 20), mats.crystalGlow, 0, 1.85, -0.32);
    addMesh(vg, new THREE.CylinderGeometry(0.42, 0.42, 0.48, 14), accentMat, 0, 0.24, 0.85);
    interiorGroup.add(vg);
  };

  // =========================================================================
  // 1. 🏛 GRAND CENTRAL ROSE HALL (X: -11..11, Z: -8..13)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(22.8, 0.16, 22.0), mats.interiorFloor, 0, 0, 2.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(5.2, 0.03, 19.8), mats.hallCarpet, 0, 0.095, 2.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(5.45, 0.02, 20.0), mats.imperialGold, 0, 0.088, 2.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(21.6, 0.03, 3.6), mats.hallCarpet, 0, 0.096, 3.0);
  addMesh(interiorGroup, new THREE.BoxGeometry(21.8, 0.02, 3.85), mats.imperialGold, 0, 0.089, 3.0);

  // Hall Cutaway South Balustrade + Open Low-Profile Glowing Floor Exit Portal
  addWall(7.8, 1.15, 0.55, mats.stoneTrim, -7.2, 13.1);
  addWall(7.8, 1.15, 0.55, mats.stoneTrim, 7.2, 13.1);

  const exitPortalPos = new THREE.Vector3(0, 0.08, 11.4);
  const exitPadRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.05, 32), mats.portalGlow);
  exitPadRing.rotation.x = -Math.PI / 2;
  exitPadRing.position.set(0, 0.12, 11.4);
  exitPadRing.userData.__isEffect = true;
  interiorGroup.add(exitPadRing);
  const exitPortalVeil = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 10, 32), mats.imperialGold);
  exitPortalVeil.rotation.x = Math.PI / 2;
  exitPortalVeil.position.set(0, 0.15, 11.4);
  exitPortalVeil.userData.__isEffect = true;
  interiorGroup.add(exitPortalVeil);
  [-2.6, 2.6].forEach((px) => {
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.18, 0.24, 1.9, 12), mats.stoneTrim, px, 1.0, 12.6);
    addMesh(interiorGroup, new THREE.OctahedronGeometry(0.24, 0), mats.crystalGlow, px, 2.15, 12.6);
  });
  const exitSign = createNameplateSprite('🌹 走到此光环 / 按E返回花园', 'rgba(46, 105, 58, 0.88)');
  exitSign.position.set(0, 2.75, 12.6);
  interiorGroup.add(exitSign);
  nameplates.push(exitSign);

  // Wide 5.0m Open Arched Doorways to All 3 Couple Suites
  addWall(8.5, 8.2, 0.75, mats.wallImperialGold, -7.05, -8.0);
  addWall(8.5, 8.2, 0.75, mats.wallImperialGold, 7.05, -8.0);
  addMesh(interiorGroup, createGothicArchWall(5.8, 8.2, 5.0, 6.0, 0.85), mats.imperialGold, 0, 0.08, -8.0);
  const northSign = createNameplateSprite('👑 女王 & 黄尚泽 皇室套房', 'rgba(122, 16, 38, 0.92)');
  northSign.position.set(0, 6.85, -7.2);
  interiorGroup.add(northSign);
  nameplates.push(northSign);

  addWall(8.6, 8.2, 0.75, mats.wallPink, -11.0, -4.0, Math.PI / 2);
  addWall(8.2, 8.2, 0.75, mats.wallPink, -11.0, 9.6, Math.PI / 2);
  addMesh(interiorGroup, createGothicArchWall(5.8, 8.2, 5.0, 6.0, 0.85), mats.roseGold, -11.0, 0.08, 3.0, 0, Math.PI / 2, 0);
  const westSign = createNameplateSprite('🌸 蛋蛋 & 潘文鑫 花蛋房', 'rgba(186, 78, 122, 0.92)');
  westSign.position.set(-10.1, 6.85, 3.0);
  interiorGroup.add(westSign);
  nameplates.push(westSign);

  addWall(8.6, 8.2, 0.75, mats.wallKuromiPink, 11.0, -4.0, Math.PI / 2);
  addWall(8.2, 8.2, 0.75, mats.wallKuromiPink, 11.0, 9.6, Math.PI / 2);
  addMesh(interiorGroup, createGothicArchWall(5.8, 8.2, 5.0, 6.0, 0.85), mats.kuromiPurple, 11.0, 0.08, 3.0, 0, Math.PI / 2, 0);
  const eastSign = createNameplateSprite('💎 珊珊 & 金王子 库洛米房', 'rgba(116, 58, 178, 0.92)');
  eastSign.position.set(10.1, 6.85, 3.0);
  interiorGroup.add(eastSign);
  nameplates.push(eastSign);

  [
    [-7.8, -5.2],
    [7.8, -5.2],
    [-7.8, 9.4],
    [7.8, 9.4],
  ].forEach(([cx, cz]) => {
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.65, 0.75, 0.65, 16), mats.stoneTrim, cx, 0.4, cz);
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.48, 0.54, 7.6, 16), mats.marble, cx, 4.4, cz);
    addMesh(interiorGroup, new THREE.TorusGeometry(0.6, 0.09, 8, 18), mats.imperialGold, cx, 7.9, cz, Math.PI / 2, 0, 0);
    collision.addCircle(cx, cz, 0.85);
  });

  // Grand Crystal Chandelier & 1 Hall PointLight
  const chandelier = new THREE.Group();
  chandelier.position.set(0, 8.6, 2.2);
  addMesh(chandelier, new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), mats.imperialGold, 0, 1.1, 0);
  addMesh(chandelier, new THREE.TorusGeometry(2.1, 0.09, 10, 28), mats.imperialGold, 0, 0, 0, Math.PI / 2, 0, 0);
  addMesh(chandelier, new THREE.TorusGeometry(1.25, 0.07, 8, 22), mats.imperialGold, 0, -0.65, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(chandelier, new THREE.OctahedronGeometry(0.22, 0), mats.crystalGlow, Math.cos(a) * 2.1, 0.25, Math.sin(a) * 2.1);
  }
  const hallLight = new THREE.PointLight(0xffdca8, 1.75, 48, 1.3);
  hallLight.position.set(0, -0.4, 0);
  chandelier.add(hallLight);
  interiorGroup.add(chandelier);

  // Fireplace (-5.8, -7.0)
  const fireplace = new THREE.Group();
  fireplace.position.set(-5.8, 0.08, -7.0);
  addMesh(fireplace, new THREE.BoxGeometry(3.2, 3.1, 1.15), mats.stoneTrim, 0, 1.55, 0);
  addMesh(fireplace, new THREE.BoxGeometry(1.8, 1.45, 0.72), mats.woodDark, 0, 0.72, 0.28);
  const emberMesh = addMesh(fireplace, new THREE.DodecahedronGeometry(0.48, 1), mats.crystalGlow, 0, 0.42, 0.35);
  emberMesh.scale.set(1.5, 0.65, 0.8);
  addMesh(fireplace, new THREE.BoxGeometry(3.5, 0.22, 1.35), mats.imperialGold, 0, 3.15, 0.08);
  interiorGroup.add(fireplace);
  collision.addBoxObstacle(-7.5, -4.1, -7.6, -5.9);

  // Playable Grand Piano (+5.8, -4.6)
  const pianoPos = new THREE.Vector3(5.8, 0.08, -4.6);
  const piano = new THREE.Group();
  piano.position.copy(pianoPos);
  piano.rotation.y = -0.45;
  addMesh(piano, new THREE.BoxGeometry(2.6, 0.95, 1.9), mats.woodDark, 0, 0.95, 0);
  addMesh(piano, new THREE.BoxGeometry(2.45, 0.14, 0.62), mats.jewelPearl, 0, 0.92, 0.88);
  addMesh(piano, new THREE.BoxGeometry(2.55, 0.1, 1.8), mats.imperialGold, 0, 1.62, -0.15, -0.32, 0, 0);
  [
    [-1.1, -0.7],
    [1.1, -0.7],
    [-1.1, 0.7],
    [1.1, 0.7],
  ].forEach(([lx, lz]) => {
    addMesh(piano, new THREE.CylinderGeometry(0.08, 0.06, 0.65, 8), mats.imperialGold, lx, 0.32, lz);
  });
  addMesh(piano, new THREE.BoxGeometry(1.4, 0.5, 0.55), mats.hallCarpet, 0, 0.25, 1.5);
  const pianoLabel = createNameplateSprite('🎹 弹奏玫瑰大钢琴', 'rgba(130, 50, 90, 0.86)');
  pianoLabel.position.set(0, 2.55, 0);
  piano.add(pianoLabel);
  nameplates.push(pianoLabel);
  interiorGroup.add(piano);
  collision.addBoxObstacle(4.1, 7.5, -6.0, -3.0);

  // Royal Board-Game & Tea Table (-5.8, +6.6)
  const gameTablePos = new THREE.Vector3(-5.8, 0.08, 6.6);
  const gameTable = new THREE.Group();
  gameTable.position.copy(gameTablePos);
  addMesh(gameTable, new THREE.CylinderGeometry(1.45, 1.45, 0.14, 24), mats.marble, 0, 0.96, 0);
  addMesh(gameTable, new THREE.TorusGeometry(1.46, 0.06, 8, 24), mats.imperialGold, 0, 0.96, 0, Math.PI / 2, 0, 0);
  addMesh(gameTable, new THREE.CylinderGeometry(0.24, 0.52, 0.9, 14), mats.imperialGold, 0, 0.45, 0);
  addMesh(gameTable, new THREE.BoxGeometry(0.95, 0.06, 0.95), mats.wallStar, 0, 1.06, 0);
  addMesh(gameTable, sharedRoseGeo, mats.roseRed, -0.7, 1.25, 0.25).scale.setScalar(0.5);
  for (let c = 0; c < 4; c++) {
    const ca = (c / 4) * Math.PI * 2 + 0.4;
    addMesh(gameTable, new THREE.CylinderGeometry(0.36, 0.38, 0.52, 12), mats.hallCarpet, Math.cos(ca) * 1.95, 0.26, Math.sin(ca) * 1.95);
  }
  const gameTableLabel = createNameplateSprite('🎲 王国棋牌小游戏桌', 'rgba(85, 58, 128, 0.88)');
  gameTableLabel.position.set(0, 2.35, 0);
  gameTable.add(gameTableLabel);
  nameplates.push(gameTableLabel);
  interiorGroup.add(gameTable);
  collision.addCircle(-5.8, 6.6, 2.2);

  buildSofaLounge(5.8, 6.6, -2.55, mats.hallCarpet, mats.imperialGold, mats.roseRed);
  collision.addBoxObstacle(4.1, 7.6, 5.0, 8.2);

  // =========================================================================
  // 2. 👑 WXY QUEEN & SHANGZE IMPERIAL PALACE SUITE (金碧辉煌威武霸气)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(20.6, 0.16, 15.4), mats.interiorFloor, 0, 0, -15.6);
  addMesh(interiorGroup, new THREE.BoxGeometry(11.6, 0.03, 9.6), mats.imperialRed, 0, 0.095, -14.8);
  addMesh(interiorGroup, new THREE.BoxGeometry(12.2, 0.022, 10.2), mats.imperialGold, 0, 0.088, -14.8);

  addWall(20.6, 8.2, 0.65, mats.wallImperialGold, 0, -23.1);
  addWall(15.4, 8.2, 0.65, mats.wallImperialGold, -10.1, -15.6, Math.PI / 2);
  addWall(15.4, 8.2, 0.65, mats.wallImperialGold, 10.1, -15.6, Math.PI / 2);

  // Gilded Imperial Fluted Pilasters & Hanging Golden Crest
  [-6.6, 6.6].forEach((px) => {
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.28, 0.34, 7.9, 12), mats.imperialGold, px, 4.0, -22.6);
  });
  addMesh(interiorGroup, new THREE.CylinderGeometry(1.55, 1.55, 0.22, 24), mats.windowGlow, 0, 5.8, -22.75, Math.PI / 2, 0, 0);
  addMesh(interiorGroup, new THREE.TorusGeometry(1.62, 0.14, 8, 24), mats.imperialGold, 0, 5.8, -22.72);
  // Suspended Imperial Chandelier Ring (no extra PointLight beyond suite's 1 light)
  addMesh(interiorGroup, new THREE.TorusGeometry(1.65, 0.09, 8, 24), mats.imperialGold, 0, 7.6, -15.2, Math.PI / 2, 0, 0);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    addMesh(interiorGroup, new THREE.OctahedronGeometry(0.18, 0), mats.crystalGlow, Math.cos(a) * 1.65, 7.8, -15.2 + Math.sin(a) * 1.65);
  }

  const queenLight = new THREE.PointLight(0xffd292, 1.15, 28, 1.35);
  queenLight.position.set(0, 7.0, -15.2);
  interiorGroup.add(queenLight);

  // Elevated Imperial Canopy Bed on Golden Dais
  buildCanopyBed(0, -20.0, 0, mats.imperialRed, mats.imperialGold, mats.queenCape, true);
  collision.addBoxObstacle(-2.7, 2.7, -22.5, -17.3);

  // Twin Gilded Guardian Lions flanking entrance
  [-4.4, 4.4].forEach((lx) => {
    const lion = new THREE.Group();
    lion.position.set(lx, 0.08, -10.3);
    addMesh(lion, new THREE.BoxGeometry(1.15, 0.72, 1.15), mats.marble, 0, 0.36, 0);
    addMesh(lion, new THREE.BoxGeometry(1.22, 0.1, 1.22), mats.imperialGold, 0, 0.74, 0);
    addMesh(lion, new THREE.SphereGeometry(0.36, 12, 10), mats.imperialGold, 0, 1.12, -0.08);
    addMesh(lion, new THREE.SphereGeometry(0.32, 12, 10), mats.imperialGold, 0, 1.48, 0.14);
    addMesh(lion, new THREE.TorusGeometry(0.3, 0.1, 8, 14), mats.imperialGold, 0, 1.48, 0.05);
    addMesh(lion, new THREE.OctahedronGeometry(0.06, 0), mats.jewelRuby, -0.1, 1.54, 0.42);
    addMesh(lion, new THREE.OctahedronGeometry(0.06, 0), mats.jewelRuby, 0.1, 1.54, 0.42);
    interiorGroup.add(lion);
    collision.addCircle(lx, -10.3, 0.78);
  });

  // Imperial Twin Thrones (帝王双人鎏金宝座) + Crossed Sword Wall Crest on West side
  const thrones = new THREE.Group();
  thrones.position.set(-7.3, 0.08, -14.8);
  thrones.rotation.y = Math.PI / 2;
  [-1.05, 1.05].forEach((tx) => {
    addMesh(thrones, new THREE.BoxGeometry(1.4, 0.46, 1.2), mats.imperialRed, tx, 0.42, 0);
    addMesh(thrones, new THREE.BoxGeometry(1.52, 2.35, 0.24), mats.imperialGold, tx, 1.55, -0.52);
    addMesh(thrones, new THREE.BoxGeometry(1.24, 1.95, 0.16), mats.imperialRed, tx, 1.55, -0.4);
    addMesh(thrones, new THREE.BoxGeometry(0.22, 0.78, 1.25), mats.imperialGold, tx - 0.65, 0.65, 0);
    addMesh(thrones, new THREE.BoxGeometry(0.22, 0.78, 1.25), mats.imperialGold, tx + 0.65, 0.65, 0);
    addMesh(thrones, new THREE.OctahedronGeometry(0.14, 0), mats.jewelRuby, tx, 2.86, -0.5);
  });
  // Crossed golden swords crest behind thrones
  addMesh(thrones, new THREE.BoxGeometry(0.12, 2.2, 0.12), mats.imperialGold, 0, 3.7, -2.3, 0, 0, 0.55);
  addMesh(thrones, new THREE.BoxGeometry(0.12, 2.2, 0.12), mats.imperialGold, 0, 3.7, -2.3, 0, 0, -0.55);
  interiorGroup.add(thrones);
  collision.addBoxObstacle(-8.8, -5.8, -17.0, -12.6);

  // Grand Imperial Desk + Golden Globe + Candelabra on East side
  const desk = new THREE.Group();
  desk.position.set(7.0, 0.08, -14.8);
  desk.rotation.y = -Math.PI / 2;
  addMesh(desk, new THREE.BoxGeometry(3.1, 0.18, 1.5), mats.woodDark, 0, 1.05, 0);
  addMesh(desk, new THREE.BoxGeometry(3.2, 0.08, 1.58), mats.imperialGold, 0, 1.15, 0);
  addMesh(desk, new THREE.BoxGeometry(0.85, 0.96, 1.3), mats.woodDark, -0.95, 0.48, 0);
  addMesh(desk, new THREE.BoxGeometry(0.85, 0.96, 1.3), mats.woodDark, 0.95, 0.48, 0);
  addMesh(desk, new THREE.SphereGeometry(0.28, 14, 12), mats.imperialGold, -0.8, 1.62, 0);
  addMesh(desk, new THREE.TorusGeometry(0.32, 0.03, 6, 16), mats.imperialGold, -0.8, 1.62, 0, 0.4, 0, 0.25);
  addMesh(desk, new THREE.CylinderGeometry(0.06, 0.14, 0.55, 8), mats.imperialGold, 0.9, 1.46, 0);
  addMesh(desk, new THREE.OctahedronGeometry(0.12, 0), mats.crystalGlow, 0.9, 1.82, 0);
  addMesh(desk, new THREE.BoxGeometry(1.2, 0.55, 0.9), mats.imperialRed, 0, 0.42, 1.25);
  interiorGroup.add(desk);
  collision.addBoxObstacle(5.4, 8.8, -16.8, -12.8);

  // Imperial Treasury & Wardrobe Cabinets
  addMesh(interiorGroup, new THREE.BoxGeometry(2.6, 3.6, 1.3), mats.woodDark, 7.6, 1.88, -20.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(2.35, 3.2, 0.1), mats.imperialGold, 7.6, 1.88, -19.82);
  addMesh(interiorGroup, new THREE.OctahedronGeometry(0.24, 0), mats.jewelRuby, 7.1, 2.2, -19.72);
  addMesh(interiorGroup, new THREE.OctahedronGeometry(0.24, 0), mats.jewelSapphire, 8.1, 2.2, -19.72);
  collision.addBoxObstacle(6.0, 9.2, -21.6, -19.4);

  addMesh(interiorGroup, new THREE.BoxGeometry(2.6, 3.6, 1.3), mats.imperialRed, -7.6, 1.88, -20.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(2.35, 3.2, 0.1), mats.imperialGold, -7.6, 1.88, -19.82);
  collision.addBoxObstacle(-9.2, -6.0, -21.6, -19.4);

  // =========================================================================
  // 3. 🌸 DANDAN & WENXING ETHEREAL FLORAL EGG SUITE (蛋蛋&文鑫唯美花蛋房)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(16.4, 0.16, 18.4), mats.interiorFloor, -19.1, 0, 2.0);
  addMesh(interiorGroup, new THREE.CylinderGeometry(5.1, 5.1, 0.03, 32), mats.pinkCarpet, -19.0, 0.095, 2.0);
  addMesh(interiorGroup, new THREE.TorusGeometry(5.12, 0.08, 8, 36), mats.jewelPearl, -19.0, 0.12, 2.0, Math.PI / 2, 0, 0);

  addWall(16.4, 8.2, 0.65, mats.wallPink, -19.1, -7.0);
  addWall(18.4, 8.2, 0.65, mats.wallPink, -27.1, 2.0, Math.PI / 2);
  addWall(16.4, 1.25, 0.55, mats.stoneTrim, -19.1, 10.9);

  addMesh(interiorGroup, new THREE.CylinderGeometry(1.25, 1.25, 0.22, 22), mats.windowGlow, -26.75, 5.4, 2.2, 0, 0, Math.PI / 2);
  const dandanLight = new THREE.PointLight(0xffcde2, 1.05, 24, 1.4);
  dandanLight.position.set(-19.0, 6.8, 2.0);
  interiorGroup.add(dandanLight);

  buildCanopyBed(-23.8, -1.8, Math.PI / 2, mats.dandanGown, mats.roseGold, mats.queenCape);
  collision.addBoxObstacle(-26.3, -21.4, -4.3, 0.7);

  // Ethereal Floral Vines & Blossoms framing the bed & suite corners
  [
    [-25.6, -5.8],
    [-25.6, 9.6],
    [-13.0, -5.8],
  ].forEach(([fx, fz]) => {
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.28, 0.36, 0.95, 12), mats.jewelPearl, fx, 0.55, fz);
    addMesh(interiorGroup, new THREE.SphereGeometry(0.55, 10, 8), mats.blossom, fx, 1.25, fz);
    addMesh(interiorGroup, sharedRoseGeo, mats.rosePink, fx - 0.18, 1.62, fz + 0.15).scale.setScalar(0.65);
    addMesh(interiorGroup, sharedRoseGeo, mats.roseRed, fx + 0.2, 1.55, fz - 0.12).scale.setScalar(0.55);
    collision.addCircle(fx, fz, 0.62);
  });

  // Woven Golden Egg Nest Basket next to bed + 3 Cute Painted Eggs
  const nest = new THREE.Group();
  nest.position.set(-22.8, 0.08, 2.2);
  addMesh(nest, new THREE.TorusGeometry(0.68, 0.22, 10, 20), mats.strawHat, 0, 0.22, 0, Math.PI / 2, 0, 0);
  addMesh(nest, new THREE.CylinderGeometry(0.62, 0.52, 0.18, 16), mats.strawHat, 0, 0.1, 0);
  interiorGroup.add(nest);
  buildCuteEgg(0.75, -23.05, 0.24, 2.05, mats.eggCream, mats.rosePink, true, 0.4);
  buildCuteEgg(0.7, -22.5, 0.24, 2.15, mats.eggMint, mats.eggGold, false, -0.3);
  buildCuteEgg(0.66, -22.82, 0.24, 2.48, mats.eggLilac, mats.rosePink, true, 0.1);
  collision.addCircle(-22.8, 2.2, 0.85);

  // Floral Sofa + Glass Flower Tea Table + Giant Smiling Egg Cushion + Table Egg
  buildSofaLounge(-17.4, -4.5, 0, mats.dandanGown, mats.roseGold, mats.rosePink);
  buildCuteEgg(1.1, -17.4, 0.56, -4.95, mats.eggCream, mats.rosePink, true, 0);
  buildCuteEgg(0.62, -17.0, 0.78, -3.35, mats.eggSky, mats.eggGold, true, -0.2);
  collision.addBoxObstacle(-19.6, -15.2, -6.2, -2.8);

  // Floral Vanity & Pearl-Gold Egg on Vanity
  buildVanitySet(-23.8, 6.6, Math.PI / 2, mats.pinkCarpet, mats.roseGold);
  buildCuteEgg(0.54, -23.5, 1.07, 6.1, mats.eggMint, mats.rosePink, true, Math.PI / 2);
  collision.addBoxObstacle(-26.2, -21.4, 4.7, 8.6);

  // Romantic Artist Easel & Flower Stand (-16.2, +8.8)
  const easel = new THREE.Group();
  easel.position.set(-16.2, 0.08, 8.8);
  easel.rotation.y = Math.PI * 0.85;
  addMesh(easel, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), mats.woodDark, -0.4, 1.15, 0, 0.18, 0, -0.15);
  addMesh(easel, new THREE.CylinderGeometry(0.05, 0.05, 2.4, 8), mats.woodDark, 0.4, 1.15, 0, 0.18, 0, 0.15);
  addMesh(easel, new THREE.CylinderGeometry(0.05, 0.05, 2.35, 8), mats.woodDark, 0, 1.1, -0.5, -0.35, 0, 0);
  addMesh(easel, new THREE.BoxGeometry(1.35, 1.1, 0.08), mats.eggCream, 0, 1.55, 0.12, -0.15, 0, 0);
  addMesh(easel, sharedRoseGeo, mats.rosePink, 0, 1.55, 0.2).scale.setScalar(0.75);
  interiorGroup.add(easel);
  collision.addBoxObstacle(-17.8, -14.6, 7.6, 10.0);

  // =========================================================================
  // 4. 💎 SHANSHAN & JIN PURPLE-PINK KUROMI SUITE (珊珊&金王子紫粉库洛米房)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(16.4, 0.16, 18.4), mats.interiorFloor, 19.1, 0, 2.0);
  addMesh(interiorGroup, new THREE.CylinderGeometry(5.1, 5.1, 0.03, 32), mats.kuromiCarpet, 19.0, 0.095, 2.0);
  addMesh(interiorGroup, new THREE.TorusGeometry(5.12, 0.08, 8, 36), mats.kuromiPink, 19.0, 0.12, 2.0, Math.PI / 2, 0, 0);

  addWall(16.4, 8.2, 0.65, mats.wallKuromiPink, 19.1, -7.0);
  addWall(18.4, 8.2, 0.65, mats.wallKuromiPink, 27.1, 2.0, Math.PI / 2);
  addWall(16.4, 1.25, 0.55, mats.stoneTrim, 19.1, 10.9);

  addMesh(interiorGroup, new THREE.CylinderGeometry(1.25, 1.25, 0.22, 22), mats.kuromiPink, 26.75, 5.4, 2.2, 0, 0, Math.PI / 2);
  const shanshanLight = new THREE.PointLight(0xedb8ff, 1.1, 24, 1.4);
  shanshanLight.position.set(19.0, 6.8, 2.0);
  interiorGroup.add(shanshanLight);

  buildCanopyBed(23.8, -1.8, -Math.PI / 2, mats.kuromiPurple, mats.kuromiPink, mats.shanshanCape);
  collision.addBoxObstacle(21.4, 26.3, -4.3, 0.7);

  // 2 Kuromi Plushies on the Purple-Pink Canopy Bed Pillows
  buildKuromiPlush(0.78, 24.4, 0.96, -2.72, -Math.PI / 2);
  buildKuromiPlush(0.78, 24.4, 0.96, -0.88, -Math.PI / 2);

  // Purple-Pink Kuromi Heart Lounge Sofa + 1 Large Huggable Kuromi Plush
  buildSofaLounge(17.4, -4.5, 0, mats.kuromiPurple, mats.kuromiPink, mats.rosePink);
  buildKuromiPlush(1.05, 17.4, 0.52, -4.95, 0);
  collision.addBoxObstacle(15.2, 19.6, -6.2, -2.8);

  // Pink-Bow Vanity Mirror + Mini Kuromi Figurine
  buildVanitySet(23.8, 6.6, -Math.PI / 2, mats.kuromiPink, mats.kuromiPurple);
  buildKuromiPlush(0.6, 23.8, 1.07, 6.1, -Math.PI / 2);
  collision.addBoxObstacle(21.4, 26.2, 4.7, 8.6);

  // Purple-Pink Display Cabinet + 1 Kuromi Plushie + Golden Star Harp
  const shelf = new THREE.Group();
  shelf.position.set(15.2, 0.08, 8.6);
  addMesh(shelf, new THREE.BoxGeometry(2.0, 2.5, 0.95), mats.kuromiBlack, 0, 1.25, 0);
  addMesh(shelf, new THREE.BoxGeometry(1.78, 0.12, 0.85), mats.kuromiPink, 0, 1.35, 0.08);
  addMesh(shelf, new THREE.BoxGeometry(1.78, 0.12, 0.85), mats.kuromiPink, 0, 2.48, 0.08);
  interiorGroup.add(shelf);
  buildKuromiPlush(0.72, 15.2, 2.6, 8.6, Math.PI * 0.92);
  collision.addBoxObstacle(14.0, 16.4, 7.6, 9.6);

  const harp = new THREE.Group();
  harp.position.set(17.8, 0.08, 8.6);
  addMesh(harp, new THREE.CylinderGeometry(0.1, 0.12, 2.2, 10), mats.imperialGold, -0.55, 1.1, 0, 0, 0, -0.18);
  addMesh(harp, new THREE.BoxGeometry(1.2, 0.16, 0.45), mats.imperialGold, 0, 0.12, 0);
  addMesh(harp, new THREE.BoxGeometry(1.25, 0.12, 0.25), mats.imperialGold, -0.05, 2.15, 0, 0, 0, 0.35);
  interiorGroup.add(harp);
  collision.addBoxObstacle(16.6, 19.0, 7.6, 9.6);

  return {
    interiorGroup,
    collision,
    pianoPos,
    gameTablePos,
    exitPortalPos,
    getRoomAt: getRoomAtPosition,
    getRoomDisplayName: getRoomLabel,

    update(elapsed: number) {
      chandelier.rotation.y = Math.sin(elapsed * 0.28) * 0.06;
      emberMesh.scale.set(
        1.45 + Math.sin(elapsed * 5.2) * 0.12,
        0.65 + Math.sin(elapsed * 6.8) * 0.1,
        0.8
      );
      exitPortalVeil.position.y = 0.15 + Math.sin(elapsed * 2.2) * 0.04;
    },

    dispose() {
      parent.remove(interiorGroup);
    },
  };
}
