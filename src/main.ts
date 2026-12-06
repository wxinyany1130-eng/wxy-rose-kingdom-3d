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
import { buildPrincessTower } from './scene/PrincessTower';
import { buildCarriageRig } from './scene/CarriageRig';
import { buildRoseGarden } from './scene/RoseGarden';
import { buildDancePlazaAndLanterns } from './scene/DancePlaza';
import { buildDistantKingdom } from './scene/DistantKingdom';
import { createAtmosphereParticles } from './scene/AtmosphereParticles';
import { createRoseGeometry } from './scene/GeometryFactories';
import { createSculptedHeadGeometry } from './characters/FaceAndHeadBuilder';
import { createQueenCharacter } from './characters/QueenCharacter';
import { createDanceCouple } from './characters/DanceCouple';
import { createGardenNPCs } from './characters/GardenNPCs';
import { CharacterModelLoader } from './characters/ModelLoader';
import { CameraController } from './game/CameraController';
import { AudioSystem } from './game/AudioSystem';
import { QuestsAndDialogueSystem } from './game/QuestsAndDialogue';
import { ViewportModeController } from './ui/ViewportModes';
import { HudController } from './ui/HudController';
import type { CameraPresetKey, CharacterRole, RenderMode, TimeOfDay } from './types';

const ROLE_HEIGHTS: Record<CharacterRole, number> = {
  queen: 3.35,
  dandan: 3.05,
  wenxing: 3.25,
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

  // 2. Collision World, Stroll Corridors, Shared Geometries & World Scene
  const worldGroup = new THREE.Group();
  scene.add(worldGroup);

  const collision = new CollisionWorld();
  const strollPaths = createStrollPaths();

  const sharedRoseGeo = createRoseGeometry();
  const femaleHeadGeo = createSculptedHeadGeometry(0.28, false);
  const maleHeadGeo = createSculptedHeadGeometry(0.28, true);
  const nameplates: THREE.Sprite[] = [];

  const terrain = buildTerrainAndMoat(worldGroup, mats, collision);
  const castle = buildCastle(worldGroup, mats);
  const princessTower = buildPrincessTower(
    castle.castleGroup,
    mats,
    sharedRoseGeo,
    femaleHeadGeo,
    castle.flags
  );
  const carriage = buildCarriageRig(
    worldGroup,
    mats,
    terrain.drivewayCurve,
    maleHeadGeo,
    collision
  );
  const plaza = buildDancePlazaAndLanterns(worldGroup, mats, sharedRoseGeo, collision);
  lighting.setDanceLight(plaza.danceLight);
  const garden = buildRoseGarden(
    worldGroup,
    mats,
    sharedRoseGeo,
    collision,
    strollPaths.allSampled,
    plaza.lanternLocations
  );
  const kingdom = buildDistantKingdom(worldGroup, mats);
  const particles = createAtmosphereParticles(scene);

  // 3. Articulated Characters & GLB/VRM Loader
  const queen = createQueenCharacter(
    worldGroup,
    mats,
    femaleHeadGeo,
    nameplates,
    collision,
    strollPaths.queenAutoPath
  );
  const couple = createDanceCouple(
    plaza.dancePlaza,
    mats,
    femaleHeadGeo,
    maleHeadGeo,
    nameplates,
    collision
  );
  const npcs = createGardenNPCs(
    worldGroup,
    mats,
    femaleHeadGeo,
    maleHeadGeo,
    sharedRoseGeo,
    nameplates,
    collision,
    strollPaths.gardenerPath,
    strollPaths.messengerPath
  );

  const rigByRole: Record<CharacterRole, typeof queen.rig> = {
    queen: queen.rig,
    dandan: couple.dandanRig,
    wenxing: couple.wenxingRig,
  };

  // 4. Camera, Audio, Viewport Modes, Quests & HUD
  const cameraCtrl = new CameraController(camera, renderer.domElement);
  const audio = new AudioSystem();
  const viewportModes = new ViewportModeController(worldGroup, mats, postProcessing);
  const modelLoader = new CharacterModelLoader();

  let animateCarriage = true;
  let showPetals = true;
  let animateDance = true;
  let animSpeed = 1.0;

  let hud!: HudController;
  const questSystem = new QuestsAndDialogueSystem({
    queenGroup: queen.group,
    coupleWorldCenter: couple.worldCenter,
    gardenerNPC: npcs.gardenerNPC,
    messengerNPC: npcs.messengerNPC,
    blessingLanterns: plaza.blessingLanterns,
    lightLantern: plaza.lightLantern,
    audio,
    triggerRoseBurst: (origin, color) => particles.triggerRoseBurst(origin, color),
    triggerQueenBless: () => queen.triggerBless(),
    showToast: (msg) => hud.showCozyToast(msg),
    openDialogue: (speaker, text) => hud.openDialogue(speaker, text),
    onQuestUpdated: (happiness, quests) => hud.updateQuestUI(happiness, quests),
  });

  hud = new HudController(cameraCtrl, audio, {
    onModeChange: (mode) => {
      cameraCtrl.setMode(mode, queen.group.position);
    },
    onTimeChange: (time) => {
      scene.environment = envBundle.maps[time];
      sky.applyTimePreset(time);
      lighting.applyTimePreset(time);
      mats.applyTimePreset(time);
      postProcessing.setTimePreset(time);
    },
    onRenderModeChange: (mode) => {
      viewportModes.setMode(mode);
    },
    onBloomToggle: (enabled) => {
      postProcessing.setUserBloomEnabled(enabled);
    },
    onQueenAutoToggle: (enabled) => {
      queen.setAutoStroll(enabled);
    },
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
      rigByRole[role].attachExternalModel(handle);
      viewportModes.reapplyCurrentMode();
      hud.recomputeMeshStats(worldGroup);
    },
    onResetModelSlot: (role) => {
      rigByRole[role].revertToProcedural();
      viewportModes.reapplyCurrentMode();
      hud.recomputeMeshStats(worldGroup);
    },
  });

  void modelLoader.loadConfiguredSlots((role, handle) => {
    rigByRole[role].attachExternalModel(handle);
    viewportModes.reapplyCurrentMode();
    hud.recomputeMeshStats(worldGroup);
  });

  // Initialize Sunset preset & live HUD mesh readout
  sky.applyTimePreset('sunset');
  lighting.applyTimePreset('sunset');
  mats.applyTimePreset('sunset');
  postProcessing.setTimePreset('sunset');
  let stats = hud.recomputeMeshStats(worldGroup);

  window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    postProcessing.resize(window.innerWidth, window.innerHeight);
  });

  // Expose runtime inspection & verification API
  const tmpDandan = new THREE.Vector3();
  const tmpWenxing = new THREE.Vector3();
  (window as unknown as Record<string, unknown>).__ROSE_KINGDOM__ = {
    getStats: () => stats,
    getState: () => ({
      gameMode: hud.getGameMode(),
      renderMode: viewportModes.getMode(),
      bloomActive: postProcessing.isBloomActive(),
      animSpeed,
      queenAutoStroll: queen.isAutoStroll(),
      happiness: questSystem.happiness,
      quests: { ...questSystem.quests },
      queenPos: queen.group.position.toArray(),
    }),
    getCharacterPositions: () => {
      couple.dandanRig.root.getWorldPosition(tmpDandan);
      couple.wenxingRig.root.getWorldPosition(tmpWenxing);
      return {
        queen: queen.group.position.toArray(),
        dandan: tmpDandan.toArray(),
        wenxing: tmpWenxing.toArray(),
        gardener: npcs.gardenerNPC.position.toArray(),
        messenger: npcs.messengerNPC.position.toArray(),
      };
    },
    setTimeMode: (t: TimeOfDay) => hud.setTimeUI(t),
    setRenderMode: (m: RenderMode) => hud.setRenderModeUI(m),
    applyPreset: (p: CameraPresetKey) => hud.applyPresetUI(p),
    setAnimSpeed: (v: number) => hud.setAnimSpeedUI(v),
    setQueenAuto: (b: boolean) => hud.setQueenAutoUI(b),
    triggerMagic: () => questSystem.castRoseMagic(),
  };

  // 5. Main Animation Loop (accumulates simElapsed smoothly with animSpeed)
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
    let moveF = 0;
    let moveR = 0;
    if (hud.keys.KeyW || hud.keys.ArrowUp || hud.dpadState.up) moveF += 1;
    if (hud.keys.KeyS || hud.keys.ArrowDown || hud.dpadState.down) moveF -= 1;
    if (hud.keys.KeyD || hud.keys.ArrowRight || hud.dpadState.right) moveR += 1;
    if (hud.keys.KeyA || hud.keys.ArrowLeft || hud.dpadState.left) moveR -= 1;

    if (mode === 'play') {
      const { forward, right } = cameraCtrl.getMovementBasis();
      moveVec.set(0, 0, 0);
      moveVec.addScaledVector(forward, moveF);
      moveVec.addScaledVector(right, moveR);
      queen.update(simDt, simElapsed, moveVec, mode);

      const near = questSystem.getNearestInteractable();
      hud.updateInteractPrompt(near ? near.label : null);
    } else {
      moveVec.set(0, 0, 0);
      queen.update(simDt, simElapsed, moveVec, mode);
      cameraCtrl.panFree(moveF, moveR, dt);
    }

    couple.update(simDt, simElapsed, animateDance, queen.group.position, mode);
    npcs.update(simDt, simElapsed, queen.group.position);
    cameraCtrl.update(dt, mode, queen.group.position);

    carriage.update(simDt, simElapsed, animateCarriage);
    princessTower.update(simDt, simElapsed);
    terrain.update(simDt, simElapsed);
    garden.update(simElapsed);
    kingdom.update(simElapsed);
    particles.update(simDt, simElapsed, showPetals);

    castle.flags.forEach((item, idx) => {
      if (item.flag) item.flag.rotation.y = Math.sin(simElapsed * 1.85 + idx) * 0.2;
    });

    postProcessing.render();
  }

  stats = hud.recomputeMeshStats(worldGroup);
  animate();
}

bootstrap();
