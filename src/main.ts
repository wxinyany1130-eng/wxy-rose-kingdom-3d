import * as THREE from 'three';
import './styles/main.css';
import type {
  AnyActorRole,
  CameraPresetKey,
  CharacterRole,
  ControlMode,
  ExpressionType,
  PlayableRole,
  QualityMode,
  RegionId,
  RenderMode,
  RoomId,
  SceneZone,
  TimeOfDay,
  WeatherMode,
} from './types';
import { createEnvironmentMaps } from './engine/EnvironmentMaps';
import { KingdomLighting } from './engine/Lighting';
import { PerformanceManager } from './engine/PerformanceManager';
import { PostProcessingPipeline } from './engine/PostProcessing';
import { createPbrMaterialLibrary } from './materials/PbrMaterialLibrary';
import { createSkySystem } from './materials/SkyShader';
import { CollisionWorld } from './scene/CollisionSystem';
import { createRoseGeometry } from './scene/GeometryFactories';
import { buildTerrainAndMoat } from './scene/TerrainAndMoat';
import { buildCastle } from './scene/CastleBuilder';
import { buildPrincessTower } from './scene/PrincessTower';
import { buildDancePlazaAndLanterns } from './scene/DancePlaza';
import { createStrollPaths } from './scene/StrollPaths';
import { buildRoseGarden } from './scene/RoseGarden';
import { buildCarriageRig } from './scene/CarriageRig';
import { buildDistantKingdom } from './scene/DistantKingdom';
import { buildOpenWorldLandmarks } from './scene/OpenWorldLandmarks';
import { getRegionAt } from './scene/WorldRegions';
import { buildCastleInterior, ROOM_SPAWNS } from './scene/CastleInterior';
import { createAtmosphereParticles } from './scene/AtmosphereParticles';
import { batchStaticMeshes } from './scene/StaticBatcher';
import { createSculptedHeadGeometry } from './characters/FaceAndHeadBuilder';
import {
  createCharacterManager,
  ROLE_META,
  type ActivePlayerMotionOverride,
} from './characters/CharacterManager';
import { createTownNPCs, TOWN_NPC_META } from './characters/TownNPCs';
import { CharacterCustomizer } from './characters/CharacterCustomizer';
import { CharacterModelLoader } from './characters/ModelLoader';
import { AudioSystem } from './game/AudioSystem';
import { CameraController } from './game/CameraController';
import { AutonomousDialogueEngine } from './game/AutonomousDialogue';
import { StorySystem } from './game/StorySystem';
import { MiniGameManager } from './game/MiniGames';
import { QuestsAndDialogueSystem } from './game/QuestsAndDialogue';
import { PlayerExplorationController } from './game/PlayerExplorationController';
import { VehicleSystem } from './game/VehicleSystem';
import { CelebrationHeatSystem } from './game/CelebrationHeatSystem';
import { HudController } from './ui/HudController';
import { WorldMapUI } from './ui/WorldMapUI';
import { ViewportModeController } from './ui/ViewportModes';

const container = document.getElementById('canvas-container')!;
const zoneFadeEl = document.getElementById('zone-fade')!;
const isMobile = window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent);

const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: false,
});
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.2 : 1.65));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe6ac94, 0.0024);
let lastSceneDrawCalls = 0;
scene.onAfterRender = () => {
  lastSceneDrawCalls = renderer.info.render.calls;
};

const camera = new THREE.PerspectiveCamera(
  48,
  window.innerWidth / window.innerHeight,
  0.25,
  860
);

const envBundle = createEnvironmentMaps(renderer);
scene.environment = envBundle.maps.sunset;

const lighting = new KingdomLighting(scene, isMobile);
const postProcessing = new PostProcessingPipeline(renderer, scene, camera, isMobile);
const perfManager = new PerformanceManager(postProcessing, isMobile);
const skySystem = createSkySystem(scene, isMobile);
const mats = createPbrMaterialLibrary(isMobile);
void mats.loadExternalOverrides();

const sharedRoseGeo = createRoseGeometry();
const femaleHeadGeo = createSculptedHeadGeometry(0.285, false);
const maleHeadGeo = createSculptedHeadGeometry(0.295, true);

const worldGroup = new THREE.Group();
scene.add(worldGroup);

const extSceneGroup = new THREE.Group();
worldGroup.add(extSceneGroup);

const intSceneGroup = new THREE.Group();
intSceneGroup.visible = false;
worldGroup.add(intSceneGroup);

const nameplates: THREE.Sprite[] = [];
const extCollision = new CollisionWorld('exterior');

const terrain = buildTerrainAndMoat(extSceneGroup, mats, extCollision);
extCollision.setDrivewayCurve(terrain.drivewayCurve);
extCollision.setTownRoadCurve(terrain.townRoadCurve);

const castleBuilder = buildCastle(extSceneGroup, mats, nameplates);
const princessTower = buildPrincessTower(
  castleBuilder.castleGroup,
  mats,
  sharedRoseGeo,
  femaleHeadGeo,
  castleBuilder.flags
);
batchStaticMeshes(castleBuilder.castleGroup);
const dancePlaza = buildDancePlazaAndLanterns(extSceneGroup, mats, sharedRoseGeo, extCollision);
lighting.setDanceLight(dancePlaza.danceLight);
lighting.setSharedLanternLight(dancePlaza.sharedLanternLight);

const strollPaths = createStrollPaths();
const roseGarden = buildRoseGarden(
  extSceneGroup,
  mats,
  sharedRoseGeo,
  extCollision,
  [...strollPaths.allSampled, terrain.townRoadCurve.getPoints(48)],
  dancePlaza.lanternLocations,
  isMobile
);
const carriage = buildCarriageRig(
  extSceneGroup,
  mats,
  terrain.drivewayCurve,
  maleHeadGeo,
  extCollision
);
const distantKingdom = buildDistantKingdom(extSceneGroup, mats, extCollision, nameplates);
const landmarks = buildOpenWorldLandmarks(extSceneGroup, mats, sharedRoseGeo, extCollision, nameplates);
const interior = buildCastleInterior(intSceneGroup, mats, sharedRoseGeo, nameplates);
const atmosphere = createAtmosphereParticles(scene);

const extActorsGroup = new THREE.Group();
extSceneGroup.add(extActorsGroup);
const intActorsGroup = new THREE.Group();
intSceneGroup.add(intActorsGroup);

