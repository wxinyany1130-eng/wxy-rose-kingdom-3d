import * as THREE from 'three';
import type { RegionId } from '../types';

export const WORLD_HALF_SIZE = 360; // Full 720m x 720m seamless open world
export const WORLD_PLAYABLE_RADIUS = 295; // Zero air walls inside 590m diameter!
export const WATER_LEVEL = 0.15;
export const SAKURA_POND_WATER_LEVEL = 3.25;

export interface RegionMeta {
  id: RegionId;
  name: string;
  englishName: string;
  emoji: string;
  tagline: string;
  accentHex: string;
  mapFill: string;
  center: [number, number];
  radius: number;
  spawn: { x: number; z: number; yaw: number };
}

export const WORLD_REGIONS: Record<RegionId, RegionMeta> = {
  castle_garden: {
    id: 'castle_garden',
    name: '玫瑰皇城与中心花园',
    englishName: 'ROYAL CASTLE & ROSE GARDEN',
    emoji: '🏰',
    tagline: '象牙尖塔、天鹅护城河、大理石华尔兹舞池与三间皇室套房',
    accentHex: '#f59ab2',
    mapFill: 'rgba(244, 140, 178, 0.24)',
    center: [0, 4],
    radius: 48,
    spawn: { x: 0, z: 32, yaw: Math.PI },
  },
  rose_town: {
    id: 'rose_town',
    name: '玫瑰谷活力小镇',
    englishName: 'ROSE VALLEY TOWN',
    emoji: '🏘',
    tagline: '魔法服饰屋、草莓甜品店、童话医院与六位居民的温馨市集',
    accentHex: '#fbbf68',
    mapFill: 'rgba(251, 191, 104, 0.24)',
    center: [38, -58],
    radius: 32,
    spawn: { x: 34, z: -48, yaw: Math.PI },
  },
  vice_riviera: {
    id: 'vice_riviera',
    name: '绯红日落海滨大道',
    englishName: 'VICE ROSE RIVIERA',
    emoji: '🌴',
    tagline: '霓虹棕榈海岸公路、黄金沙滩观海栈桥、超跑与星光游艇俱乐部',
    accentHex: '#ff6ec7',
    mapFill: 'rgba(255, 110, 199, 0.24)',
    center: [-116, 108],
    radius: 74,
    spawn: { x: -86, z: 96, yaw: -Math.PI * 0.42 },
  },
  windwhisper_highlands: {
    id: 'windwhisper_highlands',
    name: '风语风车圣崖',
    englishName: 'WINDWHISPER HIGHLANDS',
    emoji: '🌬',
    tagline: '双子巨型风车高地、摘星古石柱遗迹与冲霄上升风场',
    accentHex: '#6ee7b7',
    mapFill: 'rgba(110, 231, 183, 0.22)',
    center: [-126, -94],
    radius: 74,
    spawn: { x: -112, z: -80, yaw: Math.PI * 0.72 },
  },
  sakura_grove: {
    id: 'sakura_grove',
    name: '樱雪星辰秘境',
    englishName: 'STARLIGHT SAKURA GROVE',
    emoji: '🌸',
    tagline: '朱金花道鸟居、星镜圣泉、千年樱花神树与悬浮紫晶阵',
    accentHex: '#c084fc',
    mapFill: 'rgba(192, 132, 252, 0.24)',
    center: [138, 22],
    radius: 72,
    spawn: { x: 110, z: 22, yaw: Math.PI * 0.5 },
  },
  frost_peak: {
    id: 'frost_peak',
    name: '凛冬雪晶冰宫峰',
    englishName: 'FROSTCRYSTAL ALPINE PEAK',
    emoji: '❄️',
    tagline: '28米高耸雪晶圣殿、极光冰灯与俯瞰720米王国的终极滑翔峰顶',
    accentHex: '#7dd3fc',
    mapFill: 'rgba(125, 211, 252, 0.24)',
    center: [8, -168],
    radius: 72,
    spawn: { x: 8, z: -146, yaw: 0 },
  },
  sunfield_estates: {
    id: 'sunfield_estates',
    name: '黄金花海与薰衣草庄园',
    englishName: 'GOLDEN SUNFIELD & LAVENDER ESTATES',
    emoji: '🌻',
    tagline: '普罗旺斯薰衣草坡、向日葵金海、庄园别墅与浪漫漂浮热气球',
    accentHex: '#fde047',
    mapFill: 'rgba(253, 224, 71, 0.22)',
    center: [122, 134],
    radius: 72,
    spawn: { x: 102, z: 118, yaw: -Math.PI * 0.75 },
  },
  emerald_ring: {
    id: 'emerald_ring',
    name: '翡翠环城观景公路与原野',
    englishName: 'EMERALD KINGDOM BOULEVARD',
    emoji: '🏁',
    tagline: '1.1公里无界环城飙车公路、跨河石拱桥与广袤自由原野',
    accentHex: '#60d3f5',
    mapFill: 'rgba(96, 211, 245, 0.12)',
    center: [0, 0],
    radius: 295,
    spawn: { x: 4, z: 62, yaw: Math.PI * 0.5 },
  },
};

