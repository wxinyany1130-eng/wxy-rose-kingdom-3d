import * as THREE from 'three';
import type { SceneZone, TimeOfDay } from '../types';

export class KingdomLighting {
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly roomLight: THREE.PointLight;
  public readonly gateLightL: THREE.PointLight;
  public readonly gateLightR: THREE.PointLight;
  private danceLight: THREE.PointLight | null = null;
  private sharedLanternLight: THREE.PointLight | null = null;
  private currentTime: TimeOfDay = 'sunset';
  private currentZone: SceneZone = 'exterior';
  private readonly sunOffset = new THREE.Vector3(52, 46, 36);
  private focusX = 0;
  private focusZ = 0;

  constructor(scene: THREE.Scene, isMobile = false) {
    // Luminous Genshin-inspired sky/ground bounce (prevents dark muddy shadow undersides without whiteout!)
    this.hemiLight = new THREE.HemisphereLight(0xffe8cf, 0x5c7262, 1.04);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffd49e, 2.15);
    this.sunLight.position.copy(this.sunOffset);
    this.sunLight.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 175;
    const sd = isMobile ? 38 : 48;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.00028;
    this.sunLight.shadow.normalBias = 0.032;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    // Cool sky back-rim fill separating silhouettes crisply from backgrounds
    this.rimLight = new THREE.DirectionalLight(0xc4d4ff, 0.72);
    this.rimLight.position.set(-48, 28, -36);
    scene.add(this.rimLight);

    // Warm chandelier light inside Princess OC's room
    this.roomLight = new THREE.PointLight(0xffbe68, 24, 28, 1.4);
    this.roomLight.position.set(-7.8, 14.8, 9.6);
    scene.add(this.roomLight);

    // Gate lanterns
    this.gateLightL = new THREE.PointLight(0xffac52, 12, 20, 1.4);
    this.gateLightL.position.set(-2.6, 5.4, 11.2);
    scene.add(this.gateLightL);

    this.gateLightR = new THREE.PointLight(0xffac52, 12, 20, 1.4);
    this.gateLightR.position.set(2.6, 5.4, 11.2);
    scene.add(this.gateLightR);
  }

  public setDanceLight(light: THREE.PointLight): void {
    this.danceLight = light;
    light.visible = this.currentZone === 'exterior';
  }

  public setSharedLanternLight(light: THREE.PointLight): void {
    this.sharedLanternLight = light;
    light.visible = this.currentZone === 'exterior';
  }

  public updateShadowFocus(x: number, z: number): boolean {
    const gx = Math.round(x * 0.5) * 2.0; // Snap on 2m texel grid to prevent shadow swimming!
    const gz = Math.round(z * 0.5) * 2.0;
    if (gx === this.focusX && gz === this.focusZ) return false;
    this.focusX = gx;
    this.focusZ = gz;
    this.sunLight.target.position.set(gx, 0, gz);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(gx + this.sunOffset.x, this.sunOffset.y, gz + this.sunOffset.z);
    return true;
  }

  public setZoneLighting(zone: SceneZone): void {
    this.currentZone = zone;
    const isExt = zone === 'exterior';
    this.sunLight.castShadow = isExt;
    this.roomLight.visible = isExt;
    this.gateLightL.visible = isExt;
    this.gateLightR.visible = isExt;
    if (this.danceLight) this.danceLight.visible = isExt;
    if (this.sharedLanternLight) this.sharedLanternLight.visible = isExt;
    this.applyTimePreset(this.currentTime);
  }

  public applyTimePreset(time: TimeOfDay): void {
    this.currentTime = time;
    const isInt = this.currentZone === 'interior';
    if (time === 'sunset') {
      // Liyue Golden Hour: honey-peach sun + warm lavender-sage bounce (balanced, zero whiteout!)
      this.sunOffset.set(52, 46, 36);
      this.sunLight.color.setHex(0xffd49e);
      this.sunLight.intensity = isInt ? 0.62 : 2.15;
      this.hemiLight.color.setHex(0xffe8cf);
      this.hemiLight.groundColor.setHex(0x5c7262);
      this.hemiLight.intensity = isInt ? 0.92 : 1.04;
      this.rimLight.color.setHex(0xc4d4ff);
      this.rimLight.intensity = isInt ? 0.28 : 0.72;
      this.roomLight.intensity = 24;
      this.gateLightL.intensity = 12;
      this.gateLightR.intensity = 12;
      if (this.danceLight) this.danceLight.intensity = 9.5;
    } else if (time === 'day') {
      // Mondstadt Clear Sky: radiant warm-white sun + vibrant sky/meadow bounce
      this.sunOffset.set(36, 74, 34);
      this.sunLight.color.setHex(0xfffaf0);
      this.sunLight.intensity = isInt ? 0.78 : 2.38;
      this.hemiLight.color.setHex(0xe2f5ff);
      this.hemiLight.groundColor.setHex(0x6d9662);
      this.hemiLight.intensity = isInt ? 1.02 : 1.16;
      this.rimLight.color.setHex(0xd4eeff);
      this.rimLight.intensity = isInt ? 0.26 : 0.56;
      this.roomLight.intensity = 10;
      this.gateLightL.intensity = 3.5;
      this.gateLightR.intensity = 3.5;
      if (this.danceLight) this.danceLight.intensity = 4.5;
    } else {
      // Luminous Fairy-Tale Starlight: bright sapphire moonlight so nighttime feels magical & crystal clear!
      this.sunOffset.set(-40, 58, 28);
      this.sunLight.color.setHex(0xa2c0ff);
      this.sunLight.intensity = isInt ? 0.45 : 1.28;
      this.hemiLight.color.setHex(0x5e75bc);
      this.hemiLight.groundColor.setHex(0x28384d);
      this.hemiLight.intensity = isInt ? 0.82 : 0.84;
      this.rimLight.color.setHex(0x9ec0ff);
      this.rimLight.intensity = isInt ? 0.28 : 0.62;
      this.roomLight.intensity = 36;
      this.gateLightL.intensity = 20;
      this.gateLightR.intensity = 20;
      if (this.danceLight) this.danceLight.intensity = 18;
    }
    this.sunLight.position.set(
      this.focusX + this.sunOffset.x,
      this.sunOffset.y,
      this.focusZ + this.sunOffset.z
    );
  }
}
