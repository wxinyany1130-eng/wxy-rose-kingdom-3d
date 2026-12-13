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
  RenderMode,
  RoomId,
  SceneZone,
  TimeOfDay,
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
import { buildCastleInterior, ROOM_SPAWNS } from './scene/CastleInterior';
import { createAtmosphereParticles } from './scene/AtmosphereParticles';
import { batchStaticMeshes } from './scene/StaticBatcher';
import { createSculptedHeadGeometry } from './characters/FaceAndHeadBuilder';
import { createCharacterManager, ROLE_META } from './characters/CharacterManager';
import { createTownNPCs, TOWN_NPC_META } from './characters/TownNPCs';
import { CharacterCustomizer } from './characters/CharacterCustomizer';
import { CharacterModelLoader } from './characters/ModelLoader';
import { AudioSystem } from './game/AudioSystem';
import { CameraController } from './game/CameraController';
import { AutonomousDialogueEngine } from './game/AutonomousDialogue';
import { StorySystem } from './game/StorySystem';
import { MiniGameManager } from './game/MiniGames';
import { QuestsAndDialogueSystem } from './game/QuestsAndDialogue';
import { HudController } from './ui/HudController';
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
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.35 : 1.75));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.shadowMap.autoUpdate = false;
renderer.shadowMap.needsUpdate = true;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
renderer.outputColorSpace = THREE.SRGBColorSpace;
container.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.fog = new THREE.FogExp2(0xe6ac94, 0.0052);
let lastSceneDrawCalls = 0;
scene.onAfterRender = () => {
  lastSceneDrawCalls = renderer.info.render.calls;
};

const camera = new THREE.PerspectiveCamera(
  46,
  window.innerWidth / window.innerHeight,
  0.25,
  420
);

const envBundle = createEnvironmentMaps(renderer);
scene.environment = envBundle.maps.sunset;

const lighting = new KingdomLighting(scene, isMobile);
const postProcessing = new PostProcessingPipeline(renderer, scene, camera, isMobile);
const perfManager = new PerformanceManager(postProcessing, isMobile);
const skySystem = createSkySystem(scene);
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
  dancePlaza.lanternLocations
);
const carriage = buildCarriageRig(
  extSceneGroup,
  mats,
  terrain.drivewayCurve,
  maleHeadGeo,
  extCollision
);
const distantKingdom = buildDistantKingdom(extSceneGroup, mats, extCollision, nameplates);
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
let lastRoomId: RoomId = 'garden';
let portalCooldown = 0;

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

function teleportToRoom(room: RoomId): void {
  const spawn = ROOM_SPAWNS[room];
  const targetZone: SceneZone = room === 'garden' || room === 'town' ? 'exterior' : 'interior';
  activeMode = 'play';
  const active = chars.getActiveActor();
  chars.moveActorTo(active.role, targetZone, spawn.x, spawn.z, spawn.yaw, true);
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
  hud.showToast(`✨ 已传送至「${spawn.label}」！`);
}

questSystem = new QuestsAndDialogueSystem({
  chars,
  townNpcs,
  stories,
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
  openMiniGameHub: () => miniGames.openHub(),
  openWardrobeStudio: () => customizer.open(chars.getActiveRole()),
  startMiniGame: (id) => miniGames.startGame(id),
  showToast: (msg) => hud.showToast(msg),
  openDialogue: (speaker, text) => hud.openDialogue(speaker, text),
  onQuestUpdated: (happiness, quests) => hud.updateQuestUI(happiness, quests),
});

function selectPlayableRole(role: PlayableRole): void {
  const actor = chars.setActiveRole(role);
  if (actor.zone !== activeZone) {
    activeZone = actor.zone;
    extSceneGroup.visible = activeZone === 'exterior';
    intSceneGroup.visible = activeZone === 'interior';
    interior.interiorGroup.visible = activeZone === 'interior';
    if (activeZone === 'interior') questSystem.markCastleVisited();
    lighting.setZoneLighting(activeZone);
    renderer.shadowMap.needsUpdate = true;
    hud.setZoneUI(activeZone);
  }
  activeMode = 'play';
  cameraCtrl.setMode('play', actor.group.position, activeZone);
  cameraCtrl.snapToActor(actor.group.position, activeZone);
  hud.setActiveCharacterUI(role, actor.meta.shortTitle, activeMode);
  hud.setControlMode('play', actor.meta.shortTitle);
  lastRoomId = interior.getRoomAt(activeZone, actor.group.position.x, actor.group.position.z);
  hud.setRoomBadge(lastRoomId, interior.getRoomDisplayName(lastRoomId));
  hud.showToast(`🎮 现在由你亲自操控「${actor.meta.displayName}」！`);
}

