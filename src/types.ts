import type * as THREE from 'three';

export type TimeOfDay = 'sunset' | 'day' | 'night';
export type RenderMode = 'color' | 'clay' | 'claywire' | 'wireframe';
export type ControlMode = 'play' | 'free';
export type CameraPresetKey =
  | 'overview'
  | 'princess'
  | 'prince'
  | 'gate'
  | 'garden'
  | 'kingdom'
  | 'dance';

export type CharacterRole = 'queen' | 'dandan' | 'wenxing';
export type FaceRole = CharacterRole | 'gardener' | 'messenger';
export type AnimationState = 'idle' | 'walk' | 'bless' | 'waltz' | 'greet' | 'wave';

export interface CameraPreset {
  label: string;
  target: [number, number, number];
  theta: number;
  phi: number;
  radius: number;
}

export interface QuestState {
  dance: boolean;
  gardener: boolean;
  messenger: boolean;
  lanterns: number;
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