const chars = createCharacterManager(
  extActorsGroup,
  intActorsGroup,
  mats,
  femaleHeadGeo,
  maleHeadGeo,
  sharedRoseGeo,
  nameplates,
  extCollision,
  interior.collision,
  strollPaths
);

const townNpcs = createTownNPCs(
  extSceneGroup,
  mats,
  femaleHeadGeo,
  maleHeadGeo,
  nameplates,
  extCollision
);

const stories = new StorySystem();
const audio = new AudioSystem();
const cameraCtrl = new CameraController(camera, renderer.domElement);
const viewportModes = new ViewportModeController(worldGroup, mats, postProcessing);

let activeZone: SceneZone = 'exterior';
let activeMode: ControlMode = 'play';
let currentTime: TimeOfDay = 'sunset';
let currentWeather: WeatherMode = 'clear';
let autoDayCycle = false;
let dayCycleTimer = 0;
let lastRoomId: RoomId = 'garden';
let lastRegionId: RegionId = 'castle_garden';
let portalCooldown = 0;
let sprintButtonHeld = false;
let pendingJumpPress = false;
let pendingSkillPress = false;
let pendingHornPress = false;

let animSpeed = 1.0;
let animateCarriage = true;
let showPetals = true;
let animateDance = true;
let labelsVisible = true;
let nearTownLod = false;
townNpcs.setDistanceLod(nearTownLod, labelsVisible);

const emoteCycle: Array<{ expr: ExpressionType; icon: string; label: string }> = [
  { expr: 'happy', icon: '😊', label: '开心微笑' },
  { expr: 'love', icon: '💖', label: '心动爱意' },
  { expr: 'shy', icon: '🌸', label: '害羞脸红' },
  { expr: 'surprised', icon: '😮', label: '惊喜惊讶' },
  { expr: 'proud', icon: '👑', label: '自信神采' },
];
let emoteIdx = 0;

let hud!: HudController;

const celebration = new CelebrationHeatSystem(scene, () => audio.playFireworkPop());

const vehicles = new VehicleSystem(extSceneGroup, mats, extCollision, {
  onEnterVehicle: (name, type) => {
    audio.playChimeNotes([523.25, 659.25, 783.99], 0.06);
    celebration.addHype(10, chars.getActiveActor().group.position);
    hud.showToast(
      type === 'boat'
        ? `🚤 已驾驶「${name}」！WASD冲浪 · Shift氮气 · F下船`
        : type === 'unicorn'
          ? `🦄 已召唤「${name}」！WASD飞驰 · Space凌空跃起 · Shift冲刺`
          : `🏎 已上车「${name}」！WASD驾驶 · Shift氮气 · Space漂移 · H鸣笛 · F下车`
    );
  },
  onExitVehicle: (name) => {
    hud.showToast(`🚶 已离开「${name}」，继续徒步自由探索~`);
  },
  onHorn: (type) => {
    audio.playVehicleHorn(type);
    const pos = chars.getActiveActor().group.position;
    atmosphere.triggerRoseBurst(pos, 0x62f2ff);
    celebration.addHype(8, pos);
  },
  onDriftOrBoost: (pos, intensity) => {
    atmosphere.triggerRoseBurst(pos, intensity > 1.0 ? 0x62f2ff : 0xff7cc8);
    celebration.addHype(6 * intensity, pos);
  },
});

const exploration = new PlayerExplorationController(mats, {
  getWindLiftAt: (pos) => landmarks.getWindLiftAt(pos),
  onJump: () => audio.playJumpSound(),
  onGlideOpen: () => {
    audio.playGlideOpenSound();
    hud.showToast('🪽 展开玫瑰星光风之翼！空中自由翱翔（再按 Space 收翼）', 2.2);
  },
  onElementalSkill: (pos) => {
    audio.playElementalSkillSound();
    atmosphere.triggerRoseBurst(pos, 0xff82c8);
    celebration.addHype(14, pos);
    hud.showToast('🌸 施放「花瓣疾风」！御风腾空滑翔~', 2.0);
  },
  onWorldRimTouch: () => {
    hud.showToast('🌊 前方已是迷雾星海边境，调头返回玫瑰王国吧~', 2.8);
  },
  onSplash: (pos) => {
    atmosphere.triggerRoseBurst(pos, 0x9ceeff);
  },
});
exploration.attachGliderTo(chars.getActiveActor().group);

const customizer = new CharacterCustomizer(chars, (msg) => hud.showToast(msg));

const ambientDialogue = new AutonomousDialogueEngine(chars, townNpcs, {
  onAmbientLine: (speakerRole: AnyActorRole, speakerName: string, text: string) => {
    hud.setAmbientChat(speakerRole, speakerName, text);
  },
  triggerRoseBurst: (origin, colorHex) => atmosphere.triggerRoseBurst(origin, colorHex),
});

let questSystem!: QuestsAndDialogueSystem;
const miniGames = new MiniGameManager({
  extSceneGroup,
  intSceneGroup,
  extCollision,
  intCollision: interior.collision,
  mats,
  audio,
  getActiveZone: () => activeZone,
  getActivePos: () => chars.getActiveActor().group.position,
  triggerRoseBurst: (origin, colorHex) => atmosphere.triggerRoseBurst(origin, colorHex),
  showToast: (msg) => hud.showToast(msg),
  onMiniGameWin: (_id, gain) => questSystem.recordMiniGameWin(gain),
});

function setSceneZone(zone: SceneZone, customPos?: { x: number; z: number; yaw?: number }): void {
  vehicles.forceDismount();
  activeZone = zone;
  portalCooldown = 1.6;
  extSceneGroup.visible = zone === 'exterior';
  intSceneGroup.visible = zone === 'interior';
  interior.interiorGroup.visible = zone === 'interior';

  zoneFadeEl.style.opacity = '0.55';
  window.setTimeout(() => {
    zoneFadeEl.style.opacity = '0';
  }, 180);

  const actor = chars.getActiveActor();
  if (customPos) {
    chars.moveActorTo(actor.role, zone, customPos.x, customPos.z, customPos.yaw, false);
  } else if (zone === 'interior') {
    chars.moveActorTo(actor.role, 'interior', 0, 9.4, Math.PI, false);
  } else {
    chars.moveActorTo(actor.role, 'exterior', 0, 11.4, 0, false);
  }
  exploration.resetAirborne(actor.group.position.y);

  if (zone === 'interior') {
    questSystem.markCastleVisited();
  }

  lighting.setZoneLighting(zone);
  renderer.shadowMap.needsUpdate = true;
  hud.setZoneUI(zone);
  lastRoomId = interior.getRoomAt(zone, actor.group.position.x, actor.group.position.z);
  hud.setRoomBadge(lastRoomId, interior.getRoomDisplayName(lastRoomId));
  cameraCtrl.snapToActor(actor.group.position, zone);
}