function triggerRoseMagic(): void {
  const active = chars.getActiveActor();
  chars.triggerBless(active.role);
  atmosphere.triggerRoseBurst(active.group.position, 0xffd28a);
  audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);
  hud.showToast(`✨ ${active.meta.shortTitle} 施放了璀璨玫瑰祝福！`);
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

const fogColors: Record<TimeOfDay, { hex: number; density: number }> = {
  sunset: { hex: 0xe6ac94, density: 0.0052 },
  day: { hex: 0xc2e2f8, density: 0.0042 },
  night: { hex: 0x0b1024, density: 0.0075 },
};

function applyTimeOfDay(time: TimeOfDay): void {
  currentTime = time;
  scene.environment = envBundle.maps[time];
  scene.fog = new THREE.FogExp2(fogColors[time].hex, fogColors[time].density);
  lighting.applyTimePreset(time);
  skySystem.applyTimePreset(time);
  mats.applyTimePreset(time);
  postProcessing.setTimePreset(time);
  ambientDialogue.setTimeOfDay(time);
}

hud = new HudController({
  onEnterKingdom: () => {
    audio.setEnabled(true);
    audio.playChimeNotes([523.25, 659.25, 783.99], 0.1);
    hud.showToast('🌹 欢迎来到玫瑰王国！左手摇杆走动，右手滑屏丝滑转视角~');
  },
  onModeChange: (mode) => {
    activeMode = mode;
    const actor = chars.getActiveActor();
    cameraCtrl.setMode(mode, actor.group.position, activeZone);
    hud.setControlMode(mode, actor.meta.shortTitle);
  },
  onSelectCharacter: (role) => selectPlayableRole(role),
  onFocusSpeaker: (role) => {
    if (role in ROLE_META) {
      selectPlayableRole(role as PlayableRole);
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
  onOpenWardrobe: () => customizer.open(chars.getActiveRole()),
  onOpenGames: () => miniGames.openHub(),
  onRoseMagic: () => triggerRoseMagic(),
  onEmoteCycle: () => cycleEmote(),
  onInteract: () => questSystem.triggerInteract(),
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

// Count scene meshes & triangles once built
let meshCount = 0;
let triCount = 0;
worldGroup.traverse((obj) => {
  const m = obj as THREE.Mesh;
  if (m.isMesh && m.geometry) {
    meshCount++;
    const g = m.geometry;
    triCount += g.index ? g.index.count / 3 : (g.attributes.position?.count ?? 0) / 3;
  }
});
hud.setMeshStats(meshCount, Math.round(triCount));
hud.setControlMode('play', chars.getActiveActor().meta.shortTitle);
hud.setRoomBadge('garden', interior.getRoomDisplayName('garden'));
hud.updateQuestUI(questSystem.happiness, questSystem.quests);

// Keyboard movement & hotkeys
const keysDown = new Set<string>();
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement | null)?.tagName;
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;

  keysDown.add(e.code);
  if (e.code === 'KeyE') {
    questSystem.triggerInteract();
  } else if (e.code === 'Space' && !miniGames.isAnyOverlayBlockingMovement()) {
    e.preventDefault();
    triggerRoseMagic();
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

  // Compute movement input (keys + bottom-left virtual analog joystick)
  let moveF = 0;
  let moveR = 0;
  if (!miniGames.isAnyOverlayBlockingMovement()) {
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
  const ap = activeActor.group.position;
  const focusPos = activeMode === 'free' ? cameraCtrl.controls.target : ap;
  const lodScale = perfManager.getLodScale();

  // Update environment, shaders, distance LOD, characters, Town NPCs & mini-games
  skySystem.update(simDt, simElapsed);
  mats.update(simElapsed);
  if (activeZone === 'exterior') {
    const distTown = Math.hypot(focusPos.x - 38, focusPos.z + 58);
    const distGarden = Math.hypot(focusPos.x, focusPos.z - 12);

    if (distantKingdom.detailGroup.visible && distTown > 60 * lodScale) {
      distantKingdom.detailGroup.visible = false;
    } else if (!distantKingdom.detailGroup.visible && distTown <= 54 * lodScale) {
      distantKingdom.detailGroup.visible = true;
    }

    if (roseGarden.detailGroup.visible && distGarden > 63 * lodScale) {
      roseGarden.detailGroup.visible = false;
    } else if (!roseGarden.detailGroup.visible && distGarden <= 56 * lodScale) {
      roseGarden.detailGroup.visible = true;
    }

    const wantNearTown = distTown <= 46 * lodScale;
    const wantFarTown = distTown > 51 * lodScale;
    if (!nearTownLod && wantNearTown) {
      nearTownLod = true;
      townNpcs.setDistanceLod(true, labelsVisible);
    } else if (nearTownLod && wantFarTown) {
      nearTownLod = false;
      townNpcs.setDistanceLod(false, labelsVisible);
    }

    terrain.update(simDt, simElapsed);
    if (distGarden <= 66 * lodScale) {
      princessTower.update(simDt, simElapsed);
      roseGarden.update(simElapsed);
      carriage.update(simDt, simElapsed, animateCarriage);
      castleBuilder.flags.forEach((entry, idx) => {
        if (entry.flag) entry.flag.rotation.y = Math.sin(simElapsed * 3.1 + idx) * 0.24;
      });
    }
    distantKingdom.update(simElapsed);
    townNpcs.update(simDt, simElapsed, ap, activeZone);
    dancePlaza.update(ap);
    lighting.updateShadowFocus(focusPos.x, focusPos.z);
    if (perfManager.shouldUpdateShadowThisFrame(frameIndex)) {
      renderer.shadowMap.needsUpdate = true;
    }
  } else {
    interior.update(simElapsed);
    interior.updateRoomCulling(lastRoomId, ap.x, ap.z);
  }

  chars.update(simDt, simElapsed, moveVec, activeMode, animateDance, activeZone);
  atmosphere.update(rawDt, simElapsed, showPetals);
  ambientDialogue.update(simDt, activeZone);
  miniGames.update(rawDt, simElapsed);
  hud.updateTimers(rawDt);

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

  // Seamless Castle Gate <-> Hall Auto-Portal & Room Detection
  if (activeMode === 'play' && portalCooldown === 0) {
    if (activeZone === 'exterior' && Math.abs(ap.x) <= 2.3 && ap.z <= 9.2 && ap.z >= 7.8) {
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

  // Proximity interact prompt
  const candidate = questSystem.getNearestInteractable();
  hud.updateInteractPrompt(candidate ? candidate.label : null);

  // Camera follow & render
  cameraCtrl.update(rawDt, activeMode, activeActor.group.position);
  postProcessing.render();
}

requestAnimationFrame(animate);

// Structured verification handle for automated testing & inspection
(window as unknown as { __ROSE_KINGDOM__: unknown }).__ROSE_KINGDOM__ = {
  getState: () => ({
    zone: activeZone,
    room: lastRoomId,
    timeOfDay: currentTime,
    activeRole: chars.getActiveRole(),
    happiness: questSystem.happiness,
    quests: { ...questSystem.quests },
    townNpcCount: townNpcs.allNpcs.length,
    actorPos: chars.getActiveActor().group.position.toArray(),
    activeStyle: chars.getCustomStyle(chars.getActiveRole()),
  }),
  teleportToRoom,
  openWardrobe: (role?: PlayableRole) => customizer.open(role ?? chars.getActiveRole()),
  applyOutfitPreset: (presetId: string, role?: PlayableRole) =>
    customizer.applyPreset(presetId, role ?? chars.getActiveRole()),
  setActiveRole: (role: PlayableRole) => selectPlayableRole(role),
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
    zone: activeZone,
    room: lastRoomId,
  }),
};
