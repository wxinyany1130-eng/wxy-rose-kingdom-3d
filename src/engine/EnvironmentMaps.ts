import * as THREE from 'three';
import type { TimeOfDay } from '../types';

export interface EnvironmentMapBundle {
  maps: Record<TimeOfDay, THREE.Texture>;
  dispose: () => void;
}

function buildEquirectEnvMap(
  pmrem: THREE.PMREMGenerator,
  topHex: string,
  midHex: string,
  botHex: string,
  sunHex: string,
  groundHex: string,
  sunSpotX: number,
  sunSpotY: number
): { envRT: THREE.WebGLRenderTarget; texture: THREE.Texture } {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for environment map');
  }

  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0.0, topHex);
  g.addColorStop(0.38, midHex);
  g.addColorStop(0.51, sunHex);
  g.addColorStop(0.64, botHex);
  g.addColorStop(1.0, groundHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft painterly cloud band glow along horizon for richer metallic reflections
  ctx.fillStyle = 'rgba(255, 240, 224, 0.14)';
  for (let i = 0; i < 16; i++) {
    const cx = ((i * 73) % 1024);
    const cy = 205 + Math.sin(i * 1.9) * 28;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 72 + (i % 3) * 24, 14 + (i % 2) * 8, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Crisp glowing sun/moon specular highlight for rose-gold domes & jewelry
  const rad = ctx.createRadialGradient(sunSpotX, sunSpotY, 6, sunSpotX, sunSpotY, 128);
  rad.addColorStop(0, '#ffffff');
  rad.addColorStop(0.22, sunHex);
  rad.addColorStop(1, 'rgba(255, 210, 170, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(sunSpotX - 130, sunSpotY - 130, 260, 260);

  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  const envRT = pmrem.fromEquirectangular(tex);
  tex.dispose();

  return { envRT, texture: envRT.texture };
}

export function createEnvironmentMaps(renderer: THREE.WebGLRenderer): EnvironmentMapBundle {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const sunset = buildEquirectEnvMap(
    pmrem,
    '#526696',
    '#e39e90',
    '#c79476',
    '#ffe4b5',
    '#283226',
    680,
    228
  );
  const day = buildEquirectEnvMap(
    pmrem,
    '#3486cf',
    '#87c7f5',
    '#c8e6f8',
    '#fff8de',
    '#345032',
    610,
    170
  );
  const night = buildEquirectEnvMap(
    pmrem,
    '#080c22',
    '#151e45',
    '#242d5a',
    '#a3c0ff',
    '#111722',
    320,
    190
  );

  return {
    maps: {
      sunset: sunset.texture,
      day: day.texture,
      night: night.texture,
    },
    dispose() {
      sunset.envRT.dispose();
      day.envRT.dispose();
      night.envRT.dispose();
      pmrem.dispose();
    },
  };
}
