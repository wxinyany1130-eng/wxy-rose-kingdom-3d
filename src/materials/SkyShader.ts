import * as THREE from 'three';
import type { TimeOfDay, WeatherMode } from '../types';

export interface SkySystemHandle {
  update: (dt: number, elapsed: number, focusPos?: THREE.Vector3) => void;
  applyTimePreset: (time: TimeOfDay) => void;
  setWeatherMode: (weather: WeatherMode) => void;
  getWeatherMode: () => WeatherMode;
  dispose: () => void;
}

interface CloudEntry {
  group: THREE.Group;
  angle: number;
  dist: number;
  speed: number;
}

function createSoftGlowSprite(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d')!;
  const rad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  rad.addColorStop(0, 'rgba(255,255,255,1)');
  rad.addColorStop(0.35, 'rgba(255,236,170,0.8)');
  rad.addColorStop(1, 'rgba(255,220,130,0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkySystem(scene: THREE.Scene): SkySystemHandle {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x5d76a8) },
    uMidColor: { value: new THREE.Color(0xeba68e) },
    uHorizonColor: { value: new THREE.Color(0xffe0ac) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.24, -0.74).normalize() },
    uSunColor: { value: new THREE.Color(0xfff1cc) },
    uTime: { value: 0 },
    uAuroraStrength: { value: 0.14 },
  };

  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    uniforms: skyUniforms,
    vertexShader: /* glsl */ `
      varying vec3 vWorldPos;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        vWorldPos = wp.xyz;
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uHorizonColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform float uTime;
      uniform float uAuroraStrength;
      varying vec3 vWorldPos;

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.26, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.82, h));

        // Atmospheric sun/moon Mie halo
        float sunDot = max(dot(dir, normalize(uSunDir)), 0.0);
        col += uSunColor * pow(sunDot, 14.0) * 0.45;
        col += uSunColor * pow(sunDot, 220.0) * 1.45;

        // Flowing Fairy-Tale Aurora Borealis ribbons across upper dome
        if (uAuroraStrength > 0.01 && h > 0.12) {
          float wave1 = sin(dir.x * 6.5 + uTime * 0.35 + sin(dir.z * 4.0 - uTime * 0.22));
          float wave2 = cos(dir.z * 5.2 - uTime * 0.28 + sin(dir.x * 3.8 + uTime * 0.18));
          float curtain = smoothstep(0.25, 0.95, 0.5 + 0.5 * wave1 * wave2);
          float bandMask = smoothstep(0.14, 0.44, h) * (1.0 - smoothstep(0.62, 0.94, h));
          vec3 auroraA = vec3(0.32, 0.96, 0.82);
          vec3 auroraB = vec3(0.95, 0.45, 0.88);
          vec3 auroraCol = mix(auroraA, auroraB, 0.5 + 0.5 * sin(dir.x * 3.2 + uTime * 0.4));
          col += auroraCol * curtain * bandMask * uAuroraStrength;
        }

        gl_FragColor = vec4(col, 1.0);
      }
    `,
  });

  const skyGeo = new THREE.SphereGeometry(620, 36, 22);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Soft drifting volumetric fairytale clouds across the expanded 720m horizon
  const cloudGroup = new THREE.Group();
  scene.add(cloudGroup);
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffdfca,
    emissive: 0x5c362c,
    emissiveIntensity: 0.28,
    roughness: 0.95,
    transparent: true,
    opacity: 0.78,
  });
  const clouds: CloudEntry[] = [];
  const puffGeos = [
    new THREE.SphereGeometry(9, 10, 8),
    new THREE.SphereGeometry(13.5, 10, 8),
    new THREE.SphereGeometry(18, 10, 8),
  ];

  for (let i = 0; i < 18; i++) {
    const cg = new THREE.Group();
    const angle = (i / 18) * Math.PI * 2;
    const dist = 195 + (i % 4) * 46;
    cg.position.set(Math.cos(angle) * dist, 68 + (i % 4) * 14, Math.sin(angle) * dist);
    for (let p = 0; p < 5; p++) {
      const puff = new THREE.Mesh(puffGeos[p % 3], cloudMat);
      puff.position.set((p - 2) * 8.5, Math.sin(p * 1.4) * 2.8, (p % 2) * 3.6);
      puff.scale.set(1.45, 0.62, 0.95);
      cg.add(puff);
    }
    cloudGroup.add(cg);
    clouds.push({ group: cg, angle, dist, speed: 0.003 + (i % 3) * 0.0012 });
  }

  // Twinkling Multi-Color Shader Starfield
  const starCount = 1800;
  const starGeo = new THREE.BufferGeometry();
  const starPos = new Float32Array(starCount * 3);
  const starScale = new Float32Array(starCount);
  const starPhase = new Float32Array(starCount);
  const starCol = new Float32Array(starCount * 3);
  const starPalette = [
    new THREE.Color(0xfff6e0),
    new THREE.Color(0xcce4ff),
    new THREE.Color(0xffd6c4),
    new THREE.Color(0xffffff),
  ];
  for (let i = 0; i < starCount; i++) {
    const th = Math.random() * Math.PI * 2;
    const ph = Math.random() * Math.PI * 0.47;
    const r = 460 + Math.random() * 85;
    starPos[i * 3] = r * Math.sin(ph) * Math.cos(th);
    starPos[i * 3 + 1] = r * Math.cos(ph) + 20;
    starPos[i * 3 + 2] = r * Math.sin(ph) * Math.sin(th);
    starScale[i] = 1.6 + Math.pow(Math.random(), 2.2) * 4.2;
    starPhase[i] = Math.random() * Math.PI * 2;
    const c = starPalette[i % starPalette.length];
    starCol[i * 3] = c.r;
    starCol[i * 3 + 1] = c.g;
    starCol[i * 3 + 2] = c.b;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  starGeo.setAttribute('aScale', new THREE.BufferAttribute(starScale, 1));
  starGeo.setAttribute('aPhase', new THREE.BufferAttribute(starPhase, 1));
  starGeo.setAttribute('color', new THREE.BufferAttribute(starCol, 3));

  const starUniforms = { uTime: { value: 0 }, uOpacity: { value: 0 } };
  const starsMat = new THREE.ShaderMaterial({
    uniforms: starUniforms,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    vertexShader: /* glsl */ `
      attribute float aScale;
      attribute float aPhase;
      uniform float uTime;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        vColor = color;
        vTwinkle = 0.55 + 0.45 * sin(uTime * 2.4 + aPhase);
        vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
        gl_PointSize = aScale * vTwinkle * (320.0 / max(-mvPos.z, 1.0));
        gl_Position = projectionMatrix * mvPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity;
      varying vec3 vColor;
      varying float vTwinkle;
      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float glow = pow(1.0 - d * 2.0, 2.2);
        gl_FragColor = vec4(vColor, glow * vTwinkle * uOpacity);
      }
    `,
  });
  const stars = new THREE.Points(starGeo, starsMat);
  scene.add(stars);

  // Glowing Moon & Atmospheric Halo
  const moonGroup = new THREE.Group();
  moonGroup.position.set(-220, 175, -260);
  const moonGeo = new THREE.SphereGeometry(16, 24, 20);
  const moonMat = new THREE.MeshBasicMaterial({ color: 0xfff8de, transparent: true, opacity: 0 });
  const moonMesh = new THREE.Mesh(moonGeo, moonMat);
  const haloGeo = new THREE.SphereGeometry(28, 24, 20);
  const haloMat = new THREE.MeshBasicMaterial({
    color: 0x8fb2ff,
    transparent: true,
    opacity: 0,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const moonHalo = new THREE.Mesh(haloGeo, haloMat);
  moonGroup.add(moonMesh, moonHalo);
  scene.add(moonGroup);

  // Soft Glowing Fireflies drifting around player
  const fireflyCount = 110;
  const fireflyGeo = new THREE.BufferGeometry();
  const ffPos = new Float32Array(fireflyCount * 3);
  for (let i = 0; i < fireflyCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 10 + Math.random() * 44;
    ffPos[i * 3] = Math.cos(a) * r;
    ffPos[i * 3 + 1] = 1.4 + Math.random() * 8.5;
    ffPos[i * 3 + 2] = Math.sin(a) * r;
  }
  fireflyGeo.setAttribute('position', new THREE.BufferAttribute(ffPos, 3));
  const glowTex = createSoftGlowSprite();
  const fireflyMat = new THREE.PointsMaterial({
    color: 0xffe484,
    map: glowTex,
    size: 0.95,
    transparent: true,
    opacity: 0.25,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const fireflies = new THREE.Points(fireflyGeo, fireflyMat);
  scene.add(fireflies);

  let currentTime: TimeOfDay = 'sunset';
  let currentWeather: WeatherMode = 'clear';

  const syncAtmosphere = () => {
    const isAurora = currentWeather === 'aurora';
    const isRain = currentWeather === 'rain';

    if (currentTime === 'sunset') {
      scene.fog = new THREE.FogExp2(isRain ? 0x8f88a8 : 0xf2bc96, isRain ? 0.0044 : 0.0024);
      skyUniforms.uTopColor.value.setHex(isRain ? 0x454f70 : 0x566ea6);
      skyUniforms.uMidColor.value.setHex(isRain ? 0x8d88a2 : 0xeba68e);
      skyUniforms.uHorizonColor.value.setHex(isRain ? 0xb7b4c8 : 0xffe0ac);
      skyUniforms.uSunColor.value.setHex(0xfff1cc);
      skyUniforms.uSunDir.value.set(0.62, 0.24, -0.74).normalize();
      skyUniforms.uAuroraStrength.value = isAurora ? 0.85 : 0.08;
      cloudMat.color.setHex(isRain ? 0x9aa2b8 : 0xffdfca);
      cloudMat.emissive.setHex(0x5c362c);
      starUniforms.uOpacity.value = isAurora ? 0.65 : 0;
      moonMat.opacity = isAurora ? 0.55 : 0;
      haloMat.opacity = isAurora ? 0.25 : 0;
      fireflyMat.opacity = isAurora ? 0.8 : 0.25;
    } else if (currentTime === 'day') {
      scene.fog = new THREE.FogExp2(isRain ? 0x94a8bd : 0xc4e4f9, isRain ? 0.0042 : 0.002);
      skyUniforms.uTopColor.value.setHex(isRain ? 0x566d85 : 0x3584cf);
      skyUniforms.uMidColor.value.setHex(isRain ? 0x8aa1b8 : 0x8bc9f5);
      skyUniforms.uHorizonColor.value.setHex(isRain ? 0xbfd0e0 : 0xdff2ff);
      skyUniforms.uSunColor.value.setHex(0xfffbe8);
      skyUniforms.uSunDir.value.set(0.4, 0.72, 0.56).normalize();
      skyUniforms.uAuroraStrength.value = isAurora ? 0.52 : 0;
      cloudMat.color.setHex(isRain ? 0xa5b4c4 : 0xffffff);
      cloudMat.emissive.setHex(0x4c5e6b);
      starUniforms.uOpacity.value = isAurora ? 0.35 : 0;
      moonMat.opacity = 0;
      haloMat.opacity = 0;
      fireflyMat.opacity = isAurora ? 0.45 : 0;
    } else {
      scene.fog = new THREE.FogExp2(isRain ? 0x11172d : 0x161b38, isRain ? 0.0042 : 0.0028);
      skyUniforms.uTopColor.value.setHex(0x080c1f);
      skyUniforms.uMidColor.value.setHex(0x151e42);
      skyUniforms.uHorizonColor.value.setHex(0x28325e);
      skyUniforms.uSunColor.value.setHex(0xb8d0ff);
      skyUniforms.uSunDir.value.set(-0.55, 0.45, -0.7).normalize();
      skyUniforms.uAuroraStrength.value = isAurora ? 1.15 : 0.38;
      cloudMat.color.setHex(0x3d4973);
      cloudMat.emissive.setHex(0x101836);
      starUniforms.uOpacity.value = 1.0;
      moonMat.opacity = 0.96;
      haloMat.opacity = 0.36;
      fireflyMat.opacity = 0.92;
    }
  };

  syncAtmosphere();

  return {
    update(dt: number, elapsed: number, focusPos?: THREE.Vector3) {
      skyUniforms.uTime.value = elapsed;
      starUniforms.uTime.value = elapsed;
      if (focusPos) {
        fireflies.position.set(focusPos.x, Math.max(0, focusPos.y * 0.5), focusPos.z);
      }
      if (fireflyMat.opacity > 0.01) {
        const fArr = fireflyGeo.attributes.position.array as Float32Array;
        for (let i = 0; i < fireflyCount; i++) {
          fArr[i * 3] += Math.sin(elapsed * 0.9 + i) * dt * 0.4;
          fArr[i * 3 + 1] += Math.cos(elapsed * 1.3 + i * 1.7) * dt * 0.25;
        }
        fireflyGeo.attributes.position.needsUpdate = true;
      }
      for (const c of clouds) {
        c.angle += dt * c.speed;
        c.group.position.x = Math.cos(c.angle) * c.dist;
        c.group.position.z = Math.sin(c.angle) * c.dist;
        c.group.lookAt(0, c.group.position.y, 0);
      }
    },
    applyTimePreset(time: TimeOfDay) {
      currentTime = time;
      syncAtmosphere();
    },
    setWeatherMode(weather: WeatherMode) {
      currentWeather = weather;
      syncAtmosphere();
    },
    getWeatherMode() {
      return currentWeather;
    },
    dispose() {
      skyGeo.dispose();
      skyMat.dispose();
      cloudMat.dispose();
      for (const g of puffGeos) g.dispose();
      starGeo.dispose();
      starsMat.dispose();
      moonGeo.dispose();
      moonMat.dispose();
      haloGeo.dispose();
      haloMat.dispose();
      fireflyGeo.dispose();
      fireflyMat.dispose();
      glowTex.dispose();
    },
  };
}