function teleportToCoords(x: number, z: number, label: string, yaw = 0): void {
  vehicles.forceDismount();
  activeMode = 'play';
  const active = chars.getActiveActor();
  chars.moveActorTo(active.role, 'exterior', x, z, yaw, false);
  exploration.resetAirborne(active.group.position.y);
  activeZone = 'exterior';
  portalCooldown = 1.4;
  extSceneGroup.visible = true;
  intSceneGroup.visible = false;
  interior.interiorGroup.visible = false;
  lighting.setZoneLighting('exterior');
  renderer.shadowMap.needsUpdate = true;
  cameraCtrl.setMode('play', active.group.position, 'exterior');
  cameraCtrl.snapToActor(active.group.position, 'exterior');
  hud.setControlMode('play', active.meta.shortTitle);
  hud.setZoneUI('exterior');
  const reg = getRegionAt(x, z);
  lastRegionId = reg.id;
  questSystem.recordRegionDiscovered(reg.id);
  hud.setRoomBadge(interior.getRoomAt('exterior', x, z), `${reg.emoji} ${reg.name}`);
  worldMap.showRegionBanner(reg);
  atmosphere.triggerRoseBurst(active.group.position, 0x62f2ff);
  audio.playChimeNotes([523.25, 783.99, 1046.5], 0.06);
  hud.showToast(`🌀 已传送至「${label}」！`);
}

function teleportToRoom(room: RoomId): void {
  vehicles.forceDismount();
  const spawn = ROOM_SPAWNS[room];
  const isInterior = room === 'hall' || room === 'suite_queen' || room === 'suite_dandan' || room === 'suite_shanshan';
  const targetZone: SceneZone = isInterior ? 'interior' : 'exterior';
  activeMode = 'play';
  const active = chars.getActiveActor();
  chars.moveActorTo(active.role, targetZone, spawn.x, spawn.z, spawn.yaw, isInterior);
  exploration.resetAirborne(active.group.position.y);
  activeZone = targetZone;
  portalCooldown = 1.6;
  extSceneGroup.visible = targetZone === 'exterior';
  intSceneGroup.visible = targetZone === 'interior';
  interior.interiorGroup.visible = targetZone === 'interior';
  if (targetZone === 'interior') questSystem.markCastleVisited();
  if (room === 'town') questSystem.markTownVisited();

  lighting.setZoneLighting(activeZone);
  renderer.shadowMap.needsUpdate = true;
  cameraCtrl.setMode('play', active.group.position, activeZone);
  cameraCtrl.snapToActor(active.group.position, activeZone);
  hud.setControlMode('play', active.meta.shortTitle);
  hud.setZoneUI(activeZone);
  lastRoomId = room;
  hud.setRoomBadge(room, interior.getRoomDisplayName(room));
  if (targetZone === 'exterior') {
    const reg = getRegionAt(spawn.x, spawn.z);
    lastRegionId = reg.id;
    questSystem.recordRegionDiscovered(reg.id);
    worldMap.showRegionBanner(reg);
  }
  hud.showToast(`✨ 已传送至「${spawn.label}」！`);
}

questSystem = new QuestsAndDialogueSystem({
  chars,
  townNpcs,
  stories,
  landmarks,
  getActiveZone: () => activeZone,
  enterInterior: () => setSceneZone('interior', { x: 0, z: 9.4, yaw: Math.PI }),
  exitInterior: () => setSceneZone('exterior', { x: 0, z: 11.4, yaw: 0 }),
  pianoPos: interior.pianoPos,
  gameTablePos: interior.gameTablePos,
  exitPortalPos: interior.exitPortalPos,
  blessingLanterns: dancePlaza.blessingLanterns,
  lightLantern: dancePlaza.lightLantern,
  audio,
  triggerRoseBurst: (origin, colorHex) => atmosphere.triggerRoseBurst(origin, colorHex),
  onHypeGain: (amount, origin) => {
    celebration.addHype(amount, origin);
  },
  openMiniGameHub: () => miniGames.openHub(),
  openWardrobeStudio: () => customizer.open(chars.getActiveRole()),
  startMiniGame: (id) => miniGames.startGame(id),
  showToast: (msg) => hud.showToast(msg),
  openDialogue: (speaker, text) => hud.openDialogue(speaker, text),
  onQuestUpdated: (happiness, quests) => hud.updateQuestUI(happiness, quests),
});

function selectPlayableRole(role: PlayableRole, inPlace = false): void {
  if (vehicles.isDriving()) {
    handleBoardVehicle();
  }
  const prevActor = chars.getActiveActor();
  const prevPos = prevActor.group.position.clone();
  const prevYaw = prevActor.group.rotation.y;

  const actor = chars.setActiveRole(role);
  const zoneChanged = actor.zone !== activeZone;
  if (inPlace && !zoneChanged) {
    // Genshin-style seamless in-place squad swap!
    chars.moveActorTo(role, activeZone, prevPos.x, prevPos.z, prevYaw, false);
    actor.group.position.y = prevPos.y;
  } else if (zoneChanged) {
    vehicles.forceDismount();
    activeZone = actor.zone;
    extSceneGroup.visible = activeZone === 'exterior';
    intSceneGroup.visible = activeZone === 'interior';
    interior.interiorGroup.visible = activeZone === 'interior';
    if (activeZone === 'interior') questSystem.markCastleVisited();
    lighting.setZoneLighting(activeZone);
    renderer.shadowMap.needsUpdate = true;
    hud.setZoneUI(activeZone);
  }
  exploration.attachGliderTo(actor.group);
  if (!inPlace || zoneChanged) {
    exploration.resetAirborne(actor.group.position.y);
  }
  activeMode = 'play';
  cameraCtrl.setMode('play', actor.group.position, activeZone);
  if (!inPlace || zoneChanged) {
    cameraCtrl.snapToActor(actor.group.position, activeZone);
  }
  atmosphere.triggerRoseBurst(actor.group.position, 0xffcce0);
  hud.setActiveCharacterUI(role, actor.meta.shortTitle, activeMode);
  hud.setControlMode('play', actor.meta.shortTitle);
  lastRoomId = interior.getRoomAt(activeZone, actor.group.position.x, actor.group.position.z);
  hud.setRoomBadge(lastRoomId, interior.getRoomDisplayName(lastRoomId));
  hud.showToast(`🎭 切换操控「${actor.meta.displayName}」！`, 2.2);
}

