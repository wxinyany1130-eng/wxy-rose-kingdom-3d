import * as THREE from 'three';
import type { TimeOfDay } from '../types';

export interface StylizedGlobalUniforms {
  uTime: { value: number };
  uSunDir: { value: THREE.Vector3 };
  uRimColor: { value: THREE.Color };
  uShadowLift: { value: THREE.Color };
  uCloudShadowStrength: { value: number };
}

export function createStylizedGlobalUniforms(): StylizedGlobalUniforms {
  return {
    uTime: { value: 0 },
    uSunDir: { value: new THREE.Vector3(0.62, 0.36, 0.44).normalize() },
    uRimColor: { value: new THREE.Color(0xffe1b8) },
    uShadowLift: { value: new THREE.Color(0x523c54) },
    uCloudShadowStrength: { value: 0.16 },
  };
}

export function syncStylizedTimePreset(u: StylizedGlobalUniforms, time: TimeOfDay): void {
  if (time === 'sunset') {
    u.uSunDir.value.set(0.62, 0.42, 0.46).normalize();
    u.uRimColor.value.setHex(0xffd7a8);
    u.uShadowLift.value.setHex(0x4f3852); // Warm rose-violet twilight bounce
    u.uCloudShadowStrength.value = 0.15;
  } else if (time === 'day') {
    u.uSunDir.value.set(0.42, 0.82, 0.38).normalize();
    u.uRimColor.value.setHex(0xdff5ff);
    u.uShadowLift.value.setHex(0x3a526e); // Crisp Mondstadt azure shadow bounce
    u.uCloudShadowStrength.value = 0.18;
  } else {
    u.uSunDir.value.set(-0.52, 0.65, 0.38).normalize();
    u.uRimColor.value.setHex(0xa8c8ff);
    u.uShadowLift.value.setHex(0x223056); // Silky luminous moonlit indigo bounce
    u.uCloudShadowStrength.value = 0.06;
  }
}

export interface StylizedRimOptions {
  rimStrength?: number;
  rimPower?: number;
  shadowLift?: number;
  sssStrength?: number;
  sssColorHex?: number;
  cacheTag: string;
}

/**
 * Genshin Impact / Zelda BOTW inspired stylized shader injector:
 * - Silky Fresnel sky rim lighting along object silhouettes
 * - Soft pastel shadow bounce lift so dark faces never look muddy
 * - Optional translucent foliage subsurface back-scattering toward the sun
 * Preserves any existing onBeforeCompile hook (such as wind sway)!
 */
export function applyGenshinStylizedShading<T extends THREE.MeshStandardMaterial>(
  material: T,
  globals: StylizedGlobalUniforms,
  opts: StylizedRimOptions
): T {
  const rimStrength = opts.rimStrength ?? 0.32;
  const rimPower = opts.rimPower ?? 3.1;
  const shadowLift = opts.shadowLift ?? 0.16;
  const sssStrength = opts.sssStrength ?? 0.0;
  const sssCol = new THREE.Color(opts.sssColorHex ?? 0xb8f078);

  const prevCompile = material.onBeforeCompile;
  const prevKey = material.customProgramCacheKey?.bind(material);

  material.onBeforeCompile = (shader, renderer) => {
    if (prevCompile) prevCompile.call(material, shader, renderer);

    shader.uniforms.uStyleSunDir = globals.uSunDir;
    shader.uniforms.uStyleRimColor = globals.uRimColor;
    shader.uniforms.uStyleShadowLift = globals.uShadowLift;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vStyleWorldNormal;
        varying vec3 vStyleWorldPos;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 styleWp = vec4( transformed, 1.0 );
        #ifdef USE_INSTANCING
          styleWp = instanceMatrix * styleWp;
        #endif
        styleWp = modelMatrix * styleWp;
        vStyleWorldPos = styleWp.xyz;
        vec3 styleN = objectNormal;
        #ifdef USE_INSTANCING
          styleN = mat3( instanceMatrix ) * styleN;
        #endif
        vStyleWorldNormal = normalize( mat3( modelMatrix ) * styleN );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform vec3 uStyleSunDir;
        uniform vec3 uStyleRimColor;
        uniform vec3 uStyleShadowLift;
        varying vec3 vStyleWorldNormal;
        varying vec3 vStyleWorldPos;`
      )
      .replace(
        '#include <opaque_fragment>',
        `
        vec3 sN = normalize(vStyleWorldNormal);
        vec3 sV = normalize(cameraPosition - vStyleWorldPos);
        float sNdotV = clamp(dot(sN, sV), 0.0, 1.0);
        float sSunUp = clamp(dot(sN, normalize(uStyleSunDir)) * 0.5 + 0.5, 0.0, 1.0);
        float sSkyUp = clamp(sN.y * 0.5 + 0.5, 0.0, 1.0);

        // 1. Silky Genshin Atmospheric Rim Light (linear HDR space, before fog & tonemapping)
        float sFresnel = pow(max(1.0 - sNdotV, 0.0001), ${rimPower.toFixed(2)});
        outgoingLight += uStyleRimColor * sFresnel * (0.45 + 0.55 * sSkyUp) * ${rimStrength.toFixed(3)};

        // 2. Soft Luminous Pastel Shadow Bounce (eliminates harsh dark/muddy shaded crevices)
        float sDarkMask = 1.0 - sSunUp;
        outgoingLight += uStyleShadowLift * diffuseColor.rgb * sDarkMask * ${shadowLift.toFixed(3)};

        // 3. Optional Warm Translucent Foliage Subsurface Back-Scatter
        ${
          sssStrength > 0.001
            ? `float sBack = pow(max(clamp(dot(sV, -normalize(uStyleSunDir)), 0.0, 1.0), 0.0001), 2.5);
               float sWrap = clamp((dot(sN, normalize(uStyleSunDir)) + 0.45) / 1.45, 0.0, 1.0);
               outgoingLight += vec3(${sssCol.r.toFixed(3)}, ${sssCol.g.toFixed(3)}, ${sssCol.b.toFixed(3)}) * (sBack * 0.55 + sWrap * 0.45) * ${sssStrength.toFixed(3)};`
            : ''
        }
        #include <opaque_fragment>`
      );
  };

  material.customProgramCacheKey = () =>
    `${prevKey ? prevKey() : 'std'}_genshin_${opts.cacheTag}`;
  material.needsUpdate = true;
  return material;
}

