import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { applyGenshinStylizedShading } from '../materials/StylizedShading';
import type { CollisionWorld } from '../scene/CollisionSystem';
import type { StrollPathsBundle } from '../scene/StrollPaths';
import { addMesh } from '../scene/GeometryFactories';
import type {
  CharacterCustomStyle,
  CharacterRole,
  ControlMode,
  ExpressionType,
  HairStyleId,
  HatStyleId,
  PlayableRole,
  RoomId,
  SceneZone,
} from '../types';
import { getRoomAtPosition, ROOM_SPAWNS } from '../scene/CastleInterior';
import { CharacterRig, type RigJoints } from './CharacterRig';
import {
  buildExpressiveHead,
  createContactShadowDisc,
  createEmoteIconSprite,
  createNameplateSprite,
  createSpeechBubbleSprite,
  getDefaultMakeupForRole,
  type EmoteIconHandle,
  type ExpressiveHeadHandle,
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
  defaultHat: Exclude<HatStyleId, 'default' | 'none'>;
  defaultHair: HairStyleId;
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
    defaultHat: 'crown',
    defaultHair: 'royal_updo',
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
    defaultHat: 'crown',
    defaultHair: 'prince_short',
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
    defaultHat: 'rose_wreath',
    defaultHair: 'long_straight',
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
    defaultHat: 'pearl_band',
    defaultHair: 'prince_short',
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
    defaultHat: 'star_tiara',
    defaultHair: 'twin_tails',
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
    defaultHat: 'crown',
    defaultHair: 'prince_short',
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
    defaultHat: 'straw_hat',
    defaultHair: 'prince_short',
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
    defaultHat: 'pearl_band',
    defaultHair: 'wavy_bob',
  },
};

export interface CustomizableMaterials {
  outfitMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
  accentMat: THREE.MeshStandardMaterial;
  capeMat: THREE.MeshStandardMaterial;
  hairMat: THREE.MeshStandardMaterial;
}