const worldMap = new WorldMapUI(landmarks, {
  onTeleportWaypoint: (wp) => {
    if (!wp.lit && landmarks.activateWaypoint(wp)) {
      questSystem.quests.waypointsLit++;
      questSystem.happiness += 25;
      questSystem.quests.starlightCoins += 100;
      hud.updateQuestUI(questSystem.happiness, questSystem.quests);
      celebration.addHype(22, wp.worldPos);
    }
    teleportToCoords(wp.def.x + 2.8, wp.def.z + 2.8, wp.def.name);
  },
  onSetBeacon: (x, z) => {
    landmarks.setBeacon(x, z);
    const reg = getRegionAt(x, z);
    audio.playNote(783.99, 0.25, 'sine', 0.06);
    hud.showToast(`📍 已在「${reg.name}」竖起 3D 通天导航光柱！按罗盘方向前进`);
  },
  onClearBeacon: () => {
    landmarks.clearBeacon();
    hud.showToast('📍 已清除 3D 导航光柱', 1.8);
  },
  onSelectRoleFromWheel: (role) => selectPlayableRole(role, true),
});

function triggerRoseMagic(): void {
  if (!exploration.triggerBurstCooldown()) {
    hud.showToast('✨ 玫瑰星河爆发充能中，稍候片刻即可再次施放~', 1.4);
    return;
  }
  const active = chars.getActiveActor();
  if (!vehicles.isDriving()) {
    chars.triggerBless(active.role);
  }
  atmosphere.triggerRoseBurst(active.group.position, 0xffd28a);
  audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);
  celebration.addHype(22, active.group.position);
  hud.showToast(`✨ ${active.meta.shortTitle} 施放了「玫瑰星河爆发」！`);
}

function handleBoardVehicle(): void {
  if (activeZone !== 'exterior') {
    hud.showToast('🏰 室内不可驾驶载具，请先走出城堡花园~');
    return;
  }
  const active = chars.getActiveActor();
  const res = vehicles.toggleBoardOrExit(active.group.position, activeZone, extCollision);
  if (res.exitPos) {
    chars.moveActorTo(active.role, 'exterior', res.exitPos.x, res.exitPos.z, active.group.rotation.y, false);
    exploration.resetAirborne(res.exitPos.y);
  } else if (res.boarded) {
    exploration.resetAirborne(active.group.position.y);
  } else {
    hud.showToast('🏎 附近没有载具，可走近超跑/马车/快艇，或按 V 一键召唤独角兽！');
  }
}

function handleSummonUnicorn(): void {
  if (activeZone !== 'exterior') {
    hud.showToast('🏰 请先走出城堡再召唤星光独角兽~');
    return;
  }
  const active = chars.getActiveActor();
  const res = vehicles.toggleSummonUnicorn(
    active.group.position,
    active.group.rotation.y,
    activeZone,
    extCollision
  );
  if (res.exitPos) {
    chars.moveActorTo(active.role, 'exterior', res.exitPos.x, res.exitPos.z, active.group.rotation.y, false);
    exploration.resetAirborne(res.exitPos.y);
  } else if (res.mounted) {
    exploration.resetAirborne(active.group.position.y);
    atmosphere.triggerRoseBurst(active.group.position, 0xffb3ec);
  }
}

function cycleEmote(): void {
  const item = emoteCycle[emoteIdx % emoteCycle.length];
  emoteIdx++;
  const active = chars.getActiveActor();
  chars.triggerExpression(active.role, item.expr, item.icon, 4.2);
  audio.playNote(659.25, 0.22, 'sine', 0.05);
  hud.showToast(`${item.icon} ${active.meta.shortTitle} 摆出了「${item.label}」表情！`);
}

const modelLoader = new CharacterModelLoader();
void modelLoader.loadConfiguredSlots((role, handle) => {
  chars.royalRigs[role].attachExternalModel(handle);
  viewportModes.reapplyCurrentMode();
});

function syncWaterFogFromScene(): void {
  if (scene.fog instanceof THREE.FogExp2) {
    mats.waterShader.setFog(scene.fog.color.getHex(), scene.fog.density);
  }
}

function applyTimeOfDay(time: TimeOfDay): void {
  currentTime = time;
  scene.environment = envBundle.maps[time];
  lighting.applyTimePreset(time);
  skySystem.applyTimePreset(time);
  mats.applyTimePreset(time);
  syncWaterFogFromScene();
  postProcessing.setTimePreset(time);
  ambientDialogue.setTimeOfDay(time);
  hud.setTimeButtonActive(time);
}

function applyWeather(weather: WeatherMode): void {
  currentWeather = weather;
  skySystem.setWeatherMode(weather);
  syncWaterFogFromScene();
  atmosphere.setWeatherMode(weather);
  const labels: Record<WeatherMode, string> = {
    clear: '🌤 晴朗微风',
    petals: '🌸 漫天玫瑰花雨',
    aurora: '🌈 奇幻星河极光',
    rain: '🌦 浪漫微光细雨',
  };
  hud.showToast(`天气已切换为「${labels[weather]}」`);
}

