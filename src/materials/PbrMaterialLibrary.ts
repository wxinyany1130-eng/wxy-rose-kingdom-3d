import * as THREE from 'three';
import type { TimeOfDay } from '../types';
import {
  applyWindSway,
  createBrushedMetalPbrPack,
  createCobblePbrPack,
  createContactShadowTexture,
  createFabricBrocadePack,
  createGrassPbrPack,
  createMarblePbrPack,
  createRoyalRugTexture,
  createSlateRoofPbrPack,
  createStonePbrPack,
  createWainscotingWallPack,
  createWarmGlowHaloTexture,
  createWindowGlassTexture,
} from './PbrTextureGenerator';
import { createWaterShader, type WaterShaderHandle } from './WaterShader';
import {
  applyGenshinStylizedShading,
  createStylizedGlobalUniforms,
  syncStylizedTimePreset,
  type StylizedGlobalUniforms,
} from './StylizedShading';

interface TextureOverrideSlot {
  map?: string;
  normalMap?: string;
  roughnessMap?: string;
  aoMap?: string;
  repeat?: [number, number];
}

interface TextureManifest {
  overrides?: Record<string, TextureOverrideSlot>;
}

export interface PbrMaterialLibrary {
  windUniform: { value: number };
  stylizedUniforms: StylizedGlobalUniforms;
  waterShader: WaterShaderHandle;

  // Architecture & Terrain
  stone: THREE.MeshStandardMaterial;
  stoneTrim: THREE.MeshStandardMaterial;
  roofTeal: THREE.MeshStandardMaterial;
  roseGold: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  bannerPink: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  windowGlow: THREE.MeshStandardMaterial;
  roomWall: THREE.MeshStandardMaterial;
  rug: THREE.MeshStandardMaterial;
  curtain: THREE.MeshStandardMaterial;
  grass: THREE.MeshStandardMaterial;
  hedge: THREE.MeshStandardMaterial;
  hedgeLight: THREE.MeshStandardMaterial;
  hedgeSway: THREE.MeshStandardMaterial;
  cobble: THREE.MeshStandardMaterial;
  water: THREE.ShaderMaterial;
  marble: THREE.MeshStandardMaterial;

  // Foliage & Flowers
  oakLeaf: THREE.MeshStandardMaterial;
  oakLeafLight: THREE.MeshStandardMaterial;
  blossom: THREE.MeshStandardMaterial;
  grassTuft: THREE.MeshStandardMaterial;
  wildflowerPink: THREE.MeshStandardMaterial;
  wildflowerGold: THREE.MeshStandardMaterial;
  wildflowerBlue: THREE.MeshStandardMaterial;
  roseRed: THREE.MeshPhysicalMaterial;
  rosePink: THREE.MeshPhysicalMaterial;
  roseWhite: THREE.MeshPhysicalMaterial;
  rosePeach: THREE.MeshPhysicalMaterial;

  // Carriage & Distant Kingdom
  horseWhite: THREE.MeshStandardMaterial;
  carriageVelvet: THREE.MeshStandardMaterial;
  cottageWall: THREE.MeshStandardMaterial;
  cottageRoof1: THREE.MeshStandardMaterial;
  cottageRoof2: THREE.MeshStandardMaterial;

  // Characters & Gems
  skin: THREE.MeshStandardMaterial;
  hair: THREE.MeshStandardMaterial;
  princessGown: THREE.MeshPhysicalMaterial;
  princessGownTrim: THREE.MeshStandardMaterial;
  princeCoat: THREE.MeshStandardMaterial;
  princeCape: THREE.MeshStandardMaterial;
  queenVelvet: THREE.MeshPhysicalMaterial;
  queenCape: THREE.MeshStandardMaterial;
  queenHair: THREE.MeshStandardMaterial;
  shangzeCoat: THREE.MeshPhysicalMaterial;
  shangzeCape: THREE.MeshStandardMaterial;
  shangzeHair: THREE.MeshStandardMaterial;
  dandanGown: THREE.MeshPhysicalMaterial;
  dandanHair: THREE.MeshStandardMaterial;
  wenxingCoat: THREE.MeshPhysicalMaterial;
  wenxingHair: THREE.MeshStandardMaterial;
  shanshanGown: THREE.MeshPhysicalMaterial;
  shanshanCape: THREE.MeshStandardMaterial;
  shanshanHair: THREE.MeshStandardMaterial;
  jinCoat: THREE.MeshPhysicalMaterial;
  jinCape: THREE.MeshStandardMaterial;
  jinHair: THREE.MeshStandardMaterial;
  gardenerCoat: THREE.MeshStandardMaterial;
  strawHat: THREE.MeshStandardMaterial;
  jewelRuby: THREE.MeshStandardMaterial;
  jewelPearl: THREE.MeshStandardMaterial;
  jewelSapphire: THREE.MeshStandardMaterial;