export interface ActorInstance {
  role: PlayableRole;
  meta: RoleMetadata;
  group: THREE.Group;
  rig: CharacterRig;
  headHandle: ExpressiveHeadHandle;
  nameplate: THREE.Sprite;
  speechBubble: SpeechBubbleHandle;
  emote: EmoteIconHandle;
  customMats: CustomizableMaterials;
  hairGroups: Record<HairStyleId, THREE.Group>;
  hatGroups: Record<Exclude<HatStyleId, 'default' | 'none'>, THREE.Group>;
  capeObj?: THREE.Object3D;
  defaultStyle: CharacterCustomStyle;
  currentStyle: CharacterCustomStyle;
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
  exprTimer: number;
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

export interface ActivePlayerMotionOverride {
  x: number;
  y: number;
  z: number;
  yaw: number;
  state: 'idle' | 'walk' | 'sprint' | 'jump' | 'glide' | 'swim' | 'drive';
  speedRatio: number;
  isControlling: boolean;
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
  triggerExpression: (
    role: PlayableRole,
    expr: ExpressionType,
    icon?: string,
    durationSec?: number
  ) => void;
  applyCustomStyle: (role: PlayableRole, style: Partial<CharacterCustomStyle>) => CharacterCustomStyle;
  getCustomStyle: (role: PlayableRole) => CharacterCustomStyle;
  resetCustomStyle: (role: PlayableRole) => CharacterCustomStyle;
  update: (
    simDt: number,
    simElapsed: number,
    moveVec: THREE.Vector3,
    mode: ControlMode,
    animateDance: boolean,
    activeZone: SceneZone,
    activeMotion?: ActivePlayerMotionOverride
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
  const buildHairVariants = (
    head: THREE.Group,
    hairMat: THREE.Material
  ): {
    hairGroups: Record<HairStyleId, THREE.Group>;
    hairBackRef: THREE.Group;
  } => {
    const hairGroups = {} as Record<HairStyleId, THREE.Group>;

    // 1. long_straight
    const gLong = new THREE.Group();
    addMesh(gLong, new THREE.SphereGeometry(0.304, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat, 0, 0.06, -0.05, -0.23, 0, 0);
    addMesh(gLong, new THREE.SphereGeometry(0.135, 10, 8), hairMat, -0.14, 0.19, 0.16);
    addMesh(gLong, new THREE.SphereGeometry(0.135, 10, 8), hairMat, 0.14, 0.19, 0.16);
    const backLong = addMesh(gLong, new THREE.ConeGeometry(0.36, 1.15, 14), hairMat, 0, -0.45, -0.24, 0.24, 0, 0);
    backLong.scale.set(1.06, 1, 0.58);
    addMesh(gLong, new THREE.ConeGeometry(0.095, 0.46, 8), hairMat, -0.23, -0.24, 0.06, 0.04, 0, 0.14);
    addMesh(gLong, new THREE.ConeGeometry(0.095, 0.46, 8), hairMat, 0.23, -0.24, 0.06, 0.04, 0, -0.14);
    head.add(gLong);
    hairGroups.long_straight = gLong;

    // 2. twin_tails
    const gTwin = new THREE.Group();
    addMesh(gTwin, new THREE.SphereGeometry(0.302, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat, 0, 0.06, -0.05, -0.2, 0, 0);
    addMesh(gTwin, new THREE.SphereGeometry(0.13, 10, 8), hairMat, -0.13, 0.19, 0.16);
    addMesh(gTwin, new THREE.SphereGeometry(0.13, 10, 8), hairMat, 0.13, 0.19, 0.16);
    [-1, 1].forEach((side) => {
      addMesh(gTwin, new THREE.SphereGeometry(0.12, 10, 8), hairMat, side * 0.3, 0.08, -0.08);
      addMesh(gTwin, new THREE.ConeGeometry(0.15, 0.85, 10), hairMat, side * 0.36, -0.35, -0.1, 0.08, 0, side * 0.28);
    });
    head.add(gTwin);
    hairGroups.twin_tails = gTwin;

    // 3. royal_updo
    const gUpdo = new THREE.Group();
    addMesh(gUpdo, new THREE.SphereGeometry(0.304, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), hairMat, 0, 0.06, -0.05, -0.22, 0, 0);
    addMesh(gUpdo, new THREE.SphereGeometry(0.19, 14, 12), hairMat, 0, 0.28, -0.18);
    addMesh(gUpdo, new THREE.SphereGeometry(0.135, 10, 8), hairMat, -0.14, 0.19, 0.16);
    addMesh(gUpdo, new THREE.SphereGeometry(0.135, 10, 8), hairMat, 0.14, 0.19, 0.16);
    addMesh(gUpdo, new THREE.ConeGeometry(0.28, 0.72, 12), hairMat, 0, -0.26, -0.24, 0.22, 0, 0);
    head.add(gUpdo);
    hairGroups.royal_updo = gUpdo;

    // 4. prince_short
    const gShort = new THREE.Group();
    addMesh(gShort, new THREE.SphereGeometry(0.296, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), hairMat, 0, 0.06, -0.04, -0.2, 0, 0);
    addMesh(gShort, new THREE.SphereGeometry(0.16, 10, 8), hairMat, 0.1, 0.22, 0.16);
    addMesh(gShort, new THREE.SphereGeometry(0.14, 10, 8), hairMat, -0.11, 0.2, 0.14);
    head.add(gShort);
    hairGroups.prince_short = gShort;

    // 5. wavy_bob
    const gBob = new THREE.Group();
    addMesh(gBob, new THREE.SphereGeometry(0.305, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.64), hairMat, 0, 0.06, -0.05, -0.16, 0, 0);
    addMesh(gBob, new THREE.SphereGeometry(0.16, 10, 8), hairMat, -0.24, -0.08, -0.02);
    addMesh(gBob, new THREE.SphereGeometry(0.16, 10, 8), hairMat, 0.24, -0.08, -0.02);
    addMesh(gBob, new THREE.SphereGeometry(0.22, 12, 10), hairMat, 0, -0.08, -0.22);
    head.add(gBob);
    hairGroups.wavy_bob = gBob;

    return { hairGroups, hairBackRef: gLong };
  };

  const buildHatVariants = (
    head: THREE.Group,
    accentMat: THREE.Material
  ): Record<Exclude<HatStyleId, 'default' | 'none'>, THREE.Group> => {
    const hatGroups = {} as Record<Exclude<HatStyleId, 'default' | 'none'>, THREE.Group>;

    // 1. crown
    const hCrown = new THREE.Group();
    addMesh(hCrown, new THREE.TorusGeometry(0.195, 0.034, 8, 20), accentMat, 0, 0.28, 0.03, Math.PI / 2 - 0.14, 0, 0);
    for (let cp = 0; cp < 5; cp++) {
      const ca = -Math.PI * 0.4 + (cp / 4) * Math.PI * 0.8;
      const ch = cp === 2 ? 0.28 : 0.19;
      addMesh(hCrown, new THREE.ConeGeometry(0.04, ch, 6), accentMat, Math.sin(ca) * 0.185, 0.3 + ch * 0.5, Math.cos(ca) * 0.185 + 0.02);
      if (cp % 2 === 0) {
        addMesh(hCrown, new THREE.OctahedronGeometry(0.034, 0), cp === 2 ? mats.jewelRuby : mats.jewelSapphire, Math.sin(ca) * 0.185, 0.32 + ch, Math.cos(ca) * 0.185 + 0.02);
      }
    }
    head.add(hCrown);
    hatGroups.crown = hCrown;

    // 2. kuromi_ears
    const hKuromi = new THREE.Group();
    addMesh(hKuromi, new THREE.TorusGeometry(0.24, 0.04, 8, 20), mats.kuromiBlack, 0, 0.22, -0.02, Math.PI / 2 - 0.1, 0, 0);
    [-1, 1].forEach((side) => {
      const ear = addMesh(hKuromi, new THREE.ConeGeometry(0.11, 0.44, 10), mats.kuromiBlack, side * 0.22, 0.44, 0, 0, 0, -side * 0.36);
      ear.scale.z = 0.72;
      addMesh(hKuromi, new THREE.SphereGeometry(0.062, 8, 8), mats.kuromiPink, side * 0.3, 0.63, 0);
    });
    addMesh(hKuromi, new THREE.SphereGeometry(0.06, 8, 8), mats.kuromiPink, 0, 0.26, 0.22);
    head.add(hKuromi);
    hatGroups.kuromi_ears = hKuromi;

    // 3. rose_wreath
    const hWreath = new THREE.Group();
    addMesh(hWreath, new THREE.TorusGeometry(0.24, 0.032, 8, 20), mats.hedgeLight, 0, 0.22, 0, Math.PI / 2 - 0.14, 0, 0);
    [-0.16, 0, 0.16].forEach((rx, idx) => {
      const r = addMesh(hWreath, sharedRoseGeo, idx === 1 ? mats.roseRed : mats.rosePink, rx, 0.26, 0.21 - Math.abs(rx) * 0.3);
      r.scale.setScalar(0.32);
    });
    head.add(hWreath);
    hatGroups.rose_wreath = hWreath;

    // 4. star_tiara
    const hStar = new THREE.Group();
    addMesh(hStar, new THREE.TorusGeometry(0.195, 0.03, 8, 20), accentMat, 0, 0.27, 0.03, Math.PI / 2 - 0.14, 0, 0);
    addMesh(hStar, new THREE.OctahedronGeometry(0.085, 0), mats.jewelSapphire, 0, 0.4, 0.18);
    addMesh(hStar, new THREE.OctahedronGeometry(0.048, 0), mats.jewelPearl, -0.12, 0.35, 0.14);
    addMesh(hStar, new THREE.OctahedronGeometry(0.048, 0), mats.jewelPearl, 0.12, 0.35, 0.14);
    head.add(hStar);
    hatGroups.star_tiara = hStar;

    // 5. pearl_band
    const hPearl = new THREE.Group();
    addMesh(hPearl, new THREE.TorusGeometry(0.24, 0.025, 8, 20), accentMat, 0, 0.2, 0.02, Math.PI / 2 - 0.14, 0, 0);
    [-0.15, -0.07, 0, 0.07, 0.15].forEach((px) => {
      addMesh(hPearl, new THREE.SphereGeometry(0.032, 8, 8), mats.jewelPearl, px, 0.24, 0.23 - Math.abs(px) * 0.25);
    });
    head.add(hPearl);
    hatGroups.pearl_band = hPearl;

    // 6. straw_hat
    const hStraw = new THREE.Group();
    addMesh(hStraw, new THREE.CylinderGeometry(0.5, 0.54, 0.07, 16), mats.strawHat, 0, 0.24, 0);
    addMesh(hStraw, new THREE.CylinderGeometry(0.25, 0.29, 0.22, 14), mats.strawHat, 0, 0.38, 0);
    addMesh(hStraw, sharedRoseGeo, mats.roseRed, 0.26, 0.32, 0.2).scale.setScalar(0.36);
    head.add(hStraw);
    hatGroups.straw_hat = hStraw;

    return hatGroups;
  };

  const applyVisibilityStyle = (
    actor: ActorInstance,
    style: CharacterCustomStyle
  ) => {
    actor.customMats.outfitMat.color.set(style.outfitColor);
    actor.customMats.accentMat.color.set(style.accentColor);
    actor.customMats.capeMat.color.set(style.capeColor);
    actor.customMats.hairMat.color.set(style.hairColor);

    if (actor.capeObj) {
      actor.capeObj.visible = style.capeEnabled;
    }

    (Object.keys(actor.hairGroups) as HairStyleId[]).forEach((hid) => {
      actor.hairGroups[hid].visible = hid === style.hairStyle;
    });

    const activeHat = style.hatStyle === 'default' ? actor.meta.defaultHat : style.hatStyle;
    (Object.keys(actor.hatGroups) as Exclude<HatStyleId, 'default' | 'none'>[]).forEach((ht) => {
      actor.hatGroups[ht].visible = ht === activeHat;
    });

    actor.headHandle.setMakeup({
      eyeColor: style.eyeColor,
      lipColor: style.lipColor,
      blushStyle: style.blushStyle,
      eyeshadowColor: style.eyeshadowColor,
    });
  };

  const buildFemaleRoyal = (opts: {
    role: PlayableRole;
    gownMat: THREE.MeshPhysicalMaterial;
    trimMat: THREE.MeshStandardMaterial;
    hairMat: THREE.MeshStandardMaterial;
    capeMat: THREE.MeshStandardMaterial;
    skirtScale: number;
    capeEnabled: boolean;
    nameY: number;
    seed: number;
  }) => {
    const customMats: CustomizableMaterials = {
      outfitMat: applyGenshinStylizedShading(opts.gownMat.clone(), mats.stylizedUniforms, {
        rimStrength: 0.44,
        rimPower: 2.8,
        shadowLift: 0.24,
        cacheTag: 'char_cloth',
      }),
      accentMat: opts.trimMat.clone(),
      capeMat: opts.capeMat.clone(),
      hairMat: opts.hairMat.clone(),
    };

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
    addMesh(skirt, new THREE.LatheGeometry(pts, 28), customMats.outfitMat, 0, 0, 0);
    // Double lace hem trims & satin waist bow
    addMesh(skirt, new THREE.TorusGeometry(1.04 * s, 0.048, 8, 28), customMats.accentMat, 0, 0.06, 0, Math.PI / 2, 0, 0);
    addMesh(skirt, new THREE.TorusGeometry(0.92 * s, 0.028, 8, 28), mats.jewelPearl, 0, 0.48 * s, 0, Math.PI / 2, 0, 0);
    addMesh(skirt, new THREE.TorusGeometry(0.7 * s, 0.036, 8, 24), customMats.accentMat, 0, 1.02 * s, 0, Math.PI / 2, 0, 0);

    const spine = new THREE.Group();
    spine.position.set(0, 1.94 * s, 0);
    hips.add(spine);
    addMesh(spine, new THREE.TorusGeometry(0.25 * s, 0.04, 8, 20), customMats.accentMat, 0, 0.02, 0, Math.PI / 2, 0, 0);
    // Waist bow behind/front + bodice pendant
    addMesh(spine, new THREE.SphereGeometry(0.065, 8, 8), customMats.accentMat, 0, 0.02, -0.26 * s);
    addMesh(spine, new THREE.BoxGeometry(0.24, 0.12, 0.06), customMats.accentMat, -0.1, 0.02, -0.28 * s, 0, 0.25, 0.2);
    addMesh(spine, new THREE.BoxGeometry(0.24, 0.12, 0.06), customMats.accentMat, 0.1, 0.02, -0.28 * s, 0, -0.25, -0.2);
    addMesh(spine, new THREE.OctahedronGeometry(0.058, 0), mats.jewelRuby, 0, 0.52 * s, 0.2 * s);

    const cape = new THREE.Group();
    cape.position.set(0, 0.54 * s, -0.19);
    const capeGeo = new THREE.ConeGeometry(1.24 * s, 2.32 * s, 16, 1, true, Math.PI * 0.55, Math.PI * 0.9);
    addMesh(cape, capeGeo, customMats.capeMat, 0, -1.16 * s, -0.05);
    cape.visible = opts.capeEnabled;
    spine.add(cape);

    const buildArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.3, 0.48 * s, 0.02);
      addMesh(arm, new THREE.SphereGeometry(0.145, 10, 8), customMats.accentMat, 0, 0, 0);
      addMesh(arm, new THREE.CylinderGeometry(0.06, 0.05, 0.4, 8), customMats.outfitMat, side * 0.02, -0.2, 0.02);
      const forearm = new THREE.Group();
      forearm.position.set(side * 0.03, -0.39, 0.04);
      addMesh(forearm, new THREE.TorusGeometry(0.058, 0.02, 6, 10), customMats.accentMat, 0, 0, 0, Math.PI / 2, 0, 0);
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

    const { hairGroups, hairBackRef } = buildHairVariants(head, customMats.hairMat);
    const hatGroups = buildHatVariants(head, customMats.accentMat);

    const meta = ROLE_META[opts.role];
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, opts.nameY, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, opts.nameY + 1.18, 0);
    group.add(speechBubble.sprite);

    const emote = createEmoteIconSprite(opts.nameY + 0.55);
    group.add(emote.sprite);

    const joints: RigJoints = {
      hips,
      spine,
      neck,
      head,
      leftArm: left.arm,
      leftForearm: left.forearm,
      rightArm: right.arm,
      rightForearm: right.forearm,
      hairBack: hairBackRef,
      cape,
      skirt,
    };
    const rig = new CharacterRig(group, proc, joints, headHandle, opts.seed);
    rig.nameplate = nameplate;

    return {
      group,
      rig,
      headHandle,
      nameplate,
      speechBubble,
      emote,
      customMats,
      hairGroups,
      hatGroups,
      capeObj: cape,
      leftLeg: undefined,
      rightLeg: undefined,
    };
  };

  const buildPrinceRig = (opts: {
    role: PlayableRole;
    coatMat: THREE.MeshStandardMaterial | THREE.MeshPhysicalMaterial;
    capeMat: THREE.MeshStandardMaterial;
    hairMat: THREE.MeshStandardMaterial;
    accentMat: THREE.MeshStandardMaterial;
    trimJewel: THREE.Material;
    scaleY: number;
    capeEnabled: boolean;
    seed: number;
  }) => {
    const customMats: CustomizableMaterials = {
      outfitMat: applyGenshinStylizedShading(opts.coatMat.clone(), mats.stylizedUniforms, {
        rimStrength: 0.44,
        rimPower: 2.8,
        shadowLift: 0.24,
        cacheTag: 'char_cloth',
      }),
      accentMat: opts.accentMat.clone(),
      capeMat: opts.capeMat.clone(),
      hairMat: opts.hairMat.clone(),
    };

    const group = new THREE.Group();
    const proc = new THREE.Group();
    group.add(proc);
    const hips = new THREE.Group();
    proc.add(hips);
    proc.scale.set(opts.scaleY, opts.scaleY, opts.scaleY);

    const buildLeg = (side: -1 | 1) => {
      const leg = new THREE.Group();
      leg.position.set(side * 0.18, 1.24, 0);
      addMesh(leg, new THREE.CylinderGeometry(0.13, 0.11, 0.72, 10), customMats.outfitMat, 0, -0.36, 0);
      addMesh(leg, new THREE.TorusGeometry(0.128, 0.022, 6, 14), customMats.accentMat, 0, -0.7, 0, Math.PI / 2, 0, 0);
      addMesh(leg, new THREE.CylinderGeometry(0.125, 0.125, 0.52, 10), mats.woodDark, 0, -0.96, 0);
      hips.add(leg);
      return leg;
    };
    const leftLeg = buildLeg(-1);
    const rightLeg = buildLeg(1);

    const spine = new THREE.Group();
    spine.position.set(0, 1.24, 0);
    hips.add(spine);
    addMesh(spine, new THREE.CylinderGeometry(0.32, 0.28, 1.18, 14), customMats.outfitMat, 0, 0.58, 0);
    addMesh(spine, new THREE.TorusGeometry(0.28, 0.048, 8, 16), customMats.accentMat, 0, 0.24, 0, Math.PI / 2, 0, 0);
    addMesh(spine, new THREE.SphereGeometry(0.135, 8, 8), customMats.accentMat, -0.35, 1.1, 0);
    addMesh(spine, new THREE.SphereGeometry(0.135, 8, 8), customMats.accentMat, 0.35, 1.1, 0);
    addMesh(spine, new THREE.BoxGeometry(0.08, 1.02, 0.56), customMats.accentMat, 0, 0.62, 0.02, 0, 0, -0.54);
    for (let bi = 0; bi < 3; bi++) {
      addMesh(spine, new THREE.SphereGeometry(0.032, 8, 8), customMats.accentMat, 0, 0.48 + bi * 0.22, 0.3);
    }
    addMesh(spine, new THREE.OctahedronGeometry(0.06, 0), opts.trimJewel, 0, 1.02, 0.31);

    const cape = new THREE.Group();
    cape.position.set(0, 1.08, -0.3);
    addMesh(cape, new THREE.PlaneGeometry(0.95, 1.72, 4, 4), customMats.capeMat, 0, -0.82, -0.08, 0.22, 0, 0);
    cape.visible = opts.capeEnabled;
    spine.add(cape);

    const buildArm = (side: -1 | 1) => {
      const arm = new THREE.Group();
      arm.position.set(side * 0.36, 1.06, 0.02);
      addMesh(arm, new THREE.CylinderGeometry(0.075, 0.064, 0.45, 8), customMats.outfitMat, 0, -0.22, 0);
      const forearm = new THREE.Group();
      forearm.position.set(0, -0.44, 0);
      addMesh(forearm, new THREE.TorusGeometry(0.064, 0.02, 6, 12), customMats.accentMat, 0, -0.38, 0, Math.PI / 2, 0, 0);
      addMesh(forearm, new THREE.CylinderGeometry(0.062, 0.052, 0.42, 8), customMats.outfitMat, 0, -0.2, 0);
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

    const { hairGroups } = buildHairVariants(head, customMats.hairMat);
    const hatGroups = buildHatVariants(head, customMats.accentMat);

    const meta = ROLE_META[opts.role];
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, 4.02, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, 5.18, 0);
    group.add(speechBubble.sprite);

    const emote = createEmoteIconSprite(4.55);
    group.add(emote.sprite);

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

    return {
      group,
      rig,
      headHandle,
      nameplate,
      speechBubble,
      emote,
      customMats,
      hairGroups,
      hatGroups,
      capeObj: cape,
      leftLeg,
      rightLeg,
    };
  };

  const buildGardener = () => {
    const customMats: CustomizableMaterials = {
      outfitMat: mats.gardenerCoat.clone(),
      accentMat: mats.strawHat.clone(),
      capeMat: mats.princeCape.clone(),
      hairMat: mats.jewelPearl.clone(),
    };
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
    addMesh(spine, new THREE.CylinderGeometry(0.28, 0.34, 1.05, 14), customMats.outfitMat, 0, 0.52, 0);

    const armL = new THREE.Group();
    armL.position.set(-0.35, 0.92, 0);
    addMesh(armL, new THREE.CylinderGeometry(0.065, 0.055, 0.55, 8), customMats.outfitMat, 0, -0.25, 0);
    addMesh(armL, new THREE.SphereGeometry(0.06, 8, 8), mats.skin, 0, -0.54, 0);
    spine.add(armL);

    const armR = new THREE.Group();
    armR.position.set(0.35, 0.92, 0);
    addMesh(armR, new THREE.CylinderGeometry(0.065, 0.055, 0.55, 8), customMats.outfitMat, 0, -0.25, 0);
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

    const { hairGroups } = buildHairVariants(head, customMats.hairMat);
    const hatGroups = buildHatVariants(head, customMats.accentMat);

    const meta = ROLE_META.gardener;
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, 3.05, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, 4.2, 0);
    group.add(speechBubble.sprite);

    const emote = createEmoteIconSprite(3.6);
    group.add(emote.sprite);

    const rig = new CharacterRig(
      group,
      proc,
      { hips, spine, neck, head, leftArm: armL, rightArm: armR, leftUpperLeg: leftLeg, rightUpperLeg: rightLeg },
      headHandle,
      0.8
    );
    rig.nameplate = nameplate;

    return {
      group,
      rig,
      headHandle,
      nameplate,
      speechBubble,
      emote,
      customMats,
      hairGroups,
      hatGroups,
      capeObj: undefined,
      leftLeg,
      rightLeg,
    };
  };