hud = new HudController({
  onEnterKingdom: () => {
    audio.setEnabled(true);
    audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.09);
    worldMap.showRegionBanner(getRegionAt(chars.getActiveActor().group.position.x, chars.getActiveActor().group.position.z));
    hud.showToast('🌹 欢迎来到 720m 无界玫瑰王国！Space跳/风翼 · F驾车 · V召唤独角兽 · M大地图');
  },
  onModeChange: (mode) => {
    activeMode = mode;
    const actor = chars.getActiveActor();
    cameraCtrl.setMode(mode, actor.group.position, activeZone);
    hud.setControlMode(mode, actor.meta.shortTitle);
  },
  onSelectCharacter: (role) => selectPlayableRole(role, true),
  onFocusSpeaker: (role) => {
    if (role in ROLE_META) {
      selectPlayableRole(role as PlayableRole, false);
    } else if (role in TOWN_NPC_META) {
      teleportToRoom('town');
      const npc = townNpcs.npcs[role as keyof typeof TOWN_NPC_META];
      cameraCtrl.snapToActor(npc.group.position, 'exterior');
      hud.showToast(`🏘 已前往玫瑰谷小镇看望 ${npc.meta.displayName}！`);
    }
  },
  onToggleZone: () => {
    setSceneZone(activeZone === 'exterior' ? 'interior' : 'exterior');
  },
  onTeleportRoom: (room) => teleportToRoom(room),
  onGatherAll: () => {
    chars.gatherAllToZone(activeZone);
    const active = chars.getActiveActor();
    atmosphere.triggerRoseBurst(active.group.position, 0xffcce0);
    hud.showToast(
      activeZone === 'interior'
        ? '🎉 全员已齐聚城堡玫瑰大厅！'
        : '🎉 全员已齐聚玫瑰花园广场！'
    );
  },
  onPresetSelect: (preset: CameraPresetKey) => {
    const p = cameraCtrl.applyPreset(preset);
    if (p.zone !== activeZone) {
      vehicles.forceDismount();
      activeZone = p.zone;
      extSceneGroup.visible = p.zone === 'exterior';
      intSceneGroup.visible = p.zone === 'interior';
      interior.interiorGroup.visible = p.zone === 'interior';
      if (p.zone === 'interior') questSystem.markCastleVisited();
      lighting.setZoneLighting(p.zone);
      renderer.shadowMap.needsUpdate = true;
      hud.setZoneUI(p.zone);
    }
    activeMode = 'free';
    cameraCtrl.setMode('free');
    hud.setControlMode('free', chars.getActiveActor().meta.shortTitle);
    hud.showToast(`📷 已切换机位：${p.label}`);
  },
  onResetCam: () => {
    activeMode = 'play';
    const active = chars.getActiveActor();
    cameraCtrl.setMode('play', active.group.position, activeZone);
    cameraCtrl.snapToActor(active.group.position, activeZone);
    hud.setControlMode('play', active.meta.shortTitle);
  },
  onRenderModeChange: (mode: RenderMode) => viewportModes.setMode(mode),
  onTimeChange: (time: TimeOfDay) => applyTimeOfDay(time),
  onWeatherChange: (weather: WeatherMode) => applyWeather(weather),
  onDayCycleToggle: (enabled) => {
    autoDayCycle = enabled;
    dayCycleTimer = 0;
    hud.showToast(enabled ? '🌓 已开启自动昼夜流转循环' : '🌓 已暂停自动昼夜循环');
  },
  onQualityModeChange: (mode: QualityMode) => {
    perfManager.setMode(mode);
    hud.showToast(`⚡ 已切换画质模式：${perfManager.getModeLabel()}`);
  },
  onAutoStrollToggle: (enabled) => chars.setAutoStroll(enabled),
  onAmbientChatToggle: (enabled) => {
    ambientDialogue.setEnabled(enabled);
    if (!enabled) hud.clearAmbientChat();
  },
  onAnimSpeedChange: (speed) => {
    animSpeed = speed;
  },
  onBloomToggle: (enabled) => postProcessing.setUserBloomEnabled(enabled),
  onColorGradeToggle: (enabled) => postProcessing.setUserColorGradeEnabled(enabled),
  onCarriageToggle: (enabled) => {
    animateCarriage = enabled;
  },
  onAutoRotateToggle: (enabled) => cameraCtrl.setAutoRotate(enabled),
  onPetalsToggle: (enabled) => {
    showPetals = enabled;
    atmosphere.setPetalsVisible(enabled);
  },
  onDanceToggle: (enabled) => {
    animateDance = enabled;
  },
  onLabelsToggle: (enabled) => {
    labelsVisible = enabled;
    for (const s of nameplates) s.visible = enabled;
    townNpcs.setDistanceLod(nearTownLod, labelsVisible);
  },
  onSoundToggle: () => {
    const next = !audio.isEnabled();
    audio.setEnabled(next);
    return next;
  },
  onSnapshot: () => {
    try {
      const dataUrl = postProcessing.captureDataUrl();
      const link = document.createElement('a');
      link.download = `wxy-rose-kingdom-${Date.now()}.png`;
      link.href = dataUrl;
      link.click();
      hud.showToast('📷 已保存高清纪念画面！');
    } catch {
      hud.showToast('📷 截图失败，请稍后重试');
    }
  },
  onTogglePhotoMode: () => {
    const next = !hud.isPhotoMode();
    hud.setPhotoMode(next);
  },
  onOpenWardrobe: () => customizer.open(chars.getActiveRole()),
  onOpenGames: () => miniGames.openHub(),
  onRoseMagic: () => triggerRoseMagic(),
  onEmoteCycle: () => cycleEmote(),
  onInteract: () => questSystem.triggerInteract(),
  onJumpOrGlide: () => {
    pendingJumpPress = true;
  },
  onSprintButtonToggle: (active) => {
    sprintButtonHeld = active;
  },
  onElementalSkill: () => {
    pendingSkillPress = true;
  },
  onSummonMount: () => handleSummonUnicorn(),
  onBoardVehicle: () => handleBoardVehicle(),
  onVehicleHorn: () => {
    pendingHornPress = true;
  },
  onZoom: (factor) => cameraCtrl.zoomBy(factor),
  onRotate: (rad) => cameraCtrl.rotateAzimuth(rad),
  onLoadModelFile: async (role: CharacterRole, file: File) => {
    try {
      hud.setModelStatus(`正在加载 ${file.name}...`);
      const height = role === 'queen' || role === 'dandan' || role === 'shanshan' ? 1.72 : 1.88;
      const handle = await modelLoader.loadFromFile(file, height);
      chars.royalRigs[role].attachExternalModel(handle);
      viewportModes.reapplyCurrentMode();
      hud.setModelStatus(`✅ 已替换 ${ROLE_META[role].shortTitle} (${file.name})`);
      hud.showToast(`👗 ${ROLE_META[role].shortTitle} 已换上外部 3D 模型！`);
    } catch {
      hud.setModelStatus(`❌ 加载 ${file.name} 失败，保留内置角色`);
      hud.showToast('模型解析失败，请确认是有效的 .glb / .vrm 文件');
    }
  },
  onResetModelRole: (role: CharacterRole) => {
    chars.royalRigs[role].revertToProcedural();
    viewportModes.reapplyCurrentMode();
    hud.setModelStatus(`已还原 ${ROLE_META[role].shortTitle} 为内置精美造型`);
  },
});