  // Interior Suites, Themed Props & Rose Valley Town
  interiorFloor: THREE.MeshStandardMaterial;
  hallCarpet: THREE.MeshStandardMaterial;
  pinkCarpet: THREE.MeshStandardMaterial;
  starCarpet: THREE.MeshStandardMaterial;
  wallCream: THREE.MeshStandardMaterial;
  wallPink: THREE.MeshStandardMaterial;
  wallStar: THREE.MeshStandardMaterial;
  crystalGlow: THREE.MeshStandardMaterial;
  portalGlow: THREE.MeshStandardMaterial;
  kuromiBlack: THREE.MeshStandardMaterial;
  kuromiPurple: THREE.MeshStandardMaterial;
  kuromiPink: THREE.MeshStandardMaterial;
  wallKuromiPink: THREE.MeshStandardMaterial;
  kuromiCarpet: THREE.MeshStandardMaterial;
  wallImperialGold: THREE.MeshStandardMaterial;
  imperialRed: THREE.MeshStandardMaterial;
  imperialGold: THREE.MeshStandardMaterial;
  eggCream: THREE.MeshStandardMaterial;
  eggMint: THREE.MeshStandardMaterial;
  eggSky: THREE.MeshStandardMaterial;
  eggLilac: THREE.MeshStandardMaterial;
  eggGold: THREE.MeshStandardMaterial;
  clinicWhite: THREE.MeshStandardMaterial;
  clinicMint: THREE.MeshStandardMaterial;
  clinicCrossRed: THREE.MeshStandardMaterial;
  kinderYellow: THREE.MeshStandardMaterial;
  kinderBlue: THREE.MeshStandardMaterial;
  bakeryPeach: THREE.MeshStandardMaterial;
  shopAwningPink: THREE.MeshStandardMaterial;

  // Visual Polish & Grounded Effects
  contactShadow: THREE.MeshBasicMaterial;
  glowHaloGold: THREE.SpriteMaterial;
  glowHaloPink: THREE.SpriteMaterial;

  // Viewport Shading Modes
  clay: THREE.MeshStandardMaterial;
  wireMat: THREE.MeshBasicMaterial;
  wireOverlay: THREE.MeshBasicMaterial;

  update: (elapsed: number) => void;
  applyTimePreset: (time: TimeOfDay) => void;
  loadExternalOverrides: () => Promise<void>;
  dispose: () => void;
}

