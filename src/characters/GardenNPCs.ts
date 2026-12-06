import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import { addMesh } from '../scene/GeometryFactories';
import { CharacterRig } from './CharacterRig';
import { buildExpressiveHead, createNameplateSprite } from './FaceAndHeadBuilder';

export interface GardenNPCsHandle {
  gardenerNPC: THREE.Group;
  messengerNPC: THREE.Group;
  update: (dt: number, elapsed: number, queenWorldPos: THREE.Vector3) => void;
  dispose: () => void;
}

function lerpAngle(curr: number, target: number, alpha: number): number {
  let diff = target - curr;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return curr + diff * alpha;
}

export function createGardenNPCs(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  femaleHeadGeo: THREE.SphereGeometry,
  maleHeadGeo: THREE.SphereGeometry,
  sharedRoseGeo: THREE.BufferGeometry,
  nameplates: THREE.Sprite[],
  collision: CollisionWorld,
  gardenerPath: THREE.CatmullRomCurve3,
  messengerPath: THREE.CatmullRomCurve3
): GardenNPCsHandle {
  // =========================================================================
  // 🌷 玫瑰花匠爷爷 (Rose Gardener Grandpa with sunhat & watering can)
  // =========================================================================
  const gardenerNPC = new THREE.Group();
  worldGroup.add(gardenerNPC);
  const gProc = new THREE.Group();
  gardenerNPC.add(gProc);

  const gHips = new THREE.Group();
  gProc.add(gHips);

  const gLegL = new THREE.Group();
  gLegL.position.set(-0.14, 0.52, 0);
  addMesh(gLegL, new THREE.CylinderGeometry(0.11, 0.1, 0.52, 8), mats.woodDark, 0, -0.26, 0);
  gHips.add(gLegL);

  const gLegR = new THREE.Group();
  gLegR.position.set(0.14, 0.52, 0);
  addMesh(gLegR, new THREE.CylinderGeometry(0.11, 0.1, 0.52, 8), mats.woodDark, 0, -0.26, 0);
  gHips.add(gLegR);

  const gSpine = new THREE.Group();
  gSpine.position.set(0, 0.52, 0);
  gHips.add(gSpine);
  addMesh(gSpine, new THREE.CylinderGeometry(0.28, 0.34, 1.05, 14), mats.gardenerCoat, 0, 0.52, 0);

  const gArmL = new THREE.Group();
  gArmL.position.set(-0.35, 0.92, 0);
  addMesh(gArmL, new THREE.CylinderGeometry(0.065, 0.055, 0.55, 8), mats.gardenerCoat, 0, -0.25, 0);
  addMesh(gArmL, new THREE.SphereGeometry(0.06, 8, 8), mats.skin, 0, -0.54, 0);
  gSpine.add(gArmL);

  const gArmR = new THREE.Group();
  gArmR.position.set(0.35, 0.92, 0);
  addMesh(gArmR, new THREE.CylinderGeometry(0.065, 0.055, 0.55, 8), mats.gardenerCoat, 0, -0.25, 0);
  addMesh(gArmR, new THREE.SphereGeometry(0.06, 8, 8), mats.skin, 0, -0.54, 0);
  // Watering can offset slightly outward so it never clips coat
  addMesh(gArmR, new THREE.CylinderGeometry(0.16, 0.18, 0.32, 10), mats.roseGold, 0.12, -0.56, 0.2);
  gSpine.add(gArmR);

  const gNeck = new THREE.Group();
  gNeck.position.set(0, 1.06, 0);
  gSpine.add(gNeck);

  const gHeadHandle = buildExpressiveHead('gardener', maleHeadGeo, 0.28);
  const gHead = gHeadHandle.headGroup;
  gHead.position.set(0, 0.26, 0);
  gNeck.add(gHead);

  addMesh(gHead, new THREE.CylinderGeometry(0.52, 0.56, 0.07, 16), mats.strawHat, 0, 0.26, 0);
  addMesh(gHead, new THREE.CylinderGeometry(0.26, 0.3, 0.24, 14), mats.strawHat, 0, 0.4, 0);
  addMesh(gHead, sharedRoseGeo, mats.roseRed, 0.28, 0.34, 0.22);

  const gardenerLabel = createNameplateSprite('🌷 玫瑰花匠爷爷', 'rgba(46, 105, 58, 0.86)');
  gardenerLabel.position.set(0, 3.05, 0);
  gardenerNPC.add(gardenerLabel);
  nameplates.push(gardenerLabel);

  const gardenerRig = new CharacterRig(
    gardenerNPC,
    gProc,
    {
      hips: gHips,
      spine: gSpine,
      neck: gNeck,
      head: gHead,
      leftArm: gArmL,
      rightArm: gArmR,
      leftUpperLeg: gLegL,
      rightUpperLeg: gLegR,
    },
    gHeadHandle,
    0.8
  );

  // =========================================================================
  // 🕊 宫廷小信使 (Palace Little Messenger with courier satchel)
  // =========================================================================
  const messengerNPC = new THREE.Group();
  worldGroup.add(messengerNPC);
  const mProc = new THREE.Group();
  messengerNPC.add(mProc);

  const mHips = new THREE.Group();
  mProc.add(mHips);

  addMesh(mHips, new THREE.ConeGeometry(0.55, 1.28, 16), mats.princessGownTrim, 0, 0.66, 0);
  const mSpine = new THREE.Group();
  mSpine.position.set(0, 1.24, 0);
  mHips.add(mSpine);
  addMesh(mSpine, new THREE.CylinderGeometry(0.2, 0.24, 0.55, 12), mats.bannerPink, 0, 0.26, 0);
  addMesh(mSpine, new THREE.BoxGeometry(0.24, 0.24, 0.14), mats.strawHat, 0.24, 0.08, 0.14, 0, 0, 0.25);

  const mArmL = new THREE.Group();
  mArmL.position.set(-0.27, 0.46, 0);
  addMesh(mArmL, new THREE.CylinderGeometry(0.05, 0.042, 0.48, 8), mats.skin, 0, -0.22, 0);
  mSpine.add(mArmL);

  const mArmR = new THREE.Group();
  mArmR.position.set(0.27, 0.46, 0);
  addMesh(mArmR, new THREE.CylinderGeometry(0.05, 0.042, 0.48, 8), mats.skin, 0, -0.22, 0);
  mSpine.add(mArmR);

  const mNeck = new THREE.Group();
  mNeck.position.set(0, 0.56, 0);
  mSpine.add(mNeck);

  const mHeadHandle = buildExpressiveHead('messenger', femaleHeadGeo, 0.28);
  const mHead = mHeadHandle.headGroup;
  mHead.position.set(0, 0.24, 0);
  mNeck.add(mHead);
  addMesh(
    mHead,
    new THREE.SphereGeometry(0.29, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
    mats.dandanHair,
    0,
    0.06,
    -0.04
  );

  const messengerLabel = createNameplateSprite('🕊 宫廷小信使', 'rgba(148, 84, 140, 0.86)');
  messengerLabel.position.set(0, 3.05, 0);
  messengerNPC.add(messengerLabel);
  nameplates.push(messengerLabel);

  const messengerRig = new CharacterRig(
    messengerNPC,
    mProc,
    {
      hips: mHips,
      spine: mSpine,
      neck: mNeck,
      head: mHead,
      leftArm: mArmL,
      rightArm: mArmR,
    },
    mHeadHandle,
    1.7
  );

  // Incremental path state + natural autonomous pause-and-idle cycles (zero teleporting!)
  let gardenerT = 0;
  let gardenerWalkTime = 8.5;
  let gardenerIdleTime = 0;
  const startGp = gardenerPath.getPointAt(0);
  gardenerNPC.position.set(startGp.x, 0.08, startGp.z);

  let messengerT = 0.3;
  let messengerWalkTime = 9.0;
  let messengerIdleTime = 0;
  const startMp = messengerPath.getPointAt(0.3);
  messengerNPC.position.set(startMp.x, 0.08, startMp.z);

  const lookDummy = new THREE.Vector3();

  return {
    gardenerNPC,
    messengerNPC,

    update(dt: number, elapsed: number, queenWorldPos: THREE.Vector3) {
      // 1. Rose Gardener Grandpa
      const gDist = Math.hypot(
        queenWorldPos.x - gardenerNPC.position.x,
        queenWorldPos.z - gardenerNPC.position.z
      );
      const turnAlpha = Math.min(1, dt * 4.2);

      if (gDist <= 4.4) {
        // Turn smoothly toward wxy女王 & wave warmly
        const targetYaw = Math.atan2(
          queenWorldPos.x - gardenerNPC.position.x,
          queenWorldPos.z - gardenerNPC.position.z
        );
        gardenerNPC.rotation.y = lerpAngle(gardenerNPC.rotation.y, targetYaw, turnAlpha);
        gardenerNPC.position.y = 0.08;
        gSpine.rotation.x = 0.05;
        gLegL.rotation.x = 0;
        gLegR.rotation.x = 0;
        gArmL.rotation.set(-0.6, 0, -1.85 + Math.sin(elapsed * 2.6) * 0.22);
        gArmR.rotation.set(-0.2, 0, 0.16);
        gardenerRig.updateLookAt(dt, queenWorldPos);
      } else if (gardenerIdleTime > 0) {
        // Pause smoothly to water nearby rosebushes
        gardenerIdleTime -= dt;
        if (gardenerIdleTime <= 0) {
          gardenerWalkTime = 8.5 + (gardenerT * 3.0);
        }
        gardenerNPC.position.y = 0.08;
        gSpine.rotation.x = 0.18;
        gLegL.rotation.x = 0;
        gLegR.rotation.x = 0;
        gArmL.rotation.set(-0.15, 0, -0.14);
        gArmR.rotation.set(-0.65 + Math.sin(elapsed * 2.2) * 0.15, 0, 0.16);
        lookDummy.set(
          gardenerNPC.position.x + Math.sin(gardenerNPC.rotation.y) * 2.0,
          1.2,
          gardenerNPC.position.z + Math.cos(gardenerNPC.rotation.y) * 2.0
        );
        gardenerRig.updateLookAt(dt, lookDummy);
      } else {
        gardenerWalkTime -= dt;
        if (gardenerWalkTime <= 0) {
          gardenerIdleTime = 3.8;
        }
        gardenerT = (gardenerT + dt * 0.015) % 1;
        const gp = gardenerPath.getPointAt(gardenerT);
        const gl = gardenerPath.getPointAt((gardenerT + 0.012) % 1);
        gardenerNPC.position.set(gp.x, 0.08 + Math.abs(Math.sin(elapsed * 3.4)) * 0.045, gp.z);
        const targetYaw = Math.atan2(gl.x - gp.x, gl.z - gp.z);
        gardenerNPC.rotation.y = lerpAngle(gardenerNPC.rotation.y, targetYaw, turnAlpha);

        const swing = Math.sin(elapsed * 3.4);
        gSpine.rotation.x = 0.04;
        gLegL.rotation.x = swing * 0.36;
        gLegR.rotation.x = -swing * 0.36;
        gArmL.rotation.set(-swing * 0.28, 0, -0.14);
        gArmR.rotation.set(swing * 0.15, 0, 0.16);
        gardenerRig.updateLookAt(dt, null);
      }
      gardenerRig.updateBlinkAndExternal(dt, elapsed);
      collision.setDynamicActor('gardener', gardenerNPC.position.x, gardenerNPC.position.z, 0.62);

      // 2. Palace Little Messenger
      const mDist = Math.hypot(
        queenWorldPos.x - messengerNPC.position.x,
        queenWorldPos.z - messengerNPC.position.z
      );

      if (mDist <= 4.4) {
        const targetYaw = Math.atan2(
          queenWorldPos.x - messengerNPC.position.x,
          queenWorldPos.z - messengerNPC.position.z
        );
        messengerNPC.rotation.y = lerpAngle(messengerNPC.rotation.y, targetYaw, turnAlpha);
        messengerNPC.position.y = 0.08;
        mSpine.rotation.x = 0;
        mArmL.rotation.set(-0.35, 0, -0.2);
        mArmR.rotation.set(-0.4, 0, 2.05 + Math.sin(elapsed * 3.0) * 0.24);
        messengerRig.updateLookAt(dt, queenWorldPos);
      } else if (messengerIdleTime > 0) {
        // Pause gracefully to admire roses
        messengerIdleTime -= dt;
        if (messengerIdleTime <= 0) {
          messengerWalkTime = 9.0 + (messengerT * 2.5);
        }
        messengerNPC.position.y = 0.08;
        mSpine.rotation.z = Math.sin(elapsed * 1.3) * 0.03;
        mArmL.rotation.set(-0.22, 0, -0.18);
        mArmR.rotation.set(-0.22, 0, 0.18);
        lookDummy.set(
          messengerNPC.position.x + Math.sin(messengerNPC.rotation.y + Math.sin(elapsed * 0.9) * 0.6) * 3.0,
          1.8,
          messengerNPC.position.z + Math.cos(messengerNPC.rotation.y + Math.sin(elapsed * 0.9) * 0.6) * 3.0
        );
        messengerRig.updateLookAt(dt, lookDummy);
      } else {
        messengerWalkTime -= dt;
        if (messengerWalkTime <= 0) {
          messengerIdleTime = 3.2;
        }
        messengerT = (messengerT + dt * 0.019) % 1;
        const mp = messengerPath.getPointAt(messengerT);
        const ml = messengerPath.getPointAt((messengerT + 0.012) % 1);
        messengerNPC.position.set(mp.x, 0.08 + Math.abs(Math.sin(elapsed * 4.0)) * 0.055, mp.z);
        const targetYaw = Math.atan2(ml.x - mp.x, ml.z - mp.z);
        messengerNPC.rotation.y = lerpAngle(messengerNPC.rotation.y, targetYaw, turnAlpha);

        const swing = Math.sin(elapsed * 4.0);
        mSpine.rotation.z = 0;
        mArmL.rotation.set(swing * 0.3, 0, -0.18);
        mArmR.rotation.set(-swing * 0.3, 0, 0.18);
        messengerRig.updateLookAt(dt, null);
      }
      messengerRig.updateBlinkAndExternal(dt, elapsed);
      collision.setDynamicActor('messenger', messengerNPC.position.x, messengerNPC.position.z, 0.6);
    },

    dispose() {
      gardenerRig.dispose();
      messengerRig.dispose();
    },
  };
}

export interface PrincessOCHandle {
  group: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function buildPrincessOC(
  princessTower: THREE.Group,
  roomY: number,
  mats: PbrMaterialLibrary,
  femaleHeadGeo: THREE.SphereGeometry
): PrincessOCHandle {
  const princessOC = new THREE.Group();
  princessOC.position.set(0.5, roomY + 0.22, 1.65);
  princessOC.rotation.y = 0.32;
  princessTower.add(princessOC);

  const skirtPts = [
    new THREE.Vector2(1.05, 0.0),
    new THREE.Vector2(0.95, 0.45),
    new THREE.Vector2(0.76, 1.0),
    new THREE.Vector2(0.52, 1.55),
    new THREE.Vector2(0.24, 1.92),
    new THREE.Vector2(0.28, 2.38),
    new THREE.Vector2(0.18, 2.48),
  ];
  addMesh(princessOC, new THREE.LatheGeometry(skirtPts, 24), mats.princessGown, 0, 0, 0);
  addMesh(princessOC, new THREE.TorusGeometry(0.26, 0.04, 8, 18), mats.gold, 0, 1.92, 0, Math.PI / 2, 0, 0);
  addMesh(
    princessOC,
    new THREE.TorusGeometry(1.02, 0.045, 8, 24),
    mats.princessGownTrim,
    0,
    0.06,
    0,
    Math.PI / 2,
    0,
    0
  );

  addMesh(princessOC, new THREE.SphereGeometry(0.18, 12, 10), mats.princessGownTrim, -0.34, 2.36, 0);
  addMesh(princessOC, new THREE.SphereGeometry(0.18, 12, 10), mats.princessGownTrim, 0.34, 2.36, 0);
  addMesh(
    princessOC,
    new THREE.CylinderGeometry(0.058, 0.048, 0.68, 10),
    mats.skin,
    -0.46,
    2.12,
    0.16,
    0.5,
    0,
    0.35
  );
  addMesh(
    princessOC,
    new THREE.CylinderGeometry(0.058, 0.048, 0.68, 10),
    mats.skin,
    0.48,
    2.25,
    0.24,
    0.8,
    0,
    -0.42
  );

  addMesh(princessOC, new THREE.CylinderGeometry(0.075, 0.088, 0.22, 12), mats.skin, 0, 2.55, 0);
  const headHandle = buildExpressiveHead('dandan', femaleHeadGeo, 0.28);
  const head = headHandle.headGroup;
  head.position.set(0, 2.8, 0);
  princessOC.add(head);

  addMesh(head, new THREE.SphereGeometry(0.285, 16, 14), mats.hair, 0, 0.06, -0.05);
  const hairBack = addMesh(head, new THREE.ConeGeometry(0.36, 1.35, 16), mats.hair, 0, -0.52, -0.24, 0.24, 0, 0);
  hairBack.scale.set(1.05, 1.0, 0.65);
  addMesh(head, new THREE.SphereGeometry(0.16, 10, 10), mats.hair, -0.22, -0.25, -0.14);
  addMesh(head, new THREE.SphereGeometry(0.16, 10, 10), mats.hair, 0.22, -0.25, -0.14);

  addMesh(head, new THREE.TorusGeometry(0.17, 0.032, 8, 18), mats.gold, 0, 0.26, 0.05, Math.PI / 2 - 0.15, 0, 0);
  addMesh(head, new THREE.ConeGeometry(0.06, 0.18, 6), mats.gold, 0, 0.36, 0.18);
  addMesh(head, new THREE.SphereGeometry(0.035, 8, 8), mats.jewelRuby, 0, 0.46, 0.18);

  const pProc = new THREE.Group();
  const dummyHips = new THREE.Group();
  const dummySpine = new THREE.Group();
  const dummyNeck = new THREE.Group();
  const rig = new CharacterRig(
    princessOC,
    pProc,
    { hips: dummyHips, spine: dummySpine, neck: dummyNeck, head },
    headHandle,
    2.5
  );

  return {
    group: princessOC,
    update(dt: number, elapsed: number) {
      princessOC.rotation.y = 0.32 + Math.sin(elapsed * 0.55) * 0.11;
      rig.updateBlinkAndExternal(dt, elapsed);
    },
    dispose() {
      rig.dispose();
    },
  };
}
