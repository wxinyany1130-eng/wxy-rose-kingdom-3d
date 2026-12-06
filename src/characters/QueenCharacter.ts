import * as THREE from 'three';
import type { ControlMode } from '../types';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import { addMesh } from '../scene/GeometryFactories';
import { CharacterRig } from './CharacterRig';
import { buildExpressiveHead, createNameplateSprite } from './FaceAndHeadBuilder';

export interface QueenCharacterHandle {
  group: THREE.Group;
  rig: CharacterRig;
  nameplate: THREE.Sprite;
  triggerBless: () => void;
  setAutoStroll: (enabled: boolean) => void;
  isAutoStroll: () => boolean;
  update: (dt: number, elapsed: number, moveVec: THREE.Vector3, mode: ControlMode) => void;
  dispose: () => void;
}

export function createQueenCharacter(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  femaleHeadGeo: THREE.SphereGeometry,
  nameplates: THREE.Sprite[],
  collision: CollisionWorld,
  autoStrollPath: THREE.CatmullRomCurve3
): QueenCharacterHandle {
  const queenGroup = new THREE.Group();
  queenGroup.position.set(-17.1, 0.52, 25.15);
  queenGroup.rotation.y = Math.PI * 0.42;
  worldGroup.add(queenGroup);

  const proceduralGroup = new THREE.Group();
  queenGroup.add(proceduralGroup);

  const hips = new THREE.Group();
  proceduralGroup.add(hips);

  // Layered wine-red velvet imperial ballgown
  const queenSkirtPts = [
    new THREE.Vector2(1.12, 0.0),
    new THREE.Vector2(0.98, 0.48),
    new THREE.Vector2(0.76, 1.12),
    new THREE.Vector2(0.48, 1.72),
    new THREE.Vector2(0.25, 2.08),
    new THREE.Vector2(0.3, 2.58),
    new THREE.Vector2(0.18, 2.7),
  ];
  const skirt = new THREE.Group();
  hips.add(skirt);
  addMesh(skirt, new THREE.LatheGeometry(queenSkirtPts, 32), mats.queenVelvet, 0, 0, 0);
  const peplumPts = [
    new THREE.Vector2(0.68, 1.28),
    new THREE.Vector2(0.52, 1.74),
    new THREE.Vector2(0.26, 2.08),
  ];
  addMesh(skirt, new THREE.LatheGeometry(peplumPts, 28), mats.queenVelvet, 0, 0.02, 0);
  addMesh(skirt, new THREE.TorusGeometry(1.09, 0.052, 8, 32), mats.gold, 0, 0.06, 0, Math.PI / 2, 0, 0);
  addMesh(skirt, new THREE.TorusGeometry(0.67, 0.036, 8, 28), mats.gold, 0, 1.3, 0, Math.PI / 2, 0, 0);

  // Upper torso / spine pivot
  const spine = new THREE.Group();
  spine.position.set(0, 2.06, 0);
  hips.add(spine);

  addMesh(spine, new THREE.TorusGeometry(0.27, 0.045, 8, 22), mats.gold, 0, 0.02, 0, Math.PI / 2, 0, 0);
  addMesh(spine, new THREE.TorusGeometry(0.19, 0.032, 8, 20), mats.gold, 0, 0.6, 0.02, Math.PI / 2, 0, 0);
  addMesh(spine, new THREE.OctahedronGeometry(0.065, 0), mats.jewelRuby, 0, 0.56, 0.21);

  // Sheer starry golden-trimmed royal cape pivoted behind shoulders with wide clearance over skirt
  const cape = new THREE.Group();
  cape.position.set(0, 0.58, -0.2);
  const qCapeGeo = new THREE.ConeGeometry(1.34, 2.52, 18, 1, true, Math.PI * 0.55, Math.PI * 0.9);
  addMesh(cape, qCapeGeo, mats.queenCape, 0, -1.26, -0.06);
  spine.add(cape);

  // Articulated Left & Right Arms (shifted outward to clear peplum & skirt cleanly)
  const buildArm = (side: -1 | 1) => {
    const arm = new THREE.Group();
    arm.position.set(side * 0.32, 0.52, 0.02);
    addMesh(arm, new THREE.SphereGeometry(0.14, 12, 10), mats.queenVelvet, 0, 0, 0);
    addMesh(arm, new THREE.CylinderGeometry(0.068, 0.056, 0.42, 10), mats.queenVelvet, side * 0.03, -0.21, 0.03);
    const forearm = new THREE.Group();
    forearm.position.set(side * 0.04, -0.42, 0.05);
    addMesh(forearm, new THREE.TorusGeometry(0.066, 0.024, 6, 12), mats.princessGownTrim, 0, 0, 0, Math.PI / 2, 0, 0);
    addMesh(forearm, new THREE.CylinderGeometry(0.052, 0.042, 0.38, 10), mats.skin, 0, -0.18, 0.04);
    addMesh(forearm, new THREE.SphereGeometry(0.058, 10, 8), mats.skin, 0, -0.39, 0.06);
    arm.add(forearm);
    spine.add(arm);
    return { arm, forearm };
  };
  const left = buildArm(-1);
  const right = buildArm(1);

  // Neck & Expressive Blinking Head + Multi-Layer Hair + Crown
  const neck = new THREE.Group();
  neck.position.set(0, 0.66, 0);
  spine.add(neck);
  addMesh(neck, new THREE.CylinderGeometry(0.08, 0.095, 0.24, 12), mats.skin, 0, 0.08, 0);

  const headHandle = buildExpressiveHead('queen', femaleHeadGeo, 0.28);
  const head = headHandle.headGroup;
  head.position.set(0, 0.34, 0);
  neck.add(head);

  addMesh(
    head,
    new THREE.SphereGeometry(0.312, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62),
    mats.queenHair,
    0,
    0.06,
    -0.06,
    -0.25,
    0,
    0
  );
  addMesh(head, new THREE.SphereGeometry(0.14, 12, 10), mats.queenHair, -0.14, 0.2, 0.17);
  addMesh(head, new THREE.SphereGeometry(0.14, 12, 10), mats.queenHair, 0.14, 0.2, 0.17);

  // Secondary flowing hair strands sized so they never stab cape or shoulders
  const hairBack = new THREE.Group();
  hairBack.position.set(0, -0.02, -0.2);
  const qHairBackMesh = addMesh(
    hairBack,
    new THREE.ConeGeometry(0.38, 1.24, 18),
    mats.queenHair,
    0,
    -0.48,
    -0.1,
    0.24,
    0,
    0
  );
  qHairBackMesh.scale.set(1.08, 1.0, 0.58);
  head.add(hairBack);

  const hairLeft = new THREE.Group();
  hairLeft.position.set(-0.24, -0.04, 0.06);
  addMesh(hairLeft, new THREE.ConeGeometry(0.1, 0.5, 10), mats.queenHair, 0, -0.22, 0.02, 0.04, 0, 0.14);
  head.add(hairLeft);

  const hairRight = new THREE.Group();
  hairRight.position.set(0.24, -0.04, 0.06);
  addMesh(hairRight, new THREE.ConeGeometry(0.1, 0.5, 10), mats.queenHair, 0, -0.22, 0.02, 0.04, 0, -0.14);
  head.add(hairRight);

  // Ornate Rose-Gold & Ruby/Sapphire Royal Crown
  addMesh(head, new THREE.TorusGeometry(0.21, 0.04, 8, 22), mats.roseGold, 0, 0.3, 0.02, Math.PI / 2 - 0.12, 0, 0);
  for (let cp = 0; cp < 7; cp++) {
    const ca = -Math.PI * 0.45 + (cp / 6) * Math.PI * 0.9;
    const ch = cp === 3 ? 0.32 : cp === 2 || cp === 4 ? 0.24 : 0.18;
    const sx = Math.sin(ca) * 0.2;
    const sz = Math.cos(ca) * 0.2 + 0.02;
    addMesh(head, new THREE.ConeGeometry(0.045, ch, 6), mats.roseGold, sx, 0.32 + ch * 0.5, sz);
    if (cp % 2 === 1) {
      addMesh(
        head,
        new THREE.OctahedronGeometry(0.036, 0),
        cp === 3 ? mats.jewelRuby : mats.jewelSapphire,
        sx,
        0.34 + ch,
        sz
      );
    }
  }

  // Soft pulsing golden Rose-Blessing magic halo ring
  const blessHaloGeo = new THREE.TorusGeometry(1.4, 0.045, 10, 42);
  const blessHaloMat = new THREE.MeshBasicMaterial({
    color: 0xffcce0,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const blessHalo = new THREE.Mesh(blessHaloGeo, blessHaloMat);
  blessHalo.rotation.x = Math.PI / 2;
  blessHalo.position.set(0, 1.4, 0);
  queenGroup.add(blessHalo);

  const queenLabel = createNameplateSprite('👑 wxy女王', 'rgba(107, 18, 43, 0.85)');
  queenLabel.position.set(0, 4.18, 0);
  queenGroup.add(queenLabel);
  nameplates.push(queenLabel);

  const rig = new CharacterRig(
    queenGroup,
    proceduralGroup,
    {
      hips,
      spine,
      neck,
      head,
      leftArm: left.arm,
      leftForearm: left.forearm,
      rightArm: right.arm,
      rightForearm: right.forearm,
      hairBack,
      hairLeft,
      hairRight,
      cape,
      skirt,
    },
    headHandle,
    0.4
  );
  rig.nameplate = queenLabel;

  let magicSpinTimer = 0;
  let autoStrollEnabled = false;
  const autoWaypoints = autoStrollPath.getPoints(36);
  let waypointIdx = 0;
  let pauseTimer = 0;
  let manualCooldown = 0;
  const autoMoveDir = new THREE.Vector3();
  const glanceTarget = new THREE.Vector3();

  // Register Queen dynamic collider initially
  collision.setDynamicActor('queen', queenGroup.position.x, queenGroup.position.z, 0.95);

  return {
    group: queenGroup,
    rig,
    nameplate: queenLabel,

    triggerBless() {
      magicSpinTimer = 1.45;
      rig.setState('bless');
    },

    setAutoStroll(enabled: boolean) {
      autoStrollEnabled = enabled;
      pauseTimer = 0;
      manualCooldown = 0;
      if (enabled) {
        // Start from nearest waypoint ahead
        let bestIdx = 0;
        let bestD = Infinity;
        for (let i = 0; i < autoWaypoints.length; i++) {
          const d = Math.hypot(
            autoWaypoints[i].x - queenGroup.position.x,
            autoWaypoints[i].z - queenGroup.position.z
          );
          if (d < bestD) {
            bestD = d;
            bestIdx = i;
          }
        }
        waypointIdx = (bestIdx + 1) % autoWaypoints.length;
      }
    },

    isAutoStroll() {
      return autoStrollEnabled;
    },

    update(dt: number, elapsed: number, moveVec: THREE.Vector3, mode: ControlMode) {
      const manualInput = mode === 'play' && moveVec.lengthSq() > 0.001;
      let isMoving = false;
      let activeSpeed = 0;
      const activeDir = autoMoveDir;

      if (manualInput) {
        manualCooldown = 2.8;
        pauseTimer = 0;
        activeDir.copy(moveVec).normalize();
        activeSpeed = 4.8;
        isMoving = true;
      } else if (mode === 'play' && autoStrollEnabled) {
        if (manualCooldown > 0) {
          manualCooldown = Math.max(0, manualCooldown - dt);
        } else if (pauseTimer > 0) {
          pauseTimer = Math.max(0, pauseTimer - dt);
        } else {
          const wp = autoWaypoints[waypointIdx];
          const dx = wp.x - queenGroup.position.x;
          const dz = wp.z - queenGroup.position.z;
          const dist = Math.hypot(dx, dz);
          if (dist < 0.8) {
            waypointIdx = (waypointIdx + 1) % autoWaypoints.length;
            if (waypointIdx % 6 === 0) {
              pauseTimer = 3.2 + (waypointIdx % 3) * 0.5;
            }
          } else {
            activeDir.set(dx / dist, 0, dz / dist);
            activeSpeed = 2.6;
            isMoving = true;
          }
        }
      } else if (mode === 'free' && magicSpinTimer <= 0) {
        queenGroup.rotation.y = Math.PI * 0.42 + Math.sin(elapsed * 0.55) * 0.06;
      }

      if (mode === 'play') {
        let nx = queenGroup.position.x;
        let nz = queenGroup.position.z;
        if (isMoving) {
          nx += activeDir.x * activeSpeed * dt;
          nz += activeDir.z * activeSpeed * dt;
          const targetYaw = Math.atan2(activeDir.x, activeDir.z);
          let diff = targetYaw - queenGroup.rotation.y;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          queenGroup.rotation.y += diff * Math.min(1, dt * 6.5);
        }
        const resolved = collision.resolveMovement(nx, nz, 0.95, 'queen');
        queenGroup.position.x = resolved.x;
        queenGroup.position.z = resolved.z;

        // If blocked while auto-strolling, advance to next waypoint cleanly
        if (isMoving && !manualInput && resolved.collided) {
          const moved = Math.hypot(
            resolved.x - (nx - activeDir.x * activeSpeed * dt),
            resolved.z - (nz - activeDir.z * activeSpeed * dt)
          );
          if (moved < activeSpeed * dt * 0.35) {
            waypointIdx = (waypointIdx + 1) % autoWaypoints.length;
          }
        }
      }

      collision.setDynamicActor('queen', queenGroup.position.x, queenGroup.position.z, 0.95);

      const baseHeight = collision.getGroundHeight(queenGroup.position.x, queenGroup.position.z);
      const walkBob = isMoving ? Math.abs(Math.sin(elapsed * 4.8)) * 0.06 : 0;
      queenGroup.position.y = baseHeight + walkBob;

      if (magicSpinTimer > 0) {
        magicSpinTimer = Math.max(0, magicSpinTimer - dt);
        queenGroup.rotation.y += dt * 4.2;
        const p = 1 - magicSpinTimer / 1.45;
        blessHalo.scale.setScalar(0.6 + p * 1.9);
        blessHalo.position.y = 0.6 + p * 2.1;
        blessHaloMat.opacity = Math.sin(p * Math.PI) * 0.85;
        if (magicSpinTimer <= 0) {
          blessHaloMat.opacity = 0;
        }
      }

      // Drive articulated joint pose (Bless > Walk > Serene Idle) with zero self-clipping
      if (magicSpinTimer > 0) {
        rig.setState('bless');
        left.arm.rotation.set(-1.35, 0, -0.78);
        left.forearm.rotation.set(-0.45, 0, 0);
        right.arm.rotation.set(-1.35, 0, 0.78);
        right.forearm.rotation.set(-0.45, 0, 0);
        cape.rotation.x = 0.5;
        hairBack.rotation.x = 0.25;
      } else if (isMoving) {
        rig.setState('walk');
        const swing = Math.sin(elapsed * 4.8);
        left.arm.rotation.set(swing * 0.28 - 0.14, 0, -0.22);
        left.forearm.rotation.set(-0.28 - Math.max(0, swing) * 0.16, 0, 0);
        right.arm.rotation.set(-swing * 0.28 - 0.14, 0, 0.22);
        right.forearm.rotation.set(-0.28 - Math.max(0, -swing) * 0.16, 0, 0);
        spine.rotation.x = 0.04;
        skirt.rotation.z = Math.cos(elapsed * 4.8) * 0.02;
        cape.rotation.x = 0.36 + Math.sin(elapsed * 4.6) * 0.06;
        hairBack.rotation.x = 0.14 + Math.sin(elapsed * 4.8) * 0.05;
        hairLeft.rotation.z = 0.04 + Math.sin(elapsed * 4.2) * 0.02;
        hairRight.rotation.z = -0.04 - Math.sin(elapsed * 4.2) * 0.02;
      } else {
        rig.setState('idle');
        const breathe = Math.sin(elapsed * 1.4);
        left.arm.rotation.set(-0.48, 0.22, -0.22);
        left.forearm.rotation.set(-0.52, 0.28, 0);
        right.arm.rotation.set(-0.48, -0.22, 0.22);
        right.forearm.rotation.set(-0.52, -0.28, 0);
        spine.rotation.x = breathe * 0.018;
        skirt.rotation.z = 0;
        cape.rotation.x = 0.24 + Math.sin(elapsed * 1.3) * 0.03;
        hairBack.rotation.x = 0.05 + Math.sin(elapsed * 1.2) * 0.02;
        hairLeft.rotation.z = Math.sin(elapsed * 1.2) * 0.015;
        hairRight.rotation.z = -Math.sin(elapsed * 1.2) * 0.015;
      }

      if (pauseTimer > 0) {
        const glanceX = queenGroup.position.x + Math.sin(elapsed * 0.9) * 3.0;
        const glanceZ = queenGroup.position.z + Math.cos(queenGroup.rotation.y) * 4.0;
        glanceTarget.set(glanceX, queenGroup.position.y + 2.5, glanceZ);
        rig.updateLookAt(dt, glanceTarget);
      } else {
        rig.updateLookAt(dt, null);
      }
      rig.updateBlinkAndExternal(dt, elapsed);
    },

    dispose() {
      rig.dispose();
      blessHaloGeo.dispose();
      blessHaloMat.dispose();
    },
  };
}
