import type { QualityMode } from '../types';
import type { PostProcessingPipeline } from './PostProcessing';

const QUALITY_LABELS: Record<QualityMode, string> = {
  auto: '智能流畅',
  ultra: '极致高清',
  balanced: '高清流畅',
  smooth: '极速省电',
};

export class PerformanceManager {
  private readonly postProcessing: PostProcessingPipeline;
  private readonly isMobile: boolean;
  private mode: QualityMode = 'auto';

  private currentDpr: number;
  private shadowUpdateInterval: number;
  private lodScale = 1.0;

  private fps = 60;
  private windowFrames = 0;
  private windowTime = 0;
  private highFpsStreak = 0;

  constructor(postProcessing: PostProcessingPipeline, isMobile: boolean) {
    this.postProcessing = postProcessing;
    this.isMobile = isMobile;
    const nativeDpr = window.devicePixelRatio || 1;
    this.currentDpr = Math.min(nativeDpr, isMobile ? 1.35 : 1.75);
    this.shadowUpdateInterval = isMobile ? 2 : 1;
    this.applyModeSettings();
  }

  private getNativeCap(maxTarget: number): number {
    return Math.min(window.devicePixelRatio || 1, maxTarget);
  }

  private applyModeSettings(): void {
    if (this.mode === 'ultra') {
      this.currentDpr = this.getNativeCap(2.0);
      this.shadowUpdateInterval = 1;
      this.lodScale = 1.28;
      this.postProcessing.setAutoBloomAllowed(true);
    } else if (this.mode === 'balanced') {
      this.currentDpr = this.getNativeCap(this.isMobile ? 1.2 : 1.5);
      this.shadowUpdateInterval = 2;
      this.lodScale = 0.95;
      this.postProcessing.setAutoBloomAllowed(true);
    } else if (this.mode === 'smooth') {
      this.currentDpr = this.getNativeCap(this.isMobile ? 0.9 : 1.0);
      this.shadowUpdateInterval = 3;
      this.lodScale = 0.76;
      this.postProcessing.setAutoBloomAllowed(false);
    } else {
      // auto mode starts crisp and adapts cleanly if FPS dips
      this.currentDpr = this.getNativeCap(this.isMobile ? 1.35 : 1.75);
      this.shadowUpdateInterval = this.isMobile ? 2 : 1;
      this.lodScale = 1.0;
      this.postProcessing.setAutoBloomAllowed(true);
    }
    this.postProcessing.setDynamicPixelRatio(this.currentDpr);
  }

  public setMode(mode: QualityMode): void {
    this.mode = mode;
    this.windowFrames = 0;
    this.windowTime = 0;
    this.highFpsStreak = 0;
    this.applyModeSettings();
  }

  public getMode(): QualityMode {
    return this.mode;
  }

  public getModeLabel(): string {
    return QUALITY_LABELS[this.mode];
  }

  public getFps(): number {
    return Math.round(this.fps);
  }

  public getCurrentDpr(): number {
    return this.currentDpr;
  }

  public getLodScale(): number {
    return this.lodScale;
  }

  public shouldUpdateShadowThisFrame(frameIndex: number): boolean {
    return frameIndex % this.shadowUpdateInterval === 0;
  }

  public tick(rawDt: number): void {
    if (rawDt <= 0) return;
    const instFps = Math.min(120, 1 / rawDt);
    this.fps = this.fps * 0.92 + instFps * 0.08;

    this.windowFrames++;
    this.windowTime += rawDt;
    if (this.windowTime < 1.25) return;

    const avgFps = this.windowFrames / this.windowTime;
    this.windowFrames = 0;
    this.windowTime = 0;

    if (this.mode !== 'auto') return;

    const minDpr = this.isMobile ? 0.85 : 1.0;
    const maxDpr = this.getNativeCap(this.isMobile ? 1.4 : 1.75);

    if (avgFps < 46) {
      this.highFpsStreak = 0;
      const nextDpr = Math.max(minDpr, Number((this.currentDpr - 0.14).toFixed(2)));
      if (nextDpr < this.currentDpr) {
        this.currentDpr = nextDpr;
        this.postProcessing.setDynamicPixelRatio(this.currentDpr);
      }
      this.shadowUpdateInterval = 3;
      this.lodScale = 0.85;
      if (avgFps < 34) {
        this.postProcessing.setAutoBloomAllowed(false);
      }
    } else if (avgFps >= 56) {
      this.highFpsStreak++;
      if (this.highFpsStreak >= 2) {
        const nextDpr = Math.min(maxDpr, Number((this.currentDpr + 0.1).toFixed(2)));
        if (nextDpr > this.currentDpr) {
          this.currentDpr = nextDpr;
          this.postProcessing.setDynamicPixelRatio(this.currentDpr);
        }
        this.shadowUpdateInterval = this.isMobile ? 2 : 1;
        this.lodScale = 1.0;
        this.postProcessing.setAutoBloomAllowed(true);
      }
    } else {
      this.highFpsStreak = 0;
    }
  }
}
