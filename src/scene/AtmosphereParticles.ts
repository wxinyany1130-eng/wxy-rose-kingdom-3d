import * as THREE from 'three';
import { createPetalSpriteTexture } from '../materials/PbrTextureGenerator';

export interface AtmosphereParticlesHandle {
  setPetalsVisible: (visible: boolean) => void;
  triggerRoseBurst: (origin: THREE.Vector3, colorHex?: number) => void;
  update: (dt: number, elapsed: number, showPetals: boolean) => void;
  dispose: () => void;
}

export function createAtmosphereParticles(scene: THREE.Scene): AtmosphereParticlesHandle {
  // Soft Floating Rose Petals
  const petalCount = 150;
  const petalGeo = new THREE.BufferGeometry();
  const petalArr = new Float32Array(petalCount * 3);
  for (let i = 0; i < petalCount; i++) {
    petalArr[i * 3] = (Math.random() - 0.5) * 82;
    petalArr[i * 3 + 1] = 2 + Math.random() * 24;
    petalArr[i * 3 + 2] = (Math.random() - 0.5) * 82;
  }
  petalGeo.setAttribute('position', new THREE.BufferAttribute(petalArr, 3));
  const petalTex = createPetalSpriteTexture();
  const petalMat = new THREE.PointsMaterial({
    color: 0xffd2e0,
    map: petalTex,
    size: 0.62,
    transparent: true,
    opacity: 0.92,
    alphaTest: 0.04,
    depthWrite: false,
  });
  const petals = new THREE.Points(petalGeo, petalMat);
  scene.add(petals);

  // Golden Heart & Rose Magic Burst Particles
  const burstCount = 64;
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
    size: 0.85,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const magicBurst = new THREE.Points(burstGeo, burstMat);
  scene.add(magicBurst);
  let burstLife = 0;

  return {
    setPetalsVisible(visible: boolean) {
      petals.visible = visible;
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
        const spd = 1.8 + Math.random() * 4.2;
        burstVel[i].set(Math.cos(a) * spd, 2.4 + Math.random() * 3.8, Math.sin(a) * spd);
      }
      burstGeo.attributes.position.needsUpdate = true;
    },

    update(dt: number, elapsed: number, showPetals: boolean) {
      if (showPetals) {
        const pArr = petalGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < petalCount; i++) {
          pArr[i * 3 + 1] -= dt * 0.62;
          pArr[i * 3] += Math.sin(elapsed + i) * dt * 0.38;
          if (pArr[i * 3 + 1] < 0.8) pArr[i * 3 + 1] = 24;
        }
        petalGeo.attributes.position.needsUpdate = true;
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
      burstGeo.dispose();
      burstMat.dispose();
      petalTex.dispose();
    },
  };
}
