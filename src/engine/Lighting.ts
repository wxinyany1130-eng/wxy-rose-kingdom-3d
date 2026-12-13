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
  private readonly sunOffset = new THREE.Vector3(48, 44, 34);
  private focusX = 0;
  private focusZ = 0;

  constructor(scene: THREE.Scene, isMobile = false) {
    this.hemiLight = new THREE.HemisphereLight(0xffe1be, 0x456044, 0.95);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffcb8e, 2.4);
    this.sunLight.position.copy(this.sunOffset);
    this.sunLight.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 165;
    const sd = isMobile ? 34 : 42;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.00035;
    this.sunLight.shadow.normalBias = 0.04;
    scene.add(this.sunLight);
    scene.add(this.sunLight.target);

    this.rimLight = new THREE.DirectionalLight(0xaec4f5, 0.65);
    this.rimLight.position.set(-45, 26, -32);
    scene.add(this.rimLight);

    // Warm chandelier light inside Princess OC's room (calibrated for Three.js 0.187 decay)
    this.roomLight = new THREE.PointLight(0xffba63, 22, 26, 1.4);
    this.roomLight.position.set(-7.8, 14.8, 9.6);
    scene.add(this.roomLight);

    // Gate lanterns
    this.gateLightL = new THREE.PointLight(0xffa64a, 11, 18, 1.4);
    this.gateLightL.position.set(-2.6, 5.4, 11.2);
    scene.add(this.gateLightL);

    this.gateLightR = new THREE.PointLight(0xffa64a, 11, 18, 1.4);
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

  public updateShadowFocus(x: number, z: number): void {
    const gx = Math.round(x * 2) * 0.5;
    const gz = Math.round(z * 2) * 0.5;
    if (gx === this.focusX && gz === this.focusZ) return;
    this.focusX = gx;
    this.focusZ = gz;
    this.sunLight.target.position.set(gx, 0, gz);
    this.sunLight.target.updateMatrixWorld();
    this.sunLight.position.set(gx + this.sunOffset.x, this.sunOffset.y, gz + this.sunOffset.z);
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
      this.sunOffset.set(48, 44, 34);
      this.sunLight.color.setHex(0xffcb8e);
      this.sunLight.intensity = isInt ? 0.55 : 2.4;
      this.hemiLight.color.setHex(0xffe1be);
      this.hemiLight.groundColor.setHex(0x456044);
      this.hemiLight.intensity = isInt ? 0.85 : 0.95;
      this.rimLight.color.setHex(0xaec4f5);
      this.rimLight.intensity = isInt ? 0.25 : 0.65;
      this.roomLight.intensity = 22;
      this.gateLightL.intensity = 11;
      this.gateLightR.intensity = 11;
      if (this.danceLight) this.danceLight.intensity = 8.5;
    } else if (time === 'day') {
      this.sunOffset.set(34, 72, 32);
      this.sunLight.color.setHex(0xfff9eb);
      this.sunLight.intensity = isInt ? 0.72 : 2.8;
      this.hemiLight.color.setHex(0xddf2ff);
      this.hemiLight.groundColor.setHex(0x567d4a);
      this.hemiLight.intensity = isInt ? 0.95 : 1.25;
      this.rimLight.color.setHex(0xcae6ff);
      this.rimLight.intensity = isInt ? 0.22 : 0.45;
      this.roomLight.intensity = 8;
      this.gateLightL.intensity = 3;
      this.gateLightR.intensity = 3;
      if (this.danceLight) this.danceLight.intensity = 4;
    } else {
      this.sunOffset.set(-38, 56, 26);
      this.sunLight.color.setHex(0x88a8ff);
      this.sunLight.intensity = isInt ? 0.35 : 0.95;
      this.hemiLight.color.setHex(0x495c99);
      this.hemiLight.groundColor.setHex(0x182224);
      this.hemiLight.intensity = isInt ? 0.68 : 0.52;
      this.rimLight.color.setHex(0x80a6ff);
      this.rimLight.intensity = isInt ? 0.2 : 0.42;
      this.roomLight.intensity = 34;
      this.gateLightL.intensity = 18;
      this.gateLightR.intensity = 18;
      if (this.danceLight) this.danceLight.intensity = 16;
    }
    this.sunLight.position.set(
      this.focusX + this.sunOffset.x,
      this.sunOffset.y,
      this.focusZ + this.sunOffset.z
    );
  }
}
