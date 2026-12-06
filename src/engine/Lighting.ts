import * as THREE from 'three';
import type { TimeOfDay } from '../types';

export class KingdomLighting {
  public readonly hemiLight: THREE.HemisphereLight;
  public readonly sunLight: THREE.DirectionalLight;
  public readonly rimLight: THREE.DirectionalLight;
  public readonly roomLight: THREE.PointLight;
  public readonly gateLightL: THREE.PointLight;
  public readonly gateLightR: THREE.PointLight;
  private danceLight: THREE.PointLight | null = null;

  constructor(scene: THREE.Scene, isMobile = false) {
    this.hemiLight = new THREE.HemisphereLight(0xffe1be, 0x456044, 0.95);
    scene.add(this.hemiLight);

    this.sunLight = new THREE.DirectionalLight(0xffcb8e, 2.4);
    this.sunLight.position.set(48, 44, 34);
    this.sunLight.castShadow = true;
    const shadowSize = isMobile ? 1024 : 2048;
    this.sunLight.shadow.mapSize.width = shadowSize;
    this.sunLight.shadow.mapSize.height = shadowSize;
    this.sunLight.shadow.camera.near = 6;
    this.sunLight.shadow.camera.far = 185;
    const sd = 62;
    this.sunLight.shadow.camera.left = -sd;
    this.sunLight.shadow.camera.right = sd;
    this.sunLight.shadow.camera.top = sd;
    this.sunLight.shadow.camera.bottom = -sd;
    this.sunLight.shadow.bias = -0.0003;
    this.sunLight.shadow.normalBias = 0.04;
    scene.add(this.sunLight);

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
  }

  public applyTimePreset(time: TimeOfDay): void {
    if (time === 'sunset') {
      this.sunLight.color.setHex(0xffcb8e);
      this.sunLight.intensity = 2.4;
      this.sunLight.position.set(48, 44, 34);
      this.hemiLight.color.setHex(0xffe1be);
      this.hemiLight.groundColor.setHex(0x456044);
      this.hemiLight.intensity = 0.95;
      this.rimLight.color.setHex(0xaec4f5);
      this.rimLight.intensity = 0.65;
      this.roomLight.intensity = 22;
      this.gateLightL.intensity = 11;
      this.gateLightR.intensity = 11;
      if (this.danceLight) this.danceLight.intensity = 8.5;
    } else if (time === 'day') {
      this.sunLight.color.setHex(0xfff9eb);
      this.sunLight.intensity = 2.8;
      this.sunLight.position.set(34, 72, 32);
      this.hemiLight.color.setHex(0xddf2ff);
      this.hemiLight.groundColor.setHex(0x567d4a);
      this.hemiLight.intensity = 1.25;
      this.rimLight.color.setHex(0xcae6ff);
      this.rimLight.intensity = 0.45;
      this.roomLight.intensity = 8;
      this.gateLightL.intensity = 3;
      this.gateLightR.intensity = 3;
      if (this.danceLight) this.danceLight.intensity = 4;
    } else {
      this.sunLight.color.setHex(0x88a8ff);
      this.sunLight.intensity = 0.95;
      this.sunLight.position.set(-38, 56, 26);
      this.hemiLight.color.setHex(0x495c99);
      this.hemiLight.groundColor.setHex(0x182224);
      this.hemiLight.intensity = 0.52;
      this.rimLight.color.setHex(0x80a6ff);
      this.rimLight.intensity = 0.42;
      this.roomLight.intensity = 34;
      this.gateLightL.intensity = 18;
      this.gateLightR.intensity = 18;
      if (this.danceLight) this.danceLight.intensity = 16;
    }
  }
}