  const buildMessenger = () => {
    const customMats: CustomizableMaterials = {
      outfitMat: mats.bannerPink.clone(),
      accentMat: mats.princessGownTrim.clone(),
      capeMat: mats.queenCape.clone(),
      hairMat: mats.dandanHair.clone(),
    };
    const group = new THREE.Group();
    const proc = new THREE.Group();
    group.add(proc);
    const hips = new THREE.Group();
    proc.add(hips);
    addMesh(hips, new THREE.ConeGeometry(0.55, 1.28, 16), customMats.accentMat, 0, 0.66, 0);

    const spine = new THREE.Group();
    spine.position.set(0, 1.24, 0);
    hips.add(spine);
    addMesh(spine, new THREE.CylinderGeometry(0.2, 0.24, 0.55, 12), customMats.outfitMat, 0, 0.26, 0);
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

    const { hairGroups } = buildHairVariants(head, customMats.hairMat);
    const hatGroups = buildHatVariants(head, customMats.accentMat);

    const meta = ROLE_META.messenger;
    const nameplate = createNameplateSprite(meta.displayName, meta.badgeColor);
    nameplate.position.set(0, 3.05, 0);
    group.add(nameplate);
    nameplates.push(nameplate);

    const speechBubble = createSpeechBubbleSprite();
    speechBubble.sprite.position.set(0, 4.2, 0);
    group.add(speechBubble.sprite);

    const emote = createEmoteIconSprite(3.6);
    group.add(emote.sprite);

    const rig = new CharacterRig(
      group,
      proc,
      { hips, spine, neck, head, leftArm: armL, rightArm: armR },
      headHandle,
      1.7
    );
    rig.nameplate = nameplate;

    return {
      group,
      rig,
      headHandle,
      nameplate,
      speechBubble,
      emote,
      customMats,
      hairGroups,
      hatGroups,
      capeObj: undefined,
      leftLeg: undefined,
      rightLeg: undefined,
    };
  };

