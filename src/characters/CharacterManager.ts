import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import type { StrollPathsBundle } from '../scene/StrollPaths';
import { addMesh } from '../scene/GeometryFactories';
import type { CharacterRole, ControlMode, PlayableRole, RoomId, SceneZone } from '../types';
import { getRoomAtPosition, ROOM_SPAWNS } from '../scene/CastleInterior';
import { CharacterRig, type RigJoints } from './CharacterRig';
import {
  buildExpressiveHead,
  createNameplateSprite,
  createSpeechBubbleSprite,
  type SpeechBubbleHandle,
} from './FaceAndHeadBuilder';

export interface RoleMetadata {
  role: PlayableRole;
  displayName: string;
  shortTitle: string;
  emoji: string;
  badgeColor: string;
  bubbleBorder: string;
  partner?: PlayableRole;
  homeRoom: RoomId;
  radius: number;
}

export const ROLE_META: Record<PlayableRole, RoleMetadata> = {
  queen: {
    role: 'queen',
    displayName: '👑 wxy女王',
    shortTitle: 'wxy女王',
    emoji: '👑',
    badgeColor: 'rgba(107, 18, 43, 0.88)',
    bubbleBorder: 'rgba(255, 192, 212, 0.94)',
    partner: 'shangze',
    homeRoom: 'suite_queen',
    radius: 0.92,
  },
  shangze: {
    role: 'shangze',
    displayName: '🦁 黄尚泽王子',
    shortTitle: '黄尚泽王子',
    emoji: '🦁',
    badgeColor: 'rgba(34, 48, 86, 0.88)',
    bubbleBorder: 'rgba(255, 218, 152, 0.94)',
    partner: 'queen',
    homeRoom: 'suite_queen',
    radius: 0.78,
  },
  dandan: {
    role: 'dandan',
    displayName: '🌸 蛋蛋公主',
    shortTitle: '蛋蛋公主',
    emoji: '🌸',
    badgeColor: 'rgba(186, 78, 122, 0.88)',
    bubbleBorder: 'rgba(255, 182, 214, 0.94)',
    partner: 'wenxing',
    homeRoom: 'suite_dandan',
    radius: 0.85,
  },
  wenxing: {
    role: 'wenxing',
    displayName: '⚔ 潘文鑫王子',
    shortTitle: '潘文鑫王子',
    emoji: '⚔',
    badgeColor: 'rgba(38, 56, 107, 0.88)',
    bubbleBorder: 'rgba(164, 196, 255, 0.94)',
    partner: 'dandan',
    homeRoom: 'suite_dandan',
    radius: 0.76,
  },
  shanshan: {
    role: 'shanshan',
    displayName: '💎 珊珊公主',
    shortTitle: '珊珊公主',
    emoji: '💎',
    badgeColor: 'rgba(102, 72, 168, 0.88)',
    bubbleBorder: 'rgba(218, 192, 255, 0.94)',
    partner: 'jin',
    homeRoom: 'suite_shanshan',
    radius: 0.85,
  },
  jin: {
    role: 'jin',
    displayName: '🌟 金王子',
    shortTitle: '金王子',
    emoji: '🌟',
    badgeColor: 'rgba(146, 104, 28, 0.88)',
    bubbleBorder: 'rgba(255, 224, 140, 0.94)',
    partner: 'shanshan',
    homeRoom: 'suite_shanshan',
    radius: 0.76,
  },
  gardener: {
    role: 'gardener',
    displayName: '🌷 玫瑰花匠爷爷',
    shortTitle: '花匠爷爷',
    emoji: '🌷',
    badgeColor: 'rgba(46, 105, 58, 0.88)',
    bubbleBorder: 'rgba(176, 238, 186, 0.94)',
    homeRoom: 'garden',
    radius: 0.62,
  },
  messenger: {
    role: 'messenger',
    displayName: '🕊 宫廷小信使',
    shortTitle: '宫廷小信使',
    emoji: '🕊',
    badgeColor: 'rgba(148, 84, 140, 0.88)',
    bubbleBorder: 'rgba(255, 202, 240, 0.94)',
    homeRoom: 'garden',
    radius: 0.6,
  },
};

export interface ActorInstance {
  role: PlayableRole;
  meta: RoleMetadata;
  group: THREE.Group;
  rig: CharacterRig;
  nameplate: THREE.Sprite;
  speechBubble: SpeechBubbleHandle;
  zone: SceneZone;
  walkSpeed: number;
  exteriorLoop: [number, number][];
  interiorLoop: [number, number][];
  extIdx: number;
  intIdx: number;
  pauseTimer: number;
  walkSegmentTimer: number;
  chatTargetRole: PlayableRole | null;
  chatTimer: number;
  animPhase: number;
  poseState: {
    spinePitch: number;
    leftArmX: number;
    rightArmX: number;
    leftArmZ: number;
    rightArmZ: number;
  };
  customJoints: {
    leftLeg?: THREE.Group;
    rightLeg?: THREE.Group;
  };
}

export interface CharacterManagerHandle {
  actors: Record<PlayableRole, ActorInstance>;
  allActors: ActorInstance[];
  royalRigs: Record<CharacterRole, CharacterRig>;
  getActiveRole: () => PlayableRole;
  getActiveActor: () => ActorInstance;
  setActiveRole: (role: PlayableRole) => ActorInstance;
  setAutoStroll: (enabled: boolean) => void;
  isAutoStroll: () => boolean;
  triggerBless: (role?: PlayableRole) => void;
  moveActorTo: (
    role: PlayableRole,
    zone: SceneZone,
    x: number,
    z: number,
    yaw?: number,
    bringPartner?: boolean
  ) => void;
  gatherAllToZone: (zone: SceneZone) => void;
  setChatPair: (a: PlayableRole, b: PlayableRole, durationSec: number) => void;
  showBubble: (role: PlayableRole, text: string, durationSec?: number) => void;
  update: (
    simDt: number,
    simElapsed: number,
    moveVec: THREE.Vector3,
    mode: ControlMode,
    animateDance: boolean,
    activeZone: SceneZone
  ) => void;
  getActorRoom: (role: PlayableRole) => RoomId;
  dispose: () => void;
}

function lerpAngle(curr: number, target: number, alpha: number): number {
  let diff = target - curr;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  return curr + diff * alpha;
}