/**
 * Genshin Impact / Zelda BOTW Terrain Shader Enhancement:
 * - World-space macro meadow tinting (zero visible grass tiling even from 100m gliding altitude!)
 * - Soft drifting overhead cloud shadows moving organically across the entire 720m landscape
 * - Grazing horizon sunlight sheen for lush eye-comfortable landscapes
 */
export function applyGenshinTerrainShading<T extends THREE.MeshStandardMaterial>(
  material: T,
  globals: StylizedGlobalUniforms
): T {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTerrTime = globals.uTime;
    shader.uniforms.uTerrRimColor = globals.uRimColor;
    shader.uniforms.uTerrShadowLift = globals.uShadowLift;
    shader.uniforms.uTerrCloudStr = globals.uCloudShadowStrength;

    shader.vertexShader = shader.vertexShader
      .replace(
        '#include <common>',
        `#include <common>
        varying vec3 vTerrWorldPos;
        varying vec3 vTerrWorldNormal;`
      )
      .replace(
        '#include <worldpos_vertex>',
        `#include <worldpos_vertex>
        vec4 twp = modelMatrix * vec4( transformed, 1.0 );
        vTerrWorldPos = twp.xyz;
        vTerrWorldNormal = normalize( mat3( modelMatrix ) * objectNormal );`
      );

    shader.fragmentShader = shader.fragmentShader
      .replace(
        '#include <common>',
        `#include <common>
        uniform float uTerrTime;
        uniform vec3 uTerrRimColor;
        uniform vec3 uTerrShadowLift;
        uniform float uTerrCloudStr;
        varying vec3 vTerrWorldPos;
        varying vec3 vTerrWorldNormal;`
      )
      .replace(
        '#include <opaque_fragment>',
        `
        // 1. Seamless organic macro meadow variation (removes flat tiled look in linear HDR space)
        float macro1 = sin(vTerrWorldPos.x * 0.036 + sin(vTerrWorldPos.z * 0.025) * 1.6);
        float macro2 = cos(vTerrWorldPos.z * 0.042 - cos(vTerrWorldPos.x * 0.029) * 1.4);
        float macroPatch = (macro1 * macro2) * 0.5 + 0.5;
        vec3 warmMeadow = vec3(1.08, 1.05, 0.94);
        vec3 coolMeadow = vec3(0.91, 0.99, 1.03);
        outgoingLight *= mix(coolMeadow, warmMeadow, macroPatch);

        // 2. Soft drifting Zelda/Genshin overhead cloud shadows gliding across the 720m valley
        vec2 cUv = vTerrWorldPos.xz * 0.0135 + vec2(uTerrTime * 0.018, uTerrTime * 0.011);
        float cWave = sin(cUv.x * 2.1 + sin(cUv.y * 1.7)) * cos(cUv.y * 1.9 - sin(cUv.x * 1.4));
        float cloudShade = smoothstep(0.18, 0.85, cWave * 0.5 + 0.5);
        outgoingLight = mix(outgoingLight, outgoingLight * (1.0 - uTerrCloudStr) + uTerrShadowLift * 0.06, cloudShade);

        // 3. Soft sunlit grazing horizon sheen on hills & beaches (properly attenuated by fog afterward)
        vec3 tV = normalize(cameraPosition - vTerrWorldPos);
        vec3 tN = normalize(vTerrWorldNormal);
        float tGrazing = pow(max(1.0 - clamp(dot(tN, tV), 0.0, 1.0), 0.0001), 3.4);
        outgoingLight += uTerrRimColor * tGrazing * 0.16;
        #include <opaque_fragment>`
      );
  };

  material.customProgramCacheKey = () => 'genshin_terrain_macro_cloud_v1';
  material.needsUpdate = true;
  return material;
}

/**
 * Silky Fresnel-feathered volumetric Tyndall sunbeam / wind-pillar shader.
 * Dissolves lateral cylinder edges cleanly to 0 (no harsh cone silhouette!) and
 * supports both regular Mesh and InstancedMesh.
 */
export function createVolumetricSunbeamMaterial(
  colorHex: number,
  opacity = 0.14
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uColor: { value: new THREE.Color(colorHex) },
      uOpacity: { value: opacity },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vec4 wp = vec4(position, 1.0);
        vec3 wn = normal;
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
          wn = mat3(instanceMatrix) * wn;
        #endif
        wp = modelMatrix * wp;
        vWorldPos = wp.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * wn);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying vec2 vUv;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec3 N = normalize(vWorldNormal);
        vec3 V = normalize(cameraPosition - vWorldPos);
        // Cylindrical Fresnel edge feathering: bright core, zero hard edge!
        float edgeFade = pow(max(abs(dot(N, V)), 0.0001), 2.35);
        // Smooth vertical fade at both top & bottom ends (zero floor/ceiling clipping seam)
        float vertFade = sin(clamp(vUv.y, 0.0, 1.0) * 3.14159265) * (0.35 + 0.65 * vUv.y);
        float alpha = edgeFade * vertFade * uOpacity;
        gl_FragColor = vec4(uColor * alpha, alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}
