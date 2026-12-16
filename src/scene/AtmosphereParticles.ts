import * as THREE from 'three';
import { createPetalSpriteTexture } from '../materials/PbrTextureGenerator';
import type { WeatherMode } from '../types';

export interface AtmosphereParticlesHandle {
  setPetalsVisible: (visible: boolean) => void;
  setWeatherMode: (weather: WeatherMode) => void;
  triggerRoseBurst: (origin: THREE.Vector3, colorHex?: number) => void;
  update: (dt: number, elapsed: number, showPetals: boolean, focusPos?: THREE.Vector3) => void;
  dispose: () => void;
}

export function createAtmosphereParticles(scene: THREE.Scene): AtmosphereParticlesHandle {
  // Soft Floating Rose Petals (centered dynamically around player across entire 720m world!)
  const petalCount = 240;
  const petalGeo = new THREE.BufferGeometry();
  const petalArr = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    petalArr[i * 3] = (Math.random() - 0.5) * 90;
    petalArr[i * 3 + 1] = 1 + Math.random() * 26;
    petalArr[i * 3 + 2] = (Math.random() - 0.5) * 90;
  }
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalArr, 3));
  const petalTex = createPetalSpriteTexture();
  const petalMat = new THREE.PointsMaterial({
    color: 0xffd2e0,
    map: petalTex,
    size: 0.68,
    transparent: true,
    opacity: 0.92,
    alphaTest: 0.04,
    depthWrite: false,
  });
  const petals = new THREE.Points(petalGeo, petalMat);
  petals.userData.__isEffect = true;
  scene.add(petals);

  // Shimmering Weather Rain Particles (active in 'rain' mode)
  const rainCount = 420;
  const rainGeo = new THREE.BufferGeometry();
  const rainArr = new Float32Array(rainCount * 3);
  for (let i = 0; i < rainCount; i++) {
    rainArr[i * 3] = (Math.random() - 0.5) * 76;
    rainArr[i * 3 + 1] = Math.random() * 34;
    rainArr[i * 3 + 2] = (Math.random() - 0.5) * 76;
  }
  rainGeo.setAttribute('position', new THREE.BufferAttribute(rainArr, 3));
  const rainMat = new THREE.PointsMaterial({
    color: 0xc2e6ff,
    size: 0.34,
    transparent: true,
    opacity: 0.65,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const rainPoints = new THREE.Points(rainGeo, rainMat);
  rainPoints.visible = false;
  rainPoints.userData.__isEffect = true;
  scene.add(rainPoints);

  // Golden Heart & Rose Magic Burst Particles
  const burstCount = 72;
  const burstGeo = new THREE.BufferGeometry();
  const burstPos = new Float32Array(burstCount * 3);
  const burstVel: THREE.Vector3[] = [];
  for (let i = 0; i < burstCount; i++) {
    burstPos[i * 3] = 0;
    burstPos[i * 3 + 1] = -50;
    burstPos[i * 3 + 2] = 0;
    burstVel.push(new THREE.Vector3());
  }
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstPos, 3));
  const burstMat = new THREE.PointsMaterial({
    color: 0xffd27d,
    map: petalTex,
    size: 0.92,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const magicBurst = new THREE.Points(burstGeo, burstMat);
  magicBurst.userData.__isEffect = true;
  scene.add(magicBurst);
  let burstLife = 0;
  let weatherMode: WeatherMode = 'clear';

  return {
    setPetalsVisible(visible: boolean) {
      petals.visible = visible;
    },

    setWeatherMode(weather: WeatherMode) {
      weatherMode = weather;
      rainPoints.visible = weather === 'rain';
      petalMat.size = weather === 'petals' ? 0.95 : 0.68;
      petalMat.opacity = weather === 'petals' ? 0.98 : 0.85;
    },

    triggerRoseBurst(origin: THREE.Vector3, colorHex = 0xffd27d) {
      burstMat.color.setHex(colorHex);
      burstLife = 1.0;
      const arr = burstGeo.attributes.position.array as Float32Array;
      for (let i = 0; i < burstCount; i++) {
        arr[i * 3] = origin.x;
        arr[i * 3 + 1] = origin.y + 1.8;
        arr[i * 3 + 2] = origin.z;
        const a = Math.random() * Math.PI * 2;
        const spd = 2.0 + Math.random() * 5.2;
        burstVel[i].set(Math.cos(a) * spd, 2.8 + Math.random() * 4.5, Math.sin(a) * spd);
      }
      burstGeo.attributes.position.needsUpdate = true;
    },

    update(dt: number, elapsed: number, showPetals: boolean, focusPos?: THREE.Vector3) {
      if (focusPos) {
        petals.position.set(focusPos.x, Math.max(0, focusPos.y * 0.75), focusPos.z);
        rainPoints.position.set(focusPos.x, Math.max(0, focusPos.y * 0.6), focusPos.z);
      }

      if (showPetals) {
        const fallMul = weatherMode === 'petals' ? 1.85 : 1.0;
        const pArr = petalGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < petalCount; i++) {
          pArr[i * 3 + 1] -= dt * 0.72 * fallMul;
          pArr[i * 3] += Math.sin(elapsed * 1.1 + i) * dt * 0.55 * fallMul;
          if (pArr[i * 3 + 1] < 0.4) pArr[i * 3 + 1] = 26;
        }
        petalGeo.attributes.position.needsUpdate = true;
      }

      if (rainPoints.visible) {
        const rArr = rainGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < rainCount; i++) {
          rArr[i * 3 + 1] -= dt * 26;
          rArr[i * 3] -= dt * 3.5;
          if (rArr[i * 3 + 1] < 0) {
            rArr[i * 3 + 1] = 34;
            rArr[i * 3] = (Math.random() - 0.5) * 76;
          }
        }
        rainGeo.attributes.position.needsUpdate = true;
      }

      if (burstLife > 0) {
        burstLife = Math.max(0, burstLife - dt * 0.72);
        burstMat.opacity = burstLife;
        const bArr = burstGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < burstCount; i++) {
          bArr[i * 3] += burstVel[i].x * dt;
          bArr[i * 3 + 1] += burstVel[i].y * dt;
          bArr[i * 3 + 2] += burstVel[i].z * dt;
          burstVel[i].y -= 4.2 * dt;
        }
        burstGeo.attributes.position.needsUpdate = true;
      }
    },

    dispose() {
      petalGeo.dispose();
      petalMat.dispose();
      rainGeo.dispose();
      rainMat.dispose();
      burstGeo.dispose();
      burstMat.dispose();
      petalTex.dispose();
    },
  };
}