  const builtQueen = buildFemaleRoyal({
    role: 'queen',
    gownMat: mats.queenVelvet,
    trimMat: mats.imperialGold,
    hairMat: mats.queenHair,
    capeMat: mats.queenCape,
    skirtScale: 1.06,
    capeEnabled: true,
    nameY: 4.18,
    seed: 0.4,
  });
  const builtShangze = buildPrinceRig({
    role: 'shangze',
    coatMat: mats.shangzeCoat,
    capeMat: mats.shangzeCape,
    hairMat: mats.shangzeHair,
    accentMat: mats.imperialGold,
    trimJewel: mats.jewelRuby,
    scaleY: 1.03,
    capeEnabled: true,
    seed: 0.9,
  });
  const builtDandan = buildFemaleRoyal({
    role: 'dandan',
    gownMat: mats.dandanGown,
    trimMat: mats.princessGownTrim,
    hairMat: mats.dandanHair,
    capeMat: mats.queenCape,
    skirtScale: 0.92,
    capeEnabled: false,
    nameY: 3.88,
    seed: 1.3,
  });
  const builtWenxing = buildPrinceRig({
    role: 'wenxing',
    coatMat: mats.wenxingCoat,
    capeMat: mats.princeCape,
    hairMat: mats.wenxingHair,
    accentMat: mats.gold,
    trimJewel: mats.jewelSapphire,
    scaleY: 1.0,
    capeEnabled: true,
    seed: 1.8,
  });
  const builtShanshan = buildFemaleRoyal({
    role: 'shanshan',
    gownMat: mats.shanshanGown,
    trimMat: mats.kuromiPink,
    hairMat: mats.shanshanHair,
    capeMat: mats.shanshanCape,
    skirtScale: 0.95,
    capeEnabled: true,
    nameY: 3.96,
    seed: 2.2,
  });
  const builtJin = buildPrinceRig({
    role: 'jin',
    coatMat: mats.jinCoat,
    capeMat: mats.jinCape,
    hairMat: mats.jinHair,
    accentMat: mats.imperialGold,
    trimJewel: mats.jewelRuby,
    scaleY: 1.01,
    capeEnabled: true,
    seed: 2.7,
  });
  const builtGardener = buildGardener();
  const builtMessenger = buildMessenger();

