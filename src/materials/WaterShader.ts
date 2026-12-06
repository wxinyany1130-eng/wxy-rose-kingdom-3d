import * as THREE from 'three';
import type { TimeOfDay } from '../types';

export interface WaterShaderHandle {
  material: THREE.ShaderMaterial;
  update: (elapsed: number) => void;
  applyTimePreset: (time: TimeOfDay) => void;
  dispose: () => void;
}

export function createWaterShader(): WaterShaderHandle {
  const uniforms = {
    uTime: { value: 0 },
    uDeepColor: { value: new THREE.Color(0x1b526e) },
    uShallowColor: { value: new THREE.Color(0x47b3cc) },
    uSkyColor: { value: new THREE.Color(0xffc99e) },
    uSunDir: { value: new THREE.Vector3(0.62, 0.38, -0.68).normalize() },
    uSunColor: { value: new THREE.Color(0xffe7b8) },
    uFoamColor: { value: new THREE.Color(0xfff4eb) },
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
        float w1 = sin(wp.x * 0.45 + uTime * 1.8) * cos(wp.z * 0.42 + uTime * 1.4);
        float w2 = sin(wp.x * 1.1 - uTime * 2.2 + wp.z * 0.85);
        float w3 = cos((wp.x - wp.z) * 1.65 + uTime * 2.7);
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
      varying vec3 vWorldPos;
      varying vec2 vWave;

      void main() {
        vec3 viewDir = normalize(cameraPosition - vWorldPos);

        // 4-layer analytical multi-octave normal perturbation
        float nx = cos(vWorldPos.x * 0.9 + uTime * 2.1) * 0.12
                 + sin(vWorldPos.z * 1.5 - uTime * 1.7) * 0.08
                 + cos((vWorldPos.x + vWorldPos.z) * 2.8 + uTime * 3.1) * 0.045
                 + sin(vWorldPos.x * 4.6 - uTime * 3.8) * 0.025;
        float nz = sin(vWorldPos.z * 0.95 + uTime * 1.9) * 0.12
                 + cos(vWorldPos.x * 1.4 + uTime * 2.3) * 0.08
                 + sin((vWorldPos.z - vWorldPos.x) * 2.6 - uTime * 2.9) * 0.045
                 + cos(vWorldPos.z * 4.4 + uTime * 3.5) * 0.025;
        vec3 N = normalize(vec3(nx, 1.0, nz));

        float fresnel = pow(1.0 - max(dot(viewDir, N), 0.0), 3.2);
        vec3 baseCol = mix(uDeepColor, uShallowColor, clamp(0.45 + 0.25 * vWave.x, 0.0, 1.0));

        // Subtle animated caustic shimmer
        float caustic = sin(vWorldPos.x * 2.1 + uTime * 1.5) * sin(vWorldPos.z * 2.3 - uTime * 1.3);
        baseCol += uShallowColor * smoothstep(0.55, 0.98, caustic) * 0.16;

        vec3 col = mix(baseCol, uSkyColor, clamp(fresnel * 0.78 + 0.14, 0.0, 0.88));

        // Soft shoreline foam along circular castle moat boundaries (r near 17.2 and 22.0)
        float distC = length(vWorldPos.xz);
        float innerEdge = 1.0 - smoothstep(0.0, 0.75, abs(distC - 17.45));
        float outerEdge = 1.0 - smoothstep(0.0, 0.75, abs(distC - 21.75));
        float shoreRipple = 0.65 + 0.35 * sin(distC * 9.0 - uTime * 3.2 + vWave.y * 2.0);
        float moatMask = step(16.6, distC) * step(distC, 22.6);
        float foam = max(innerEdge, outerEdge) * shoreRipple * moatMask;
        foam += smoothstep(0.95, 1.35, vWave.x + vWave.y * 0.4) * 0.16;
        col = mix(col, uFoamColor, clamp(foam * 0.65, 0.0, 0.75));

        // Crisp HDR sun/moon specular glints (interacts smoothly with UnrealBloomPass)
        vec3 H = normalize(normalize(uSunDir) + viewDir);
        float spec = pow(max(dot(N, H), 0.0), 96.0);
        float sparkle = pow(max(dot(N, H), 0.0), 320.0) * 1.85;
        col += uSunColor * (spec * 0.62 + sparkle);

        gl_FragColor = vec4(col, 0.91);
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
        uniforms.uDeepColor.value.setHex(0x1b526e);
        uniforms.uShallowColor.value.setHex(0x47b3cc);
        uniforms.uSkyColor.value.setHex(0xffc99e);
        uniforms.uSunColor.value.setHex(0xffe7b8);
        uniforms.uFoamColor.value.setHex(0xfff1e3);
        uniforms.uSunDir.value.set(0.62, 0.38, -0.68).normalize();
      } else if (time === 'day') {
        uniforms.uDeepColor.value.setHex(0x186699);
        uniforms.uShallowColor.value.setHex(0x52c7e0);
        uniforms.uSkyColor.value.setHex(0xb8e2ff);
        uniforms.uSunColor.value.setHex(0xffffff);
        uniforms.uFoamColor.value.setHex(0xf4fbff);
        uniforms.uSunDir.value.set(0.4, 0.72, 0.56).normalize();
      } else {
        uniforms.uDeepColor.value.setHex(0x0b1630);
        uniforms.uShallowColor.value.setHex(0x1b3764);
        uniforms.uSkyColor.value.setHex(0x324782);
        uniforms.uSunColor.value.setHex(0xc2d8ff);
        uniforms.uFoamColor.value.setHex(0x9ab8e8);
        uniforms.uSunDir.value.set(-0.55, 0.45, -0.7).normalize();
      }
    },
    dispose() {
      material.dispose();
    },
  };
}
