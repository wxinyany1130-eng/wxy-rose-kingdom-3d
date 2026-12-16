import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { RenderMode, TimeOfDay } from '../types';

const BLOOM_PRESETS: Record<TimeOfDay, { threshold: number; strength: number; radius: number }> = {
  sunset: { threshold: 1.28, strength: 0.22, radius: 0.42 },
  day: { threshold: 1.38, strength: 0.14, radius: 0.36 },
  night: { threshold: 0.98, strength: 0.38, radius: 0.52 },
};

const COLOR_GRADE_PRESETS: Record<
  TimeOfDay,
  { highlightTint: number; shadowTint: number; vibrance: number; warmth: number; vignette: number }
> = {
  // Liyue / Fontaine warm golden-rose eye-comfort grading
  sunset: {
    highlightTint: 0xffe6cc,
    shadowTint: 0x8e7aa8,
    vibrance: 0.18,
    warmth: 0.045,
    vignette: 0.11,
  },
  // Mondstadt refreshing sky-emerald clarity
  day: {
    highlightTint: 0xfff8eb,
    shadowTint: 0x7ca2c8,
    vibrance: 0.16,
    warmth: 0.015,
    vignette: 0.09,
  },
  // Dreamy luminous starlit sapphire night (clear & comfortable, never crushed black)
  night: {
    highlightTint: 0xd8e8ff,
    shadowTint: 0x4b5e96,
    vibrance: 0.14,
    warmth: -0.02,
    vignette: 0.14,
  },
};

