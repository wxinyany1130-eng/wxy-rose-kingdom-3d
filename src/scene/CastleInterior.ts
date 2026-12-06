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
  suite_queen: { x: 0, z: -12.6, yaw: Math.PI, label: '👑 女王与黄尚泽皇室主套房' },
  suite_dandan: { x: -15.4, z: 3.0, yaw: -Math.PI / 2, label: '🌸 蛋蛋与潘文鑫粉钻情侣房' },
  suite_shanshan: { x: 15.4, z: 3.0, yaw: Math.PI / 2, label: '💎 珊珊与金王子星辰情侣房' },
};

export function getRoomAtPosition(zone: SceneZone, x: number, z: number): RoomId {
  if (zone === 'exterior') return 'garden';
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

  // Register walkable interior rects (hall + 3 doorway corridors + 3 couple suites)
  collision.addWalkableRect(-10.4, 10.4, -7.5, 12.6); // Grand Hall
  collision.addWalkableRect(-2.4, 2.4, -9.2, -6.4); // North arch
  collision.addWalkableRect(-9.4, 9.4, -22.4, -8.5); // Queen & Shangze Suite
  collision.addWalkableRect(-12.2, -9.6, 0.8, 5.2); // West arch
  collision.addWalkableRect(-26.4, -11.5, -6.4, 10.4); // Dandan & Wenxing Suite
  collision.addWalkableRect(9.6, 12.2, 0.8, 5.2); // East arch
  collision.addWalkableRect(11.5, 26.4, -6.4, 10.4); // Shanshan & Jin Suite

  // Subtle floor base plane so edges look anchored
  const hallGround = new THREE.Mesh(
    new THREE.PlaneGeometry(90, 70),
    new THREE.MeshStandardMaterial({ color: 0x1a1324, roughness: 0.95 })
  );
  hallGround.rotation.x = -Math.PI / 2;
  hallGround.position.set(0, -0.08, -4);
  interiorGroup.add(hallGround);

  // Helper: build framed wall with gold baseboard & crown molding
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
    addMesh(wg, new THREE.BoxGeometry(w + 0.14, 0.28, d + 0.14), mats.gold, 0, h - 0.14, 0);
    interiorGroup.add(wg);
  };

  // Helper: ornate four-poster canopy bed
  const buildCanopyBed = (
    cx: number,
    cz: number,
    yaw: number,
    spreadMat: THREE.Material,
    trimMat: THREE.Material,
    canopyMat: THREE.Material,
    addRoses = true
  ) => {
    const bed = new THREE.Group();
    bed.position.set(cx, 0.08, cz);
    bed.rotation.y = yaw;

    // Platform, mattress & quilt
    addMesh(bed, new THREE.BoxGeometry(4.2, 0.42, 4.4), mats.woodDark, 0, 0.21, 0);
    addMesh(bed, new THREE.BoxGeometry(3.85, 0.4, 4.05), mats.jewelPearl, 0, 0.58, 0.05);
    addMesh(bed, new THREE.BoxGeometry(3.92, 0.44, 2.9), spreadMat, 0, 0.62, 0.55);
    addMesh(bed, new THREE.BoxGeometry(3.98, 0.08, 0.24), trimMat, 0, 0.86, -0.82);

    // Dual pillows
    addMesh(bed, new THREE.BoxGeometry(1.45, 0.26, 0.82), mats.jewelPearl, -0.92, 0.88, -1.42, 0.12, 0, 0);
    addMesh(bed, new THREE.BoxGeometry(1.45, 0.26, 0.82), mats.jewelPearl, 0.92, 0.88, -1.42, 0.12, 0, 0);

    // Tall carved headboard & gilded crown crest
    addMesh(bed, new THREE.BoxGeometry(4.2, 2.3, 0.28), mats.woodDark, 0, 1.35, -2.06);
    addMesh(bed, new THREE.BoxGeometry(3.75, 1.65, 0.12), spreadMat, 0, 1.48, -1.91);
    addMesh(bed, new THREE.TorusGeometry(0.55, 0.06, 8, 18), trimMat, 0, 2.55, -1.96);

    // Four slender corner canopy posts & roof frame
    [
      [-1.98, -2.04],
      [1.98, -2.04],
      [-1.98, 2.04],
      [1.98, 2.04],
    ].forEach(([px, pz]) => {
      addMesh(bed, new THREE.CylinderGeometry(0.08, 0.1, 3.8, 10), trimMat, px, 1.9, pz);
      addMesh(bed, new THREE.SphereGeometry(0.14, 10, 8), trimMat, px, 3.85, pz);
    });
    addMesh(bed, new THREE.BoxGeometry(4.12, 0.12, 4.24), trimMat, 0, 3.75, 0);
    addMesh(bed, new THREE.ConeGeometry(2.85, 0.95, 4), canopyMat, 0, 4.28, 0, 0, Math.PI / 4, 0);

    if (addRoses) {
      [-1.8, 0, 1.8].forEach((rx) => {
        const rose = addMesh(bed, sharedRoseGeo, mats.rosePink, rx, 3.76, 2.15);
        rose.scale.setScalar(0.52);
      });
    }

    interiorGroup.add(bed);
  };

  // Helper: sofa + coffee table lounge set
  const buildSofaLounge = (
    cx: number,
    cz: number,
    yaw: number,
    fabricMat: THREE.Material
  ) => {
    const sg = new THREE.Group();
    sg.position.set(cx, 0.08, cz);
    sg.rotation.y = yaw;
    addMesh(sg, new THREE.BoxGeometry(2.9, 0.42, 1.25), fabricMat, 0, 0.32, -0.45);
    addMesh(sg, new THREE.BoxGeometry(2.9, 0.85, 0.28), fabricMat, 0, 0.85, -0.95);
    addMesh(sg, new THREE.BoxGeometry(0.28, 0.72, 1.25), mats.gold, -1.45, 0.45, -0.45);
    addMesh(sg, new THREE.BoxGeometry(0.28, 0.72, 1.25), mats.gold, 1.45, 0.45, -0.45);
    // Small oval tea table in front
    addMesh(sg, new THREE.CylinderGeometry(0.85, 0.85, 0.1, 18), mats.marble, 0, 0.65, 1.15);
    addMesh(sg, new THREE.CylinderGeometry(0.12, 0.28, 0.6, 12), mats.gold, 0, 0.32, 1.15);
    addMesh(sg, new THREE.CylinderGeometry(0.14, 0.18, 0.24, 12), mats.roseGold, -0.18, 0.82, 1.15);
    addMesh(sg, sharedRoseGeo, mats.roseRed, -0.18, 1.04, 1.15).scale.setScalar(0.45);
    interiorGroup.add(sg);
  };

  // Helper: gilded vanity table & mirror + stool
  const buildVanitySet = (cx: number, cz: number, yaw: number, accentMat: THREE.Material) => {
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
      addMesh(vg, new THREE.CylinderGeometry(0.06, 0.04, 0.9, 8), mats.gold, lx, 0.45, lz);
    });
    addMesh(vg, new THREE.TorusGeometry(0.75, 0.08, 10, 24), mats.gold, 0, 1.85, -0.35);
    addMesh(vg, new THREE.CircleGeometry(0.7, 20), mats.crystalGlow, 0, 1.85, -0.32);
    addMesh(vg, new THREE.CylinderGeometry(0.42, 0.42, 0.48, 14), accentMat, 0, 0.24, 0.85);
    interiorGroup.add(vg);
  };

  // =========================================================================
  // 1. 🏛 GRAND CENTRAL ROSE HALL (X: -11..11, Z: -8..13)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(22.8, 0.16, 22.0), mats.interiorFloor, 0, 0, 2.5);
  // Crimson-gold runner carpets
  addMesh(interiorGroup, new THREE.BoxGeometry(5.2, 0.03, 19.8), mats.hallCarpet, 0, 0.095, 2.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(5.45, 0.02, 20.0), mats.gold, 0, 0.088, 2.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(21.6, 0.03, 3.6), mats.hallCarpet, 0, 0.096, 3.0);
  addMesh(interiorGroup, new THREE.BoxGeometry(21.8, 0.02, 3.85), mats.gold, 0, 0.089, 3.0);

  // Hall Cutaway South Entrance Balustrade + Open Low-Profile Glowing Floor Exit Portal
  addWall(7.8, 1.15, 0.55, mats.stoneTrim, -7.2, 13.1);
  addWall(7.8, 1.15, 0.55, mats.stoneTrim, 7.2, 13.1);

  const exitPortalPos = new THREE.Vector3(0, 0.08, 11.4);
  const exitPadRing = new THREE.Mesh(new THREE.RingGeometry(1.45, 2.05, 32), mats.portalGlow);
  exitPadRing.rotation.x = -Math.PI / 2;
  exitPadRing.position.set(0, 0.12, 11.4);
  exitPadRing.userData.__isEffect = true;
  interiorGroup.add(exitPadRing);
  const exitPortalVeil = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.08, 10, 32), mats.gold);
  exitPortalVeil.rotation.x = Math.PI / 2;
  exitPortalVeil.position.set(0, 0.15, 11.4);
  exitPortalVeil.userData.__isEffect = true;
  interiorGroup.add(exitPortalVeil);
  [-2.6, 2.6].forEach((px) => {
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.18, 0.24, 1.9, 12), mats.stoneTrim, px, 1.0, 12.6);
    addMesh(interiorGroup, new THREE.OctahedronGeometry(0.24, 0), mats.crystalGlow, px, 2.15, 12.6);
  });
  const exitSign = createNameplateSprite('🌹 返回室外玫瑰花园', 'rgba(46, 105, 58, 0.88)');
  exitSign.position.set(0, 2.75, 12.6);
  interiorGroup.add(exitSign);
  nameplates.push(exitSign);

  // North, West, East Arched Partition Walls with 5-unit Doorways
  // North partition (Z = -8.0): door X [-2.5..2.5] -> Queen & Shangze Suite
  addWall(8.8, 8.2, 0.75, mats.wallCream, -6.9, -8.0);
  addWall(8.8, 8.2, 0.75, mats.wallCream, 6.9, -8.0);
  addMesh(interiorGroup, createGothicArchWall(5.2, 8.2, 4.4, 5.8, 0.85), mats.stoneTrim, 0, 0.08, -8.0);
  const northSign = createNameplateSprite('👑 wxy女王 & 黄尚泽 套房', 'rgba(122, 26, 56, 0.9)');
  northSign.position.set(0, 6.85, -7.3);
  interiorGroup.add(northSign);
  nameplates.push(northSign);

  // West partition (X = -11.0): door Z [0.5..5.5] -> Dandan & Wenxing Suite
  addWall(8.8, 8.2, 0.75, mats.wallCream, -11.0, -3.9, Math.PI / 2);
  addWall(8.4, 8.2, 0.75, mats.wallCream, -11.0, 9.5, Math.PI / 2);
  addMesh(interiorGroup, createGothicArchWall(5.2, 8.2, 4.4, 5.8, 0.85), mats.stoneTrim, -11.0, 0.08, 3.0, 0, Math.PI / 2, 0);
  const westSign = createNameplateSprite('🌸 蛋蛋 & 潘文鑫 套房', 'rgba(186, 78, 122, 0.9)');
  westSign.position.set(-10.1, 6.85, 3.0);
  interiorGroup.add(westSign);
  nameplates.push(westSign);

  // East partition (X = +11.0): door Z [0.5..5.5] -> Shanshan & Jin Suite
  addWall(8.8, 8.2, 0.75, mats.wallCream, 11.0, -3.9, Math.PI / 2);
  addWall(8.4, 8.2, 0.75, mats.wallCream, 11.0, 9.5, Math.PI / 2);
  addMesh(interiorGroup, createGothicArchWall(5.2, 8.2, 4.4, 5.8, 0.85), mats.stoneTrim, 11.0, 0.08, 3.0, 0, Math.PI / 2, 0);
  const eastSign = createNameplateSprite('💎 珊珊 & 金王子 套房', 'rgba(98, 72, 166, 0.9)');
  eastSign.position.set(10.1, 6.85, 3.0);
  interiorGroup.add(eastSign);
  nameplates.push(eastSign);

  // Four Fluted Marble Hall Columns
  [
    [-7.8, -5.2],
    [7.8, -5.2],
    [-7.8, 9.4],
    [7.8, 9.4],
  ].forEach(([cx, cz]) => {
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.65, 0.75, 0.65, 16), mats.stoneTrim, cx, 0.4, cz);
    addMesh(interiorGroup, new THREE.CylinderGeometry(0.48, 0.54, 7.6, 16), mats.marble, cx, 4.4, cz);
    addMesh(interiorGroup, new THREE.TorusGeometry(0.6, 0.09, 8, 18), mats.gold, cx, 7.9, cz, Math.PI / 2, 0, 0);
    collision.addCircle(cx, cz, 0.85);
  });

  // Grand Crystal Chandelier & 1 Hall PointLight
  const chandelier = new THREE.Group();
  chandelier.position.set(0, 8.6, 2.2);
  addMesh(chandelier, new THREE.CylinderGeometry(0.06, 0.06, 1.8, 8), mats.gold, 0, 1.1, 0);
  addMesh(chandelier, new THREE.TorusGeometry(2.1, 0.09, 10, 28), mats.gold, 0, 0, 0, Math.PI / 2, 0, 0);
  addMesh(chandelier, new THREE.TorusGeometry(1.25, 0.07, 8, 22), mats.gold, 0, -0.65, 0, Math.PI / 2, 0, 0);
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    addMesh(chandelier, new THREE.OctahedronGeometry(0.22, 0), mats.crystalGlow, Math.cos(a) * 2.1, 0.25, Math.sin(a) * 2.1);
  }
  const hallLight = new THREE.PointLight(0xffdca8, 1.75, 48, 1.3);
  hallLight.position.set(0, -0.4, 0);
  chandelier.add(hallLight);
  interiorGroup.add(chandelier);

  // Cozy Fireplace along Hall North-West Wall (-5.8, -6.9)
  const fireplace = new THREE.Group();
  fireplace.position.set(-5.8, 0.08, -7.0);
  addMesh(fireplace, new THREE.BoxGeometry(3.2, 3.1, 1.15), mats.stoneTrim, 0, 1.55, 0);
  addMesh(fireplace, new THREE.BoxGeometry(1.8, 1.45, 0.72), mats.woodDark, 0, 0.72, 0.28);
  const emberMesh = addMesh(fireplace, new THREE.DodecahedronGeometry(0.48, 1), mats.crystalGlow, 0, 0.42, 0.35);
  emberMesh.scale.set(1.5, 0.65, 0.8);
  addMesh(fireplace, new THREE.BoxGeometry(3.5, 0.22, 1.35), mats.gold, 0, 3.15, 0.08);
  interiorGroup.add(fireplace);
  collision.addBoxObstacle(-7.5, -4.1, -7.6, -5.9);

  // Playable Grand Piano (+5.8, -4.6)
  const pianoPos = new THREE.Vector3(5.8, 0.08, -4.6);
  const piano = new THREE.Group();
  piano.position.copy(pianoPos);
  piano.rotation.y = -0.45;
  addMesh(piano, new THREE.BoxGeometry(2.6, 0.95, 1.9), mats.woodDark, 0, 0.95, 0);
  addMesh(piano, new THREE.BoxGeometry(2.45, 0.14, 0.62), mats.jewelPearl, 0, 0.92, 0.88);
  addMesh(piano, new THREE.BoxGeometry(2.55, 0.1, 1.8), mats.gold, 0, 1.62, -0.15, -0.32, 0, 0);
  [
    [-1.1, -0.7],
    [1.1, -0.7],
    [-1.1, 0.7],
    [1.1, 0.7],
  ].forEach(([lx, lz]) => {
    addMesh(piano, new THREE.CylinderGeometry(0.08, 0.06, 0.65, 8), mats.gold, lx, 0.32, lz);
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
  addMesh(gameTable, new THREE.TorusGeometry(1.46, 0.06, 8, 24), mats.gold, 0, 0.96, 0, Math.PI / 2, 0, 0);
  addMesh(gameTable, new THREE.CylinderGeometry(0.24, 0.52, 0.9, 14), mats.gold, 0, 0.45, 0);
  // Decorative game board + teacup + golden rose on table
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

  // Royal Hall Lounge Set (+5.8, +6.6)
  buildSofaLounge(5.8, 6.6, -2.55, mats.hallCarpet);
  collision.addBoxObstacle(4.1, 7.6, 5.0, 8.2);

  // =========================================================================
  // 2. 👑 WXY QUEEN & SHANGZE IMPERIAL SUITE (X: -10..10, Z: -23..-8)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(20.6, 0.16, 15.4), mats.interiorFloor, 0, 0, -15.6);
  addMesh(interiorGroup, new THREE.CylinderGeometry(5.2, 5.2, 0.03, 32), mats.hallCarpet, 0, 0.095, -14.8);
  addWall(20.6, 8.2, 0.65, mats.wallCream, 0, -23.1); // North wall
  addWall(15.4, 8.2, 0.65, mats.wallCream, -10.1, -15.6, Math.PI / 2); // West wall
  addWall(15.4, 8.2, 0.65, mats.wallCream, 10.1, -15.6, Math.PI / 2); // East wall

  // Luminous Rose Stained-Glass Window behind canopy bed
  addMesh(interiorGroup, new THREE.CylinderGeometry(1.5, 1.5, 0.22, 24), mats.windowGlow, 0, 5.6, -22.75, Math.PI / 2, 0, 0);
  addMesh(interiorGroup, new THREE.TorusGeometry(1.56, 0.12, 8, 24), mats.gold, 0, 5.6, -22.72);

  const queenLight = new THREE.PointLight(0xffcba4, 1.05, 26, 1.4);
  queenLight.position.set(0, 6.8, -15.5);
  interiorGroup.add(queenLight);

  buildCanopyBed(0, -20.2, 0, mats.queenVelvet, mats.gold, mats.queenCape);
  collision.addBoxObstacle(-2.4, 2.4, -22.5, -17.9);

  // Bedside tables & rose crystal lamps
  [-3.2, 3.2].forEach((bx) => {
    addMesh(interiorGroup, new THREE.BoxGeometry(1.05, 0.9, 1.05), mats.woodDark, bx, 0.53, -21.2);
    addMesh(interiorGroup, new THREE.ConeGeometry(0.32, 0.45, 12), mats.crystalGlow, bx, 1.25, -21.2);
    collision.addCircle(bx, -21.2, 0.72);
  });

  buildSofaLounge(-6.8, -14.2, Math.PI / 2, mats.queenVelvet);
  collision.addBoxObstacle(-8.8, -5.0, -16.2, -12.2);

  buildVanitySet(6.9, -14.2, -Math.PI / 2, mats.hallCarpet);
  collision.addBoxObstacle(5.0, 8.9, -16.1, -12.3);

  addMesh(interiorGroup, new THREE.BoxGeometry(2.6, 3.4, 1.3), mats.woodDark, 7.6, 1.78, -20.5);
  addMesh(interiorGroup, new THREE.BoxGeometry(2.3, 3.0, 0.08), mats.gold, 7.6, 1.78, -19.82);
  collision.addBoxObstacle(6.1, 9.2, -21.6, -19.4);

  // =========================================================================
  // 3. 🌸 DANDAN & WENXING SAKURA SUITE (X: -27..-11, Z: -7..11)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(16.4, 0.16, 18.4), mats.interiorFloor, -19.1, 0, 2.0);
  addMesh(interiorGroup, new THREE.CylinderGeometry(5.1, 5.1, 0.03, 32), mats.pinkCarpet, -19.0, 0.095, 2.0);
  addWall(16.4, 8.2, 0.65, mats.wallPink, -19.1, -7.0); // North wall
  addWall(18.4, 8.2, 0.65, mats.wallPink, -27.1, 2.0, Math.PI / 2); // West wall
  addWall(16.4, 1.25, 0.55, mats.stoneTrim, -19.1, 10.9); // Cutaway South balustrade

  addMesh(interiorGroup, new THREE.CylinderGeometry(1.25, 1.25, 0.22, 22), mats.windowGlow, -26.75, 5.4, 2.2, 0, 0, Math.PI / 2);
  const dandanLight = new THREE.PointLight(0xffc4de, 1.0, 24, 1.4);
  dandanLight.position.set(-19.0, 6.8, 2.0);
  interiorGroup.add(dandanLight);

  buildCanopyBed(-23.8, -1.8, Math.PI / 2, mats.dandanGown, mats.roseGold, mats.queenCape);
  collision.addBoxObstacle(-26.3, -21.4, -4.3, 0.7);

  buildSofaLounge(-17.4, -4.5, 0, mats.dandanGown);
  collision.addBoxObstacle(-19.6, -15.2, -6.2, -2.8);

  buildVanitySet(-23.8, 6.6, Math.PI / 2, mats.pinkCarpet);
  collision.addBoxObstacle(-26.2, -21.4, 4.7, 8.6);

  // Cozy Pink Bookshelf along South-West
  addMesh(interiorGroup, new THREE.BoxGeometry(3.4, 3.0, 1.1), mats.woodDark, -16.4, 1.58, 9.2);
  addMesh(interiorGroup, sharedRoseGeo, mats.rosePink, -16.4, 3.3, 9.2).scale.setScalar(0.65);
  collision.addBoxObstacle(-18.4, -14.4, 8.2, 10.2);

  // =========================================================================
  // 4. 💎 SHANSHAN & JIN STARLIGHT SUITE (X: 11..27, Z: -7..11)
  // =========================================================================
  addMesh(interiorGroup, new THREE.BoxGeometry(16.4, 0.16, 18.4), mats.interiorFloor, 19.1, 0, 2.0);
  addMesh(interiorGroup, new THREE.CylinderGeometry(5.1, 5.1, 0.03, 32), mats.starCarpet, 19.0, 0.095, 2.0);
  addWall(16.4, 8.2, 0.65, mats.wallStar, 19.1, -7.0); // North wall
  addWall(18.4, 8.2, 0.65, mats.wallStar, 27.1, 2.0, Math.PI / 2); // East wall
  addWall(16.4, 1.25, 0.55, mats.stoneTrim, 19.1, 10.9); // Cutaway South balustrade

  addMesh(interiorGroup, new THREE.CylinderGeometry(1.25, 1.25, 0.22, 22), mats.crystalGlow, 26.75, 5.4, 2.2, 0, 0, Math.PI / 2);
  const shanshanLight = new THREE.PointLight(0xd9c2ff, 1.0, 24, 1.4);
  shanshanLight.position.set(19.0, 6.8, 2.0);
  interiorGroup.add(shanshanLight);

  buildCanopyBed(23.8, -1.8, -Math.PI / 2, mats.shanshanGown, mats.gold, mats.shanshanCape);
  collision.addBoxObstacle(21.4, 26.3, -4.3, 0.7);

  buildSofaLounge(17.4, -4.5, 0, mats.shanshanGown);
  collision.addBoxObstacle(15.2, 19.6, -6.2, -2.8);

  buildVanitySet(23.8, 6.6, -Math.PI / 2, mats.starCarpet);
  collision.addBoxObstacle(21.4, 26.2, 4.7, 8.6);

  // Golden Couple Harp + Star Telescope Display
  const harp = new THREE.Group();
  harp.position.set(16.6, 0.08, 8.6);
  addMesh(harp, new THREE.CylinderGeometry(0.1, 0.12, 2.2, 10), mats.gold, -0.55, 1.1, 0, 0, 0, -0.18);
  addMesh(harp, new THREE.BoxGeometry(1.2, 0.16, 0.45), mats.gold, 0, 0.12, 0);
  addMesh(harp, new THREE.BoxGeometry(1.25, 0.12, 0.25), mats.gold, -0.05, 2.15, 0, 0, 0, 0.35);
  interiorGroup.add(harp);
  collision.addBoxObstacle(15.2, 18.0, 7.6, 9.6);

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