// Count scene meshes & triangles once built (and cull sub-0.45m tiny shadow casters on mobile!)
let meshCount = 0;
let triCount = 0;
worldGroup.traverse((obj) => {
  const m = obj as THREE.Mesh;
  if (m.isMesh && m.geometry) {
    meshCount++;
    const g = m.geometry;
    triCount += g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
    if (isMobile && m.castShadow && !(m as THREE.InstancedMesh).isInstancedMesh) {
      if (!g.boundingSphere) g.computeBoundingSphere();
      if ((g.boundingSphere?.radius ?? 1) < 0.45) {
        m.castShadow = false;
      }
    }
  }
});
hud.setMeshStats(meshCount, Math.round(triCount));
hud.setControlMode('play', chars.getActiveActor().meta.shortTitle);
hud.setRoomBadge('garden', interior.getRoomDisplayName('garden'));
hud.updateQuestUI(questSystem.happiness, questSystem.quests);

const welcomeOverlayEl = document.getElementById('welcome-overlay')!;
const wardrobeModalEl = document.getElementById('wardrobe-modal')!;
const minigameHubEl = document.getElementById('minigame-hub')!;

function isBlockingModalOpen(): boolean {
  return (
    !welcomeOverlayEl.classList.contains('hidden') ||
    !wardrobeModalEl.classList.contains('hidden') ||
    !minigameHubEl.classList.contains('hidden') ||
    miniGames.isAnyOverlayBlockingMovement()
  );
}

// Keyboard movement & AAA open-world hotkeys (Genshin + GTA 6)
const keysDown = new Set<string>();
const SQUAD_KEYS: Record<string, PlayableRole> = {
  Digit1: 'queen',
  Digit2: 'shangze',
  Digit3: 'dandan',
  Digit4: 'wenxing',
};

window.addEventListener('blur', () => {
  keysDown.clear();
});

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  if (e.code === 'Escape') {
    if (worldMap.isOverlayOpen()) {
      worldMap.closeMap();
      worldMap.closeWheel();
    } else if (hud.isPhotoMode()) {
      hud.setPhotoMode(false);
    }
    return;
  }

  if (isBlockingModalOpen()) return;

  if (e.code === 'KeyM' && !e.repeat) {
    e.preventDefault();
    worldMap.toggleMap();
    return;
  }
  if (e.code === 'Tab' && !e.repeat) {
    e.preventDefault();
    worldMap.toggleWheel();
    return;
  }
  if (e.code === 'KeyP' && !e.repeat) {
    hud.setPhotoMode(!hud.isPhotoMode());
    return;
  }

  if (worldMap.isOverlayOpen()) return;

  keysDown.add(e.code);

  if (activeMode !== 'play') return;

  if (e.code in SQUAD_KEYS && !e.repeat) {
    selectPlayableRole(SQUAD_KEYS[e.code], true);
  } else if (e.code === 'KeyE' && !e.repeat) {
    questSystem.triggerInteract();
  } else if (e.code === 'KeyF' && !e.repeat) {
    handleBoardVehicle();
  } else if (e.code === 'KeyV' && !e.repeat) {
    handleSummonUnicorn();
  } else if (e.code === 'KeyQ' && !e.repeat) {
    triggerRoseMagic();
  } else if (e.code === 'KeyR' && !e.repeat) {
    pendingSkillPress = true;
  } else if (e.code === 'KeyH' && !e.repeat) {
    pendingHornPress = true;
  } else if (e.code === 'Space') {
    e.preventDefault();
    if (!e.repeat) pendingJumpPress = true;
  }
});
window.addEventListener('keyup', (e) => {
  keysDown.delete(e.code);
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  postProcessing.resize(w, h);
});

// Snap initial camera cleanly to active actor
cameraCtrl.snapToActor(chars.getActiveActor().group.position, activeZone);

const moveVec = new THREE.Vector3();
let lastTs = performance.now();
let simElapsed = 0;
let frameIndex = 0;
let perfUiTimer = 0;

