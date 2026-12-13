import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import { addMesh } from '../scene/GeometryFactories';
import type { ExpressionType, SceneZone, TownNpcRole } from '../types';
import { CharacterRig } from './CharacterRig';
import {
  buildExpressiveHead,
  createContactShadowDisc,
  createEmoteIconSprite,
  createNameplateSprite,
  createSpeechBubbleSprite,
  type EmoteIconHandle,
  type ExpressiveHeadHandle,
  type SpeechBubbleHandle,
} from './FaceAndHeadBuilder';

export interface TownNpcMeta {
  role: TownNpcRole;
  displayName: string;
  shortTitle: string;
  jobTitle: string;
  badgeColor: string;
  bubbleBorder: string;
}

export const TOWN_NPC_META: Record<TownNpcRole, TownNpcMeta> = {
  shopkeeper: {
    role: 'shopkeeper',
    displayName: '🛍 蜜糖店长·莉莉',
    shortTitle: '莉莉店长',
    jobTitle: '魔法服饰商店老板',
    badgeColor: 'rgba(186, 56, 122, 0.9)',
    bubbleBorder: 'rgba(255, 182, 222, 0.95)',
  },
  doctor: {
    role: 'doctor',
    displayName: '🩺 白羽医生',
    shortTitle: '白羽医生',
    jobTitle: '圣玫瑰医院主治医师',
    badgeColor: 'rgba(34, 124, 108, 0.9)',
    bubbleBorder: 'rgba(156, 234, 212, 0.95)',
  },
  teacher: {
    role: 'teacher',
    displayName: '🌻 暖阳园长老师',
    shortTitle: '暖阳老师',
    jobTitle: '向日葵幼儿园园长',
    badgeColor: 'rgba(196, 122, 24, 0.9)',
    bubbleBorder: 'rgba(255, 224, 134, 0.95)',
  },
  kid: {
    role: 'kid',
    displayName: '🎈 萌娃小团子',
    shortTitle: '小团子',
    jobTitle: '向日葵大班开心果',
    badgeColor: 'rgba(54, 136, 198, 0.9)',
    bubbleBorder: 'rgba(164, 218, 255, 0.95)',
  },
  baker: {
    role: 'baker',
    displayName: '🧁 阿布甜品师',
    shortTitle: '阿布师傅',
    jobTitle: '草莓甜品屋主厨',
    badgeColor: 'rgba(182, 82, 62, 0.9)',
    bubbleBorder: 'rgba(255, 206, 174, 0.95)',
  },
  mayor: {
    role: 'mayor',
    displayName: '🎩 胡子老镇长',
    shortTitle: '老镇长',
    jobTitle: '玫瑰谷德高望重镇长',
    badgeColor: 'rgba(56, 86, 118, 0.9)',
    bubbleBorder: 'rgba(220, 228, 248, 0.95)',
  },
};

export interface TownNpcInstance {
  role: TownNpcRole;
  meta: TownNpcMeta;
  group: THREE.Group;
  rig: CharacterRig;
  headHandle: ExpressiveHeadHandle;
  nameplate: THREE.Sprite;
  speechBubble: SpeechBubbleHandle;
  emote: EmoteIconHandle;
  loop: [number, number][];
  loopIdx: number;
  pauseTimer: number;
  walkTimer: number;
  exprTimer: number;
  speed: number;
  leftLeg: THREE.Group;
  rightLeg: THREE.Group;
  leftArm: THREE.Group;
  rightArm: THREE.Group;
  spine: THREE.Group;
  phase: number;
}

export interface TownNPCsHandle {
  npcs: Record<TownNpcRole, TownNpcInstance>;
  allNpcs: TownNpcInstance[];
  triggerExpression: (role: TownNpcRole, expr: ExpressionType, icon?: string, durationSec?: number) => void;
  showBubble: (role: TownNpcRole, text: string, durationSec?: number) => void;
  setDistanceLod: (nearTown: boolean, labelsAllowed: boolean) => void;
  update: (simDt: number, simElapsed: number, activePos: THREE.Vector3, activeZone: SceneZone) => void;
  dispose: () => void;
}

