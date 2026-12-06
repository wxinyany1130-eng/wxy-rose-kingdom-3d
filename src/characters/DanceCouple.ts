import * as THREE from 'three';
import type { ControlMode } from '../types';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import { addMesh } from '../scene/GeometryFactories';
import { CharacterRig } from './CharacterRig';
import { buildExpressiveHead, createNameplateSprite } from './FaceAndHeadBuilder';

export interface DanceCoupleHandle {
  coupleGroup: THREE.Group;
  worldCenter: THREE.Vector3;
  dandanRig: CharacterRig;
  wenxingRig: CharacterRig;
  update: (
    dt: number,
    elapsed: number,
    animateDance: boolean,
    queenWorldPos: THREE.Vector3,
    mode: ControlMode
  ) => void;
  dispose: () => void;
}

export function createDanceCouple(
  dancePlaza: THREE.Group,
  mats: PbrMaterialLibrary,
  femaleHeadGeo: THREE.SphereGeometry,
  maleHeadGeo: THREE.SphereGeometry,
  nameplates: THREE.Sprite[],
  collision: CollisionWorld
): DanceCoupleHandle {
  const danceCouple = new THREE.Group();
  danceCouple.position.set(1.6, 0.52, 0.45);
  dancePlaza.add(danceCouple);

  const worldCenter = new THREE.Vector3(-11.9, 0.52, 25.95);

  // =========================================================================
  // CHARACTER 2: 🌸 蛋蛋公主 (Articulated Princess Dandan)
  // =========================================================================
  const dandan = new THREE.Group();
  dandan.position.set(-0.88, 0, 0);
  dandan.rotation.y = Math.PI * 0.5;
  danceCouple.add(dandan);

  const dandanProc = new THREE.Group();
  dandan.add(dandanProc);
  const dHips = new THREE.Group();
  dandanProc.add(dHips);

  // Refined skirt radius (0.94) so it never touches Prince's boots or floor during curtsy
  const dandanSkirtPts = [
    new THREE.Vector2(0.94, 0.0),
    new THREE.Vector2(0.84, 0.42),
    new THREE.Vector2(0.68, 0.92),
    new THREE.Vector2(0.46, 1.46),
    new THREE.Vector2(0.23, 1.82),
    new THREE.Vector2(0.27, 2.26),
    new THREE.Vector2(0.17, 2.38),
  ];
  const dSkirt = new THREE.Group();
  dHips.add(dSkirt);
  addMesh(dSkirt, new THREE.LatheGeometry(dandanSkirtPts, 30), mats.dandanGown, 0, 0, 0);
  addMesh(dSkirt, new THREE.TorusGeometry(0.92, 0.042, 8, 30), mats.gold, 0, 0.05, 0, Math.PI / 2, 0, 0);
  addMesh(dSkirt, new THREE.TorusGeometry(0.66, 0.038, 8, 24), mats.gold, 0, 0.95, 0, Math.PI / 2, 0, 0);
  addMesh(dSkirt, new THREE.TorusGeometry(0.82, 0.028, 8, 26), mats.princessGownTrim, 0, 0.42, 0, Math.PI / 2, 0, 0);

  const dSpine = new THREE.Group();
  dSpine.position.set(0, 1.82, 0);
  dHips.add(dSpine);
  addMesh(dSpine, new THREE.TorusGeometry(0.25, 0.038, 8, 18), mats.gold, 0, 0, 0, Math.PI / 2, 0, 0);

  const buildDandanArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.28, 0.44, 0.02);
    addMesh(arm, new THREE.SphereGeometry(0.16, 12, 10), mats.princessGownTrim, 0, 0, 0);
    addMesh(arm, new THREE.CylinderGeometry(0.055, 0.048, 0.42, 10), mats.skin, side * 0.02, -0.2, 0.02);
    const forearm = new THREE.Group();
    forearm.position.set(side * 0.02, -0.4, 0.02);
    addMesh(forearm, new THREE.CylinderGeometry(0.048, 0.04, 0.36, 10), mats.skin, 0, -0.18, 0.02);
    addMesh(forearm, new THREE.SphereGeometry(0.052, 8, 8), mats.skin, 0, -0.37, 0.03);
    arm.add(forearm);
    dSpine.add(arm);
    return { arm, forearm };
  };
  const dLeft = buildDandanArm(-1);
  const dRight = buildDandanArm(1);

  const dNeck = new THREE.Group();
  dNeck.position.set(0, 0.56, 0);
  dSpine.add(dNeck);
  addMesh(dNeck, new THREE.CylinderGeometry(0.072, 0.085, 0.2, 12), mats.skin, 0, 0.08, 0);

  const dHeadHandle = buildExpressiveHead('dandan', femaleHeadGeo, 0.28);
  const dHead = dHeadHandle.headGroup;
  dHead.position.set(0, 0.32, 0);
  dNeck.add(dHead);

  addMesh(
    dHead,
    new THREE.SphereGeometry(0.296, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    mats.dandanHair,
    0,
    0.06,
    -0.05,
    -0.22,
    0,
    0
  );
  const dHairBack = new THREE.Group();
  dHairBack.position.set(0, -0.04, -0.2);
  const dHairBackMesh = addMesh(
    dHairBack,
    new THREE.ConeGeometry(0.36, 1.12, 16),
    mats.dandanHair,
    0,
    -0.44,
    -0.08,
    0.24,
    0,
    0
  );
  dHairBackMesh.scale.set(1.06, 1.0, 0.6);
  dHead.add(dHairBack);

  const dHairLeft = new THREE.Group();
  dHairLeft.position.set(-0.23, -0.03, 0.05);
  addMesh(dHairLeft, new THREE.ConeGeometry(0.1, 0.48, 10), mats.dandanHair, 0, -0.22, 0.02, 0.04, 0, 0.14);
  dHead.add(dHairLeft);

  const dHairRight = new THREE.Group();
  dHairRight.position.set(0.23, -0.03, 0.05);
  addMesh(dHairRight, new THREE.ConeGeometry(0.1, 0.48, 10), mats.dandanHair, 0, -0.22, 0.02, 0.04, 0, -0.14);
  dHead.add(dHairRight);

  addMesh(dHead, new THREE.TorusGeometry(0.18, 0.032, 8, 18), mats.roseGold, 0, 0.26, 0.04, Math.PI / 2 - 0.16, 0, 0);
  addMesh(dHead, new THREE.ConeGeometry(0.055, 0.18, 6), mats.gold, 0, 0.36, 0.18);
  addMesh(dHead, new THREE.SphereGeometry(0.038, 8, 8), mats.jewelPearl, 0, 0.45, 0.18);
  addMesh(dHead, new THREE.SphereGeometry(0.028, 8, 8), mats.jewelRuby, -0.1, 0.33, 0.15);
  addMesh(dHead, new THREE.SphereGeometry(0.028, 8, 8), mats.jewelRuby, 0.1, 0.33, 0.15);

  const dandanLabel = createNameplateSprite('🌸 蛋蛋公主', 'rgba(186, 78, 122, 0.86)');
  dandanLabel.position.set(0, 3.88, 0);
  dandan.add(dandanLabel);
  nameplates.push(dandanLabel);

  const dandanRig = new CharacterRig(
    dandan,
    dandanProc,
    {
      hips: dHips,
      spine: dSpine,
      neck: dNeck,
      head: dHead,
      leftArm: dLeft.arm,
      leftForearm: dLeft.forearm,
      rightArm: dRight.arm,
      rightForearm: dRight.forearm,
      hairBack: dHairBack,
      hairLeft: dHairLeft,
      hairRight: dHairRight,
      skirt: dSkirt,
    },
    dHeadHandle,
    1.1
  );
  dandanRig.nameplate = dandanLabel;

  // =========================================================================
  // CHARACTER 3: ⚔ 潘文鑫王子 (Articulated Prince Pan Wenxing)
  // =========================================================================
  const wenxing = new THREE.Group();
  wenxing.position.set(0.88, 0, 0);
  wenxing.rotation.y = -Math.PI * 0.5;
  danceCouple.add(wenxing);

  const wenxingProc = new THREE.Group();
  wenxing.add(wenxingProc);
  const wHips = new THREE.Group();
  wenxingProc.add(wHips);

  const buildLeg = (side: -1 | 1) => {
    const leg = new THREE.Group();
    leg.position.set(side * 0.18, 1.24, 0);
    addMesh(leg, new THREE.CylinderGeometry(0.13, 0.11, 0.72, 12), mats.wenxingCoat, 0, -0.36, 0);
    addMesh(leg, new THREE.CylinderGeometry(0.125, 0.125, 0.52, 12), mats.woodDark, 0, -0.96, 0);
    wHips.add(leg);
    return leg;
  };
  const wLeftLeg = buildLeg(-1);
  const wRightLeg = buildLeg(1);

  const wSpine = new THREE.Group();
  wSpine.position.set(0, 1.24, 0);
  wHips.add(wSpine);

  addMesh(wSpine, new THREE.CylinderGeometry(0.32, 0.28, 1.18, 16), mats.wenxingCoat, 0, 0.58, 0);
  addMesh(wSpine, new THREE.TorusGeometry(0.28, 0.048, 8, 18), mats.gold, 0, 0.24, 0, Math.PI / 2, 0, 0);
  addMesh(wSpine, new THREE.SphereGeometry(0.14, 10, 8), mats.gold, -0.35, 1.1, 0);
  addMesh(wSpine, new THREE.SphereGeometry(0.14, 10, 8), mats.gold, 0.35, 1.1, 0);
  addMesh(wSpine, new THREE.BoxGeometry(0.08, 1.05, 0.58), mats.gold, 0, 0.62, 0.02, 0, 0, -0.54);

  // Cape positioned cleanly behind tunic & boots
  const wCape = new THREE.Group();
  wCape.position.set(0, 1.08, -0.3);
  addMesh(wCape, new THREE.PlaneGeometry(0.95, 1.72, 6, 6), mats.princeCape, 0, -0.82, -0.08, 0.22, 0, 0);
  wSpine.add(wCape);

  const buildPrinceArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.36, 1.06, 0.02);
    addMesh(arm, new THREE.CylinderGeometry(0.075, 0.064, 0.45, 10), mats.wenxingCoat, 0, -0.22, 0);
    const forearm = new THREE.Group();
    forearm.position.set(0, -0.44, 0);
    addMesh(forearm, new THREE.CylinderGeometry(0.062, 0.052, 0.42, 10), mats.wenxingCoat, 0, -0.2, 0);
    addMesh(forearm, new THREE.SphereGeometry(0.056, 8, 8), mats.skin, 0, -0.43, 0);
    arm.add(forearm);
    wSpine.add(arm);
    return { arm, forearm };
  };
  const wLeft = buildPrinceArm(-1);
  const wRight = buildPrinceArm(1);

  const wNeck = new THREE.Group();
  wNeck.position.set(0, 1.2, 0);
  wSpine.add(wNeck);
  addMesh(wNeck, new THREE.CylinderGeometry(0.085, 0.098, 0.22, 12), mats.skin, 0, 0.08, 0);

  const wHeadHandle = buildExpressiveHead('wenxing', maleHeadGeo, 0.28);
  const wHead = wHeadHandle.headGroup;
  wHead.position.set(0, 0.36, 0);
  wNeck.add(wHead);

  addMesh(
    wHead,
    new THREE.SphereGeometry(0.295, 18, 14, 0, Math.PI * 2, 0, Math.PI * 0.58),
    mats.wenxingHair,
    0,
    0.06,
    -0.04,
    -0.2,
    0,
    0
  );
  addMesh(wHead, new THREE.SphereGeometry(0.16, 12, 10), mats.wenxingHair, 0.1, 0.22, 0.16);

  const wenxingLabel = createNameplateSprite('⚔ 潘文鑫王子', 'rgba(38, 56, 107, 0.88)');
  wenxingLabel.position.set(0, 3.98, 0);
  wenxing.add(wenxingLabel);
  nameplates.push(wenxingLabel);

  const wenxingRig = new CharacterRig(
    wenxing,
    wenxingProc,
    {
      hips: wHips,
      spine: wSpine,
      neck: wNeck,
      head: wHead,
      leftArm: wLeft.arm,
      leftForearm: wLeft.forearm,
      rightArm: wRight.arm,
      rightForearm: wRight.forearm,
      leftUpperLeg: wLeftLeg,
      rightUpperLeg: wRightLeg,
      cape: wCape,
    },
    wHeadHandle,
    2.1
  );
  wenxingRig.nameplate = wenxingLabel;

  let greetBlend = 0;
  let waltzDrift = 0;
  const localQueen = new THREE.Vector3();
  const tmpDandanWorld = new THREE.Vector3();
  const tmpWenxingWorld = new THREE.Vector3();

  const lerpAngle = (curr: number, target: number, alpha: number): number => {
    let diff = target - curr;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    return curr + diff * alpha;
  };

  return {
    coupleGroup: danceCouple,
    worldCenter,
    dandanRig,
    wenxingRig,

    update(
      dt: number,
      elapsed: number,
      animateDance: boolean,
      queenWorldPos: THREE.Vector3,
      mode: ControlMode
    ) {
      danceCouple.getWorldPosition(worldCenter);
      const dist = Math.hypot(queenWorldPos.x - worldCenter.x, queenWorldPos.z - worldCenter.z);
      const shouldGreet = mode === 'play' && (greetBlend > 0.35 ? dist < 7.5 : dist < 6.4);
      const targetGreet = shouldGreet ? 1 : 0;
      greetBlend += (targetGreet - greetBlend) * Math.min(1, dt * 1.6);

      const waltzWeight = 1 - greetBlend;

      // Dreamy slow 3/4 Waltz revolution + gentle figure-8 drift inside clear center of Dance Plaza
      if (animateDance) {
        danceCouple.rotation.y += dt * 0.24 * waltzWeight;
        waltzDrift += dt * 0.18 * waltzWeight;
        danceCouple.position.x = 1.6 + Math.cos(waltzDrift) * 0.85;
        danceCouple.position.z = 0.45 + Math.sin(waltzDrift * 2) * 0.55;
        danceCouple.position.y =
          0.52 + (Math.sin(elapsed * 1.45) * 0.5 + 0.5) * 0.045 * waltzWeight;
      }

      // Dynamic separation so ballgown hem & boots never intersect when turning
      const sep = THREE.MathUtils.lerp(0.88, 1.05, greetBlend);
      dandan.position.x = -sep;
      wenxing.position.x = sep;

      localQueen.copy(queenWorldPos);
      danceCouple.worldToLocal(localQueen);
      const dandanFaceQueenYaw = Math.atan2(
        localQueen.x - dandan.position.x,
        localQueen.z - dandan.position.z
      );
      const wenxingFaceQueenYaw = Math.atan2(
        localQueen.x - wenxing.position.x,
        localQueen.z - wenxing.position.z
      );

      const turnAlpha = Math.min(1, dt * 3.2);
      const desiredDandanYaw = lerpAngle(Math.PI * 0.5, dandanFaceQueenYaw, greetBlend);
      const desiredWenxingYaw = lerpAngle(-Math.PI * 0.5, wenxingFaceQueenYaw, greetBlend);
      dandan.rotation.y = lerpAngle(dandan.rotation.y, desiredDandanYaw, turnAlpha);
      wenxing.rotation.y = lerpAngle(wenxing.rotation.y, desiredWenxingYaw, turnAlpha);

      // Princess Dandan: Waltz <-> Graceful Curtsy (hem stays flush at y=0, no floor clipping!)
      dandanRig.setState(greetBlend > 0.5 ? 'greet' : 'waltz');
      const waltzSway = animateDance ? Math.sin(elapsed * 1.45) : 0;
      dandan.rotation.z = waltzSway * 0.03 * waltzWeight;
      dHips.position.y = 0;
      dSkirt.scale.y = 1 - 0.065 * greetBlend;
      dSpine.position.y = 1.82 - 0.11 * greetBlend;
      dSpine.rotation.x = THREE.MathUtils.lerp(0.03, 0.18, greetBlend);

      dLeft.arm.rotation.set(
        THREE.MathUtils.lerp(-1.24, -0.32, greetBlend),
        0,
        THREE.MathUtils.lerp(0.12, -0.54, greetBlend)
      );
      dLeft.forearm.rotation.set(THREE.MathUtils.lerp(-0.22, -0.58, greetBlend), 0, 0);
      dRight.arm.rotation.set(
        THREE.MathUtils.lerp(-1.2, -0.32, greetBlend),
        0,
        THREE.MathUtils.lerp(-0.16, 0.54, greetBlend)
      );
      dRight.forearm.rotation.set(THREE.MathUtils.lerp(-0.26, -0.58, greetBlend), 0, 0);
      dHairBack.rotation.x = 0.06 + Math.sin(elapsed * 1.45) * 0.03 * waltzWeight;

      // Prince Pan Wenxing: Waltz <-> Noble Court Bow (arms clear of tunic)
      wenxingRig.setState(greetBlend > 0.5 ? 'greet' : 'waltz');
      wenxing.rotation.z = -waltzSway * 0.025 * waltzWeight;
      wSpine.rotation.x = THREE.MathUtils.lerp(0.02, 0.28, greetBlend);
      wCape.rotation.x = 0.24 + Math.sin(elapsed * 2.2) * 0.06 * waltzWeight;

      wLeft.arm.rotation.set(
        THREE.MathUtils.lerp(-1.25, 0.22, greetBlend),
        0,
        THREE.MathUtils.lerp(0.16, -0.26, greetBlend)
      );
      wLeft.forearm.rotation.set(THREE.MathUtils.lerp(-0.25, -0.35, greetBlend), 0, 0);
      wRight.arm.rotation.set(
        THREE.MathUtils.lerp(-1.34, -0.56, greetBlend),
        THREE.MathUtils.lerp(0, -0.22, greetBlend),
        THREE.MathUtils.lerp(-0.16, 0.24, greetBlend)
      );
      wRight.forearm.rotation.set(
        THREE.MathUtils.lerp(-0.22, -0.88, greetBlend),
        THREE.MathUtils.lerp(0, -0.35, greetBlend),
        0
      );

      const lookTarget = greetBlend > 0.25 ? queenWorldPos : null;
      dandanRig.updateLookAt(dt, lookTarget);
      wenxingRig.updateLookAt(dt, lookTarget);
      dandanRig.updateBlinkAndExternal(dt, elapsed);
      wenxingRig.updateBlinkAndExternal(dt, elapsed);

      // Keep live dynamic colliders synced so Queen & NPCs never walk through dancers
      dandan.getWorldPosition(tmpDandanWorld);
      wenxing.getWorldPosition(tmpWenxingWorld);
      collision.setDynamicActor('dandan', tmpDandanWorld.x, tmpDandanWorld.z, 0.9);
      collision.setDynamicActor('wenxing', tmpWenxingWorld.x, tmpWenxingWorld.z, 0.65);
    },

    dispose() {
      dandanRig.dispose();
      wenxingRig.dispose();
    },
  };
}