export function createPbrMaterialLibrary(isMobile = false): PbrMaterialLibrary {
  const windUniform = { value: 0 };
  const stylizedUniforms = createStylizedGlobalUniforms();
  const disposableTextures: THREE.Texture[] = [];
  const disposableMaterials: THREE.Material[] = [];

  const trackTex = <T extends THREE.Texture | undefined>(t: T): T => {
    if (t) disposableTextures.push(t);
    return t;
  };
  const trackMat = <T extends THREE.Material>(m: T): T => {
    disposableMaterials.push(m);
    return m;
  };

  const stoneMaps = createStonePbrPack(isMobile);
  trackTex(stoneMaps.map);
  trackTex(stoneMaps.normalMap);
  trackTex(stoneMaps.roughnessMap);
  trackTex(stoneMaps.aoMap);

  const roofMaps = createSlateRoofPbrPack(isMobile);
  trackTex(roofMaps.map);
  trackTex(roofMaps.normalMap);
  trackTex(roofMaps.roughnessMap);
  trackTex(roofMaps.aoMap);

  const roseGoldPack = createBrushedMetalPbrPack(true);
  trackTex(roseGoldPack.normalMap);
  trackTex(roseGoldPack.roughnessMap);

  const goldPack = createBrushedMetalPbrPack(false);
  trackTex(goldPack.normalMap);
  trackTex(goldPack.roughnessMap);

  const cobbleMaps = createCobblePbrPack(isMobile);
  trackTex(cobbleMaps.map);
  trackTex(cobbleMaps.normalMap);
  trackTex(cobbleMaps.roughnessMap);
  trackTex(cobbleMaps.aoMap);

  const marbleMaps = createMarblePbrPack();
  trackTex(marbleMaps.map);
  trackTex(marbleMaps.normalMap);
  trackTex(marbleMaps.roughnessMap);

  const grassMaps = createGrassPbrPack(isMobile);
  trackTex(grassMaps.map);
  trackTex(grassMaps.normalMap);
  trackTex(grassMaps.roughnessMap);

  const aniso = isMobile ? 2 : 4;
  stoneMaps.map.anisotropy = aniso;
  cobbleMaps.map.anisotropy = aniso;
  if (grassMaps.map) grassMaps.map.anisotropy = aniso;
  if (marbleMaps.map) marbleMaps.map.anisotropy = aniso;

  const fabricPack = createFabricBrocadePack();
  trackTex(fabricPack.normalMap);
  trackTex(fabricPack.roughnessMap);

  const wallGoldPack = createWainscotingWallPack('#f7ebd2', '#e4b856', isMobile);
  trackTex(wallGoldPack.map);
  trackTex(wallGoldPack.normalMap);
  const wallPinkPack = createWainscotingWallPack('#fae0eb', '#efadc8', isMobile);
  trackTex(wallPinkPack.map);
  trackTex(wallPinkPack.normalMap);
  const wallKuromiPack = createWainscotingWallPack('#f0daf8', '#c682e8', isMobile);
  trackTex(wallKuromiPack.map);
  trackTex(wallKuromiPack.normalMap);

  const contactShadowTex = trackTex(createContactShadowTexture());
  const haloGoldTex = trackTex(createWarmGlowHaloTexture('255, 214, 134'));
  const haloPinkTex = trackTex(createWarmGlowHaloTexture('255, 168, 224'));

  const rugTex = trackTex(createRoyalRugTexture());
  const windowTex = trackTex(createWindowGlassTexture());
  const waterShader = createWaterShader();

  const stone = trackMat(
    new THREE.MeshStandardMaterial({
      map: stoneMaps.map,
      normalMap: stoneMaps.normalMap,
      normalScale: new THREE.Vector2(0.95, 0.95),
      roughnessMap: stoneMaps.roughnessMap,
      aoMap: stoneMaps.aoMap,
      aoMapIntensity: 0.65,
      color: 0xfaf1e2,
      roughness: 0.88,
      metalness: 0.04,
    })
  );

  const stoneTrim = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff6e8,
      normalMap: stoneMaps.normalMap,
      normalScale: new THREE.Vector2(0.35, 0.35),
      roughnessMap: stoneMaps.roughnessMap,
      roughness: 0.72,
      metalness: 0.06,
    })
  );

  const roofTeal = trackMat(
    new THREE.MeshStandardMaterial({
      map: roofMaps.map,
      normalMap: roofMaps.normalMap,
      normalScale: new THREE.Vector2(1.05, 1.05),
      roughnessMap: roofMaps.roughnessMap,
      aoMap: roofMaps.aoMap,
      aoMapIntensity: 0.6,
      color: 0x4c8899,
      roughness: 0.65,
      metalness: 0.24,
    })
  );

  const roseGold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xeeb0a6,
      normalMap: roseGoldPack.normalMap,
      normalScale: new THREE.Vector2(1.1, 1.1),
      roughnessMap: roseGoldPack.roughnessMap,
      roughness: 0.72,
      metalness: 0.86,
      envMapIntensity: 1.4,
    })
  );

  const gold = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xf7ca5e,
      normalMap: goldPack.normalMap,
      normalScale: new THREE.Vector2(0.45, 0.45),
      roughnessMap: goldPack.roughnessMap,
      roughness: 0.68,
      metalness: 0.88,
      envMapIntensity: 1.45,
    })
  );

  const bannerPink = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xd9688a,
      roughness: 0.65,
      metalness: 0.08,
      side: THREE.DoubleSide,
    })
  );

  const woodDark = trackMat(new THREE.MeshStandardMaterial({ color: 0x573420, roughness: 0.82 }));

  const windowGlow = trackMat(
    new THREE.MeshStandardMaterial({
      map: windowTex,
      color: 0xffe8b2,
      emissive: 0xffb347,
      emissiveIntensity: 1.05,
      roughness: 0.18,
    })
  );

  const roomWall = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfce7d4, roughness: 0.78, side: THREE.DoubleSide })
  );

  const rug = trackMat(new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.82 }));

  const curtain = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff7f9,
      roughness: 0.48,
      transparent: true,
      opacity: 0.82,
      side: THREE.DoubleSide,
    })
  );

  const grass = trackMat(
    new THREE.MeshStandardMaterial({
      map: grassMaps.map,
      normalMap: grassMaps.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      roughnessMap: grassMaps.roughnessMap,
      color: 0x90b872,
      roughness: 0.94,
    })
  );

  const hedge = trackMat(
    applyGenshinStylizedShading(
      new THREE.MeshStandardMaterial({ color: 0x3b8644, roughness: 0.78 }),
      stylizedUniforms,
      { rimStrength: 0.28, shadowLift: 0.22, sssStrength: 0.24, sssColorHex: 0x9ef068, cacheTag: 'foliage' }
    )
  );
  const hedgeLight = trackMat(
    applyGenshinStylizedShading(
      new THREE.MeshStandardMaterial({ color: 0x4ea052, roughness: 0.76 }),
      stylizedUniforms,
      { rimStrength: 0.3, shadowLift: 0.22, sssStrength: 0.26, sssColorHex: 0xb2f578, cacheTag: 'foliage_hi' }
    )
  );
  const hedgeSway = trackMat(
    applyGenshinStylizedShading(
      applyWindSway(
        new THREE.MeshStandardMaterial({ color: 0x4ca050, roughness: 0.76 }),
        windUniform,
        0.045,
        1.35
      ),
      stylizedUniforms,
      { rimStrength: 0.3, shadowLift: 0.22, sssStrength: 0.28, sssColorHex: 0xaef474, cacheTag: 'foliage_sway' }
    )
  );

  const cobble = trackMat(
    new THREE.MeshStandardMaterial({
      map: cobbleMaps.map,
      normalMap: cobbleMaps.normalMap,
      normalScale: new THREE.Vector2(1.0, 1.0),
      roughnessMap: cobbleMaps.roughnessMap,
      aoMap: cobbleMaps.aoMap,
      aoMapIntensity: 0.65,
      color: 0xf2dfc6,
      roughness: 0.86,
    })
  );

  const marble = trackMat(
    new THREE.MeshStandardMaterial({
      map: marbleMaps.map,
      normalMap: marbleMaps.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: marbleMaps.roughnessMap,
      color: 0xf2eae2,
      roughness: 0.78,
      metalness: 0.08,
      envMapIntensity: 0.78,
    })
  );

  const oakLeaf = trackMat(
    applyGenshinStylizedShading(
      applyWindSway(
        new THREE.MeshStandardMaterial({ color: 0x4e9c4c, roughness: 0.76 }),
        windUniform,
        0.032,
        1.25
      ),
      stylizedUniforms,
      { rimStrength: 0.32, shadowLift: 0.24, sssStrength: 0.3, sssColorHex: 0xbef57a, cacheTag: 'oak' }
    )
  );
  const oakLeafLight = trackMat(
    applyGenshinStylizedShading(
      applyWindSway(
        new THREE.MeshStandardMaterial({ color: 0x6cb85c, roughness: 0.74 }),
        windUniform,
        0.036,
        1.32
      ),
      stylizedUniforms,
      { rimStrength: 0.34, shadowLift: 0.24, sssStrength: 0.32, sssColorHex: 0xcff88a, cacheTag: 'oak_hi' }
    )
  );
  const blossom = trackMat(
    applyGenshinStylizedShading(
      applyWindSway(
        new THREE.MeshStandardMaterial({ color: 0xffc4da, roughness: 0.64 }),
        windUniform,
        0.038,
        1.38
      ),
      stylizedUniforms,
      { rimStrength: 0.42, shadowLift: 0.28, sssStrength: 0.34, sssColorHex: 0xffd8ec, cacheTag: 'blossom' }
    )
  );

  const grassTuft = trackMat(
    applyGenshinStylizedShading(
      applyWindSway(
        new THREE.MeshStandardMaterial({ color: 0x68ae4e, roughness: 0.78 }),
        windUniform,
        0.16,
        2.15
      ),
      stylizedUniforms,
      { rimStrength: 0.28, shadowLift: 0.2, sssStrength: 0.28, sssColorHex: 0xc8fa82, cacheTag: 'grass_tuft' }
    )
  );

  const wildflowerPink = trackMat(
    applyWindSway(
      new THREE.MeshStandardMaterial({ color: 0xffa6c9, roughness: 0.55 }),
      windUniform,
      0.18,
      2.25
    )
  );
  const wildflowerGold = trackMat(
    applyWindSway(
      new THREE.MeshStandardMaterial({ color: 0xffe484, roughness: 0.55 }),
      windUniform,
      0.18,
      2.15
    )
  );
  const wildflowerBlue = trackMat(
    applyWindSway(
      new THREE.MeshStandardMaterial({ color: 0xaed4ff, roughness: 0.55 }),
      windUniform,
      0.18,
      2.35
    )
  );

  const makeRoseMat = (hex: number, sheenHex: number) =>
    trackMat(
      new THREE.MeshPhysicalMaterial({
        color: hex,
        roughness: 0.44,
        metalness: 0.02,
        sheen: 0.55,
        sheenRoughness: 0.45,
        sheenColor: new THREE.Color(sheenHex),
      })
    );

  const roseRed = makeRoseMat(0xd92648, 0xff7591);
  const rosePink = makeRoseMat(0xf57ca0, 0xffd1e0);
  const roseWhite = makeRoseMat(0xfff3f5, 0xffffff);
  const rosePeach = makeRoseMat(0xfba982, 0xffe0cc);

  const horseWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xf9f7f3, roughness: 0.46, metalness: 0.06 }));
  const carriageVelvet = trackMat(new THREE.MeshStandardMaterial({ color: 0x7e1d3c, roughness: 0.72 }));
  const cottageWall = trackMat(new THREE.MeshStandardMaterial({ color: 0xf4e3c8, roughness: 0.84 }));
  const cottageRoof1 = trackMat(new THREE.MeshStandardMaterial({ color: 0xa6513c, roughness: 0.76 }));
  const cottageRoof2 = trackMat(new THREE.MeshStandardMaterial({ color: 0x4b6e7d, roughness: 0.76 }));

  const skin = trackMat(new THREE.MeshStandardMaterial({ color: 0xfad7c0, roughness: 0.56 }));
  const hair = trackMat(new THREE.MeshStandardMaterial({ color: 0x5b341e, roughness: 0.5, metalness: 0.1 }));

  const princessGown = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xe8a4c8,
      roughness: 0.36,
      metalness: 0.12,
      sheen: 0.62,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(0xffd9eb),
      clearcoat: 0.08,
    })
  );
  const princessGownTrim = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xfff3f8, roughness: 0.45, metalness: 0.1 })
  );

  const princeCoat = trackMat(new THREE.MeshStandardMaterial({ color: 0x383276, roughness: 0.48, metalness: 0.15 }));
  const princeCape = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x8f2044, roughness: 0.62, side: THREE.DoubleSide })
  );

  const queenVelvet = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x6b122b,
      normalMap: fabricPack.normalMap,
      normalScale: new THREE.Vector2(0.32, 0.32),
      roughnessMap: fabricPack.roughnessMap,
      roughness: 0.62,
      metalness: 0.08,
      sheen: 0.88,
      sheenRoughness: 0.38,
      sheenColor: new THREE.Color(0xd96b88),
    })
  );
  const queenCape = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfbe5d4,
      roughness: 0.38,
      metalness: 0.25,
      transparent: true,
      opacity: 0.65,
      side: THREE.DoubleSide,
    })
  );
  const queenHair = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1d1720, roughness: 0.46, metalness: 0.14 })
  );

  const dandanGown = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf0a6be,
      normalMap: fabricPack.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: fabricPack.roughnessMap,
      roughness: 0.36,
      metalness: 0.12,
      sheen: 0.62,
      sheenRoughness: 0.35,
      sheenColor: new THREE.Color(0xffdde8),
      clearcoat: 0.08,
    })
  );
  const dandanHair = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x6b3e24, roughness: 0.48, metalness: 0.12 })
  );

  const wenxingCoat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x24366b,
      roughness: 0.45,
      metalness: 0.16,
      sheen: 0.45,
      sheenRoughness: 0.45,
      sheenColor: new THREE.Color(0x627cc9),
    })
  );
  const wenxingHair = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x221a18, roughness: 0.48, metalness: 0.1 })
  );

  const shangzeCoat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0x1c2544,
      roughness: 0.42,
      metalness: 0.2,
      sheen: 0.6,
      sheenRoughness: 0.4,
      sheenColor: new THREE.Color(0xcfa054),
    })
  );
  const shangzeCape = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x731832, roughness: 0.56, side: THREE.DoubleSide })
  );
  const shangzeHair = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x1c181d, roughness: 0.46, metalness: 0.14 })
  );

  const shanshanGown = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xb99cf0,
      normalMap: fabricPack.normalMap,
      normalScale: new THREE.Vector2(0.28, 0.28),
      roughnessMap: fabricPack.roughnessMap,
      roughness: 0.34,
      metalness: 0.14,
      sheen: 0.72,
      sheenRoughness: 0.34,
      sheenColor: new THREE.Color(0xefe2ff),
      clearcoat: 0.12,
    })
  );
  const shanshanCape = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xdfd4ff,
      roughness: 0.38,
      metalness: 0.22,
      transparent: true,
      opacity: 0.62,
      side: THREE.DoubleSide,
    })
  );
  const shanshanHair = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x2d223c, roughness: 0.46, metalness: 0.14 })
  );

  const jinCoat = trackMat(
    new THREE.MeshPhysicalMaterial({
      color: 0xf4ecd6,
      roughness: 0.38,
      metalness: 0.24,
      sheen: 0.62,
      sheenRoughness: 0.38,
      sheenColor: new THREE.Color(0xffdf8d),
    })
  );
  const jinCape = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xb8862e, roughness: 0.52, side: THREE.DoubleSide })
  );
  const jinHair = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xd4a448, roughness: 0.44, metalness: 0.16 })
  );

  const interiorFloor = trackMat(
    new THREE.MeshStandardMaterial({
      map: marbleMaps.map,
      normalMap: marbleMaps.normalMap,
      roughnessMap: marbleMaps.roughnessMap,
      color: 0xfbf5ec,
      roughness: 0.3,
      metalness: 0.08,
    })
  );
  const hallCarpet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8d1f3e,
      normalMap: fabricPack.normalMap,
      normalScale: new THREE.Vector2(0.4, 0.4),
      roughnessMap: fabricPack.roughnessMap,
      roughness: 0.85,
      metalness: 0.04,
    })
  );
  const pinkCarpet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xe68db2,
      normalMap: fabricPack.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: fabricPack.roughnessMap,
      roughness: 0.86,
      metalness: 0.04,
    })
  );
  const starCarpet = trackMat(
    new THREE.MeshStandardMaterial({ color: 0x7664b8, roughness: 0.85, metalness: 0.06 })
  );
  const wallCream = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf5e9da, roughness: 0.78, metalness: 0.04 })
  );
  const wallPink = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallPinkPack.map,
      normalMap: wallPinkPack.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0xffffff,
      roughness: 0.74,
      metalness: 0.04,
    })
  );
  const wallStar = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe4ddf5, roughness: 0.76, metalness: 0.06 })
  );
  const crystalGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff6dd,
      emissive: 0xffd27d,
      emissiveIntensity: 1.25,
      roughness: 0.16,
      metalness: 0.2,
    })
  );
  const portalGlow = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xffd6ec,
      emissive: 0xff94c8,
      emissiveIntensity: 1.15,
      roughness: 0.25,
      metalness: 0.1,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
    })
  );

  // Themed Suite & Rose Valley Town Materials
  const kuromiBlack = trackMat(new THREE.MeshStandardMaterial({ color: 0x261c33, roughness: 0.56 }));
  const kuromiPurple = trackMat(new THREE.MeshStandardMaterial({ color: 0x9b66e8, roughness: 0.48 }));
  const kuromiPink = trackMat(new THREE.MeshStandardMaterial({ color: 0xff8ec8, roughness: 0.45 }));
  const wallKuromiPink = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallKuromiPack.map,
      normalMap: wallKuromiPack.normalMap,
      normalScale: new THREE.Vector2(0.55, 0.55),
      color: 0xffffff,
      roughness: 0.74,
    })
  );
  const kuromiCarpet = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x8e52c8,
      normalMap: fabricPack.normalMap,
      normalScale: new THREE.Vector2(0.38, 0.38),
      roughnessMap: fabricPack.roughnessMap,
      roughness: 0.85,
    })
  );

  const wallImperialGold = trackMat(
    new THREE.MeshStandardMaterial({
      map: wallGoldPack.map,
      normalMap: wallGoldPack.normalMap,
      normalScale: new THREE.Vector2(0.65, 0.65),
      color: 0xffffff,
      roughness: 0.68,
      metalness: 0.06,
    })
  );
  const imperialRed = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x7a1026,
      normalMap: fabricPack.normalMap,
      normalScale: new THREE.Vector2(0.36, 0.36),
      roughnessMap: fabricPack.roughnessMap,
      roughness: 0.55,
    })
  );
  const imperialGold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe8b948, metalness: 0.78, roughness: 0.24 })
  );

  const eggCream = trackMat(new THREE.MeshStandardMaterial({ color: 0xfff6e5, roughness: 0.42 }));
  const eggMint = trackMat(new THREE.MeshStandardMaterial({ color: 0xb5ecd6, roughness: 0.42 }));
  const eggSky = trackMat(new THREE.MeshStandardMaterial({ color: 0xb8ddff, roughness: 0.42 }));
  const eggLilac = trackMat(new THREE.MeshStandardMaterial({ color: 0xdec2ff, roughness: 0.42 }));
  const eggGold = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xf5cf72, metalness: 0.65, roughness: 0.28 })
  );

  const clinicWhite = trackMat(new THREE.MeshStandardMaterial({ color: 0xf6fbfa, roughness: 0.74 }));
  const clinicMint = trackMat(new THREE.MeshStandardMaterial({ color: 0x76c9b2, roughness: 0.68 }));
  const clinicCrossRed = trackMat(
    new THREE.MeshStandardMaterial({ color: 0xe84860, emissive: 0xd92b48, emissiveIntensity: 0.35, roughness: 0.4 })
  );
  const kinderYellow = trackMat(new THREE.MeshStandardMaterial({ color: 0xffe17d, roughness: 0.72 }));
  const kinderBlue = trackMat(new THREE.MeshStandardMaterial({ color: 0x7ec4f8, roughness: 0.7 }));
  const bakeryPeach = trackMat(new THREE.MeshStandardMaterial({ color: 0xffc8a8, roughness: 0.74 }));
  const shopAwningPink = trackMat(new THREE.MeshStandardMaterial({ color: 0xf472a8, roughness: 0.68 }));

  const gardenerCoat = trackMat(new THREE.MeshStandardMaterial({ color: 0x3b7a3d, roughness: 0.82 }));
  const strawHat = trackMat(new THREE.MeshStandardMaterial({ color: 0xe6c36c, roughness: 0.78 }));

  const jewelRuby = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xff3b6f,
      emissive: 0xff2b5e,
      emissiveIntensity: 1.05,
      roughness: 0.12,
      metalness: 0.2,
    })
  );
  const jewelPearl = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0xfff8fa,
      emissive: 0xffe6f0,
      emissiveIntensity: 0.65,
      roughness: 0.16,
      metalness: 0.15,
    })
  );
  const jewelSapphire = trackMat(
    new THREE.MeshStandardMaterial({
      color: 0x70b8ff,
      emissive: 0x4ca2ff,
      emissiveIntensity: 0.9,
      roughness: 0.12,
      metalness: 0.2,
    })
  );

  const contactShadow = trackMat(
    new THREE.MeshBasicMaterial({
      map: contactShadowTex,
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
    })
  );
  const glowHaloGold = trackMat(
    new THREE.SpriteMaterial({
      map: haloGoldTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.7,
    })
  );
  const glowHaloPink = trackMat(
    new THREE.SpriteMaterial({
      map: haloPinkTex,
      transparent: true,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      opacity: 0.68,
    })
  );

  const clay = trackMat(new THREE.MeshStandardMaterial({ color: 0xe8e4de, roughness: 0.68, metalness: 0.04 }));
  const wireMat = trackMat(new THREE.MeshBasicMaterial({ color: 0x7dd3fc, wireframe: true }));
  const wireOverlay = trackMat(
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, wireframe: true, transparent: true, opacity: 0.28 })
  );

  const slotMaterialMap: Record<string, THREE.MeshStandardMaterial> = {
    stone,
    roofTeal,
    roseGold,
    gold,
    cobble,
    marble,
    grass,
  };

  // Apply Genshin-style luminous sky rim & warm shadow lift to castle masonry and character silhouettes!
  applyGenshinStylizedShading(stone, stylizedUniforms, { rimStrength: 0.22, shadowLift: 0.2, cacheTag: 'arch_stone' });
  applyGenshinStylizedShading(stoneTrim, stylizedUniforms, { rimStrength: 0.24, shadowLift: 0.2, cacheTag: 'arch_trim' });
  applyGenshinStylizedShading(roofTeal, stylizedUniforms, { rimStrength: 0.34, shadowLift: 0.22, cacheTag: 'arch_roof' });
  applyGenshinStylizedShading(skin, stylizedUniforms, { rimStrength: 0.36, shadowLift: 0.28, sssStrength: 0.16, sssColorHex: 0xffcdb8, cacheTag: 'char_skin' });
  [queenVelvet, dandanGown, shanshanGown, princessGown, shangzeCoat, wenxingCoat, jinCoat].forEach((m) => {
    applyGenshinStylizedShading(m, stylizedUniforms, {
      rimStrength: 0.44,
      rimPower: 2.8,
      shadowLift: 0.24,
      cacheTag: 'char_cloth',
    });
  });

  return {
    windUniform,
    stylizedUniforms,
    waterShader,
    stone,
    stoneTrim,
    roofTeal,
    roseGold,
    gold,
    bannerPink,
    woodDark,
    windowGlow,
    roomWall,
    rug,
    curtain,
    grass,
    hedge,
    hedgeLight,
    hedgeSway,
    cobble,
    water: waterShader.material,
    marble,
    oakLeaf,
    oakLeafLight,
    blossom,
    grassTuft,
    wildflowerPink,
    wildflowerGold,
    wildflowerBlue,
    roseRed,
    rosePink,
    roseWhite,
    rosePeach,
    horseWhite,
    carriageVelvet,
    cottageWall,
    cottageRoof1,
    cottageRoof2,
    skin,
    hair,
    princessGown,
    princessGownTrim,
    princeCoat,
    princeCape,
    queenVelvet,
    queenCape,
    queenHair,
    shangzeCoat,
    shangzeCape,
    shangzeHair,
    dandanGown,
    dandanHair,
    wenxingCoat,
    wenxingHair,
    shanshanGown,
    shanshanCape,
    shanshanHair,
    jinCoat,
    jinCape,
    jinHair,
    gardenerCoat,
    strawHat,
    jewelRuby,
    jewelPearl,
    jewelSapphire,
    interiorFloor,
    hallCarpet,
    pinkCarpet,
    starCarpet,
    wallCream,
    wallPink,
    wallStar,
    crystalGlow,
    portalGlow,
    kuromiBlack,
    kuromiPurple,
    kuromiPink,
    wallKuromiPink,
    kuromiCarpet,
    wallImperialGold,
    imperialRed,
    imperialGold,
    eggCream,
    eggMint,
    eggSky,
    eggLilac,
    eggGold,
    clinicWhite,
    clinicMint,
    clinicCrossRed,
    kinderYellow,
    kinderBlue,
    bakeryPeach,
    shopAwningPink,
    contactShadow,
    glowHaloGold,
    glowHaloPink,
    clay,
    wireMat,
    wireOverlay,

    update(elapsed: number) {
      windUniform.value = elapsed;
      stylizedUniforms.uTime.value = elapsed;
      waterShader.update(elapsed);
    },

    applyTimePreset(time: TimeOfDay) {
      waterShader.applyTimePreset(time);
      syncStylizedTimePreset(stylizedUniforms, time);
      if (time === 'sunset') {
        windowGlow.emissiveIntensity = 1.05;
        crystalGlow.emissiveIntensity = 1.25;
        portalGlow.emissiveIntensity = 1.15;
      } else if (time === 'day') {
        windowGlow.emissiveIntensity = 0.35;
        crystalGlow.emissiveIntensity = 0.85;
        portalGlow.emissiveIntensity = 0.95;
      } else {
        windowGlow.emissiveIntensity = 2.35;
        crystalGlow.emissiveIntensity = 1.85;
        portalGlow.emissiveIntensity = 1.65;
      }
    },

    async loadExternalOverrides(): Promise<void> {
      if (window.location.protocol === 'file:') return;
      try {
        const res = await fetch(`${import.meta.env.BASE_URL}textures/manifest.json`);
        if (!res.ok) return;
        const data = (await res.json()) as TextureManifest;
        const overrides = data.overrides;
        if (!overrides || Object.keys(overrides).length === 0) return;

        const loader = new THREE.TextureLoader();
        const applyTex = (
          url: string | undefined,
          isColor: boolean,
          repeat: [number, number] | undefined,
          assign: (tex: THREE.Texture) => void
        ) => {
          if (!url) return;
          loader.load(url, (tex) => {
            if (isColor) tex.colorSpace = THREE.SRGBColorSpace;
            tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
            if (repeat) tex.repeat.set(repeat[0], repeat[1]);
            trackTex(tex);
            assign(tex);
          });
        };

        for (const [slotName, cfg] of Object.entries(overrides)) {
          const mat = slotMaterialMap[slotName];
          if (!mat) continue;
          applyTex(cfg.map, true, cfg.repeat, (t) => {
            mat.map = t;
            mat.needsUpdate = true;
          });
          applyTex(cfg.normalMap, false, cfg.repeat, (t) => {
            mat.normalMap = t;
            mat.needsUpdate = true;
          });
          applyTex(cfg.roughnessMap, false, cfg.repeat, (t) => {
            mat.roughnessMap = t;
            mat.needsUpdate = true;
          });
          applyTex(cfg.aoMap, false, cfg.repeat, (t) => {
            mat.aoMap = t;
            mat.needsUpdate = true;
          });
        }
      } catch {
        // Optional external texture overrides not configured; keep procedural PBR packs.
      }
    },

    dispose() {
      waterShader.dispose();
      for (const tex of disposableTextures) tex.dispose();
      for (const mat of disposableMaterials) mat.dispose();
    },
  };
}