function animate(now: number): void {
  requestAnimationFrame(animate);
  const rawDt = Math.min(0.05, Math.max(0.001, (now - lastTs) / 1000));
  lastTs = now;
  frameIndex++;
  perfManager.tick(rawDt);

  if (portalCooldown > 0) portalCooldown = Math.max(0, portalCooldown - rawDt);

  const simDt = rawDt * animSpeed;
  simElapsed += simDt;

  if (autoDayCycle) {
    dayCycleTimer += rawDt;
    if (dayCycleTimer >= 45) {
      dayCycleTimer = 0;
      const order: TimeOfDay[] = ['sunset', 'night', 'day'];
      const nextTime = order[(order.indexOf(currentTime) + 1) % order.length];
      applyTimeOfDay(nextTime);
    }
  }

  // Compute movement input (keys + bottom-left virtual analog joystick)
  const overlayBlocks = isBlockingModalOpen() || worldMap.isOverlayOpen();
  let moveF = 0;
  let moveR = 0;
  if (!overlayBlocks) {
    if (keysDown.has('KeyW') || keysDown.has('ArrowUp')) moveF += 1;
    if (keysDown.has('KeyS') || keysDown.has('ArrowDown')) moveF -= 1;
    if (keysDown.has('KeyD') || keysDown.has('ArrowRight')) moveR += 1;
    if (keysDown.has('KeyA') || keysDown.has('ArrowLeft')) moveR -= 1;

    moveF += hud.joystickVec.y;
    moveR += hud.joystickVec.x;
    const len = Math.hypot(moveF, moveR);
    if (len > 1) {
      moveF /= len;
      moveR /= len;
    }
  }

  const sprintHeld =
    !overlayBlocks && (keysDown.has('ShiftLeft') || keysDown.has('ShiftRight') || sprintButtonHeld);
  const jumpPressedNow = !overlayBlocks && pendingJumpPress;
  const skillPressedNow = !overlayBlocks && pendingSkillPress;
  const hornPressedNow = !overlayBlocks && pendingHornPress;
  pendingJumpPress = false;
  pendingSkillPress = false;
  pendingHornPress = false;

  if (activeMode === 'free') {
    cameraCtrl.panFree(moveF, moveR, rawDt);
    moveVec.set(0, 0, 0);
  } else {
    const basis = cameraCtrl.getMovementBasis();
    moveVec
      .set(0, 0, 0)
      .addScaledVector(basis.forward, moveF)
      .addScaledVector(basis.right, moveR);
  }

  const activeActor = chars.getActiveActor();
  const activeCol = activeZone === 'exterior' ? extCollision : interior.collision;

  // Update GTA Vehicle System OR Genshin Vertical Exploration Controller!
  let activeMotion: ActivePlayerMotionOverride | undefined;
  let cameraDynSpeedRatio = 0;
  let activeVehicleYaw: number | undefined;

  if (activeMode === 'play') {
    if (vehicles.isDriving()) {
      const driveRes = vehicles.update(rawDt, simElapsed, activeZone, extCollision, {
        throttle: moveF,
        steer: moveR,
        boostHeld: sprintHeld,
        handbrakeOrJump:
          vehicles.getActiveVehicleType() === 'unicorn' ? jumpPressedNow : keysDown.has('Space'),
        hornPressed: hornPressedNow,
      });
      if (driveRes) {
        activeMotion = {
          x: driveRes.driverPos.x,
          y: driveRes.driverPos.y,
          z: driveRes.driverPos.z,
          yaw: driveRes.driverYaw,
          state: 'drive',
          speedRatio: driveRes.speedKmh / 45,
          isControlling: true,
        };
        cameraDynSpeedRatio = driveRes.speedKmh / 50;
        activeVehicleYaw = driveRes.driverYaw;
        exploration.gliderGroup.visible = false;
      }
    } else {
      vehicles.update(rawDt, simElapsed, activeZone, extCollision, {
        throttle: 0,
        steer: 0,
        boostHeld: false,
        handbrakeOrJump: false,
        hornPressed: false,
      });

      const exp = exploration.update(
        rawDt,
        simElapsed,
        activeActor.group.position,
        activeActor.group.rotation.y,
        activeActor.meta.radius,
        activeActor.role,
        activeZone,
        activeCol,
        {
          moveVec,
          sprintHeld,
          jumpPressed: jumpPressedNow,
          skillPressed: skillPressedNow,
        }
      );
      const isControlling =
        moveVec.lengthSq() > 0.0004 ||
        exp.state !== 'idle' ||
        Math.abs(exp.y - activeCol.getGroundHeight(exp.x, exp.z)) > 0.06;
      if (isControlling) {
        activeMotion = {
          x: exp.x,
          y: exp.y,
          z: exp.z,
          yaw: exp.yaw,
          state: exp.state,
          speedRatio: exp.speedRatio,
          isControlling: true,
        };
        cameraDynSpeedRatio = exp.speedRatio;
      }
    }
  }

  const ap = activeActor.group.position;
  const focusPos = activeMode === 'free' ? cameraCtrl.controls.target : ap;
  const lodScale = perfManager.getLodScale();

  // Update environment, shaders, distance LOD, landmarks, characters, Town NPCs & mini-games
  skySystem.update(simDt, simElapsed, focusPos);
  mats.update(simElapsed);
  if (activeZone === 'exterior') {
    const distTown = Math.hypot(focusPos.x - 38, focusPos.z + 58);
    const distGarden = Math.hypot(focusPos.x, focusPos.z - 12);

    if (distantKingdom.detailGroup.visible && distTown > 76 * lodScale) {
      distantKingdom.detailGroup.visible = false;
    } else if (!distantKingdom.detailGroup.visible && distTown <= 68 * lodScale) {
      distantKingdom.detailGroup.visible = true;
    }

    if (roseGarden.detailGroup.visible && distGarden > 78 * lodScale) {
      roseGarden.detailGroup.visible = false;
    } else if (!roseGarden.detailGroup.visible && distGarden <= 70 * lodScale) {
      roseGarden.detailGroup.visible = true;
    }

    const wantNearTown = distTown <= 54 * lodScale;
    const wantFarTown = distTown > 62 * lodScale;
    if (!nearTownLod && wantNearTown) {
      nearTownLod = true;
      townNpcs.setDistanceLod(true, labelsVisible);
    } else if (nearTownLod && wantFarTown) {
      nearTownLod = false;
      townNpcs.setDistanceLod(false, labelsVisible);
    }

    terrain.update(simDt, simElapsed);
    if (distGarden <= 88 * lodScale) {
      princessTower.update(simDt, simElapsed);
      roseGarden.update(simElapsed);
      carriage.update(simDt, simElapsed, animateCarriage);
      castleBuilder.flags.forEach((entry, idx) => {
        if (entry.flag) entry.flag.rotation.y = Math.sin(simElapsed * 3.1 + idx) * 0.24;
      });
    }
    distantKingdom.update(simElapsed);
    landmarks.update(rawDt, simElapsed, ap, (rc) => {
      questSystem.recordRoseculusCollected(rc.worldPos);
      audio.playRoseculusPickup();
      atmosphere.triggerRoseBurst(rc.worldPos, 0xff7cc8);
      exploration.refillStamina(50);
      hud.showToast(
        `🌹 收集到玫瑰神瞳 (${questSystem.quests.roseculi}/${landmarks.roseculi.length})！+60 星钻 · 体力回复！`
      );
    });
    townNpcs.update(simDt, simElapsed, ap, activeZone);
    dancePlaza.update(ap);
    const shadowFocusMoved = lighting.updateShadowFocus(focusPos.x, focusPos.z);
    if (shadowFocusMoved || perfManager.shouldUpdateShadowThisFrame(frameIndex)) {
      renderer.shadowMap.needsUpdate = true;
    }
  } else {
    interior.update(simElapsed);
    interior.updateRoomCulling(lastRoomId, ap.x, ap.z);
  }

  chars.update(simDt, simElapsed, moveVec, activeMode, animateDance, activeZone, activeMotion);
  atmosphere.update(rawDt, simElapsed, showPetals, focusPos);
  celebration.update(rawDt, focusPos, activeZone === 'exterior');
  ambientDialogue.update(simDt, activeZone);
  miniGames.update(rawDt, simElapsed);
  hud.updateTimers(rawDt);

  const groundAtPlayer = activeCol.getGroundHeight(ap.x, ap.z);
  const expSnap = exploration.getSnapshot(ap, groundAtPlayer);
  const vehTel = vehicles.getTelemetry(ap, activeZone);
  hud.updateExplorationHud(expSnap, vehTel, celebration.getStars(), activeMode);

  worldMap.update(rawDt, {
    playerPos: ap,
    playerYaw: activeActor.group.rotation.y,
    cameraHeadingRad: cameraCtrl.getCameraHeadingRad(),
    zone: activeZone,
    vehicles: vehicles.getMapMarkers(),
    stars: celebration.getStars(),
  });

  perfUiTimer += rawDt;
  if (perfUiTimer >= 0.5) {
    perfUiTimer = 0;
    hud.setPerfStats(
      perfManager.getFps(),
      lastSceneDrawCalls,
      perfManager.getCurrentDpr(),
      perfManager.getModeLabel()
    );
  }

  // Seamless Castle Gate <-> Hall Auto-Portal & Region Discovery Detection
  if (activeMode === 'play' && portalCooldown === 0 && !vehicles.isDriving()) {
    if (activeZone === 'exterior' && Math.abs(ap.x) <= 2.3 && ap.z <= 9.2 && ap.z >= 7.8 && ap.y < 3.5) {
      setSceneZone('interior', { x: 0, z: 9.4, yaw: Math.PI });
      hud.showToast('🚪 步入玫瑰城堡金碧大厅！三个情侣套房走廊已全部打通');
    } else if (
      activeZone === 'interior' &&
      Math.hypot(ap.x - interior.exitPortalPos.x, ap.z - interior.exitPortalPos.z) < 1.45
    ) {
      setSceneZone('exterior', { x: 0, z: 11.6, yaw: 0 });
      hud.showToast('🌿 已漫步至城堡正门外的玫瑰花园~');
    }
  }

  const currentRoom = interior.getRoomAt(activeZone, ap.x, ap.z);
  if (currentRoom !== lastRoomId) {
    lastRoomId = currentRoom;
    hud.setRoomBadge(currentRoom, interior.getRoomDisplayName(currentRoom));
    if (currentRoom === 'town') {
      questSystem.markTownVisited();
    }
  }

  if (activeZone === 'exterior') {
    const reg = getRegionAt(ap.x, ap.z);
    if (reg.id !== lastRegionId) {
      lastRegionId = reg.id;
      const isNew = questSystem.recordRegionDiscovered(reg.id);
      hud.setRoomBadge(currentRoom, `${reg.emoji} ${reg.name}`);
      worldMap.showRegionBanner(reg);
      if (isNew) {
        audio.playWaypointUnlock();
        celebration.addHype(18, ap);
        hud.showToast(`🗺 发现新区域「${reg.name}」！+80 星钻 · 幸福度 +20`);
      }
    }
  }

  // Proximity interact prompt
  const candidate = vehicles.isDriving() ? null : questSystem.getNearestInteractable();
  hud.updateInteractPrompt(candidate ? candidate.label : null);

  // Camera follow & render (with anti-clip, dynamic speed FOV & GTA vehicle chase cam!)
  cameraCtrl.update(rawDt, activeMode, activeActor.group.position, {
    speedRatio: cameraDynSpeedRatio,
    isDriving: vehicles.isDriving(),
    isGliding: expSnap.isGliding,
    vehicleYaw: activeVehicleYaw,
  });
  postProcessing.render();
}

