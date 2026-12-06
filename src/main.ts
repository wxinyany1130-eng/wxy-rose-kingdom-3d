import './styles/main.css';
import * as THREE from 'three';
import { createEnvironmentMaps } from './engine/EnvironmentMaps';
import { KingdomLighting } from './engine/Lighting';
import { PostProcessingPipeline } from './engine/PostProcessing';
import { createPbrMaterialLibrary } from './materials/PbrMaterialLibrary';
import { createSkySystem } from './materials/SkyShader';
import { CollisionWorld } from './scene/CollisionSystem';
import { createStrollPaths } from './scene/StrollPaths';
import { buildTerrainAndMoat } from './scene/TerrainAndMoat';
import { buildCastle } from './scene/CastleBuilder';
import { buildCastleInterior, ROOM_SPAWNS } from './scene/CastleInterior';
import { buildPrincessTower } from './scene/PrincessTower';
import { buildCarriageRig } from './scene/CarriageRig';
import { buildRoseGarden } from './scene/RoseGarden';
import { buildDancePlazaAndLanterns } from './scene/DancePlaza';
import { buildDistantKingdom } from './scene/DistantKingdom';
import { createAtmosphereParticles } from './scene/AtmosphereParticles';
import { createRoseGeometry } from './scene/GeometryFactories';
import { createSculptedHeadGeometry } from './characters/FaceAndHeadBuilder';
import { createCharacterManager, ROLE_META } from './characters/CharacterManager';
import { CharacterModelLoader } from './characters/ModelLoader';
import { CameraController } from './game/CameraController';
import { AudioSystem } from './game/AudioSystem';
import { AutonomousDialogueEngine } from './game/AutonomousDialogue';
import { MiniGameManager } from './game/MiniGames';
import { QuestsAndDialogueSystem } from './game/QuestsAndDialogue';
import { ViewportModeController } from './ui/ViewportModes';
import { HudController } from './ui/HudController';
import type {
  CameraPresetKey,
  CharacterRole,
  MiniGameId,
  PlayableRole,
  RenderMode,
  RoomId,
  SceneZone,
  TimeOfDay,
} from './types';

const ROLE_HEIGHTS: Record<CharacterRole, number> = {
  queen: 3.35,
  shangze: 3.32,
  dandan: 3.05,
  wenxing: 3.25,
  shanshan: 3.12,
  jin: 3.28,
};