export function createCharacterManager(
  extActorsGroup: THREE.Group,
  intActorsGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  femaleHeadGeo: THREE.SphereGeometry,
  maleHeadGeo: THREE.SphereGeometry,
  sharedRoseGeo: THREE.BufferGeometry,
  nameplates: THREE.Sprite[],
  extCollision: CollisionWorld,
  intCollision: CollisionWorld,
  strollPaths: StrollPathsBundle
): CharacterManagerHandle {
  const buildFemaleRoyal = (opts: {
    role: CharacterRole;
    gownMat: THREE.Material;
    trimMat: THREE.Material;
    hairMat: THREE.Material;
    capeMat?: THREE.Material;
    skirtScale: number;
    crownKind: 'queen' | 'princess' | 'star';
    nameY: number;
    seed: number;
  }) => {
    const group = new THREE.Group();
    const proc = new THREE.Group();
    group.add(proc);
    const hips = new THREE.Group();
    proc.add(hips);

    const s = opts.skirtScale;
    const pts = [
      new THREE.Vector2(1.06 * s, 0.0),
      new THREE.Vector2(0.94 * s, 0.45 * s),
      new THREE.Vector2(0.73 * s, 1.02 * s),
      new THREE.Vector2(0.47 * s, 1.56 * s),
      new THREE.Vector2(0.24 * s, 1.94 * s),
      new THREE.Vector2(0.28 * s, 2.4 * s),
      new THREE.Vector2(0.17 * s, 2.52 * s),
    ];
    const skirt = new THREE.Group();
    hips.add(skirt);
    addMesh(skirt, new THREE.LatheGeometry(pts, 28), opts.gownMat, 0, 0, 0);
    addMesh(skirt, new THREE.TorusGeometry(1.04 * s, 0.045, 8, 28), mats.gold, 0, 0.06, 0, Math.PI / 2, 0, 0);
    addMesh(skirt, new THREE.TorusGeometry(0.7 * s, 0.036, 8, 24), opts.trimMat, 0, 1.02 * s, 0, Math.PI / 2, 0, 0);

    const spine = new THREE.Group();
    spine.position.set(0, 1.94 * s, 0);
    hips.add(spine);
    addMesh(spine, new THREE.TorusGeometry(0.25 * s, 0.038, 8, 20), mats.gold, 0, 0.02, 0, Math.PI / 2, 0, 0);
    addMesh(
      spine,
      new THREE.OctahedronGeometry(0.058, 0),
      opts.crownKind === 'star' ? mats.jewelSapphire : mats.jewelRuby,
      0,
      0.52 * s,
      0.2 * s
    );

    let cape: THREE.Group | undefined;
    if (opts.capeMat) {
      cape = new THREE.Group();
      cape.position.set(0, 0.54 * s, -0.19);
      const capeGeo = new THREE.ConeGeometry(1.24 * s, 2.32 * s, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9);
      addMesh(cape, capeGeo, opts.capeMat, 0, -1.16 * s, -0.05);
      spine.add(cape);
    }

    const buildArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.3, 0.48 * s, 0.02);
      addMesh(arm, new THREE.SphereGeometry(0.145, 10, 8), opts.trimMat, 0, 0, 0);
      addMesh(arm, new THREE.CylinderGeometry(0.06, 0.05, 0.4, 8), opts.gownMat, side * 0.02, -0.2, 0.02);
      const forearm = new THREE.Group();
      forearm.position.set(side * 0.03, -0.39, 0.04);
      addMesh(forearm, new THREE.CylinderGeometry(0.048, 0.04, 0.36, 8), mats.skin, 0, -0.18, 0.03);
      addMesh(forearm, new THREE.SphereGeometry(0.052, 8, 8), mats.skin, 0, -0.37, 0.05);
      arm.add(forearm);
      spine.add(arm);
      return { arm, forearm };
    };
    const left = buildArm(-1);
    const right = buildArm(1);

    const neck = new THREE.Group();
    neck.position.set(0, 0.6 * s, 0);
    spine.add(neck);
    addMesh(neck, new THREE.CylinderGeometry(0.075, 0.088, 0.21, 10), mats.skin, 0, 0.08, 0);

    const headHandle = buildExpressiveHead(opts.role, femaleHeadGeo, 0.28);
    const head = headHandle.headGroup;
    head.position.set(0, 0.32, 0);
    neck.add(head);

    addMesh(
      head,
      new THREE.SphereGeometry(0.304, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.62),
      opts.hairMat,
      0,
      0.06,
      -0.05,
      -0.23,
      0,
      0
    );
    addMesh(head, new THREE.SphereGeometry(0.135, 10, 8), opts.hairMat, -0.14, 0.19, 0.16);
    addMesh(head, new THREE.SphereGeometry(0.135, 10, 8), opts.hairMat, 0.14, 0.19, 0.16);

    const hairBack = new THREE.Group();
    hairBack.position.set(0, -0.02, -0.2);
    const hbMesh = addMesh(hairBack, new THREE.ConeGeometry(0.36, 1.15, 14), opts.hairMat, 0, -0.45, -0.08, 0.24, 0, 0);
    hbMesh.scale.set(1.06, 1, 0.58);
    head.add(hairBack);

    const hairLeft = new THREE.Group();
    hairLeft.position.set(-0.23, -0.03, 0.05);
    addMesh(hairLeft, new THREE.ConeGeometry(0.095, 0.46, 8), opts.hairMat, 0, -0.22, 0.02, 0.04, 0, 0.14);
    head.add(hairLeft);

    const hairRight = new THREE.Group();
    hairRight.position.set(0.23, -0.03, 0.05);
    addMesh(hairRight, new THREE.ConeGeometry(0.095, 0.46, 8), opts.hairMat, 0, -0.22, 0.02, 0.04, 0, -0.14);
    head.add(hairRight);

    // Crown / Tiara
    addMesh(
      head,
      new THREE.TorusGeometry(0.195, 0.034, 8, 20),
      opts.crownKind === 'star' ? mats.gold : mats.roseGold,
      0,
      0.28,
      0.03,
      Math.PI / 2 - 0.14,
      0,
      0
    );
    if (opts.crownKind === 'queen') {
      for (let cp = 0; cp < 5; cp++) {
        const ca = -Math.PI * 0.4 + (cp / 4) * Math.PI * 0.8;
        const ch = cp === 2 ? 0.3 : 0.2;
        addMesh(head, new THREE.ConeGeometry(0.042, ch, 6), mats.roseGold, Math.sin(ca) * 0.19, 0.3 + ch * 0.5, Math.cos(ca) * 0.19 + 0.02);
        if (cp % 2 === 0) {
          addMesh(head, new THREE.OctahedronGeometry(0.034, 0), cp === 2 ? mats.jewelRuby : mats.jewelSapphire, Math.sin(ca) * 0.19, 0.32 + ch, Math.cos(ca) * 0.19 + 0.02);
        }
      }
    } else {
      addMesh(head, new THREE.ConeGeometry(0.052, 0.18, 6), mats.gold, 0, 0.36, 0.17);
      addMesh(
        head,
        new THREE.OctahedronGeometry(0.038, 0),
        opts.crownKind === 'star' ? mats.jewelSapphire : mats.jewelPearl,
        0,
        0.46,
        0.17
      );
    }

    const meta = ROLE_META[opts.role];
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, opts.nameY, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, opts.nameY + 1.18, 0);
    group.add(speechBubble.sprite);

    const joints: RigJoints = {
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
    };
    const rig = new CharacterRig(group, proc, joints, headHandle, opts.seed);
    rig.nameplate = nameplate;

    return { group, rig, nameplate, speechBubble, leftLeg: undefined, rightLeg: undefined };
  };

  const buildPrinceRig = (opts: {
    role: CharacterRole;
    coatMat: THREE.Material;
    capeMat: THREE.Material;
    hairMat: THREE.Material;
    trimJewel: THREE.Material;
    hasCrown: boolean;
    scaleY: number;
    seed: number;
  }) => {
    const group = new THREE.Group();
    const proc = new THREE.Group();
    group.add(proc);
    const hips = new THREE.Group();
    proc.add(hips);
    proc.scale.set(opts.scaleY, opts.scaleY, opts.scaleY);

    const buildLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.18, 1.24, 0);
      addMesh(leg, new THREE.CylinderGeometry(0.13, 0.11, 0.72, 10), opts.coatMat, 0, -0.36, 0);
      addMesh(leg, new THREE.CylinderGeometry(0.125, 0.125, 0.52, 10), mats.woodDark, 0, -0.96, 0);
      hips.add(leg);
      return leg;
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const spine = new THREE.Group();
    spine.position.set(0, 1.24, 0);
    hips.add(spine);
    addMesh(spine, new THREE.CylinderGeometry(0.32, 0.28, 1.18, 14), opts.coatMat, 0, 0.58, 0);
    addMesh(spine, new THREE.TorusGeometry(0.28, 0.048, 8, 16), mats.gold, 0, 0.24, 0, Math.PI / 2, 0, 0);
    addMesh(spine, new THREE.SphereGeometry(0.135, 8, 8), mats.gold, -0.35, 1.1, 0);
    addMesh(spine, new THREE.SphereGeometry(0.135, 8, 8), mats.gold, 0.35, 1.1, 0);
    addMesh(spine, new THREE.BoxGeometry(0.08, 1.02, 0.56), mats.gold, 0, 0.62, 0.02, 0, 0, -0.54);
    addMesh(spine, new THREE.OctahedronGeometry(0.06, 0), opts.trimJewel, 0, 1.0, 0.31);

    const cape = new THREE.Group();
    cape.position.set(0, 1.08, -0.3);
    addMesh(cape, new THREE.PlaneGeometry(0.95, 1.72, 4, 4), opts.capeMat, 0, -0.82, -0.08, 0.22, 0, 0);
    spine.add(cape);

    const buildArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.36, 1.06, 0.02);
      addMesh(arm, new THREE.CylinderGeometry(0.075, 0.064, 0.45, 8), opts.coatMat, 0, -0.22, 0);
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.44, 0);
      addMesh(forearm, new THREE.CylinderGeometry(0.062, 0.052, 0.42, 8), opts.coatMat, 0, -0.2, 0);
      addMesh(forearm, new THREE.SphereGeometry(0.056, 8, 8), mats.skin, 0, -0.43, 0);
      arm.add(forearm);
      spine.add(arm);
      return { arm, forearm };
    };
    const left = buildArm(-1);
    const right = buildArm(1);

    const neck = new THREE.Group();
    neck.position.set(0, 1.2, 0);
    spine.add(neck);
    addMesh(neck, new THREE.CylinderGeometry(0.085, 0.098, 0.22, 10), mats.skin, 0, 0.08, 0);

    const headHandle = buildExpressiveHead(opts.role, maleHeadGeo, 0.28);
    const head = headHandle.headGroup;
    head.position.set(0, 0.36, 0);
    neck.add(head);

    addMesh(
      head,
      new THREE.SphereGeometry(0.295, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58),
      opts.hairMat,
      0,
      0.06,
      -0.04,
      -0.2,
      0,
      0
    );
    addMesh(head, new THREE.SphereGeometry(0.16, 10, 8), opts.hairMat, 0.1, 0.22, 0.16);

    if (opts.hasCrown) {
      addMesh(head, new THREE.TorusGeometry(0.19, 0.034, 8, 18), mats.gold, 0, 0.27, 0.02, Math.PI / 2 - 0.12, 0, 0);
      addMesh(head, new THREE.ConeGeometry(0.05, 0.18, 6), mats.gold, 0, 0.36, 0.17);
      addMesh(head, new THREE.OctahedronGeometry(0.036, 0), opts.trimJewel, 0, 0.45, 0.17);
    }

    const meta = ROLE_META[opts.role];
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, 4.02, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, 5.18, 0);
    group.add(speechBubble.sprite);

    const rig = new CharacterRig(
      group,
      proc,
      {
        hips,
        spine,
        neck,
        head,
        leftArm: left.arm,
        leftForearm: left.forearm,
        rightArm: right.arm,
        rightForearm: right.forearm,
        leftUpperLeg: leftLeg,
        rightUpperLeg: rightLeg,
        cape,
      },
      headHandle,
      opts.seed
    );
    rig.nameplate = nameplate;

    return { group, rig, nameplate, speechBubble, leftLeg, rightLeg };
  };

  const buildGardener = () => {
    const group = new THREE.Group();
    const proc = new THREE.Group();
    group.add(proc);
    const hips = new THREE.Group();
    proc.add(hips);

    const leftLeg = new THREE.Group();
    leftLeg.position.set(-0.14, 0.52, 0);
    addMesh(leftLeg, new THREE.CylinderGeometry(0.11, 0.1, 0.52, 8), mats.woodDark, 0, -0.26, 0);
    hips.add(leftLeg);

    const rightLeg = new THREE.Group();
    rightLeg.position.set(0.14, 0.52, 0);
    addMesh(rightLeg, new THREE.CylinderGeometry(0.11, 0.1, 0.52, 8), mats.woodDark, 0, -0.26, 0);
    hips.add(rightLeg);

    const spine = new THREE.Group();
    spine.position.set(0, 0.52, 0);
    hips.add(spine);
    addMesh(spine, new THREE.CylinderGeometry(0.28, 0.34, 1.05, 14), mats.gardenerCoat, 0, 0.52, 0);

    const armL = new THREE.Group();
    armL.position.set(-0.35, 0.92, 0);
    addMesh(armL, new THREE.CylinderGeometry(0.065, 0.055, 0.55, 8), mats.gardenerCoat, 0, -0.25, 0);
    addMesh(armL, new THREE.SphereGeometry(0.06, 8, 8), mats.skin, 0, -0.54, 0);
    spine.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.35, 0.92, 0);
    addMesh(armR, new THREE.CylinderGeometry(0.065, 0.055, 0.55, 8), mats.gardenerCoat, 0, -0.25, 0);
    addMesh(armR, new THREE.SphereGeometry(0.06, 8, 8), mats.skin, 0, -0.54, 0);
    addMesh(armR, new THREE.CylinderGeometry(0.16, 0.18, 0.32, 10), mats.roseGold, 0.12, -0.56, 0.2);
    spine.add(armR);

    const neck = new THREE.Group();
    neck.position.set(0, 1.06, 0);
    spine.add(neck);
    const headHandle = buildExpressiveHead('gardener', maleHeadGeo, 0.28);
    const head = headHandle.headGroup;
    head.position.set(0, 0.26, 0);
    neck.add(head);
    addMesh(head, new THREE.CylinderGeometry(0.52, 0.56, 0.07, 16), mats.strawHat, 0, 0.26, 0);
    addMesh(head, new THREE.CylinderGeometry(0.26, 0.3, 0.24, 14), mats.strawHat, 0, 0.4, 0);
    addMesh(head, sharedRoseGeo, mats.roseRed, 0.28, 0.34, 0.22);

    const meta = ROLE_META.gardener;
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, 3.05, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, 4.2, 0);
    group.add(speechBubble.sprite);

    const rig = new CharacterRig(
      group,
      proc,
      { hips, spine, neck, head, leftArm: armL, rightArm: armR, leftUpperLeg: leftLeg, rightUpperLeg: rightLeg },
      headHandle,
      0.8
    );
    rig.nameplate = nameplate;

    return { group, rig, nameplate, speechBubble, leftLeg, rightLeg };
  };

  const buildMessenger = () => {
    const group = new THREE.Group();
    const proc = new THREE.Group();
    group.add(proc);
    const hips = new THREE.Group();
    proc.add(hips);
    addMesh(hips, new THREE.ConeGeometry(0.55, 1.28, 16), mats.princessGownTrim, 0, 0.66, 0);

    const spine = new THREE.Group();
    spine.position.set(0, 1.24, 0);
    hips.add(spine);
    addMesh(spine, new THREE.CylinderGeometry(0.2, 0.24, 0.55, 12), mats.bannerPink, 0, 0.26, 0);
    addMesh(spine, new THREE.BoxGeometry(0.24, 0.24, 0.14), mats.strawHat, 0.24, 0.08, 0.14, 0, 0, 0.25);

    const armL = new THREE.Group();
    armL.position.set(-0.27, 0.46, 0);
    addMesh(armL, new THREE.CylinderGeometry(0.05, 0.042, 0.48, 8), mats.skin, 0, -0.22, 0);
    spine.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.27, 0.46, 0);
    addMesh(armR, new THREE.CylinderGeometry(0.05, 0.042, 0.48, 8), mats.skin, 0, -0.22, 0);
    spine.add(armR);

    const neck = new THREE.Group();
    neck.position.set(0, 0.56, 0);
    spine.add(neck);
    const headHandle = buildExpressiveHead('messenger', femaleHeadGeo, 0.28);
    const head = headHandle.headGroup;
    head.position.set(0, 0.24, 0);
    neck.add(head);
    addMesh(head, new THREE.SphereGeometry(0.29, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.6), mats.dandanHair, 0, 0.06, -0.04);

    const meta = ROLE_META.messenger;
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, 3.05, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, 4.2, 0);
    group.add(speechBubble.sprite);

    const rig = new CharacterRig(
      group,
      proc,
      { hips, spine, neck, head, leftArm: armL, rightArm: armR },
      headHandle,
      1.7
    );
    rig.nameplate = nameplate;

    return { group, rig, nameplate, speechBubble, leftLeg: undefined, rightLeg: undefined };
  };

  // Build all 8 actors cleanly
  const builtQueen = buildFemaleRoyal({
    role: 'queen',
    gownMat: mats.queenVelvet,
    trimMat: mats.gold,
    hairMat: mats.queenHair,
    capeMat: mats.queenCape,
    skirtScale: 1.06,
    crownKind: 'queen',
    nameY: 4.18,
    seed: 0.4,
  });
  const builtShangze = buildPrinceRig({
    role: 'shangze',
    coatMat: mats.shangzeCoat,
    capeMat: mats.shangzeCape,
    hairMat: mats.shangzeHair,
    trimJewel: mats.jewelRuby,
    hasCrown: true,
    scaleY: 1.03,
    seed: 0.9,
  });
  const builtDandan = buildFemaleRoyal({
    role: 'dandan',
    gownMat: mats.dandanGown,
    trimMat: mats.princessGownTrim,
    hairMat: mats.dandanHair,
    skirtScale: 0.92,
    crownKind: 'princess',
    nameY: 3.88,
    seed: 1.3,
  });
  const builtWenxing = buildPrinceRig({
    role: 'wenxing',
    coatMat: mats.wenxingCoat,
    capeMat: mats.princeCape,
    hairMat: mats.wenxingHair,
    trimJewel: mats.jewelSapphire,
    hasCrown: false,
    scaleY: 1.0,
    seed: 1.8,
  });
  const builtShanshan = buildFemaleRoyal({
    role: 'shanshan',
    gownMat: mats.shanshanGown,
    trimMat: mats.princessGownTrim,
    hairMat: mats.shanshanHair,
    capeMat: mats.shanshanCape,
    skirtScale: 0.95,
    crownKind: 'star',
    nameY: 3.96,
    seed: 2.2,
  });
  const builtJin = buildPrinceRig({
    role: 'jin',
    coatMat: mats.jinCoat,
    capeMat: mats.jinCape,
    hairMat: mats.jinHair,
    trimJewel: mats.jewelRuby,
    hasCrown: true,
    scaleY: 1.01,
    seed: 2.7,
  });
  const builtGardener = buildGardener();
  const builtMessenger = buildMessenger();

  const makeLoop = (curvePts: THREE.Vector3[]): [number, number][] => curvePts.map((p) => [p.x, p.z]);

  const makeActor = (
    role: PlayableRole,
    built: {
      group: THREE.Group;
      rig: CharacterRig;
      nameplate: THREE.Sprite;
      speechBubble: SpeechBubbleHandle;
      leftLeg?: THREE.Group;
      rightLeg?: THREE.Group;
    },
    zone: SceneZone,
    startX: number,
    startZ: number,
    startYaw: number,
    walkSpeed: number,
    exteriorLoop: [number, number][],
    interiorLoop: [number, number][]
  ): ActorInstance => {
    const parent = zone === 'exterior' ? extActorsGroup : intActorsGroup;
    const col = zone === 'exterior' ? extCollision : intCollision;
    built.group.position.set(startX, col.getGroundHeight(startX, startZ), startZ);
    built.group.rotation.y = startYaw;
    parent.add(built.group);
    col.setDynamicActor(role, startX, startZ, ROLE_META[role].radius);

    return {
      role,
      meta: ROLE_META[role],
      group: built.group,
      rig: built.rig,
      nameplate: built.nameplate,
      speechBubble: built.speechBubble,
      zone,
      walkSpeed,
      exteriorLoop,
      interiorLoop,
      extIdx: 0,
      intIdx: 0,
      pauseTimer: Math.random() * 2.5,
      walkSegmentTimer: 7 + Math.random() * 5,
      chatTargetRole: null,
      chatTimer: 0,
      animPhase: Math.random() * Math.PI * 2,
      poseState: { spinePitch: 0, leftArmX: -0.22, rightArmX: -0.22, leftArmZ: -0.16, rightArmZ: 0.16 },
      customJoints: { leftLeg: built.leftLeg, rightLeg: built.rightLeg },
    };
  };

  const queenSuiteIntLoop: [number, number][] = [
    [0, -10.8],
    [-3.4, -13.5],
    [0, -16.0],
    [3.4, -13.5],
    [0, -6.2],
    [2.6, 2.2],
  ];
  const dandanSuiteIntLoop: [number, number][] = [
    [-19.0, 2.0],
    [-14.2, 2.8],
    [-19.8, 5.2],
    [-20.2, 0.2],
    [-10.0, 3.0],
    [-2.8, 3.0],
  ];
  const shanshanSuiteIntLoop: [number, number][] = [
    [19.0, 2.0],
    [14.2, 2.8],
    [19.8, 5.2],
    [20.2, 0.2],
    [10.0, 3.0],
    [2.8, 3.0],
  ];
  const hallLoop: [number, number][] = [
    [0, 7.6],
    [-2.8, 3.2],
    [0, -2.5],
    [2.8, 3.2],
  ];

  const actors: Record<PlayableRole, ActorInstance> = {
    queen: makeActor(
      'queen',
      builtQueen,
      'exterior',
      -17.1,
      25.15,
      Math.PI * 0.42,
      5.2,
      makeLoop(strollPaths.queenAutoPath.getPoints(24)),
      queenSuiteIntLoop
    ),
    shangze: makeActor(
      'shangze',
      builtShangze,
      'exterior',
      -19.3,
      23.8,
      Math.PI * 0.4,
      4.2,
      [
        [-19.3, 23.8],
        [-15.2, 20.6],
        [-8.4, 21.8],
        [-3.4, 27.6],
        [-10.6, 33.6],
        [-18.2, 30.8],
      ],
      [
        [-2.8, -13.2],
        [0, -10.8],
        [3.2, -13.4],
        [0, -16.0],
        [-2.6, 2.2],
      ]
    ),
    dandan: makeActor(
      'dandan',
      builtDandan,
      'exterior',
      -12.78,
      25.95,
      Math.PI * 0.5,
      4.0,
      [
        [-14.2, 25.2],
        [-11.6, 27.6],
        [-8.8, 25.4],
        [-11.8, 22.8],
      ],
      dandanSuiteIntLoop
    ),
    wenxing: makeActor(
      'wenxing',
      builtWenxing,
      'exterior',
      -11.02,
      25.95,
      -Math.PI * 0.5,
      4.1,
      [
        [-10.4, 25.4],
        [-13.0, 23.2],
        [-15.4, 26.2],
        [-12.2, 28.4],
      ],
      [
        [-14.2, 2.8],
        [-19.0, 2.0],
        [-20.0, 0.2],
        [-19.6, 5.2],
        [-2.8, 3.0],
      ]
    ),
    shanshan: makeActor(
      'shanshan',
      builtShanshan,
      'interior',
      15.6,
      2.2,
      -Math.PI * 0.3,
      4.1,
      [
        [7.2, 27.8],
        [14.2, 24.8],
        [17.6, 17.6],
        [10.8, 19.6],
        [4.8, 24.5],
      ],
      shanshanSuiteIntLoop
    ),
    jin: makeActor(
      'jin',
      builtJin,
      'interior',
      17.9,
      2.2,
      Math.PI * 0.3,
      4.2,
      [
        [9.2, 27.4],
        [16.0, 24.2],
        [18.8, 16.8],
        [12.4, 18.8],
        [6.4, 23.8],
      ],
      [
        [17.9, 2.2],
        [14.2, 2.8],
        [19.8, 5.2],
        [20.2, 0.2],
        [2.8, 3.0],
      ]
    ),
    gardener: makeActor(
      'gardener',
      builtGardener,
      'exterior',
      strollPaths.gardenerPath.getPointAt(0).x,
      strollPaths.gardenerPath.getPointAt(0).z,
      0,
      3.1,
      makeLoop(strollPaths.gardenerPath.getPoints(24)),
      hallLoop
    ),
    messenger: makeActor(
      'messenger',
      builtMessenger,
      'exterior',
      strollPaths.messengerPath.getPointAt(0.3).x,
      strollPaths.messengerPath.getPointAt(0.3).z,
      0,
      3.6,
      makeLoop(strollPaths.messengerPath.getPoints(24)),
      hallLoop
    ),
  };

  const allActors = Object.values(actors);
  const royalRigs: Record<CharacterRole, CharacterRig> = {
    queen: actors.queen.rig,
    shangze: actors.shangze.rig,
    dandan: actors.dandan.rig,
    wenxing: actors.wenxing.rig,
    shanshan: actors.shanshan.rig,
    jin: actors.jin.rig,
  };

  // Shared Rose-Blessing magic halo attached dynamically to whichever character casts blessing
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
  blessHalo.userData.__isEffect = true;
  actors.queen.group.add(blessHalo);

  let activeRole: PlayableRole = 'queen';
  let autoStrollEnabled = true;
  let manualCooldown = 0;
  let magicSpinTimer = 0;
  const autoMoveDir = new THREE.Vector3();
  const glanceTarget = new THREE.Vector3();
  const plazaCenter = new THREE.Vector3(-11.9, 0.52, 25.95);

  const pickClosestWaypointIdx = (x: number, z: number, loop: [number, number][]): number => {
    let best = 0;
    let bestD = Infinity;
    for (let i = 0; i < loop.length; i++) {
      const d = Math.hypot(loop[i][0] - x, loop[i][1] - z);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    }
    return (best + 1) % loop.length;
  };

  const moveSingleActor = (role: PlayableRole, zone: SceneZone, x: number, z: number, yaw?: number) => {
    const a = actors[role];
    const oldCol = a.zone === 'exterior' ? extCollision : intCollision;
    oldCol.removeDynamicActor(role);

    const newCol = zone === 'exterior' ? extCollision : intCollision;
    const newParent = zone === 'exterior' ? extActorsGroup : intActorsGroup;
    if (a.group.parent !== newParent) {
      newParent.add(a.group);
    }
    a.zone = zone;
    const safe = newCol.resolveMovement(x, z, a.meta.radius, role);
    a.group.position.set(safe.x, newCol.getGroundHeight(safe.x, safe.z), safe.z);
    if (yaw !== undefined) a.group.rotation.y = yaw;
    newCol.setDynamicActor(role, safe.x, safe.z, a.meta.radius);

    if (zone === 'exterior') {
      a.extIdx = pickClosestWaypointIdx(safe.x, safe.z, a.exteriorLoop);
    } else {
      a.intIdx = pickClosestWaypointIdx(safe.x, safe.z, a.interiorLoop);
    }
    a.pauseTimer = 0.8;
    a.chatTargetRole = null;
    a.chatTimer = 0;
  };

  const animateActorLimbs = (
    a: ActorInstance,
    simDt: number,
    simElapsed: number,
    isMoving: boolean,
    isBlessing: boolean,
    isWaltz: boolean,
    isChatting: boolean,
    lookWorld: THREE.Vector3 | null
  ) => {
    const j = a.rig.joints;
    const col = a.zone === 'exterior' ? extCollision : intCollision;
    const baseY = col.getGroundHeight(a.group.position.x, a.group.position.z);
    const lerpK = Math.min(1, simDt * 7.0);

    let bobY = Math.sin(simElapsed * 1.45 + a.animPhase) * 0.014;
    let targetSpinePitch = 0;
    let targetArmLX = -0.2;
    let targetArmRX = -0.2;
    let targetArmLZ = -0.14;
    let targetArmRZ = 0.14;

    if (isBlessing) {
      bobY = Math.sin((1 - magicSpinTimer / 1.45) * Math.PI) * 0.38;
      targetSpinePitch = -0.1;
      targetArmLX = -1.65;
      targetArmRX = -1.65;
      targetArmLZ = -0.32;
      targetArmRZ = 0.32;
    } else if (isWaltz) {
      bobY = Math.abs(Math.sin(simElapsed * 1.65 + a.animPhase)) * 0.04;
      const isLead = a.role === 'wenxing' || a.role === 'shangze' || a.role === 'jin';
      if (isLead) {
        targetArmLX = -0.82;
        targetArmRX = -0.78;
        targetArmLZ = -0.28;
        targetArmRZ = 0.28;
      } else {
        targetArmLX = -0.74;
        targetArmRX = -0.74;
        targetArmLZ = -0.34;
        targetArmRZ = 0.34;
      }
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x = Math.sin(simElapsed * 1.65) * 0.14;
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x = -Math.sin(simElapsed * 1.65) * 0.14;
    } else if (isMoving) {
      const stride = simElapsed * 4.8 + a.animPhase;
      bobY = Math.abs(Math.sin(stride)) * 0.048;
      const swing = Math.sin(stride);
      targetSpinePitch = 0.045;
      targetArmLX = -swing * 0.32;
      targetArmRX = swing * 0.32;
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x = swing * 0.34;
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x = -swing * 0.34;
    } else {
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x *= 0.85;
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x *= 0.85;
      if (isChatting) {
        targetArmLX = -0.38 + Math.sin(simElapsed * 2.4 + a.animPhase) * 0.14;
        targetArmRX = -0.45 + Math.cos(simElapsed * 2.1 + a.animPhase) * 0.18;
      } else if (a.role === 'gardener' && a.pauseTimer > 0) {
        targetSpinePitch = 0.12;
        targetArmRX = -0.58 + Math.sin(simElapsed * 2.1) * 0.14;
      }
    }

    a.poseState.spinePitch += (targetSpinePitch - a.poseState.spinePitch) * lerpK;
    a.poseState.leftArmX += (targetArmLX - a.poseState.leftArmX) * lerpK;
    a.poseState.rightArmX += (targetArmRX - a.poseState.rightArmX) * lerpK;
    a.poseState.leftArmZ += (targetArmLZ - a.poseState.leftArmZ) * lerpK;
    a.poseState.rightArmZ += (targetArmRZ - a.poseState.rightArmZ) * lerpK;

    a.group.position.y = baseY + bobY;

    if (a.rig.proceduralGroup.visible) {
      j.spine.rotation.x = a.poseState.spinePitch;
      if (j.leftArm) j.leftArm.rotation.set(a.poseState.leftArmX, 0, a.poseState.leftArmZ);
      if (j.rightArm) j.rightArm.rotation.set(a.poseState.rightArmX, 0, a.poseState.rightArmZ);
      if (j.leftForearm) j.leftForearm.rotation.x = isMoving ? -0.16 : -0.1;
      if (j.rightForearm) j.rightForearm.rotation.x = isMoving ? -0.16 : -0.1;
      if (j.cape) j.cape.rotation.x = 0.12 + (isMoving ? 0.18 : 0.04) + Math.sin(simElapsed * 1.8 + a.animPhase) * 0.045;
      if (j.hairBack) j.hairBack.rotation.x = 0.07 + (isMoving ? 0.1 : 0.02) + Math.sin(simElapsed * 1.9 + a.animPhase) * 0.03;
    }

    a.rig.updateLookAt(simDt, lookWorld);
    a.rig.updateBlinkAndExternal(simDt, simElapsed);
    a.speechBubble.update(simDt);
  };

  return {
    actors,
    allActors,
    royalRigs,
    getActiveRole: () => activeRole,
    getActiveActor: () => actors[activeRole],

    setActiveRole(role: PlayableRole): ActorInstance {
      activeRole = role;
      manualCooldown = 0;
      actors[role].group.add(blessHalo);
      return actors[role];
    },

    setAutoStroll(enabled: boolean) {
      autoStrollEnabled = enabled;
      manualCooldown = 0;
    },

    isAutoStroll: () => autoStrollEnabled,

    triggerBless(role?: PlayableRole) {
      const target = actors[role ?? activeRole];
      target.group.add(blessHalo);
      magicSpinTimer = 1.45;
      target.rig.setState('bless');
    },

    moveActorTo(role, zone, x, z, yaw, bringPartner = false) {
      moveSingleActor(role, zone, x, z, yaw);
      if (bringPartner && ROLE_META[role].partner) {
        const partner = ROLE_META[role].partner!;
        moveSingleActor(partner, zone, x + 2.0, z - 0.5, yaw);
      }
    },

    gatherAllToZone(zone: SceneZone) {
      if (zone === 'interior') {
        moveSingleActor('queen', 'interior', -1.8, 2.2, 0.4);
        moveSingleActor('shangze', 'interior', 1.8, 2.2, -0.4);
        moveSingleActor('dandan', 'interior', -4.8, 4.0, 0.7);
        moveSingleActor('wenxing', 'interior', -3.0, 5.4, 0.3);
        moveSingleActor('shanshan', 'interior', 4.8, 4.0, -0.7);
        moveSingleActor('jin', 'interior', 3.0, 5.4, -0.3);
        moveSingleActor('messenger', 'interior', 0, -3.8, 0);
        moveSingleActor('gardener', 'interior', 2.4, -3.8, -0.3);
      } else {
        moveSingleActor('queen', 'exterior', -16.8, 25.0, Math.PI * 0.42);
        moveSingleActor('shangze', 'exterior', -19.0, 23.6, Math.PI * 0.38);
        moveSingleActor('dandan', 'exterior', -12.78, 25.95, Math.PI * 0.5);
        moveSingleActor('wenxing', 'exterior', -11.02, 25.95, -Math.PI * 0.5);
        moveSingleActor('shanshan', 'exterior', -8.8, 29.2, Math.PI * 0.85);
        moveSingleActor('jin', 'exterior', -6.8, 28.4, -Math.PI * 0.8);
        moveSingleActor('gardener', 'exterior', -22.2, 22.4, Math.PI * 0.3);
        moveSingleActor('messenger', 'exterior', -5.4, 23.8, -Math.PI * 0.4);
      }
    },

    setChatPair(aRole: PlayableRole, bRole: PlayableRole, durationSec: number) {
      const a = actors[aRole];
      const b = actors[bRole];
      if (a.zone !== b.zone) return;
      a.chatTargetRole = bRole;
      a.chatTimer = durationSec;
      b.chatTargetRole = aRole;
      b.chatTimer = durationSec;
    },

    showBubble(role: PlayableRole, text: string, durationSec = 4.2) {
      const a = actors[role];
      a.speechBubble.show(text, a.meta.bubbleBorder, durationSec);
    },

    getActorRoom(role: PlayableRole): RoomId {
      const a = actors[role];
      return getRoomAtPosition(a.zone, a.group.position.x, a.group.position.z);
    },

    update(
      simDt: number,
      simElapsed: number,
      moveVec: THREE.Vector3,
      mode: ControlMode,
      animateDance: boolean,
      activeZone: SceneZone
    ) {
      // Update magic blessing halo
      if (magicSpinTimer > 0) {
        magicSpinTimer = Math.max(0, magicSpinTimer - simDt);
        const tNorm = 1 - magicSpinTimer / 1.45;
        blessHaloMat.opacity = Math.sin(tNorm * Math.PI) * 0.85;
        blessHalo.scale.setScalar(0.85 + tNorm * 1.15);
      } else {
        blessHaloMat.opacity = 0;
      }

      const activeActor = actors[activeRole];
      const hasManualInput = mode === 'play' && moveVec.lengthSq() > 0.0001;
      if (hasManualInput) manualCooldown = 5.5;
      else if (manualCooldown > 0) manualCooldown = Math.max(0, manualCooldown - simDt);

      for (const a of allActors) {
        if (a.zone !== activeZone) continue;
        const col = a.zone === 'exterior' ? extCollision : intCollision;
        const isActive = a.role === activeRole;
        const isBlessing = isActive && magicSpinTimer > 0;

        if (a.chatTimer > 0) {
          a.chatTimer = Math.max(0, a.chatTimer - simDt);
          if (a.chatTimer === 0) a.chatTargetRole = null;
        }

        // Handle Active Controlled Actor
        if (isActive && mode === 'play') {
          if (hasManualInput) {
            a.chatTargetRole = null;
            a.chatTimer = 0;
            const norm = moveVec.clone().normalize();
            const step = a.walkSpeed * simDt;
            const next = col.resolveMovement(
              a.group.position.x + norm.x * step,
              a.group.position.z + norm.z * step,
              a.meta.radius,
              a.role
            );
            a.group.position.x = next.x;
            a.group.position.z = next.z;
            const targetYaw = Math.atan2(norm.x, norm.z);
            a.group.rotation.y = lerpAngle(a.group.rotation.y, targetYaw, Math.min(1, simDt * 9.0));
            col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
            animateActorLimbs(a, simDt, simElapsed, true, isBlessing, false, false, null);
            continue;
          }
        }

        // Special Exterior Waltz for Dandan & Wenxing when neither is active and animateDance is ON
        if (
          (a.role === 'dandan' || a.role === 'wenxing') &&
          !isActive &&
          activeRole !== 'dandan' &&
          activeRole !== 'wenxing' &&
          a.zone === 'exterior' &&
          animateDance &&
          a.chatTimer <= 0
        ) {
          const nearPlaza = Math.hypot(a.group.position.x - plazaCenter.x, a.group.position.z - plazaCenter.z) < 6.0;
          if (nearPlaza) {
            const waltzTheta = simElapsed * 0.28;
            const offset = a.role === 'dandan' ? -0.9 : 0.9;
            const tx = plazaCenter.x + Math.cos(waltzTheta) * offset;
            const tz = plazaCenter.z - Math.sin(waltzTheta) * offset;
            a.group.position.x += (tx - a.group.position.x) * Math.min(1, simDt * 3.5);
            a.group.position.z += (tz - a.group.position.z) * Math.min(1, simDt * 3.5);
            const partnerPos = actors[a.role === 'dandan' ? 'wenxing' : 'dandan'].group.position;
            const facePartnerYaw = Math.atan2(partnerPos.x - a.group.position.x, partnerPos.z - a.group.position.z);
            a.group.rotation.y = lerpAngle(a.group.rotation.y, facePartnerYaw, Math.min(1, simDt * 6));
            col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
            animateActorLimbs(a, simDt, simElapsed, false, false, true, false, partnerPos);
            continue;
          }
        }

        // Chatting pause & mutual gaze
        if (a.chatTimer > 0 && a.chatTargetRole && actors[a.chatTargetRole].zone === a.zone) {
          const partner = actors[a.chatTargetRole];
          const yawToPartner = Math.atan2(
            partner.group.position.x - a.group.position.x,
            partner.group.position.z - a.group.position.z
          );
          a.group.rotation.y = lerpAngle(a.group.rotation.y, yawToPartner, Math.min(1, simDt * 4.5));
          col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
          animateActorLimbs(a, simDt, simElapsed, false, isBlessing, false, true, partner.group.position);
          continue;
        }

        // Autonomous idle strolling (enabled for NPCs always, and for active role after 5.5s idle if autoStrollEnabled)
        const canStroll = !isActive || (autoStrollEnabled && manualCooldown <= 0 && !isBlessing);
        if (!canStroll) {
          col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
          glanceTarget.set(
            a.group.position.x + Math.sin(a.group.rotation.y + Math.sin(simElapsed * 0.55) * 0.35) * 3.2,
            2.4,
            a.group.position.z + Math.cos(a.group.rotation.y + Math.sin(simElapsed * 0.55) * 0.35) * 3.2
          );
          animateActorLimbs(a, simDt, simElapsed, false, isBlessing, false, false, glanceTarget);
          continue;
        }

        // Non-active characters turn warmly if active character gets very close (< 3.8m)
        if (!isActive) {
          const dActive = Math.hypot(
            activeActor.group.position.x - a.group.position.x,
            activeActor.group.position.z - a.group.position.z
          );
          if (dActive < 3.6) {
            const lookYaw = Math.atan2(
              activeActor.group.position.x - a.group.position.x,
              activeActor.group.position.z - a.group.position.z
            );
            a.group.rotation.y = lerpAngle(a.group.rotation.y, lookYaw, Math.min(1, simDt * 4.0));
            col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
            animateActorLimbs(a, simDt, simElapsed, false, false, false, true, activeActor.group.position);
            continue;
          }
        }

        // Pause / Walk cycle along zone loop
        if (a.pauseTimer > 0) {
          a.pauseTimer = Math.max(0, a.pauseTimer - simDt);
          if (a.pauseTimer === 0) a.walkSegmentTimer = 7.5 + Math.random() * 5.0;
          col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
          animateActorLimbs(a, simDt, simElapsed, false, isBlessing, false, false, null);
          continue;
        }

        a.walkSegmentTimer -= simDt;
        if (a.walkSegmentTimer <= 0) {
          a.pauseTimer = 3.2 + Math.random() * 2.8;
          col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
          animateActorLimbs(a, simDt, simElapsed, false, isBlessing, false, false, null);
          continue;
        }

        const loop = a.zone === 'exterior' ? a.exteriorLoop : a.interiorLoop;
        const idx = a.zone === 'exterior' ? a.extIdx : a.intIdx;
        const target = loop[idx % loop.length];
        const dx = target[0] - a.group.position.x;
        const dz = target[1] - a.group.position.z;
        const dist = Math.hypot(dx, dz);

        if (dist < 0.7) {
          const nextIdx = (idx + 1) % loop.length;
          if (a.zone === 'exterior') a.extIdx = nextIdx;
          else a.intIdx = nextIdx;
          if (Math.random() < 0.36) a.pauseTimer = 2.6 + Math.random() * 2.2;
          col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
          animateActorLimbs(a, simDt, simElapsed, false, isBlessing, false, false, null);
          continue;
        }

        autoMoveDir.set(dx / dist, 0, dz / dist);
        const speed = a.walkSpeed * 0.42;
        const moved = col.resolveMovement(
          a.group.position.x + autoMoveDir.x * speed * simDt,
          a.group.position.z + autoMoveDir.z * speed * simDt,
          a.meta.radius,
          a.role
        );
        a.group.position.x = moved.x;
        a.group.position.z = moved.z;
        if (moved.collided) {
          const nextIdx = (idx + 1) % loop.length;
          if (a.zone === 'exterior') a.extIdx = nextIdx;
          else a.intIdx = nextIdx;
        }
        const targetYaw = Math.atan2(autoMoveDir.x, autoMoveDir.z);
        a.group.rotation.y = lerpAngle(a.group.rotation.y, targetYaw, Math.min(1, simDt * 4.5));
        col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
        animateActorLimbs(a, simDt, simElapsed, true, isBlessing, false, false, null);
      }
    },

    dispose() {
      blessHaloGeo.dispose();
      blessHaloMat.dispose();
      for (const a of allActors) {
        a.speechBubble.hide();
        a.rig.dispose();
      }
    },
  };
}

export { ROOM_SPAWNS };