requestAnimationFrame(animate);

// Structured verification handle for automated testing & inspection
(window as unknown as { __ROSE_KINGDOM__: unknown }).__ROSE_KINGDOM__ = {
  getState: () => {
    const ap = chars.getActiveActor().group.position;
    const reg = getRegionAt(ap.x, ap.z);
    return {
      zone: activeZone,
      room: lastRoomId,
      region: reg.id,
      regionName: reg.name,
      timeOfDay: currentTime,
      weather: currentWeather,
      activeRole: chars.getActiveRole(),
      happiness: questSystem.happiness,
      quests: { ...questSystem.quests },
      townNpcCount: townNpcs.allNpcs.length,
      actorPos: ap.toArray(),
      activeStyle: chars.getCustomStyle(chars.getActiveRole()),
      exploration: exploration.getSnapshot(ap, extCollision.getGroundHeight(ap.x, ap.z)),
      vehicle: vehicles.getTelemetry(ap, activeZone),
      hypeStars: celebration.getStars(),
      hypeScore: celebration.getHype(),
      waypointsTotal: landmarks.waypoints.length,
      roseculiTotal: landmarks.roseculi.length,
      chestsTotal: landmarks.chests.length,
    };
  },
  teleportToRoom,
  teleportToCoords,
  setWeather: (w: WeatherMode) => applyWeather(w),
  setTimeOfDay: (t: TimeOfDay) => applyTimeOfDay(t),
  openWorldMap: () => worldMap.openMap(),
  closeWorldMap: () => worldMap.closeMap(),
  openCharacterWheel: () => worldMap.openWheel(),
  closeCharacterWheel: () => worldMap.closeWheel(),
  togglePhotoMode: () => hud.setPhotoMode(!hud.isPhotoMode()),
  setBeacon: (x: number, z: number) => landmarks.setBeacon(x, z),
  boardVehicle: () => handleBoardVehicle(),
  summonUnicorn: () => handleSummonUnicorn(),
  triggerJump: () => {
    pendingJumpPress = true;
  },
  triggerElementalSkill: () => {
    pendingSkillPress = true;
  },
  triggerHorn: () => {
    pendingHornPress = true;
  },
  openWardrobe: (role?: PlayableRole) => customizer.open(role ?? chars.getActiveRole()),
  applyOutfitPreset: (presetId: string, role?: PlayableRole) =>
    customizer.applyPreset(presetId, role ?? chars.getActiveRole()),
  setActiveRole: (role: PlayableRole) => selectPlayableRole(role, true),
  interact: () => questSystem.triggerInteract(),
  triggerBless: () => triggerRoseMagic(),
  triggerEmote: (expr: ExpressionType) =>
    chars.triggerExpression(chars.getActiveRole(), expr, '✨', 4.0),
  gatherAll: () => {
    chars.gatherAllToZone(activeZone);
  },
  startMiniGame: (id: 'treasure' | 'rhythm' | 'memory' | 'quiz') => miniGames.startGame(id),
  getAllTownNpcPositions: () =>
    townNpcs.allNpcs.map((n) => ({
      role: n.role,
      name: n.meta.displayName,
      pos: n.group.position.toArray(),
    })),
  getCameraPos: () => camera.position.toArray(),
  getPerfStats: () => ({
    fps: perfManager.getFps(),
    drawCalls: lastSceneDrawCalls,
    dpr: perfManager.getCurrentDpr(),
    qualityMode: perfManager.getMode(),
    bloomActive: postProcessing.isBloomActive(),
    colorGradeActive: postProcessing.isColorGradeActive(),
    zone: activeZone,
    room: lastRoomId,
    meshCount,
    triCount: Math.round(triCount),
  }),
};