export const WORLD_REGION_LIST: RegionMeta[] = [
  WORLD_REGIONS.castle_garden,
  WORLD_REGIONS.rose_town,
  WORLD_REGIONS.vice_riviera,
  WORLD_REGIONS.windwhisper_highlands,
  WORLD_REGIONS.sakura_grove,
  WORLD_REGIONS.frost_peak,
  WORLD_REGIONS.sunfield_estates,
  WORLD_REGIONS.emerald_ring,
];

export interface WaypointDef {
  id: string;
  region: RegionId;
  name: string;
  x: number;
  z: number;
  defaultLit?: boolean;
}

export const WORLD_WAYPOINTS: WaypointDef[] = [
  { id: 'wp_castle', region: 'castle_garden', name: '玫瑰皇城南门锚点', x: 10, z: 36, defaultLit: true },
  { id: 'wp_town', region: 'rose_town', name: '玫瑰谷小镇广场锚点', x: 30, z: -47 },
  { id: 'wp_riviera', region: 'vice_riviera', name: '绯红海滨棕榈大道锚点', x: -86, z: 98 },
  { id: 'wp_highlands', region: 'windwhisper_highlands', name: '风语双子风车崖顶锚点', x: -116, z: -84 },
  { id: 'wp_sakura', region: 'sakura_grove', name: '樱雪星镜神树锚点', x: 114, z: 22 },
  { id: 'wp_frost', region: 'frost_peak', name: '凛冬雪晶冰宫峰顶锚点', x: 16.5, z: -164 },
  { id: 'wp_sunfield', region: 'sunfield_estates', name: '薰衣草庄园热气球驿站', x: 108, z: 124 },
  { id: 'wp_ring_south', region: 'emerald_ring', name: '翡翠环城观景南大道', x: 20, z: 98 },
];

export interface WindCurrentDef {
  id: string;
  region: RegionId;
  x: number;
  z: number;
  radius: number;
  height: number;
  liftSpeed: number;
}

export const WIND_CURRENTS: WindCurrentDef[] = [
  { id: 'wind_garden', region: 'castle_garden', x: -34, z: 34, radius: 4.5, height: 32, liftSpeed: 14.5 },
  { id: 'wind_highlands_base', region: 'windwhisper_highlands', x: -78, z: -56, radius: 5.0, height: 36, liftSpeed: 15.5 },
  { id: 'wind_highlands_peak', region: 'windwhisper_highlands', x: -108, z: -76, radius: 5.2, height: 42, liftSpeed: 16.5 },
  { id: 'wind_riviera', region: 'vice_riviera', x: -124, z: 112, radius: 4.8, height: 34, liftSpeed: 15.0 },
  { id: 'wind_sakura', region: 'sakura_grove', x: 138, z: 46, radius: 4.8, height: 36, liftSpeed: 15.0 },
  { id: 'wind_frost_climb', region: 'frost_peak', x: 14, z: -126, radius: 5.0, height: 40, liftSpeed: 16.0 },
  { id: 'wind_frost_summit', region: 'frost_peak', x: -6, z: -160, radius: 5.4, height: 48, liftSpeed: 17.5 },
  { id: 'wind_sunfield', region: 'sunfield_estates', x: 132, z: 144, radius: 5.0, height: 40, liftSpeed: 15.5 },
];

