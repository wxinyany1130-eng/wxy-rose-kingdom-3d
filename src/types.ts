import type * as THREE from 'three';

export type TimeOfDay = 'sunset' | 'day' | 'night';
export type WeatherMode = 'clear' | 'petals' | 'aurora' | 'rain';
export type RenderMode = 'color' | 'clay' | 'claywire' | 'wireframe';
export type ControlMode = 'play' | 'free';
export type QualityMode = 'auto' | 'ultra' | 'balanced' | 'smooth';
export type SceneZone = 'exterior' | 'interior';
export type RegionId =
  | 'castle_garden'
  | 'rose_town'
  | 'vice_riviera'
  | 'windwhisper_highlands'
  | 'sakura_grove'
  | 'frost_peak'
  | 'sunfield_estates'
  | 'emerald_ring';
export type VehicleType = 'sportscar' | 'carriage' | 'boat' | 'unicorn';
export type RoomId =
  | 'garden'
  | 'hall'
  | 'suite_queen'
  | 'suite_dandan'
  | 'suite_shanshan'
  | 'town'
  | 'riviera'
  | 'highlands'
  | 'sakura'
  | 'frost_peak'
  | 'sunfield';
export type MiniGameId = 'treasure' | 'rhythm' | 'memory' | 'quiz';

export type CameraPresetKey =
  | 'overview'
  | 'princess'
  | 'prince'
  | 'gate'
  | 'garden'
  | 'kingdom'
  | 'dance'
  | 'hall'
  | 'suite_queen'
  | 'suite_dandan'
  | 'suite_shanshan'
  | 'town'
  | 'riviera'
  | 'highlands'
  | 'sakura'
  | 'frost_peak'
  | 'sunfield'
  | 'aerial';

export type CharacterRole = 'queen' | 'shangze' | 'dandan' | 'wenxing' | 'shanshan' | 'jin';
export type PlayableRole = CharacterRole | 'gardener' | 'messenger';
export type TownNpcRole = 'shopkeeper' | 'doctor' | 'teacher' | 'kid' | 'baker' | 'mayor';
export type FaceRole = PlayableRole | TownNpcRole;
export type AnyActorRole = FaceRole;

export type AnimationState =
  | 'idle'
  | 'walk'
  | 'sprint'
  | 'jump'
  | 'glide'
  | 'swim'
  | 'drive'
  | 'bless'
  | 'waltz'
  | 'greet'
  | 'wave'
  | 'chat';
export type ExpressionType = 'neutral' | 'happy' | 'love' | 'surprised' | 'shy' | 'proud';

export type HairStyleId =
  | 'long_straight'
  | 'twin_tails'
  | 'royal_updo'
  | 'prince_short'
  | 'wavy_bob';

export type HatStyleId =
  | 'default'
  | 'crown'
  | 'kuromi_ears'
  | 'rose_wreath'
  | 'star_tiara'
  | 'pearl_band'
  | 'straw_hat'
  | 'none';

export type BlushStyleId = 'soft' | 'rosy' | 'hearts' | 'star_gem' | 'none';

export interface CharacterCustomStyle {
  outfitColor: string;
  accentColor: string;
  capeEnabled: boolean;
  capeColor: string;
  hairColor: string;
  hairStyle: HairStyleId;
  hatStyle: HatStyleId;
  eyeColor: string;
  lipColor: string;
  blushStyle: BlushStyleId;
  eyeshadowColor: string;
}

export interface CameraPreset {
  label: string;
  zone: SceneZone;
  target: [number, number, number];
  theta: number;
  phi: number;
  radius: number;
}

export interface QuestState {
  dance: boolean;
  shanshan: boolean;
  castleVisit: boolean;
  townVisit: boolean;
  gardener: boolean;
  messenger: boolean;
  lanterns: number;
  storiesRead: number;
  miniGameWins: number;
  celebrated: boolean;
  waypointsLit: number;
  roseculi: number;
  chestsOpened: number;
  regionsDiscovered: number;
  starlightCoins: number;
}

export interface BlessingLantern {
  group: THREE.Group;
  orb: THREE.Mesh;
  orbMat: THREE.MeshStandardMaterial;
  halo: THREE.Sprite;
  lit: boolean;
  id: number;
  x: number;
  z: number;
}

export interface CharacterSlotConfig {
  url: string | null;
  targetHeight: number;
  scaleMultiplier?: number;
}

export type CharactersManifest = Record<CharacterRole, CharacterSlotConfig>;

export interface DpadState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
}
