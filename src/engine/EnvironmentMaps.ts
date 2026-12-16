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
  c.width = 512;
  c.height = 256;
  const ctx = c.getContext('2d');
  if (!ctx) {
    throw new Error('Failed to acquire 2D canvas context for environment map');
  }

  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, topHex);
  g.addColorStop(0.36, midHex);
  g.addColorStop(0.5, sunHex);
  g.addColorStop(0.64, botHex);
  g.addColorStop(1.0, groundHex);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 256);

  // Soft painterly backlit cloud ribbon for silky satin & gold reflections
  ctx.fillStyle = 'rgba(255, 246, 232, 0.22)';
  for (let i = 0; i < 14; i++) {
    const cx = (i * 39) % 512;
    const cy = 104 + Math.sin(i * 1.9) * 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy, 42 + (i % 3) * 14, 8 + (i % 2) * 4, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // Luminous sun/moon specular highlight for rose-gold domes, supercar clearcoat & jewelry
  const rad = ctx.createRadialGradient(sunSpotX, sunSpotY, 4, sunSpotX, sunSpotY, 72);
  rad.addColorStop(0, '#ffffff');
  rad.addColorStop(0.24, sunHex);
  rad.addColorStop(1, 'rgba(255, 224, 186, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(sunSpotX - 75, sunSpotY - 75, 150, 150);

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

  // Genshin Liyue Golden-Hour Sunset
  const sunset = buildEquirectEnvMap(
    pmrem,
    '#5e75b5',
    '#f2aa96',
    '#d9a48a',
    '#ffebc4',
    '#445244',
    340,
    112
  );
  // Genshin Mondstadt Crisp Azure Day
  const day = buildEquirectEnvMap(
    pmrem,
    '#2f88df',
    '#82ccf8',
    '#d6efff',
    '#fffbec',
    '#4e754a',
    305,
    84
  );
  // Luminous Starlight Dream Night (clear & comfortable, never pitch-black!)
  const night = buildEquirectEnvMap(
    pmrem,
    '#10193d',
    '#223069',
    '#34417a',
    '#b8d4ff',
    '#1f293d',
    160,
    92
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
