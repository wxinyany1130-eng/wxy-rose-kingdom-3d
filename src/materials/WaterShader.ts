import * as THREE from 'three';
import type { TimeOfDay } from '../types';

export interface WaterShaderHandle {
  material: THREE.ShaderMaterial;
  update: (elapsed: number) => void;
  applyTimePreset: (time: TimeOfDay) => void;
  setFog: (colorHex: number, density: number) => void;
  dispose: () => void;
}

export function createWaterShader(): WaterShaderHandle {
  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x175a7d) },
    uShallowColor: { value: new THREE.Color(0x52cde0) },
    uSkyColor: { value: new THREE.Color(0xffd4ad) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.38, -0.68).normalize() },
    uSunColor: { value: new THREE.Color(0xffefc4) },
    uFoamColor: { value: new THREE.Color(0xfff6ee) },
    uFogColor: { value: new THREE.Color(0xf4c5a2) },
    uFogDensity: { value: 0.0021 },
  };

  const material = new THREE.ShaderMaterial({
    uniforms,
    transparent: true,
    vertexShader: /* glsl */ `
      uniform float uTime;
      varying vec3 vWorldPos;
      varying vec2 vWave;
      void main() {
        vec4 wp = modelMatrix * vec4(position, 1.0);
        float w1 = sin(wp.x * 0.42 + uTime * 1.75) * cos(wp.z * 0.39 + uTime * 1.35);
        float w2 = sin(wp.x * 1.05 - uTime * 2.1 + wp.z * 0.82);
        float w3 = cos((wp.x - wp.z) * 1.6 + uTime * 2.55);
        wp.y += (w1 * 0.045 + w2 * 0.022 + w3 * 0.01);
        vWorldPos = wp.xyz;
        vWave = vec2(w1, w2 + w3 * 0.5);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      uniform vec3 uDeepColor;
      uniform vec3 uShallowColor;
      uniform vec3 uSkyColor;
      uniform vec3 uSunDir;
      uniform vec3 uSunColor;
      uniform vec3 uFoamColor;
      uniform vec3 uFogColor;
      uniform float uFogDensity;
      varying vec3 vWorldPos;
      varying vec2 vWave;

      void main() {
        vec3 toCam = cameraPosition - vWorldPos;
        float camDist = length(toCam);
        vec3 viewDir = toCam / max(camDist, 0.0001);

        // 4-layer analytical multi-octave normal perturbation (Genshin Fontaine silky ripples)
        float nx = cos(vWorldPos.x * 0.88 + uTime * 2.0) * 0.11
                 + sin(vWorldPos.z * 1.48 - uTime * 1.65) * 0.075
                 + cos((vWorldPos.x + vWorldPos.z) * 2.75 + uTime * 3.0) * 0.042
                 + sin(vWorldPos.x * 4.5 - uTime * 3.6) * 0.022;
        float nz = sin(vWorldPos.z * 0.92 + uTime * 1.85) * 0.11
                 + cos(vWorldPos.x * 1.38 + uTime * 2.2) * 0.075
                 + sin((vWorldPos.z - vWorldPos.x) * 2.55 - uTime * 2.8) * 0.042
                 + cos(vWorldPos.z * 4.3 + uTime * 3.4) * 0.022;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(max(1.0 - max(dot(viewDir, N), 0.0), 0.0001), 3.0);

        // Organic rotated dual-octave turquoise caustics (no axis-aligned grid artifacts!)
        vec2 wpRot = mat2(0.80, -0.60, 0.60, 0.80) * vWorldPos.xz;
        float cA = sin(vWorldPos.x * 1.45 + uTime * 1.15 + sin(vWorldPos.z * 1.25 - uTime * 0.95));
        float cB = cos(wpRot.x * 1.85 - uTime * 1.1 + sin(wpRot.y * 1.65 + uTime * 1.25));
        float caustic = smoothstep(0.48, 0.96, abs(cA * 0.55 + cB * 0.45));

        vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(0.46 + 0.24 * vWave.x, 0.0, 1.0));
        baseCol += mix(uShallowColor, uFoamColor, 0.35) * caustic * 0.15;

        vec3 col = mix(baseCol, uSkyColor, clamp(fresnel * 0.74 + 0.14, 0.0, 0.86));

        // 1. Castle moat inner & outer foam (r near 17.2 and 22.0)
        float distC = length(vWorldPos.xz);
        float innerEdge = 1.0 - smoothstep(0.0, 0.78, abs(distC - 17.45));
        float outerEdge = 1.0 - smoothstep(0.0, 0.78, abs(distC - 21.75));
        float shoreRipple = 0.65 + 0.35 * sin(distC * 8.5 - uTime * 3.1 + vWave.y * 2.0);
        float moatFoam = max(innerEdge, outerEdge) * shoreRipple * step(16.6, distC) * step(distC, 22.6);

        // 2. Sakura Mirror Pond circular rim foam (centered at (142, 22), radius ~14.3)
        float distSakura = length(vWorldPos.xz - vec2(142.0, 22.0));
        float sakEdge = 1.0 - smoothstep(0.0, 1.1, abs(distSakura - 14.0));
        float sakFoam = sakEdge * (0.6 + 0.4 * sin(distSakura * 7.0 - uTime * 2.8)) * step(11.5, distSakura) * step(distSakura, 16.0);

        // 3. Vice Rose Riviera golden beach shoreline surf foam (exact match to WorldRegions.getRivieraShoreZ!)
        float rivieraShoreZ = 112.8 + sin(vWorldPos.x * 0.028) * 10.0 + max(0.0, vWorldPos.x + 42.0) * 0.95;
        float distCoast = abs(vWorldPos.z - rivieraShoreZ);
        float coastMask = step(vWorldPos.x, 22.0) * step(80.0, vWorldPos.z);
        float surfWave = 0.55 + 0.45 * sin(distCoast * 2.2 - uTime * 2.9 + vWorldPos.x * 0.14);
        float coastFoam = (1.0 - smoothstep(0.0, 5.2, distCoast)) * surfWave * coastMask;

        // 4. Gentle luminous wave-crest foam
        float crestFoam = smoothstep(0.92, 1.32, vWave.x + vWave.y * 0.42) * 0.18;
        float totalFoam = clamp(moatFoam * 0.72 + sakFoam * 0.65 + coastFoam * 0.62 + crestFoam, 0.0, 0.82);
        col = mix(col, uFoamColor, totalFoam);

        // Crisp HDR sun/moon specular ribbon & diamond glints
        vec3 sunN = normalize(uSunDir);
        vec3 H = normalize(sunN + viewDir);
        float ndh = max(dot(N, H), 0.0001);
        float specRibbon = pow(ndh, 42.0) * 0.34;
        float specCore = pow(ndh, 110.0) * 0.68;
        float sparkle = pow(ndh, 340.0) * 1.75;
        col += uSunColor * (specRibbon + specCore + sparkle);

        // Seamless exponential horizon fog (eliminates hard distant ocean edge!)
        float fogFactor = 1.0 - exp(-uFogDensity * uFogDensity * camDist * camDist);
        col = mix(col, uFogColor, clamp(fogFactor, 0.0, 1.0));

        gl_FragColor = vec4(col, 0.92);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });

  return {
    material,
    update(elapsed: number) {
      uniforms.uTime.value = elapsed;
    },
    applyTimePreset(time: TimeOfDay) {
      if (time === 'sunset') {
        uniforms.uDeepColor.value.setHex(0x175a7d);
        uniforms.uShallowColor.value.setHex(0x52cde0);
        uniforms.uSkyColor.value.setHex(0xffd4ad);
        uniforms.uSunColor.value.setHex(0xffefc4);
        uniforms.uFoamColor.value.setHex(0xfff5ea);
        uniforms.uFogColor.value.setHex(0xf4c5a2);
        uniforms.uFogDensity.value = 0.0021;
        uniforms.uSunDir.value.set(0.62, 0.38, -0.68).normalize();
      } else if (time === 'day') {
        uniforms.uDeepColor.value.setHex(0x1470a8);
        uniforms.uShallowColor.value.setHex(0x58dcf0);
        uniforms.uSkyColor.value.setHex(0xc4ebff);
        uniforms.uSunColor.value.setHex(0xffffff);
        uniforms.uFoamColor.value.setHex(0xf6fdff);
        uniforms.uFogColor.value.setHex(0xcbe8fc);
        uniforms.uFogDensity.value = 0.0018;
        uniforms.uSunDir.value.set(0.4, 0.72, 0.56).normalize();
      } else {
        uniforms.uDeepColor.value.setHex(0x0f1f44);
        uniforms.uShallowColor.value.setHex(0x254c88);
        uniforms.uSkyColor.value.setHex(0x415c9e);
        uniforms.uSunColor.value.setHex(0xd0e4ff);
        uniforms.uFoamColor.value.setHex(0xb4cef8);
        uniforms.uFogColor.value.setHex(0x1d2650);
        uniforms.uFogDensity.value = 0.0023;
        uniforms.uSunDir.value.set(-0.55, 0.45, -0.7).normalize();
      }
    },
    setFog(colorHex: number, density: number) {
      uniforms.uFogColor.value.setHex(colorHex);
      uniforms.uFogDensity.value = density;
    },
    dispose() {
      material.dispose();
    },
  };
}
