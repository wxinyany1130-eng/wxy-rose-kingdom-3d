import type * as THREE from 'three';

export type TimeOfDay = 'sunset' | 'day' | 'night';
export type RenderMode = 'color' | 'clay' | 'claywire' | 'wireframe';
export type ControlMode = 'play' | 'free';
export type SceneZone = 'exterior' | 'interior';
export type RoomId = 'garden' | 'hall' | 'suite_queen' | 'suite_dandan' | 'suite_shanshan';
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
  | 'suite_shanshan';

export type CharacterRole = 'queen' | 'shangze' | 'dandan' | 'wenxing' | 'shanshan' | 'jin';
export type PlayableRole = CharacterRole | 'gardener' | 'messenger';
export type FaceRole = PlayableRole;
export type AnimationState = 'idle' | 'walk' | 'bless' | 'waltz' | 'greet' | 'wave' | 'chat';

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
  gardener: boolean;
  messenger: boolean;
  lanterns: number;
  miniGameWins: number;
  celebrated: boolean;
}

export interface BlessingLantern {
  group: THREE.Group;
  orb: THREE.Mesh;
  orbMat: THREE.MeshStandardMaterial;
  light: THREE.PointLight;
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
