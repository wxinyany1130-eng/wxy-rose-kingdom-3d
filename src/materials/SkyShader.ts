import * as THREE from 'three';
import type { TimeOfDay, WeatherMode } from '../types';

export interface SkySystemHandle {
  update: (dt: number, elapsed: number, focusPos?: THREE.Vector3) => void;
  applyTimePreset: (time: TimeOfDay) => void;
  setWeatherMode: (weather: WeatherMode) => void;
  getWeatherMode: () => WeatherMode;
  dispose: () => void;
}

interface CloudClusterSpec {
  angle: number;
  dist: number;
  y: number;
  speed: number;
  puffs: { ox: number; oy: number; oz: number; sx: number; sy: number; sz: number }[];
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

export function createSkySystem(scene: THREE.Scene, isMobile = false): SkySystemHandle {
  const skyUniforms = {
    uTopColor: { value: new THREE.Color(0x5272b8) },
    uMidColor: { value: new THREE.Color(0xf0ad94) },
    uHorizonColor: { value: new THREE.Color(0xffe6b8) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.24, -0.74).normalize() },
    uSunColor: { value: new THREE.Color(0xfff4d4) },
    uCloudLight: { value: new THREE.Color(0xfff1dc) },
    uCloudShadow: { value: new THREE.Color(0xb67b8a) },
    uCloudOpacity: { value: 0.72 },
    uTime: { value: 0 },
    uAuroraStrength: { value: 0.14 },
    uNightFactor: { value: 0.0 },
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
      uniform vec3 uCloudLight;
      uniform vec3 uCloudShadow;
      uniform float uCloudOpacity;
      uniform float uTime;
      uniform float uAuroraStrength;
      uniform float uNightFactor;
      varying vec3 vWorldPos;

      float hash21(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      float vnoise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        float a = hash21(i);
        float b = hash21(i + vec2(1.0, 0.0));
        float c = hash21(i + vec2(0.0, 1.0));
        float d = hash21(i + vec2(1.0, 1.0));
        return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
      }

      float fbmClouds(vec2 p) {
        float v = 0.0;
        float a = 0.52;
        mat2 rot = mat2(0.80, -0.60, 0.60, 0.80);
        for (int i = 0; i < 4; i++) {
          v += a * vnoise(p);
          p = rot * p * 2.04 + vec2(11.3, 7.1);
          a *= 0.50;
        }
        return v;
      }

      void main() {
        vec3 dir = normalize(vWorldPos);
        float h = clamp(dir.y, 0.0, 1.0);
        vec3 col = mix(uHorizonColor, uMidColor, smoothstep(0.0, 0.28, h));
        col = mix(col, uTopColor, smoothstep(0.22, 0.84, h));

        // Atmospheric sun/moon Mie halo + soft golden bloom band
        vec3 sunN = normalize(uSunDir);
        float sunDot = max(dot(dir, sunN), 0.0001);
        col += uSunColor * pow(sunDot, 8.0) * 0.24 * (1.0 - h * 0.5);
        col += uSunColor * pow(sunDot, 20.0) * 0.42;
        col += uSunColor * pow(sunDot, 220.0) * 1.45;

        // Subtle dreamy Milky Way band at night
        if (uNightFactor > 0.05 && h > 0.06) {
          float mwBand = exp(-pow((dir.x * 0.72 + dir.z * 0.52 - dir.y * 0.35), 2.0) * 14.0);
          float mwNoise = fbmClouds(dir.xz / (h + 0.35) * 4.5);
          col += vec3(0.22, 0.30, 0.55) * mwBand * mwNoise * uNightFactor * 0.48 * smoothstep(0.06, 0.35, h);
        }

        // Procedural Makoto Shinkai / Genshin painterly cumulus clouds (0 extra draw calls!)
        if (h > 0.035 && uCloudOpacity > 0.01) {
          vec2 cloudUv = (dir.xz / (h + 0.19)) * 0.78 + vec2(uTime * 0.009, uTime * 0.005);
          float cBase = fbmClouds(cloudUv);
          float cDetail = fbmClouds(cloudUv * 2.3 - vec2(uTime * 0.012, 0.0));
          float cloudDensity = smoothstep(0.45, 0.76, cBase * 0.78 + cDetail * 0.28);
          float horizonFade = smoothstep(0.035, 0.16, h) * (1.0 - smoothstep(0.76, 0.99, h) * 0.35);
          float alpha = cloudDensity * horizonFade * uCloudOpacity;

          // Silver-lining backlit highlight near sun + soft shaded undersides
          float litEdge = smoothstep(0.42, 0.82, cDetail) * 0.55 + pow(sunDot, 5.0) * 0.75;
          vec3 cloudCol = mix(uCloudShadow, uCloudLight, clamp(0.32 + litEdge * 0.68, 0.0, 1.0));
          cloudCol += uSunColor * pow(sunDot, 12.0) * (1.0 - cloudDensity * 0.4) * 0.45;
          col = mix(col, cloudCol, clamp(alpha, 0.0, 0.92));
        }

        // Flowing Fairy-Tale Aurora Borealis ribbons across upper dome
        if (uAuroraStrength > 0.01 && h > 0.12) {
          float wave1 = sin(dir.x * 6.5 + uTime * 0.35 + sin(dir.z * 4.0 - uTime * 0.22));
          float wave2 = cos(dir.z * 5.2 - uTime * 0.28 + sin(dir.x * 3.8 + uTime * 0.18));
          float curtain = smoothstep(0.25, 0.95, 0.5 + 0.5 * wave1 * wave2);
          float bandMask = smoothstep(0.14, 0.44, h) * (1.0 - smoothstep(0.62, 0.94, h));
          vec3 auroraA = vec3(0.34, 0.98, 0.84);
          vec3 auroraB = vec3(0.96, 0.48, 0.90);
          vec3 auroraCol = mix(auroraA, auroraB, 0.5 + 0.5 * sin(dir.x * 3.2 + uTime * 0.4));
          col += auroraCol * curtain * bandMask * uAuroraStrength;
        }

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  const skyGeo = new THREE.SphereGeometry(620, 32, 20);
  const skyDome = new THREE.Mesh(skyGeo, skyMat);
  scene.add(skyDome);

  // Single-Draw-Call Instanced 3D Foreground Clouds (replaces 90 separate cloud meshes -> 1 Draw Call!)
  const cloudMat = new THREE.MeshStandardMaterial({
    color: 0xffe6d4,
    emissive: 0x6e4338,
    emissiveIntensity: 0.34,
    roughness: 0.96,
    transparent: true,
    opacity: 0.72,
  });
  const cloudClusterCount = isMobile ? 8 : 12;
  const puffsPerCluster = 4;
  const puffGeo = new THREE.SphereGeometry(11, 9, 7);
  const cloudInst = new THREE.InstancedMesh(puffGeo, cloudMat, cloudClusterCount * puffsPerCluster);
  cloudInst.frustumCulled = false;
  scene.add(cloudInst);

  const clouds: CloudClusterSpec[] = [];
  for (let i = 0; i < cloudClusterCount; i++) {
    const angle = (i / cloudClusterCount) * Math.PI * 2;
    const dist = 205 + (i % 3) * 48;
    const y = 74 + (i % 4) * 14;
    const puffs: CloudClusterSpec['puffs'] = [];
    for (let p = 0; p < puffsPerCluster; p++) {
      const s = p === 1 || p === 2 ? 1.35 : 0.95;
      puffs.push({
        ox: (p - 1.5) * 9.5,
        oy: Math.sin(p * 1.45) * 2.8,
        oz: (p % 2 === 0 ? 1 : -1) * 3.2,
        sx: s * 1.45,
        sy: s * 0.56,
        sz: s * 0.92,
      });
    }
    clouds.push({ angle, dist, y, speed: 0.0028 + (i % 3) * 0.001, puffs });
  }
  const cloudDummy = new THREE.Object3D();
  const updateCloudInstances = (dt: number) => {
    let idx = 0;
    for (const c of clouds) {
      c.angle += dt * c.speed;
      const cx = Math.cos(c.angle) * c.dist;
      const cz = Math.sin(c.angle) * c.dist;
      const yaw = Math.atan2(-cx, -cz);
      const cosY = Math.cos(yaw);
      const sinY = Math.sin(yaw);
      for (const pf of c.puffs) {
        const wx = cx + pf.ox * cosY + pf.oz * sinY;
        const wz = cz - pf.ox * sinY + pf.oz * cosY;
        cloudDummy.position.set(wx, c.y + pf.oy, wz);
        cloudDummy.rotation.set(0, yaw, 0);
        cloudDummy.scale.set(pf.sx, pf.sy, pf.sz);
        cloudDummy.updateMatrix();
        cloudInst.setMatrixAt(idx++, cloudDummy.matrix);
      }
    }
    cloudInst.instanceMatrix.needsUpdate = true;
  };
  updateCloudInstances(0);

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
        float glow = pow(max(1.0 - d * 2.0, 0.0001), 2.2);
        gl_FragColor = vec4(vColor, glow * vTwinkle * uOpacity);
        #include <colorspace_fragment>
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
      scene.fog = new THREE.FogExp2(isRain ? 0x928cae : 0xf4c5a2, isRain ? 0.0042 : 0.0021);
      skyUniforms.uTopColor.value.setHex(isRain ? 0x454f70 : 0x5272b8);
      skyUniforms.uMidColor.value.setHex(isRain ? 0x8d88a2 : 0xf0ad94);
      skyUniforms.uHorizonColor.value.setHex(isRain ? 0xb7b4c8 : 0xffe6b8);
      skyUniforms.uSunColor.value.setHex(0xfff4d4);
      skyUniforms.uSunDir.value.set(0.62, 0.24, -0.74).normalize();
      skyUniforms.uCloudLight.value.setHex(isRain ? 0xc2c8da : 0xfff0d8);
      skyUniforms.uCloudShadow.value.setHex(isRain ? 0x6f7694 : 0xb87e92);
      skyUniforms.uCloudOpacity.value = isRain ? 0.84 : 0.72;
      skyUniforms.uNightFactor.value = isAurora ? 0.45 : 0.0;
      skyUniforms.uAuroraStrength.value = isAurora ? 0.88 : 0.08;
      cloudMat.color.setHex(isRain ? 0xa4acc2 : 0xffe6d4);
      cloudMat.emissive.setHex(0x6e4338);
      starUniforms.uOpacity.value = isAurora ? 0.65 : 0;
      moonMat.opacity = isAurora ? 0.55 : 0;
      haloMat.opacity = isAurora ? 0.25 : 0;
      fireflyMat.opacity = isAurora ? 0.8 : 0.28;
    } else if (currentTime === 'day') {
      scene.fog = new THREE.FogExp2(isRain ? 0x98aec4 : 0xcbe8fc, isRain ? 0.004 : 0.0018);
      skyUniforms.uTopColor.value.setHex(isRain ? 0x566d85 : 0x2e86de);
      skyUniforms.uMidColor.value.setHex(isRain ? 0x8aa1b8 : 0x88cdfa);
      skyUniforms.uHorizonColor.value.setHex(isRain ? 0xbfd0e0 : 0xe6f6ff);
      skyUniforms.uSunColor.value.setHex(0xfffdf0);
      skyUniforms.uSunDir.value.set(0.4, 0.72, 0.56).normalize();
      skyUniforms.uCloudLight.value.setHex(isRain ? 0xd2dce6 : 0xffffff);
      skyUniforms.uCloudShadow.value.setHex(isRain ? 0x7a8ea3 : 0xa4c9e8);
      skyUniforms.uCloudOpacity.value = isRain ? 0.86 : 0.78;
      skyUniforms.uNightFactor.value = 0.0;
      skyUniforms.uAuroraStrength.value = isAurora ? 0.52 : 0;
      cloudMat.color.setHex(isRain ? 0xa5b4c4 : 0xffffff);
      cloudMat.emissive.setHex(0x5a738a);
      starUniforms.uOpacity.value = isAurora ? 0.35 : 0;
      moonMat.opacity = 0;
      haloMat.opacity = 0;
      fireflyMat.opacity = isAurora ? 0.45 : 0;
    } else {
      scene.fog = new THREE.FogExp2(isRain ? 0x151d3a : 0x1d2650, isRain ? 0.0038 : 0.0023);
      skyUniforms.uTopColor.value.setHex(0x0b122e);
      skyUniforms.uMidColor.value.setHex(0x1b295c);
      skyUniforms.uHorizonColor.value.setHex(0x364882);
      skyUniforms.uSunColor.value.setHex(0xc8deff);
      skyUniforms.uSunDir.value.set(-0.55, 0.45, -0.7).normalize();
      skyUniforms.uCloudLight.value.setHex(0x7c96cc);
      skyUniforms.uCloudShadow.value.setHex(0x23305e);
      skyUniforms.uCloudOpacity.value = isRain ? 0.72 : 0.42;
      skyUniforms.uNightFactor.value = 1.0;
      skyUniforms.uAuroraStrength.value = isAurora ? 1.15 : 0.42;
      cloudMat.color.setHex(0x4c5d92);
      cloudMat.emissive.setHex(0x16224a);
      starUniforms.uOpacity.value = 1.0;
      moonMat.opacity = 0.96;
      haloMat.opacity = 0.38;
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
      updateCloudInstances(dt);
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
      puffGeo.dispose();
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