function bootstrap(): void {
  const container = document.getElementById('canvas-container');
  if (!container) throw new Error('Missing #canvas-container element');

  const isMobile =
    /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent) || window.innerWidth < 768;

  // 1. Renderer, Scene, Camera, PMREM Environment, Post-Processing & Lighting
  const scene = new THREE.Scene();
  scene.fog = new THREE.FogExp2(0xf2bc96, 0.0042);

  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: 'high-performance',
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.3, 520);

  const envBundle = createEnvironmentMaps(renderer);
  scene.environment = envBundle.maps.sunset;

  const postProcessing = new PostProcessingPipeline(renderer, scene, camera, isMobile);
  const lighting = new KingdomLighting(scene, isMobile);
  const sky = createSkySystem(scene);
  const mats = createPbrMaterialLibrary();
  void mats.loadExternalOverrides();

  // 2. Scene Zones (Exterior Garden + Enterable Castle Interior), Collisions & World Objects
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const extSceneGroup = new THREE.Group();
  worldGroup.add(extSceneGroup);

  const extCollision = new CollisionWorld('exterior');
  const strollPaths = createStrollPaths();

  const sharedRoseGeo = createRoseGeometry();
  const femaleHeadGeo = createSculptedHeadGeometry(0.28, false);
  const maleHeadGeo = createSculptedHeadGeometry(0.28, true);
  const nameplates: THREE.Sprite[] = [];

  const terrain = buildTerrainAndMoat(extSceneGroup, mats, extCollision);
  const castle = buildCastle(extSceneGroup, mats, nameplates);
  const princessTower = buildPrincessTower(
    castle.castleGroup,
    mats,
    sharedRoseGeo,
    femaleHeadGeo,
    castle.flags
  );
  const carriage = buildCarriageRig(
    extSceneGroup,
    mats,
    terrain.drivewayCurve,
    maleHeadGeo,
    extCollision
  );
  const plaza = buildDancePlazaAndLanterns(extSceneGroup, mats, sharedRoseGeo, extCollision);
  lighting.setDanceLight(plaza.danceLight);
  const garden = buildRoseGarden(
    extSceneGroup,
    mats,
    sharedRoseGeo,
    extCollision,
    strollPaths.allSampled,
    plaza.lanternLocations
  );
  const kingdom = buildDistantKingdom(extSceneGroup, mats);
  const particles = createAtmosphereParticles(scene);

  // Enterable Castle Interior Wing (Grand Hall + 3 Couple Suites)
  const interior = buildCastleInterior(worldGroup, mats, sharedRoseGeo, nameplates);
  const intActorsGroup = new THREE.Group();
  interior.interiorGroup.add(intActorsGroup);

  // 3. Unified 8-Character Roster & GLB/VRM Loader
  const chars = createCharacterManager(
    extSceneGroup,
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

  // 4. Camera, Audio, Viewport Modes, Mini-Games, Dialogue & Quests
  const cameraCtrl = new CameraController(camera, renderer.domElement);
  const audio = new AudioSystem();
  const viewportModes = new ViewportModeController(worldGroup, mats, postProcessing);
  const modelLoader = new CharacterModelLoader();

  let activeZone: SceneZone = 'exterior';
  let lastRoomId: RoomId = 'garden';
  let animateCarriage = true;
  let showPetals = true;
  let animateDance = true;
  let animSpeed = 1.0;

  let hud!: HudController;
  let questSystem!: QuestsAndDialogueSystem;
  let miniGames!: MiniGameManager;

  const setSceneZone = (nextZone: SceneZone) => {
    if (activeZone === nextZone) return;
    activeZone = nextZone;
    extSceneGroup.visible = nextZone === 'exterior';
    interior.interiorGroup.visible = nextZone === 'interior';
    cameraCtrl.setZone(nextZone);
    hud?.flashZoneVeil();
    if (nextZone === 'interior') {
      questSystem?.markCastleVisited();
    }
    const actor = chars.getActiveActor();
    lastRoomId = interior.getRoomAt(nextZone, actor.group.position.x, actor.group.position.z);
    hud?.updateRoomAndZoneUI(activeZone, lastRoomId);
  };

  const enterInterior = (targetRoom: RoomId = 'hall') => {
    const active = chars.getActiveActor();
    const spawn = ROOM_SPAWNS[targetRoom === 'garden' ? 'hall' : targetRoom];
    chars.moveActorTo(active.role, 'interior', spawn.x, spawn.z, spawn.yaw, false);
    setSceneZone('interior');
    cameraCtrl.snapToActor(active.group.position, 'interior');
    hud.showCozyToast(`🏰 已进入 ${spawn.label}`);
  };

  const exitInterior = () => {
    const active = chars.getActiveActor();
    const spawn = ROOM_SPAWNS.garden;
    chars.moveActorTo(active.role, 'exterior', spawn.x, spawn.z, spawn.yaw, false);
    setSceneZone('exterior');
    cameraCtrl.snapToActor(active.group.position, 'exterior');
    hud.showCozyToast('🌹 已回到室外玫瑰花园');
  };

  const teleportToRoom = (room: RoomId) => {
    if (room === 'garden') {
      exitInterior();
      return;
    }
    enterInterior(room);
  };

  const switchActiveCharacter = (role: PlayableRole) => {
    const actor = chars.setActiveRole(role);
    setSceneZone(actor.zone);
    cameraCtrl.snapToActor(actor.group.position, actor.zone);
    hud.setActiveCharacterUI(role, actor.meta.displayName);
    lastRoomId = interior.getRoomAt(actor.zone, actor.group.position.x, actor.group.position.z);
    hud.updateRoomAndZoneUI(activeZone, lastRoomId);
    hud.showCozyToast(`✨ 已切换操控：${actor.meta.displayName}`);
  };

  miniGames = new MiniGameManager({
    extSceneGroup,
    intSceneGroup: interior.interiorGroup,
    mats,
    audio,
    getActiveZone: () => activeZone,
    getActivePos: () => chars.getActiveActor().group.position,
    triggerRoseBurst: (origin, color) => particles.triggerRoseBurst(origin, color),
    showToast: (msg) => hud.showCozyToast(msg),
    onMiniGameWin: (_gameId, happinessGain) => questSystem.recordMiniGameWin(happinessGain),
  });

  questSystem = new QuestsAndDialogueSystem({
    chars,
    getActiveZone: () => activeZone,
    enterInterior: () => enterInterior('hall'),
    exitInterior,
    pianoPos: interior.pianoPos,
    gameTablePos: interior.gameTablePos,
    exitPortalPos: interior.exitPortalPos,
    blessingLanterns: plaza.blessingLanterns,
    lightLantern: plaza.lightLantern,
    audio,
    triggerRoseBurst: (origin, color) => particles.triggerRoseBurst(origin, color),
    openMiniGameHub: () => miniGames.openHub(),
    startMiniGame: (id) => miniGames.startGame(id),
    showToast: (msg) => hud.showCozyToast(msg),
    openDialogue: (speaker, text) => hud.openDialogue(speaker, text),
    onQuestUpdated: (happiness, quests) => hud.updateQuestUI(happiness, quests),
  });

  const ambientDialogue = new AutonomousDialogueEngine(chars, {
    onAmbientLine: (speakerRole, speakerName, text) => {
      hud.showAmbientChat(speakerRole, speakerName, text);
    },
    triggerRoseBurst: (origin, color) => particles.triggerRoseBurst(origin, color),
  });

  hud = new HudController(cameraCtrl, audio, {
    onModeChange: (mode) => {
      const active = chars.getActiveActor();
      cameraCtrl.setMode(mode, active.group.position, activeZone);
    },
    onActiveCharacterChange: (role) => {
      switchActiveCharacter(role);
    },
    onToggleZone: () => {
      if (activeZone === 'exterior') enterInterior('hall');
      else exitInterior();
    },
    onTeleportRoom: (room) => teleportToRoom(room),
    onGatherAll: () => {
      chars.gatherAllToZone(activeZone);
      const active = chars.getActiveActor();
      cameraCtrl.snapToActor(active.group.position, activeZone);
      hud.showCozyToast(
        activeZone === 'interior'
          ? '🎉 全员已聚齐城堡玫瑰大厅！快听听大家的聊天吧~'
          : '🎉 全员已来到玫瑰花园欢聚散步啦~'
      );
    },
    onOpenGames: () => miniGames.openHub(),
    onAmbientChatToggle: (enabled) => ambientDialogue.setEnabled(enabled),
    onPresetZoneNeeded: (zone) => setSceneZone(zone),
    onTimeChange: (time) => {
      scene.environment = envBundle.maps[time];
      sky.applyTimePreset(time);
      lighting.applyTimePreset(time);
      mats.applyTimePreset(time);
      postProcessing.setTimePreset(time);
      ambientDialogue.setTimeOfDay(time);
    },
    onRenderModeChange: (mode) => viewportModes.setMode(mode),
    onBloomToggle: (enabled) => postProcessing.setUserBloomEnabled(enabled),
    onQueenAutoToggle: (enabled) => chars.setAutoStroll(enabled),
    onAnimSpeedChange: (speed) => {
      animSpeed = speed;
    },
    onCarriageToggle: (enabled) => {
      animateCarriage = enabled;
    },
    onPetalsToggle: (enabled) => {
      showPetals = enabled;
      particles.setPetalsVisible(enabled);
    },
    onDanceToggle: (enabled) => {
      animateDance = enabled;
    },
    onLabelsToggle: (enabled) => {
      for (const sp of nameplates) sp.visible = enabled;
    },
    onGownColorChange: (hex) => {
      mats.princessGown.color.set(hex);
    },
    onHairColorChange: (hex) => {
      mats.hair.color.set(hex);
    },
    onSnapshot: () => postProcessing.captureDataUrl(),
    onInteract: () => questSystem.triggerInteract(),
    onRoseMagic: () => questSystem.castRoseMagic(),
    onImportModelFile: async (role, file) => {
      const handle = await modelLoader.loadFromFile(file, ROLE_HEIGHTS[role]);
      chars.royalRigs[role].attachExternalModel(handle);
      viewportModes.reapplyCurrentMode();
      hud.recomputeMeshStats(worldGroup);
    },
    onResetModelSlot: (role) => {
      chars.royalRigs[role].revertToProcedural();
      viewportModes.reapplyCurrentMode();
      hud.recomputeMeshStats(worldGroup);
    },
  });

  void modelLoader.loadConfiguredSlots((role, handle) => {
    chars.royalRigs[role].attachExternalModel(handle);
    viewportModes.reapplyCurrentMode();
    hud.recomputeMeshStats(worldGroup);
  });

  // Initialize Sunset preset & HUD readouts
  sky.applyTimePreset('sunset');
  lighting.applyTimePreset('sunset');
  mats.applyTimePreset('sunset');
  postProcessing.setTimePreset('sunset');
  hud.updateRoomAndZoneUI(activeZone, lastRoomId);
  hud.setActiveCharacterUI('queen', ROLE_META.queen.displayName);
  let stats = hud.recomputeMeshStats(worldGroup);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    postProcessing.resize(window.innerWidth, window.innerHeight);
  });

  // Expose runtime inspection & verification API
  (window as unknown as Record<string, unknown>).__ROSE_KINGDOM__ = {
    getStats: () => stats,
    getZone: () => activeZone,
    getRoom: () => lastRoomId,
    getActiveCharacter: () => chars.getActiveRole(),
    getState: () => ({
      zone: activeZone,
      room: lastRoomId,
      activeRole: chars.getActiveRole(),
      gameMode: hud.getGameMode(),
      renderMode: viewportModes.getMode(),
      bloomActive: postProcessing.isBloomActive(),
      animSpeed,
      autoStroll: chars.isAutoStroll(),
      ambientChat: ambientDialogue.isEnabled(),
      happiness: questSystem.happiness,
      quests: { ...questSystem.quests },
      activeGame: miniGames.getActiveGame(),
    }),
    getAllCharacterPositions: () => {
      const out: Record<string, { zone: SceneZone; room: RoomId; pos: number[] }> = {};
      for (const a of chars.allActors) {
        out[a.role] = {
          zone: a.zone,
          room: interior.getRoomAt(a.zone, a.group.position.x, a.group.position.z),
          pos: a.group.position.toArray(),
        };
      }
      return out;
    },
    getCharacterPositions: () => ({
      queen: chars.actors.queen.group.position.toArray(),
      shangze: chars.actors.shangze.group.position.toArray(),
      dandan: chars.actors.dandan.group.position.toArray(),
      wenxing: chars.actors.wenxing.group.position.toArray(),
      shanshan: chars.actors.shanshan.group.position.toArray(),
      jin: chars.actors.jin.group.position.toArray(),
      gardener: chars.actors.gardener.group.position.toArray(),
      messenger: chars.actors.messenger.group.position.toArray(),
    }),
    enterInterior: () => enterInterior('hall'),
    exitInterior,
    teleportToRoom,
    setActiveCharacter: (role: PlayableRole) => switchActiveCharacter(role),
    gatherAllInCurrentZone: () => chars.gatherAllToZone(activeZone),
    triggerAmbientDialogue: () => ambientDialogue.triggerNow(activeZone),
    startMiniGame: (id: MiniGameId) => miniGames.startGame(id),
    closeMiniGame: () => miniGames.closeAll(),
    setTimeMode: (t: TimeOfDay) => hud.setTimeUI(t),
    setRenderMode: (m: RenderMode) => hud.setRenderModeUI(m),
    applyPreset: (p: CameraPresetKey) => hud.applyPresetUI(p),
    setAnimSpeed: (v: number) => hud.setAnimSpeedUI(v),
    setQueenAuto: (b: boolean) => hud.setQueenAutoUI(b),
    triggerMagic: () => questSystem.castRoseMagic(),
  };

  // 5. Main Animation Loop
  const clock = new THREE.Clock();
  const moveVec = new THREE.Vector3();
  let simElapsed = 0;

  function animate(): void {
    requestAnimationFrame(animate);
    const dt = Math.min(clock.getDelta(), 0.05);
    const simDt = dt * animSpeed;
    simElapsed += simDt;

    mats.update(simElapsed);
    sky.update(simDt, simElapsed);

    const mode = hud.getGameMode();
    const blockingOverlay = miniGames.isAnyOverlayBlockingMovement();
    let moveF = 0;
    let moveR = 0;
    if (!blockingOverlay) {
      if (hud.keys.KeyW || hud.keys.ArrowUp || hud.dpadState.up) moveF += 1;
      if (hud.keys.KeyS || hud.keys.ArrowDown || hud.dpadState.down) moveF -= 1;
      if (hud.keys.KeyD || hud.keys.ArrowRight || hud.dpadState.right) moveR += 1;
      if (hud.keys.KeyA || hud.keys.ArrowLeft || hud.dpadState.left) moveR -= 1;
    }

    if (mode === 'play') {
      const { forward, right } = cameraCtrl.getMovementBasis();
      moveVec.set(0, 0, 0);
      moveVec.addScaledVector(forward, moveF);
      moveVec.addScaledVector(right, moveR);
      chars.update(simDt, simElapsed, moveVec, mode, animateDance, activeZone);

      const near = questSystem.getNearestInteractable();
      hud.updateInteractPrompt(near ? near.label : null);
    } else {
      moveVec.set(0, 0, 0);
      chars.update(simDt, simElapsed, moveVec, mode, animateDance, activeZone);
      cameraCtrl.panFree(moveF, moveR, dt);
    }

    const activeActor = chars.getActiveActor();
    const nextRoom = interior.getRoomAt(activeZone, activeActor.group.position.x, activeActor.group.position.z);
    if (nextRoom !== lastRoomId) {
      lastRoomId = nextRoom;
      hud.updateRoomAndZoneUI(activeZone, lastRoomId);
    }

    ambientDialogue.update(simDt, activeZone);
    miniGames.update(dt, simElapsed);
    cameraCtrl.update(dt, mode, activeActor.group.position);

    if (activeZone === 'exterior') {
      carriage.update(simDt, simElapsed, animateCarriage);
      princessTower.update(simDt, simElapsed);
      terrain.update(simDt, simElapsed);
      garden.update(simElapsed);
      kingdom.update(simElapsed);
      castle.flags.forEach((item, idx) => {
        if (item.flag) item.flag.rotation.y = Math.sin(simElapsed * 1.85 + idx) * 0.2;
      });
    } else {
      interior.update(simElapsed);
    }
    particles.update(simDt, simElapsed, activeZone === 'exterior' && showPetals);

    postProcessing.render();
  }

  stats = hud.recomputeMeshStats(worldGroup);
  animate();
}

bootstrap();