  const makeLoop = (curvePts: THREE.Vector3[]): [number, number][] => curvePts.map((p) => [p.x, p.z]);

  const toHex = (col: THREE.Color): string => `#${col.getHexString()}`;

  type BuiltActorParts = Omit<
    ReturnType<typeof buildFemaleRoyal>,
    'capeObj' | 'leftLeg' | 'rightLeg'
  > & {
    capeObj?: THREE.Group;
    leftLeg?: THREE.Group;
    rightLeg?: THREE.Group;
  };

  const makeActor = (
    role: PlayableRole,
    built: BuiltActorParts,
    zone: SceneZone,
    startX: number,
    startZ: number,
    startYaw: number,
    walkSpeed: number,
    exteriorLoop: [number, number][],
    interiorLoop: [number, number][]
  ): ActorInstance => {
    const meta = ROLE_META[role];
    const parent = zone === 'exterior' ? extActorsGroup : intActorsGroup;
    const col = zone === 'exterior' ? extCollision : intCollision;
    built.group.position.set(startX, col.getGroundHeight(startX, startZ), startZ);
    built.group.rotation.y = startYaw;
    built.group.add(createContactShadowDisc(mats.contactShadow, 0.56));
    parent.add(built.group);
    col.setDynamicActor(role, startX, startZ, meta.radius);

    const makeup = getDefaultMakeupForRole(role);
    const defaultStyle: CharacterCustomStyle = {
      outfitColor: toHex(built.customMats.outfitMat.color),
      accentColor: toHex(built.customMats.accentMat.color),
      capeEnabled: built.capeObj ? built.capeObj.visible : false,
      capeColor: toHex(built.customMats.capeMat.color),
      hairColor: toHex(built.customMats.hairMat.color),
      hairStyle: meta.defaultHair,
      hatStyle: 'default',
      eyeColor: makeup.eyeColor,
      lipColor: makeup.lipColor,
      blushStyle: makeup.blushStyle,
      eyeshadowColor: makeup.eyeshadowColor,
    };

    const inst: ActorInstance = {
      role,
      meta,
      group: built.group,
      rig: built.rig,
      headHandle: built.headHandle,
      nameplate: built.nameplate,
      speechBubble: built.speechBubble,
      emote: built.emote,
      customMats: built.customMats,
      hairGroups: built.hairGroups,
      hatGroups: built.hatGroups,
      capeObj: built.capeObj,
      defaultStyle,
      currentStyle: { ...defaultStyle },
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
      exprTimer: 0,
      animPhase: Math.random() * Math.PI * 2,
      poseState: { spinePitch: 0, leftArmX: -0.22, rightArmX: -0.22, leftArmZ: -0.16, rightArmZ: 0.16 },
      customJoints: { leftLeg: built.leftLeg, rightLeg: built.rightLeg },
    };
    applyVisibilityStyle(inst, inst.currentStyle);
    return inst;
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
      5.6,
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
      4.6,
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
      4.5,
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
      4.6,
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
      4.6,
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
      4.6,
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
      3.8,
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
      4.2,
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

  const triggerExpression = (
    role: PlayableRole,
    expr: ExpressionType,
    icon?: string,
    durationSec = 4.2
  ) => {
    const a = actors[role];
    a.headHandle.setExpression(expr);
    a.exprTimer = durationSec;
    if (icon) a.emote.show(icon, Math.min(durationSec, 3.2));
  };

  const animateActorLimbs = (
    a: ActorInstance,
    simDt: number,
    simElapsed: number,
    isMoving: boolean,
    isBlessing: boolean,
    isWaltz: boolean,
    isChatting: boolean,
    lookWorld: THREE.Vector3 | null,
    motionOverride?: ActivePlayerMotionOverride
  ) => {
    const j = a.rig.joints;
    const col = a.zone === 'exterior' ? extCollision : intCollision;
    const baseY = motionOverride ? motionOverride.y : col.getGroundHeight(a.group.position.x, a.group.position.z);
    const lerpK = Math.min(1, simDt * 8.5);
    const mState = motionOverride?.state;

    let bobY = motionOverride ? 0 : Math.sin(simElapsed * 1.45 + a.animPhase) * 0.014;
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
    } else if (mState === 'glide') {
      bobY = Math.sin(simElapsed * 3.0) * 0.06;
      targetSpinePitch = 0.22;
      targetArmLX = -2.35;
      targetArmRX = -2.35;
      targetArmLZ = -0.45;
      targetArmRZ = 0.45;
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x = 0.28;
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x = 0.12;
    } else if (mState === 'jump') {
      targetSpinePitch = 0.08;
      targetArmLX = -0.95;
      targetArmRX = -0.95;
      targetArmLZ = -0.38;
      targetArmRZ = 0.38;
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x = -0.36;
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x = 0.24;
    } else if (mState === 'swim') {
      const stroke = simElapsed * 4.4;
      targetSpinePitch = 0.42;
      targetArmLX = -1.45 + Math.sin(stroke) * 0.55;
      targetArmRX = -1.45 + Math.sin(stroke + Math.PI) * 0.55;
      targetArmLZ = -0.52;
      targetArmRZ = 0.52;
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x = Math.sin(stroke * 1.4) * 0.32;
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x = -Math.sin(stroke * 1.4) * 0.32;
    } else if (mState === 'drive') {
      targetSpinePitch = 0.06;
      targetArmLX = -1.15;
      targetArmRX = -1.15;
      targetArmLZ = -0.18;
      targetArmRZ = 0.18;
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x = -1.15;
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x = -1.15;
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
    } else if (isMoving || mState === 'sprint' || mState === 'walk') {
      const sprintMul = mState === 'sprint' ? 1.65 : 1.0;
      const stride = simElapsed * 4.8 * sprintMul + a.animPhase;
      bobY = Math.abs(Math.sin(stride)) * (mState === 'sprint' ? 0.09 : 0.048);
      const swing = Math.sin(stride);
      targetSpinePitch = mState === 'sprint' ? 0.16 : 0.045;
      targetArmLX = -swing * (mState === 'sprint' ? 0.65 : 0.32);
      targetArmRX = swing * (mState === 'sprint' ? 0.65 : 0.32);
      if (a.customJoints.leftLeg) a.customJoints.leftLeg.rotation.x = swing * (mState === 'sprint' ? 0.62 : 0.34);
      if (a.customJoints.rightLeg) a.customJoints.rightLeg.rotation.x = -swing * (mState === 'sprint' ? 0.62 : 0.34);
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
      if (j.leftForearm) j.leftForearm.rotation.x = isMoving || mState === 'sprint' ? -0.22 : -0.1;
      if (j.rightForearm) j.rightForearm.rotation.x = isMoving || mState === 'sprint' ? -0.22 : -0.1;
      const windFlutter = mState === 'glide' || mState === 'sprint' || mState === 'drive' ? 0.36 : isMoving ? 0.18 : 0.04;
      if (j.cape) j.cape.rotation.x = 0.12 + windFlutter + Math.sin(simElapsed * (windFlutter > 0.25 ? 6.5 : 1.8) + a.animPhase) * 0.06;
      if (j.hairBack) j.hairBack.rotation.x = 0.07 + windFlutter * 0.55 + Math.sin(simElapsed * 2.4 + a.animPhase) * 0.04;
    }

    a.rig.updateLookAt(simDt, lookWorld);
    a.rig.updateBlinkAndExternal(simDt, simElapsed);
    a.speechBubble.update(simDt);
    a.emote.update(simDt, simElapsed);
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
      triggerExpression(target.role, 'happy', '✨', 3.2);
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

    triggerExpression,

    applyCustomStyle(role: PlayableRole, partial: Partial<CharacterCustomStyle>): CharacterCustomStyle {
      const a = actors[role];
      a.currentStyle = { ...a.currentStyle, ...partial };
      applyVisibilityStyle(a, a.currentStyle);
      return { ...a.currentStyle };
    },

    getCustomStyle(role: PlayableRole): CharacterCustomStyle {
      return { ...actors[role].currentStyle };
    },

    resetCustomStyle(role: PlayableRole): CharacterCustomStyle {
      const a = actors[role];
      a.currentStyle = { ...a.defaultStyle };
      applyVisibilityStyle(a, a.currentStyle);
      return { ...a.currentStyle };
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
      activeZone: SceneZone,
      activeMotion?: ActivePlayerMotionOverride
    ) {
      if (magicSpinTimer > 0) {
        magicSpinTimer = Math.max(0, magicSpinTimer - simDt);
        const tNorm = 1 - magicSpinTimer / 1.45;
        blessHaloMat.opacity = Math.sin(tNorm * Math.PI) * 0.85;
        blessHalo.scale.setScalar(0.85 + tNorm * 1.15);
      } else {
        blessHaloMat.opacity = 0;
      }

      const activeActor = actors[activeRole];
      const hasManualInput =
        mode === 'play' && (moveVec.lengthSq() > 0.0001 || Boolean(activeMotion?.isControlling));
      if (hasManualInput) manualCooldown = 5.5;
      else if (manualCooldown > 0) manualCooldown = Math.max(0, manualCooldown - simDt);

      for (const a of allActors) {
        if (a.zone !== activeZone) continue;
        const col = a.zone === 'exterior' ? extCollision : intCollision;
        const isActive = a.role === activeRole;
        const isBlessing = isActive && magicSpinTimer > 0;

        if (a.exprTimer > 0) {
          a.exprTimer = Math.max(0, a.exprTimer - simDt);
          if (a.exprTimer === 0) a.headHandle.setExpression('neutral');
        }

        if (a.chatTimer > 0) {
          a.chatTimer = Math.max(0, a.chatTimer - simDt);
          if (a.chatTimer === 0) a.chatTargetRole = null;
        }

        if (isActive && mode === 'play' && activeMotion && activeMotion.isControlling) {
          a.chatTargetRole = null;
          a.chatTimer = 0;
          a.group.position.x = activeMotion.x;
          a.group.position.y = activeMotion.y;
          a.group.position.z = activeMotion.z;
          a.group.rotation.y = activeMotion.yaw;
          if (activeMotion.state === 'drive') {
            col.removeDynamicActor(a.role);
          } else {
            col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
          }
          animateActorLimbs(
            a,
            simDt,
            simElapsed,
            activeMotion.state === 'walk' || activeMotion.state === 'sprint',
            isBlessing,
            false,
            false,
            null,
            activeMotion
          );
          continue;
        }

        if (isActive && mode === 'play' && hasManualInput) {
          a.chatTargetRole = null;
          a.chatTimer = 0;
          const norm = moveVec.clone().normalize();
          const mag = Math.min(1, moveVec.length());
          const step = a.walkSpeed * mag * simDt;
          const next = col.resolveMovement(
            a.group.position.x + norm.x * step,
            a.group.position.z + norm.z * step,
            a.meta.radius,
            a.role
          );
          a.group.position.x = next.x;
          a.group.position.z = next.z;
          const targetYaw = Math.atan2(norm.x, norm.z);
          a.group.rotation.y = lerpAngle(a.group.rotation.y, targetYaw, Math.min(1, simDt * 10.0));
          col.setDynamicActor(a.role, a.group.position.x, a.group.position.z, a.meta.radius);
          animateActorLimbs(a, simDt, simElapsed, true, isBlessing, false, false, null);
          continue;
        }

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
        a.customMats.outfitMat.dispose();
        a.customMats.accentMat.dispose();
        a.customMats.capeMat.dispose();
        a.customMats.hairMat.dispose();
        a.rig.dispose();
      }
    },
  };
}

export { ROOM_SPAWNS };