function lerpAngle(curr: number, target: number, alpha: number): number {
  let diff = target - curr;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return curr + diff * alpha;
}

export function createTownNPCs(
  extGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  femaleHeadGeo: THREE.SphereGeometry,
  maleHeadGeo: THREE.SphereGeometry,
  nameplates: THREE.Sprite[],
  extCollision: CollisionWorld
): TownNPCsHandle {
  const buildNpc = (opts: {
    role: TownNpcRole;
    isFemale: boolean;
    coatMat: THREE.Material;
    skirtOrPantsMat: THREE.Material;
    hairMat: THREE.Material;
    scale: number;
    hatKind: 'beret' | 'nurse_cap' | 'sunflower' | 'bear_cap' | 'chef' | 'tophat';
    loop: [number, number][];
    speed: number;
  }): TownNpcInstance => {
    const meta = TOWN_NPC_META[opts.role];
    const group = new THREE.Group();
    const proc = new THREE.Group();
    proc.scale.setScalar(opts.scale);
    group.add(proc);

    const hips = new THREE.Group();
    proc.add(hips);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.15, 0.96, 0);
    addMesh(leftLeg, new THREE.CylinderGeometry(0.11, 0.095, 0.92, 10), opts.skirtOrPantsMat, 0, -0.46, 0);
    hips.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.15, 0.96, 0);
    addMesh(rightLeg, new THREE.CylinderGeometry(0.11, 0.095, 0.92, 10), opts.skirtOrPantsMat, 0, -0.46, 0);
    hips.add(rightLeg);

    if (opts.isFemale) {
      addMesh(hips, new THREE.ConeGeometry(0.68, 1.15, 16), opts.skirtOrPantsMat, 0, 0.62, 0);
    }

    const spine = new THREE.Group();
    spine.position.set(0, 1.0, 0);
    hips.add(spine);
    addMesh(spine, new THREE.CylinderGeometry(0.28, 0.26, 1.02, 12), opts.coatMat, 0, 0.5, 0);

    const leftArm = new THREE.Group();
    leftArm.position.set(-0.33, 0.9, 0);
    addMesh(leftArm, new THREE.CylinderGeometry(0.065, 0.055, 0.62, 8), opts.coatMat, 0, -0.28, 0);
    addMesh(leftArm, new THREE.SphereGeometry(0.06, 8, 8), mats.skin, 0, -0.6, 0);
    spine.add(leftArm);

    const rightArm = new THREE.Group();
    rightArm.position.set(0.33, 0.9, 0);
    addMesh(rightArm, new THREE.CylinderGeometry(0.065, 0.055, 0.62, 8), opts.coatMat, 0, -0.28, 0);
    addMesh(rightArm, new THREE.SphereGeometry(0.06, 8, 8), mats.skin, 0, -0.6, 0);
    spine.add(rightArm);

    const neck = new THREE.Group();
    neck.position.set(0, 1.04, 0);
    spine.add(neck);
    addMesh(neck, new THREE.CylinderGeometry(0.075, 0.09, 0.2, 10), mats.skin, 0, 0.08, 0);

    const headHandle = buildExpressiveHead(
      opts.role,
      opts.isFemale ? femaleHeadGeo : maleHeadGeo,
      0.28
    );
    const head = headHandle.headGroup;
    head.position.set(0, 0.3, 0);
    neck.add(head);

    addMesh(
      head,
      new THREE.SphereGeometry(0.3, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.6),
      opts.hairMat,
      0,
      0.06,
      -0.04,
      -0.18,
      0,
      0
    );

    if (opts.hatKind === 'beret') {
      addMesh(head, new THREE.CylinderGeometry(0.34, 0.3, 0.14, 16), mats.shopAwningPink, 0.05, 0.28, 0, 0, 0, -0.2);
    } else if (opts.hatKind === 'nurse_cap') {
      addMesh(head, new THREE.BoxGeometry(0.38, 0.16, 0.2), mats.clinicWhite, 0, 0.32, 0.06);
      addMesh(head, new THREE.BoxGeometry(0.08, 0.12, 0.22), mats.clinicCrossRed, 0, 0.32, 0.07);
      addMesh(head, new THREE.BoxGeometry(0.14, 0.06, 0.22), mats.clinicCrossRed, 0, 0.32, 0.07);
    } else if (opts.hatKind === 'sunflower') {
      addMesh(head, new THREE.CylinderGeometry(0.16, 0.16, 0.06, 12), mats.kinderYellow, 0.2, 0.24, 0.14, 0.4, 0, -0.4);
    } else if (opts.hatKind === 'bear_cap') {
      addMesh(head, new THREE.SphereGeometry(0.11, 10, 8), mats.kinderBlue, -0.22, 0.28, 0);
      addMesh(head, new THREE.SphereGeometry(0.11, 10, 8), mats.kinderBlue, 0.22, 0.28, 0);
    } else if (opts.hatKind === 'chef') {
      addMesh(head, new THREE.CylinderGeometry(0.28, 0.24, 0.32, 14), mats.eggCream, 0, 0.38, 0);
      addMesh(head, new THREE.SphereGeometry(0.32, 12, 10), mats.eggCream, 0, 0.56, 0);
    } else if (opts.hatKind === 'tophat') {
      addMesh(head, new THREE.CylinderGeometry(0.42, 0.42, 0.06, 16), mats.woodDark, 0, 0.24, 0);
      addMesh(head, new THREE.CylinderGeometry(0.26, 0.28, 0.42, 16), mats.woodDark, 0, 0.46, 0);
      addMesh(head, new THREE.CylinderGeometry(0.27, 0.27, 0.08, 16), mats.imperialGold, 0, 0.3, 0);
    }

    const nameY = 3.35 * opts.scale;
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, nameY, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, nameY + 1.15, 0);
    group.add(speechBubble.sprite);

    const emote = createEmoteIconSprite(nameY + 0.45);
    group.add(emote.sprite);

    const rig = new CharacterRig(
      group,
      proc,
      { hips, spine, neck, head, leftArm, rightArm, leftUpperLeg: leftLeg, rightUpperLeg: rightLeg },
      headHandle,
      Math.random() * 2.0
    );
    rig.nameplate = nameplate;

    const sx = opts.loop[0][0];
    const sz = opts.loop[0][1];
    group.position.set(sx, extCollision.getGroundHeight(sx, sz), sz);
    group.add(createContactShadowDisc(mats.contactShadow, 0.48));
    extGroup.add(group);
    extCollision.setDynamicActor(opts.role, sx, sz, 0.65);

    return {
      role: opts.role,
      meta,
      group,
      rig,
      headHandle,
      nameplate,
      speechBubble,
      emote,
      loop: opts.loop,
      loopIdx: 1,
      pauseTimer: Math.random() * 2.5,
      walkTimer: 6 + Math.random() * 4,
      exprTimer: 0,
      speed: opts.speed,
      leftLeg,
      rightLeg,
      leftArm,
      rightArm,
      spine,
      phase: Math.random() * Math.PI * 2,
    };
  };

  const npcs: Record<TownNpcRole, TownNpcInstance> = {
    shopkeeper: buildNpc({
      role: 'shopkeeper',
      isFemale: true,
      coatMat: mats.shopAwningPink,
      skirtOrPantsMat: mats.kuromiPink,
      hairMat: mats.dandanHair,
      scale: 1.0,
      hatKind: 'beret',
      loop: [
        [31.0, -52.2],
        [32.8, -55.0],
        [30.5, -57.2],
        [30.5, -52.0],
      ],
      speed: 2.1,
    }),
    doctor: buildNpc({
      role: 'doctor',
      isFemale: false,
      coatMat: mats.clinicWhite,
      skirtOrPantsMat: mats.clinicMint,
      hairMat: mats.queenHair,
      scale: 1.04,
      hatKind: 'nurse_cap',
      loop: [
        [44.8, -52.0],
        [43.6, -55.2],
        [45.8, -57.2],
        [45.0, -51.8],
      ],
      speed: 2.0,
    }),
    teacher: buildNpc({
      role: 'teacher',
      isFemale: true,
      coatMat: mats.kinderYellow,
      skirtOrPantsMat: mats.kinderBlue,
      hairMat: mats.dandanHair,
      scale: 1.0,
      hatKind: 'sunflower',
      loop: [
        [31.2, -60.4],
        [29.6, -62.5],
        [32.6, -61.8],
        [33.8, -59.8],
      ],
      speed: 1.9,
    }),
    kid: buildNpc({
      role: 'kid',
      isFemale: false,
      coatMat: mats.kinderYellow,
      skirtOrPantsMat: mats.kinderBlue,
      hairMat: mats.wenxingHair,
      scale: 0.72,
      hatKind: 'bear_cap',
      loop: [
        [33.6, -63.8],
        [35.2, -62.4],
        [34.2, -60.6],
        [32.8, -62.2],
      ],
      speed: 2.6,
    }),
    baker: buildNpc({
      role: 'baker',
      isFemale: false,
      coatMat: mats.eggCream,
      skirtOrPantsMat: mats.bakeryPeach,
      hairMat: mats.dandanHair,
      scale: 1.02,
      hatKind: 'chef',
      loop: [
        [44.2, -63.8],
        [42.8, -61.2],
        [45.2, -61.2],
        [45.2, -64.2],
      ],
      speed: 2.0,
    }),
    mayor: buildNpc({
      role: 'mayor',
      isFemale: false,
      coatMat: mats.wenxingCoat,
      skirtOrPantsMat: mats.woodDark,
      hairMat: mats.jewelPearl,
      scale: 1.04,
      hatKind: 'tophat',
      loop: [
        [38.0, -63.6],
        [41.8, -61.0],
        [41.8, -54.6],
        [34.2, -54.6],
        [34.2, -61.0],
      ],
      speed: 1.7,
    }),
  };

  const allNpcs = Object.values(npcs);
  let nearTownLod = true;
  let lodFrameCounter = 0;

  const triggerExpression = (
    role: TownNpcRole,
    expr: ExpressionType,
    icon?: string,
    durationSec = 4.2
  ) => {
    const npc = npcs[role];
    npc.headHandle.setExpression(expr);
    npc.exprTimer = durationSec;
    if (icon) npc.emote.show(icon, Math.min(durationSec, 3.2));
  };

  return {
    npcs,
    allNpcs,
    triggerExpression,

    showBubble(role: TownNpcRole, text: string, durationSec = 4.2) {
      const npc = npcs[role];
      npc.speechBubble.show(text, npc.meta.bubbleBorder, durationSec);
    },

    setDistanceLod(nearTown: boolean, labelsAllowed: boolean) {
      nearTownLod = nearTown;
      const showTags = nearTown && labelsAllowed;
      for (const npc of allNpcs) {
        npc.nameplate.visible = showTags;
      }
    },

    update(simDt: number, simElapsed: number, activePos: THREE.Vector3, activeZone: SceneZone) {
      if (activeZone !== 'exterior') return;
      lodFrameCounter++;
      if (!nearTownLod && lodFrameCounter % 5 !== 0) return;
      const effDt = nearTownLod ? simDt : simDt * 5;

      for (const npc of allNpcs) {
        if (npc.exprTimer > 0) {
          npc.exprTimer -= effDt;
          if (npc.exprTimer <= 0) {
            npc.exprTimer = 0;
            npc.headHandle.setExpression('neutral');
          }
        }
        npc.speechBubble.update(effDt);
        npc.emote.update(effDt, simElapsed);
        npc.rig.updateBlinkAndExternal(effDt, simElapsed);

        const distActive = Math.hypot(
          activePos.x - npc.group.position.x,
          activePos.z - npc.group.position.z
        );

        const baseY = extCollision.getGroundHeight(npc.group.position.x, npc.group.position.z);

        if (distActive < 4.2) {
          // Turn warmly & wave to approaching visitor
          const yaw = Math.atan2(activePos.x - npc.group.position.x, activePos.z - npc.group.position.z);
          npc.group.rotation.y = lerpAngle(npc.group.rotation.y, yaw, Math.min(1, effDt * 5.0));
          npc.group.position.y = baseY;
          npc.leftLeg.rotation.x *= 0.85;
          npc.rightLeg.rotation.x *= 0.85;
          npc.leftArm.rotation.set(-0.2, 0, -0.15);
          npc.rightArm.rotation.set(-0.5, 0, 1.85 + Math.sin(simElapsed * 3.0) * 0.25);
          npc.rig.updateLookAt(effDt, activePos);
          extCollision.setDynamicActor(npc.role, npc.group.position.x, npc.group.position.z, 0.65);
          continue;
        }

        if (npc.pauseTimer > 0) {
          npc.pauseTimer -= effDt;
          if (npc.pauseTimer <= 0) npc.walkTimer = 6.5 + Math.random() * 4;
          npc.group.position.y = baseY + Math.sin(simElapsed * 1.6 + npc.phase) * 0.015;
          npc.leftLeg.rotation.x *= 0.85;
          npc.rightLeg.rotation.x *= 0.85;
          npc.leftArm.rotation.set(-0.18, 0, -0.12);
          npc.rightArm.rotation.set(-0.18, 0, 0.12);
          npc.rig.updateLookAt(effDt, null);
          extCollision.setDynamicActor(npc.role, npc.group.position.x, npc.group.position.z, 0.65);
          continue;
        }

        npc.walkTimer -= effDt;
        if (npc.walkTimer <= 0) {
          npc.pauseTimer = 3.0 + Math.random() * 2.5;
          continue;
        }

        const wp = npc.loop[npc.loopIdx % npc.loop.length];
        const dx = wp[0] - npc.group.position.x;
        const dz = wp[1] - npc.group.position.z;
        const dist = Math.hypot(dx, dz);
        if (dist < 0.6) {
          npc.loopIdx = (npc.loopIdx + 1) % npc.loop.length;
          if (Math.random() < 0.35) npc.pauseTimer = 2.4;
          continue;
        }

        const nx = dx / dist;
        const nz = dz / dist;
        const moved = extCollision.resolveMovement(
          npc.group.position.x + nx * npc.speed * effDt,
          npc.group.position.z + nz * npc.speed * effDt,
          0.65,
          npc.role
        );
        npc.group.position.x = moved.x;
        npc.group.position.z = moved.z;
        npc.group.position.y =
          extCollision.getGroundHeight(moved.x, moved.z) +
          Math.abs(Math.sin(simElapsed * 4.4 + npc.phase)) * 0.045;
        if (moved.collided) {
          npc.loopIdx = (npc.loopIdx + 1) % npc.loop.length;
        }

        const yaw = Math.atan2(nx, nz);
        npc.group.rotation.y = lerpAngle(npc.group.rotation.y, yaw, Math.min(1, effDt * 4.5));
        const swing = Math.sin(simElapsed * 4.4 + npc.phase);
        npc.leftLeg.rotation.x = swing * 0.36;
        npc.rightLeg.rotation.x = -swing * 0.36;
        npc.leftArm.rotation.set(-swing * 0.3, 0, -0.12);
        npc.rightArm.rotation.set(swing * 0.3, 0, 0.12);
        npc.rig.updateLookAt(effDt, null);
        extCollision.setDynamicActor(npc.role, npc.group.position.x, npc.group.position.z, 0.65);
      }
    },

    dispose() {
      for (const npc of allNpcs) {
        npc.speechBubble.hide();
        npc.rig.dispose();
      }
    },
  };
}