export interface RoseculusDef {
  id: string;
  region: RegionId;
  x: number;
  z: number;
  yOffset: number;
}

export const ROSECULI_SPOTS: RoseculusDef[] = [
  // Castle Garden (3)
  { id: 'rc_1', region: 'castle_garden', x: -13.5, z: 25.5, yOffset: 4.8 },
  { id: 'rc_2', region: 'castle_garden', x: 0, z: 18.5, yOffset: 8.5 },
  { id: 'rc_3', region: 'castle_garden', x: -34, z: 34, yOffset: 18.0 },
  // Rose Town (3)
  { id: 'rc_4', region: 'rose_town', x: 38, z: -58, yOffset: 5.5 },
  { id: 'rc_5', region: 'rose_town', x: 26, z: -39, yOffset: 4.2 },
  { id: 'rc_6', region: 'rose_town', x: 43, z: -61, yOffset: 3.6 },
  // Vice Rose Riviera (3)
  { id: 'rc_7', region: 'vice_riviera', x: -112, z: 154, yOffset: 3.2 },
  { id: 'rc_8', region: 'vice_riviera', x: -74, z: 92, yOffset: 3.2 },
  { id: 'rc_9', region: 'vice_riviera', x: -132, z: 122, yOffset: 15.0 },
  // Windwhisper Highlands (3)
  { id: 'rc_10', region: 'windwhisper_highlands', x: -118, z: -94, yOffset: 4.8 },
  { id: 'rc_11', region: 'windwhisper_highlands', x: -96, z: -72, yOffset: 18.0 },
  { id: 'rc_12', region: 'windwhisper_highlands', x: -148, z: -74, yOffset: 5.0 },
  // Starlight Sakura Grove (3)
  { id: 'rc_13', region: 'sakura_grove', x: 142, z: 22, yOffset: 10.5 },
  { id: 'rc_14', region: 'sakura_grove', x: 122, z: 4, yOffset: 3.4 },
  { id: 'rc_15', region: 'sakura_grove', x: 158, z: 34, yOffset: 5.0 },
  // Frostcrystal Alpine Peak (3)
  { id: 'rc_16', region: 'frost_peak', x: 8, z: -172, yOffset: 6.5 },
  { id: 'rc_17', region: 'frost_peak', x: 28, z: -150, yOffset: 5.2 },
  { id: 'rc_18', region: 'frost_peak', x: -12, z: -158, yOffset: 19.0 },
  // Golden Sunfield & Lavender Estates (3)
  { id: 'rc_19', region: 'sunfield_estates', x: 112, z: 146, yOffset: 4.5 },
  { id: 'rc_20', region: 'sunfield_estates', x: 104, z: 152, yOffset: 4.5 },
  { id: 'rc_21', region: 'sunfield_estates', x: 146, z: 116, yOffset: 14.0 },
  // Emerald Ring Highway & Bridges (3)
  { id: 'rc_22', region: 'emerald_ring', x: -48, z: -76, yOffset: 3.6 },
  { id: 'rc_23', region: 'emerald_ring', x: 52, z: 86, yOffset: 3.4 },
  { id: 'rc_24', region: 'emerald_ring', x: -158, z: 14, yOffset: 3.6 },
];

export interface ChestDef {
  id: string;
  region: RegionId;
  name: string;
  x: number;
  z: number;
  rewardCoins: number;
}

