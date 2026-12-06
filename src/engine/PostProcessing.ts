import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { RenderMode, TimeOfDay } from '../types';

const BLOOM_PRESETS: Record<TimeOfDay, { threshold: number; strength: number; radius: number }> = {
  sunset: { threshold: 1.05, strength: 0.28, radius: 0.45 },
  day: { threshold: 1.15, strength: 0.16, radius: 0.38 },
  night: { threshold: 0.86, strength: 0.48, radius: 0.6 },
};

export class PostProcessingPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly isMobile: boolean;

  private userBloomEnabled = true;
  private renderMode: RenderMode = 'color';

  constructor(
    renderer: THREE.WebGLRenderer,
    scene: THREE.Scene,
    camera: THREE.PerspectiveCamera,
    isMobile = false
  ) {
    this.renderer = renderer;
    this.scene = scene;
    this.camera = camera;
    this.isMobile = isMobile;

    const width = window.innerWidth;
    const height = window.innerHeight;
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.5 : 2);
    const samples = renderer.capabilities.isWebGL2 ? (isMobile ? 0 : 4) : 0;

    this.renderTarget = new THREE.WebGLRenderTarget(
      Math.max(1, Math.floor(width * pixelRatio)),
      Math.max(1, Math.floor(height * pixelRatio)),
      {
        type: THREE.HalfFloatType,
        samples,
      }
    );

    this.composer = new EffectComposer(renderer, this.renderTarget);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);

    const renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(width, height),
      BLOOM_PRESETS.sunset.strength,
      BLOOM_PRESETS.sunset.radius,
      BLOOM_PRESETS.sunset.threshold
    );
    const outputPass = new OutputPass();

    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(outputPass);
    this.syncBloomEnabled();
  }

  private syncBloomEnabled(): void {
    this.bloomPass.enabled = this.userBloomEnabled && this.renderMode === 'color';
  }

  public setTimePreset(time: TimeOfDay): void {
    const preset = BLOOM_PRESETS[time];
    this.bloomPass.threshold = preset.threshold;
    this.bloomPass.strength = preset.strength;
    this.bloomPass.radius = preset.radius;
  }

  public setUserBloomEnabled(enabled: boolean): void {
    this.userBloomEnabled = enabled;
    this.syncBloomEnabled();
  }

  public setRenderMode(mode: RenderMode): void {
    this.renderMode = mode;
    this.syncBloomEnabled();
  }

  public isBloomActive(): boolean {
    return this.bloomPass.enabled;
  }

  public resize(width: number, height: number): void {
    const pixelRatio = Math.min(window.devicePixelRatio || 1, this.isMobile ? 1.5 : 2);
    this.renderer.setPixelRatio(pixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(width, height);
    this.bloomPass.resolution.set(width, height);
  }

  public render(): void {
    if (this.bloomPass.enabled) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  public captureDataUrl(): string {
    this.render();
    return this.renderer.domElement.toDataURL('image/png');
  }

  public dispose(): void {
    this.composer.dispose();
    this.renderTarget.dispose();
  }
}