const GenshinColorGradeShader = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uHighlightTint: { value: new THREE.Color().setHex(0xffe6cc, THREE.LinearSRGBColorSpace) },
    uShadowTint: { value: new THREE.Color().setHex(0x8e7aa8, THREE.LinearSRGBColorSpace) },
    uVibrance: { value: 0.18 },
    uWarmth: { value: 0.045 },
    uVignette: { value: 0.11 },
    uSharpen: { value: 0.07 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform vec3 uHighlightTint;
    uniform vec3 uShadowTint;
    uniform float uVibrance;
    uniform float uWarmth;
    uniform float uVignette;
    uniform float uSharpen;
    varying vec2 vUv;

    void main() {
      vec4 base = texture2D(tDiffuse, vUv);
      vec3 col = base.rgb;

      // 1. Ultra-lightweight CAS-style 4-tap micro-clarity (keeps 0.9x mobile DPR razor-sharp!)
      if (uSharpen > 0.001) {
        vec2 px = 1.0 / max(uResolution, vec2(1.0));
        vec3 n = texture2D(tDiffuse, vUv + vec2(0.0, px.y)).rgb;
        vec3 s = texture2D(tDiffuse, vUv - vec2(0.0, px.y)).rgb;
        vec3 e = texture2D(tDiffuse, vUv + vec2(px.x, 0.0)).rgb;
        vec3 w = texture2D(tDiffuse, vUv - vec2(px.x, 0.0)).rgb;
        vec3 blur = (n + s + e + w) * 0.25;
        vec3 detail = col - blur;
        col = clamp(col + clamp(detail, vec3(-0.08), vec3(0.08)) * uSharpen * 3.2, 0.0, 1.0);
      }

      // 2. Soft luminance-preserving Genshin vibrance (boosts gentle pastels without neon clipping)
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      float maxC = max(col.r, max(col.g, col.b));
      float minC = min(col.r, min(col.g, col.b));
      float sat = maxC - minC;
      float vibAmt = uVibrance * (1.0 - sat * 0.72);
      col = mix(vec3(luma), col, 1.0 + vibAmt);

      // 3. Eye-comfort pastel split toning in sRGB display space (positive airy shadow tint, never crushes black!)
      float hiMask = smoothstep(0.45, 0.95, luma);
      float shMask = 1.0 - smoothstep(0.04, 0.58, luma);
      col = mix(col, col * mix(vec3(1.0), uHighlightTint, 0.34), hiMask * 0.40);
      col += uShadowTint * shMask * (1.0 - col) * 0.085;

      // Subtle temperature balance + gentle S-curve midtone lift
      col.r += uWarmth * 0.35 * (1.0 - col.r * 0.5);
      col.b -= uWarmth * 0.22 * (1.0 - col.b * 0.5);
      col = clamp(col, 0.0, 1.0);
      col = mix(col, col * col * (3.0 - 2.0 * col), 0.14);

      // 4. Delicate cinematic vignette (softens screen corners naturally)
      vec2 centered = vUv - vec2(0.5);
      float vig = 1.0 - dot(centered, centered) * uVignette * 2.2;
      col *= clamp(vig, 0.84, 1.0);

      gl_FragColor = vec4(col, base.a);
    }
  `,
};

export class PostProcessingPipeline {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly composer: EffectComposer;
  private readonly bloomPass: UnrealBloomPass;
  private readonly colorGradePass: ShaderPass;
  private readonly renderTarget: THREE.WebGLRenderTarget;
  private readonly isMobile: boolean;

  private userBloomEnabled = true;
  private autoBloomAllowed = true;
  private userColorGradeEnabled = true;
  private autoColorGradeAllowed = true;
  private renderMode: RenderMode = 'color';
  private currentPixelRatio: number;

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
    const pixelRatio = Math.min(window.devicePixelRatio || 1, isMobile ? 1.2 : 1.65);
    this.currentPixelRatio = pixelRatio;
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

    // Quarter-res bloom on mobile = 4x faster than half-res with identical dreamy glow!
    const bloomScale = isMobile ? 0.25 : 0.45;
    const renderPass = new RenderPass(scene, camera);
    this.bloomPass = new UnrealBloomPass(
      new THREE.Vector2(
        Math.max(1, Math.floor(width * bloomScale)),
        Math.max(1, Math.floor(height * bloomScale))
      ),
      BLOOM_PRESETS.sunset.strength,
      BLOOM_PRESETS.sunset.radius,
      BLOOM_PRESETS.sunset.threshold
    );
    const outputPass = new OutputPass();
    this.colorGradePass = new ShaderPass(GenshinColorGradeShader);
    this.colorGradePass.uniforms.uResolution.value.set(
      Math.max(1, Math.floor(width * pixelRatio)),
      Math.max(1, Math.floor(height * pixelRatio))
    );
    this.colorGradePass.uniforms.uSharpen.value = isMobile ? 0.08 : 0.06;

    this.composer.addPass(renderPass);
    this.composer.addPass(this.bloomPass);
    this.composer.addPass(outputPass);
    this.composer.addPass(this.colorGradePass);
    // Explicitly enforce quarter-res / half-res Bloom RT size AFTER addPass (EffectComposer.addPass resets pass size to full DPR!)
    this.syncBloomSize(width, height);
    this.setTimePreset('sunset');
    this.syncPassesEnabled();
  }

  private syncBloomSize(width: number, height: number): void {
    const bloomScale = this.isMobile ? 0.25 : 0.45;
    this.bloomPass.setSize(
      Math.max(32, Math.floor(width * bloomScale)),
      Math.max(32, Math.floor(height * bloomScale))
    );
  }

  private syncPassesEnabled(): void {
    const isColor = this.renderMode === 'color';
    this.bloomPass.enabled = this.userBloomEnabled && this.autoBloomAllowed && isColor;
    this.colorGradePass.enabled =
      this.userColorGradeEnabled && this.autoColorGradeAllowed && isColor;
  }

  public setTimePreset(time: TimeOfDay): void {
    const preset = BLOOM_PRESETS[time];
    this.bloomPass.threshold = preset.threshold;
    this.bloomPass.strength = preset.strength;
    this.bloomPass.radius = preset.radius;

    const cg = COLOR_GRADE_PRESETS[time];
    // Raw sRGB values because colorGradePass runs AFTER OutputPass in display sRGB space!
    this.colorGradePass.uniforms.uHighlightTint.value.setHex(
      cg.highlightTint,
      THREE.LinearSRGBColorSpace
    );
    this.colorGradePass.uniforms.uShadowTint.value.setHex(
      cg.shadowTint,
      THREE.LinearSRGBColorSpace
    );
    this.colorGradePass.uniforms.uVibrance.value = cg.vibrance;
    this.colorGradePass.uniforms.uWarmth.value = cg.warmth;
    this.colorGradePass.uniforms.uVignette.value = cg.vignette;
  }

  public setUserBloomEnabled(enabled: boolean): void {
    this.userBloomEnabled = enabled;
    this.syncPassesEnabled();
  }

  public setAutoBloomAllowed(allowed: boolean): void {
    this.autoBloomAllowed = allowed;
    this.syncPassesEnabled();
  }

  public setUserColorGradeEnabled(enabled: boolean): void {
    this.userColorGradeEnabled = enabled;
    this.syncPassesEnabled();
  }

  public setColorGradeEnabled(allowed: boolean): void {
    this.autoColorGradeAllowed = allowed;
    this.syncPassesEnabled();
  }

  public setRenderMode(mode: RenderMode): void {
    this.renderMode = mode;
    this.syncPassesEnabled();
  }

  public isBloomActive(): boolean {
    return this.bloomPass.enabled;
  }

  public isColorGradeActive(): boolean {
    return this.colorGradePass.enabled;
  }

  public setDynamicPixelRatio(dpr: number): void {
    const clamped = Math.max(0.75, Math.min(dpr, 2.0));
    if (Math.abs(clamped - this.currentPixelRatio) < 0.02) return;
    this.currentPixelRatio = clamped;
    const width = window.innerWidth;
    const height = window.innerHeight;
    this.renderer.setPixelRatio(clamped);
    this.composer.setPixelRatio(clamped);
    this.composer.setSize(width, height);
    this.colorGradePass.uniforms.uResolution.value.set(
      Math.max(1, Math.floor(width * clamped)),
      Math.max(1, Math.floor(height * clamped))
    );
    this.syncBloomSize(width, height);
  }

  public resize(width: number, height: number): void {
    this.renderer.setPixelRatio(this.currentPixelRatio);
    this.renderer.setSize(width, height);
    this.composer.setPixelRatio(this.currentPixelRatio);
    this.composer.setSize(width, height);
    this.colorGradePass.uniforms.uResolution.value.set(
      Math.max(1, Math.floor(width * this.currentPixelRatio)),
      Math.max(1, Math.floor(height * this.currentPixelRatio))
    );
    this.syncBloomSize(width, height);
  }

  public render(): void {
    if (this.bloomPass.enabled || this.colorGradePass.enabled) {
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
    this.bloomPass.dispose();
    this.colorGradePass.dispose();
    this.composer.dispose();
    this.renderTarget.dispose();
  }
}