export const TREASURE_CHEST_SPOTS: ChestDef[] = [
  { id: 'ch_1', region: 'castle_garden', name: '花园玫瑰秘匣', x: -29, z: 14, rewardCoins: 120 },
  { id: 'ch_2', region: 'castle_garden', name: '东亭宝石箱', x: 31, z: 18, rewardCoins: 120 },
  { id: 'ch_3', region: 'rose_town', name: '镇长广场礼箱', x: 46, z: -49, rewardCoins: 150 },
  { id: 'ch_4', region: 'vice_riviera', name: '日落栈桥霓虹箱', x: -112, z: 156, rewardCoins: 220 },
  { id: 'ch_5', region: 'vice_riviera', name: '棕榈沙滩漂流宝藏', x: -148, z: 108, rewardCoins: 180 },
  { id: 'ch_6', region: 'windwhisper_highlands', name: '双子风车圣崖珍宝箱', x: -136, z: -90, rewardCoins: 240 },
  { id: 'ch_7', region: 'windwhisper_highlands', name: '摘星遗迹古匣', x: -98, z: -74, rewardCoins: 200 },
  { id: 'ch_8', region: 'sakura_grove', name: '星镜神树祈愿箱', x: 159, z: 22, rewardCoins: 240 },
  { id: 'ch_9', region: 'sakura_grove', name: '紫晶林幽光匣', x: 128, z: 46, rewardCoins: 190 },
  { id: 'ch_10', region: 'frost_peak', name: '雪晶冰宫御赐宝箱', x: 8, z: -176, rewardCoins: 300 },
  { id: 'ch_11', region: 'sunfield_estates', name: '薰衣草庄园金匣', x: 114, z: 143, rewardCoins: 250 },
  { id: 'ch_12', region: 'emerald_ring', name: '环城观景南驿旅人箱', x: 30, z: 104, rewardCoins: 180 },
];

/**
 * 1.1+ km Grand Kingdom Scenic Ring Boulevard connecting all 7 destination regions seamlessly!
 * Every control point is geometrically verified to keep >= 6.5m clearance from all buildings,
 * Torii pillars, pier ramps, waypoints, and chests!
 */
export const GRAND_RING_POINTS_2D: [number, number][] = [
  [0, 76],
  [-54, 88],
  [-92, 90],
  [-128, 91],
  [-170, 82],
  [-198, 24],
  [-184, -46],
  [-142, -74],
  [-86, -112],
  [-28, -134],
  [36, -128],
  [86, -86],
  [104, -38],
  [102, 22],
  [152, 88],
  [152, 160],
  [92, 154],
  [52, 108],
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/**
 * Winding northern valley river centerline Z for a given X.
 * Cleanly clears both Castle Rose Garden (dist > 47m) and Rose Valley Town plateau (dist > 26m)!
 */
export function getRiverCenterZ(x: number): number {
  const base = -46 - Math.max(0, x - 75) * 0.28 + Math.sin(x * 0.025) * 6;
  const castleNorthBend = -7.5 * Math.exp(-(((x + 8) / 34) ** 2));
  const townSouthBend = 18.0 * Math.exp(-(((x - 42) / 23) ** 2));
  return base + castleNorthBend + townSouthBend;
}

/**
 * South-West Sunset Ocean Bay shoreline Z (for x < -10).
 */
export function getRivieraShoreZ(x: number): number {
  return 118 + Math.sin(x * 0.028) * 10 + Math.max(0, x + 42) * 0.95;
}

/**
 * Deterministic single-source-of-truth terrain elevation across the full 720m x 720m open world.
 * Shared identically by TerrainAndMoat, CollisionSystem, OpenWorldLandmarks, and VehicleSystem.
 */
export function getBaseTerrainHeight(x: number, z: number): number {
  const distCastle = Math.hypot(x, z);
  const distGardenCenter = Math.hypot(x, z - 4);
  const distTown = Math.hypot(x - 38, z + 58);

  // 1. Castle Plinth & Moat Channel
  if (distCastle <= 17.0) {
    return 1.6;
  }
  if (distCastle < 22.3) {
    const moatMid = Math.abs(distCastle - 19.6);
    const bankBlend = smoothstep(1.5, 2.6, moatMid);
    return -0.72 + bankBlend * 0.8;
  }

  // 2. Rolling open meadow hills outside castle garden
  let h = 0.08;
  if (distGardenCenter > 45) {
    const outBlend = smoothstep(45, 84, distGardenCenter);
    const gentleHills =
      Math.sin(x * 0.024) * Math.cos(z * 0.022) * 3.8 +
      Math.sin(x * 0.013 + z * 0.017) * 3.0 +
      1.8;
    h = 0.08 + gentleHills * outBlend;
  }

  // 3. Windwhisper Highlands (NW soaring twin-windmill plateau around -128, -96)
  const distHighlands = Math.hypot(x + 128, z + 96);
  if (distHighlands < 82) {
    const rise = 1 - smoothstep(18, 82, distHighlands);
    const plateauH = 19.5 + Math.sin(x * 0.06) * Math.cos(z * 0.06) * 0.65;
    h = Math.max(h, 0.4 + rise * plateauH);
    if (distHighlands < 20) {
      const padBlend = 1 - smoothstep(14, 20, distHighlands);
      h = h * (1 - padBlend) + 19.6 * padBlend;
    }
  }

  // 4. Frostcrystal Alpine Peak (Far North majestic 26m snow summit around 8, -172)
  const distFrost = Math.hypot(x - 8, z + 172);
  if (distFrost < 92) {
    const rise = 1 - smoothstep(16, 92, distFrost);
    const ridgeNoise = Math.sin(x * 0.08 + z * 0.05) * 1.1;
    const peakH = 26.2 + ridgeNoise * (1 - rise * 0.6);
    h = Math.max(h, 0.5 + rise * rise * (3 - 2 * rise) * peakH);
    if (distFrost < 18) {
      const padBlend = 1 - smoothstep(12, 18, distFrost);
      h = h * (1 - padBlend) + 26.0 * padBlend;
    }
  }

  // 5. Starlight Sakura Grove (East terraced blossom glade around 142, 22)
  const distSakura = Math.hypot(x - 142, z - 22);
  if (distSakura < 76) {
    const groveBlend = 1 - smoothstep(38, 76, distSakura);
    const terraceH = 4.2 + Math.sin(x * 0.055) * 0.35;
    h = h * (1 - groveBlend) + terraceH * groveBlend;
    if (distSakura < 17) {
      const pondBlend = 1 - smoothstep(12, 17, distSakura);
      h = h * (1 - pondBlend) + 2.4 * pondBlend;
    }
  }

  // 6. Golden Sunfield & Lavender Estates (SE undulating Provence hills around 126, 136)
  const distSunfield = Math.hypot(x - 126, z - 136);
  if (distSunfield < 84) {
    const sfBlend = 1 - smoothstep(42, 84, distSunfield);
    const roll = 6.2 + Math.sin(x * 0.05) * 1.4 + Math.cos(z * 0.05) * 1.2;
    h = h * (1 - sfBlend) + roll * sfBlend;
    if (distSunfield < 18) {
      const villaPad = 1 - smoothstep(12, 18, distSunfield);
      h = h * (1 - villaPad) + 7.2 * villaPad;
    }
  }

  // 7. Vice Rose Riviera (SW flat neon palm boulevard + wide golden beach + Turquoise Sunset Bay)
  if (x < 12 && z > 58) {
    const rivieraWeight =
      (1 - smoothstep(-16, 12, x)) *
      smoothstep(58, 80, z) *
      (1 - smoothstep(235, 310, Math.hypot(x + 116, z - 122)));
    if (rivieraWeight > 0.001) {
      const shoreZ = getRivieraShoreZ(x);
      let coastH: number;
      if (z < shoreZ - 16) {
        coastH = 0.82;
      } else if (z < shoreZ + 14) {
        const t = smoothstep(shoreZ - 16, shoreZ + 14, z);
        coastH = 0.82 * (1 - t) + -1.45 * t;
      } else {
        coastH = -1.55;
      }
      h = h * (1 - rivieraWeight) + coastH * rivieraWeight;
    }
  }

  // 8. Rose Valley Town flat plateau (38, -58)
  if (distTown <= 24.5) {
    h = 0.96;
  } else if (distTown < 29.5) {
    const t = smoothstep(24.5, 29.5, distTown);
    h = 0.96 * (1 - t) + h * t;
  }

  // 9. Winding Northern Valley River carving (protects Castle Garden <=44.5 & Town Plateau <=24.5 while staying continuously navigable!)
  if (distGardenCenter > 44.5 && distTown > 24.5 && distFrost > 54) {
    const riverZ = getRiverCenterZ(x);
    const distRiver = Math.abs(z - riverZ);
    if (distRiver < 12.0) {
      const riverMask =
        (1 - smoothstep(4.5, 12.0, distRiver)) *
        smoothstep(44.5, 47.0, distGardenCenter) *
        smoothstep(24.5, 26.2, distTown) *
        smoothstep(54, 66, distFrost);
      h = h * (1 - riverMask) + -0.95 * riverMask;
    }
  }

  // 10. Dramatic outer alpine mountain ring beyond playable rim (r > 282m)
  if (distCastle > 282) {
    const rimT = smoothstep(282, 356, distCastle);
    const isOceanArc = x < -10 && z > 88;
    if (!isOceanArc) {
      const ang = Math.atan2(z, x);
      const ridge = (32 + Math.sin(ang * 8) * 11 + Math.cos(ang * 15) * 5.5) * rimT * rimT;
      h += ridge;
    } else {
      h = Math.min(h, -1.55);
    }
  }

  // 11. Preserve Castle Rose Garden core lawn elevation crisply
  if (distGardenCenter <= 44.5 && distCastle >= 22.3) {
    h = 0.08;
  }

  return h;
}

/**
 * Vice Rose Riviera Sunset Ocean Pier elevated wooden deck height check.
 */
export function getPierDeckHeight(x: number, z: number): number | null {
  // Pier runs from (-112, 108) out to (-112, 162), width 6.4m (half 3.2)
  if (Math.abs(x + 112) <= 3.35 && z >= 106 && z <= 162.5) {
    if (z < 113) {
      const t = smoothstep(106, 113, z);
      return 0.72 + t * 0.65;
    }
    return 1.37;
  }
  // Pier end sunset music pavilion deck
  if (Math.hypot(x + 112, z - 158) <= 8.2) {
    return 1.37;
  }
  return null;
}

/**
 * Determine which of the 8 open-world regions a world coordinate belongs to.
 */
export function getRegionAt(x: number, z: number): RegionMeta {
  if (Math.hypot(x, z - 4) <= 47) return WORLD_REGIONS.castle_garden;
  if (Math.hypot(x - 38, z + 58) <= 31) return WORLD_REGIONS.rose_town;
  if (Math.hypot(x + 116, z - 112) <= 78) return WORLD_REGIONS.vice_riviera;
  if (Math.hypot(x + 126, z + 94) <= 74) return WORLD_REGIONS.windwhisper_highlands;
  if (Math.hypot(x - 138, z - 22) <= 72) return WORLD_REGIONS.sakura_grove;
  if (Math.hypot(x - 8, z + 168) <= 72) return WORLD_REGIONS.frost_peak;
  if (Math.hypot(x - 122, z - 134) <= 74) return WORLD_REGIONS.sunfield_estates;
  return WORLD_REGIONS.emerald_ring;
}

/**
 * Landmark elevated stone platform / ramp heights (shared by CollisionSystem & OpenWorldLandmarks!).
 */
export function getLandmarkDeckHeight(x: number, z: number): number | null {
  // 1. Vice Rose Riviera Ocean Pier & Sunset Music Pavilion
  const pierH = getPierDeckHeight(x, z);
  if (pierH !== null) return pierH;

  // 2. Starsnatch Ancient Marble Ruins circular platform at (-98, -74)
  if (Math.hypot(x + 98, z + 74) <= 9.0) {
    return getBaseTerrainHeight(-98, -74) + 0.62;
  }

  // 3. Frostcrystal Summit Ice Palace circular dais & South Gliding Launch Ramp at (8, -172)
  const frostBase = getBaseTerrainHeight(8, -172);
  if (Math.hypot(x - 8, z + 172) <= 12.2) {
    return frostBase + 0.82;
  }
  if (Math.abs(x - 8) <= 2.7 && z >= -165 && z <= -153) {
    // Sloped ramp from z=-165 (y = frostBase+0.8) gently tilting up/out to z=-153
    const t = (z + 165) / 12;
    return frostBase + 0.72 + (t - 0.5) * 0.72;
  }

  return null;
}

/**
 * Dense terrain-hugging Grand Kingdom Ring Boulevard curve (~1.1+ km loop).
 * Samples 160 dense 2D waypoints and conforms every point strictly ABOVE terrain (zero underground burial!)
 * and smoothly elevates over rivers into stone-piered bridges!
 */
export function createGrandRingCurve(): THREE.CatmullRomCurve3 {
  const flatCtrl = GRAND_RING_POINTS_2D.map(([x, z]) => new THREE.Vector3(x, 0, z));
  const flatLoop = new THREE.CatmullRomCurve3(flatCtrl, true, 'catmullrom', 0.45);
  const count = 160;
  const rawPts: THREE.Vector3[] = [];
  const rawGround: number[] = [];

  for (let i = 0; i < count; i++) {
    const p = flatLoop.getPointAt(i / count);
    const groundY = getBaseTerrainHeight(p.x, p.z);
    const riverDist = Math.abs(p.z - getRiverCenterZ(p.x));
    const overWater = groundY < WATER_LEVEL + 0.15 || riverDist < 10.5;
    const targetY = overWater ? Math.max(1.55, groundY + 0.34) : groundY + 0.34;
    rawPts.push(new THREE.Vector3(p.x, targetY, p.z));
    rawGround.push(groundY);
  }

  // Two gentle vertical smoothing passes, strictly clamping >= local 5-point crest + 0.22 so ZERO road ever buries!
  for (let pass = 0; pass < 2; pass++) {
    const nextY = new Array<number>(count);
    for (let i = 0; i < count; i++) {
      const iM2 = (i - 2 + count) % count;
      const iM1 = (i - 1 + count) % count;
      const iP1 = (i + 1) % count;
      const iP2 = (i + 2) % count;
      const localCrest = Math.max(
        rawGround[iM2],
        rawGround[iM1],
        rawGround[i],
        rawGround[iP1],
        rawGround[iP2]
      );
      const avg = rawPts[iM1].y * 0.25 + rawPts[i].y * 0.5 + rawPts[iP1].y * 0.25;
      nextY[i] = Math.max(localCrest + 0.22, avg);
    }
    for (let i = 0; i < count; i++) rawPts[i].y = nextY[i];
  }

  return new THREE.CatmullRomCurve3(rawPts, true, 'catmullrom', 0.45);
}

/**
 * Water surface elevation at (x, z) if genuinely submerged in water, or null on dry land.
 * Strictly returns null on dry Rose Garden lawn (h = 0.08)!
 */
export function getWaterSurfaceHeight(x: number, z: number): number | null {
  // 1. Starlight Sakura Mirror Pond
  const distSakura = Math.hypot(x - 142, z - 22);
  if (distSakura < 14.3) {
    return SAKURA_POND_WATER_LEVEL;
  }
  // 2. Castle Moat water channel
  const distCastle = Math.hypot(x, z);
  if (distCastle > 17.1 && distCastle < 22.1) {
    return WATER_LEVEL;
  }
  // 3. Winding Valley River & SW Sunset Ocean Bay (submerged terrain strictly below -0.05)
  const h = getBaseTerrainHeight(x, z);
  if (h < -0.05) {
    return WATER_LEVEL;
  }
  return null;
}
