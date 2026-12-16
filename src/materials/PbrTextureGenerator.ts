import * as THREE from 'three';

export interface PbrTextureSet {
  map?: THREE.Texture;
  normalMap?: THREE.Texture;
  roughnessMap?: THREE.Texture;
  aoMap?: THREE.Texture;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function valueNoise2D(x: number, y: number): number {
  const xi = Math.floor(x);
  const yi = Math.floor(y);
  const xf = x - xi;
  const yf = y - yi;
  const hash = (ix: number, iy: number): number => {
    const n = Math.sin(ix * 127.1 + iy * 311.7) * 43758.5453123;
    return n - Math.floor(n);
  };
  const u = xf * xf * (3 - 2 * xf);
  const v = yf * yf * (3 - 2 * yf);
  const a = hash(xi, yi);
  const b = hash(xi + 1, yi);
  const c = hash(xi, yi + 1);
  const d = hash(xi + 1, yi + 1);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

function fbm2D(x: number, y: number, octaves = 3): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(x * freq, y * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2;
  }
  return sum / norm;
}

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  if (!ctx) throw new Error('Unable to create 2D context');
  return [c, ctx];
}

function wrapTexture(
  canvas: HTMLCanvasElement,
  repeatX: number,
  repeatY: number,
  isColor: boolean
): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  if (isColor) {
    tex.colorSpace = THREE.SRGBColorSpace;
  }
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.needsUpdate = true;
  return tex;
}

/** Sobel-filtered tangent-space normal map from height canvas (smooth, crisp micro-bevels). */
export function heightCanvasToNormalMap(
  heightCanvas: HTMLCanvasElement,
  strength = 2.6,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const ctx = heightCanvas.getContext('2d')!;
  const src = ctx.getImageData(0, 0, w, h).data;
  const [outC, outCtx] = makeCanvas(w, h);
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const s = (x: number, y: number): number =>
    src[(((y + h) % h) * w + ((x + w) % w)) * 4] / 255.0;

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = s(x - 1, y - 1);
      const t = s(x, y - 1);
      const tr = s(x + 1, y - 1);
      const l = s(x - 1, y);
      const r = s(x + 1, y);
      const bl = s(x - 1, y + 1);
      const b = s(x, y + 1);
      const br = s(x + 1, y + 1);

      const dx = (tr + 2 * r + br - (tl + 2 * l + bl)) * (strength * 0.25);
      const dy = (bl + 2 * b + br - (tl + 2 * t + tr)) * (strength * 0.25);
      const len = Math.hypot(-dx, -dy, 1.0);
      const idx = (y * w + x) * 4;
      dst[idx] = Math.floor(((-dx / len) * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.floor(((-dy / len) * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.floor(((1.0 / len) * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }
  outCtx.putImageData(outImg, 0, 0);
  return wrapTexture(outC, repeatX, repeatY, false);
}

/** Ashlar Limestone (1024x1024 desktop / 512x512 mobile). */
export function createStonePbrPack(isMobile = false): Required<PbrTextureSet> {
  const scale = isMobile ? 0.5 : 1;
  const size = Math.round(1024 * scale);
  const [cCol, ctx] = makeCanvas(size, size);
  const [cHgt, htx] = makeCanvas(size, size);
  const [cRgh, rtx] = makeCanvas(size, size);
  const [cAo, atx] = makeCanvas(size, size);

  ctx.fillStyle = '#c4b49c';
  ctx.fillRect(0, 0, size, size);
  htx.fillStyle = '#282828';
  htx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#f2f2f2'; // Mortar very rough (~0.95)
  rtx.fillRect(0, 0, size, size);
  atx.fillStyle = '#808080'; // Mortar occluded (~0.5)
  atx.fillRect(0, 0, size, size);

  const rand = mulberry32(4211);
  const rows = 14;
  const cols = 7;
  const rh = size / rows;
  const cw = size / cols;
  const pad = Math.max(2, Math.round(4 * scale));

  for (let r = 0; r < rows; r++) {
    const off = (r % 2) * (cw * 0.5);
    for (let col = -1; col <= cols; col++) {
      const hash = rand();
      const lum = 224 + Math.floor(hash * 24);
      const warm = Math.floor((rand() - 0.45) * 14);
      const bx = col * cw + off + pad;
      const by = r * rh + pad;
      const bw = cw - pad * 2;
      const bh = rh - pad * 2;

      ctx.fillStyle = `rgb(${Math.min(255, lum + warm)}, ${lum - 7}, ${lum - 22})`;
      ctx.fillRect(bx, by, bw, bh);

      // Subtle mineral grain inside each ashlar block
      for (let g = 0; g < 16; g++) {
        const gx = bx + rand() * Math.max(2, bw - 12 * scale);
        const gy = by + rand() * Math.max(2, bh - 8 * scale);
        const gw = (6 + rand() * 16) * scale;
        const gh = (3 + rand() * 8) * scale;
        ctx.fillStyle = rand() > 0.5 ? 'rgba(130, 110, 88, 0.08)' : 'rgba(255, 250, 240, 0.08)';
        ctx.fillRect(gx, gy, gw, gh);
      }

      // Height block with beveled edge
      const hVal = 188 + Math.floor(hash * 52);
      htx.fillStyle = `rgb(${hVal - 25}, ${hVal - 25}, ${hVal - 25})`;
      htx.fillRect(bx, by, bw, bh);
      htx.fillStyle = `rgb(${hVal}, ${hVal}, ${hVal})`;
      htx.fillRect(bx + 3 * scale, by + 3 * scale, bw - 6 * scale, bh - 6 * scale);

      // Limestone roughness (0.64 - 0.80)
      const rVal = 164 + Math.floor(rand() * 42);
      rtx.fillStyle = `rgb(${rVal}, ${rVal}, ${rVal})`;
      rtx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);

      // AO brighter on block face, subtle vignette toward joints
      atx.fillStyle = '#dadada';
      atx.fillRect(bx, by, bw, bh);
      atx.fillStyle = '#fbfbfb';
      atx.fillRect(bx + 5 * scale, by + 5 * scale, bw - 10 * scale, bh - 10 * scale);
    }
  }

  return {
    map: wrapTexture(cCol, 3, 3, true),
    normalMap: heightCanvasToNormalMap(cHgt, 3.0, 3, 3),
    roughnessMap: wrapTexture(cRgh, 3, 3, false),
    aoMap: wrapTexture(cAo, 3, 3, false),
  };
}

/** Scalloped Slate Roof Tiles (1024x1024 desktop / 512x512 mobile). */
export function createSlateRoofPbrPack(isMobile = false): Required<PbrTextureSet> {
  const scale = isMobile ? 0.5 : 1;
  const size = Math.round(1024 * scale);
  const [cCol, ctx] = makeCanvas(size, size);
  const [cHgt, htx] = makeCanvas(size, size);
  const [cRgh, rtx] = makeCanvas(size, size);
  const [cAo, atx] = makeCanvas(size, size);

  ctx.fillStyle = '#204552';
  ctx.fillRect(0, 0, size, size);
  htx.fillStyle = '#363636';
  htx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#a0a0a0';
  rtx.fillRect(0, 0, size, size);
  atx.fillStyle = '#929292';
  atx.fillRect(0, 0, size, size);

  const rowH = Math.round(44 * scale);
  const colW = Math.round(60 * scale);
  for (let y = -rowH; y < size + rowH; y += rowH) {
    const rowIdx = Math.round(y / rowH);
    const off = (rowIdx % 2) * (colW * 0.5);
    for (let x = -colW; x < size + colW; x += colW) {
      const h = Math.sin(x * 0.09 + y * 0.13) * 0.5 + 0.5;
      const r = 42 + Math.floor(h * 24);
      const g = 98 + Math.floor(h * 30);
      const b = 114 + Math.floor(h * 30);

      const drawTile = (c2d: CanvasRenderingContext2D, radScale: number) => {
        c2d.beginPath();
        c2d.arc(x + off, y + rowH * 0.45, colW * radScale, 0, Math.PI);
        c2d.lineTo(x + off - colW * radScale, y);
        c2d.lineTo(x + off + colW * radScale, y);
        c2d.closePath();
        c2d.fill();
      };

      ctx.fillStyle = `rgb(${r},${g},${b})`;
      drawTile(ctx, 0.48);
      ctx.strokeStyle = 'rgba(14, 30, 38, 0.55)';
      ctx.lineWidth = Math.max(1.5, 3 * scale);
      ctx.stroke();

      const hVal = 175 + Math.floor(h * 64);
      htx.fillStyle = `rgb(${hVal},${hVal},${hVal})`;
      drawTile(htx, 0.44);

      const rVal = 92 + Math.floor(h * 52);
      rtx.fillStyle = `rgb(${rVal},${rVal},${rVal})`;
      drawTile(rtx, 0.45);

      atx.fillStyle = '#e8e8e8';
      drawTile(atx, 0.41);
    }
  }

  return {
    map: wrapTexture(cCol, 3, 2, true),
    normalMap: heightCanvasToNormalMap(cHgt, 2.8, 3, 2),
    roughnessMap: wrapTexture(cRgh, 3, 2, false),
    aoMap: wrapTexture(cAo, 3, 2, false),
  };
}

/** 512x512 Brushed & Fluted Rose-Gold / Gold Metal (Normal + Roughness). */
export function createBrushedMetalPbrPack(fluted: boolean): Pick<PbrTextureSet, 'normalMap' | 'roughnessMap'> {
  const w = 512;
  const h = 256;
  const [cHgt, htx] = makeCanvas(w, h);
  const [cRgh, rtx] = makeCanvas(w, h);
  const rand = mulberry32(fluted ? 7711 : 7712);

  for (let x = 0; x < w; x++) {
    const flute = fluted ? Math.sin((x / w) * Math.PI * 2 * 16) * 0.5 + 0.5 : 0.5;
    const brush = (rand() - 0.5) * 18;
    const hv = Math.max(0, Math.min(255, Math.floor(flute * 195 + 48 + brush)));
    htx.fillStyle = `rgb(${hv},${hv},${hv})`;
    htx.fillRect(x, 0, 1, h);

    const rv = Math.max(36, Math.min(92, Math.floor(54 + (1 - flute) * 20 + brush * 0.4)));
    rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rtx.fillRect(x, 0, 1, h);
  }

  return {
    normalMap: heightCanvasToNormalMap(cHgt, fluted ? 3.2 : 1.1, 1, 1),
    roughnessMap: wrapTexture(cRgh, 1, 1, false),
  };
}

/** Rounded Garden Cobblestone (1024x1024 desktop / 512x512 mobile). */
export function createCobblePbrPack(isMobile = false): Required<PbrTextureSet> {
  const scale = isMobile ? 0.5 : 1;
  const size = Math.round(1024 * scale);
  const [cCol, ctx] = makeCanvas(size, size);
  const [cHgt, htx] = makeCanvas(size, size);
  const [cRgh, rtx] = makeCanvas(size, size);
  const [cAo, atx] = makeCanvas(size, size);

  ctx.fillStyle = '#92836e';
  ctx.fillRect(0, 0, size, size);
  htx.fillStyle = '#242424';
  htx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#efefef';
  rtx.fillRect(0, 0, size, size);
  atx.fillStyle = '#7c7c7c';
  atx.fillRect(0, 0, size, size);

  const stepY = Math.round(48 * scale);
  const stepX = Math.round(60 * scale);
  for (let y = 0; y < size + stepY; y += stepY) {
    const off = (Math.round(y / stepY) % 2) * (stepX * 0.5);
    for (let x = -stepX; x < size + stepX; x += stepX) {
      const h = Math.sin(x * 0.16 + y * 0.11) * 0.5 + 0.5;
      const v = 194 + Math.floor(h * 38);
      const cx = x + off + 26 * scale;
      const cy = y + 22 * scale;

      ctx.fillStyle = `rgb(${v + 16}, ${v + 4}, ${v - 14})`;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 24 * scale, 19 * scale, 0, 0, Math.PI * 2);
      ctx.fill();

      const hv = 190 + Math.floor(h * 58);
      htx.fillStyle = `rgb(${hv},${hv},${hv})`;
      htx.beginPath();
      htx.ellipse(cx, cy, 22 * scale, 17 * scale, 0, 0, Math.PI * 2);
      htx.fill();

      const rv = 158 + Math.floor(h * 45);
      rtx.fillStyle = `rgb(${rv},${rv},${rv})`;
      rtx.beginPath();
      rtx.ellipse(cx, cy, 22 * scale, 17 * scale, 0, 0, Math.PI * 2);
      rtx.fill();

      atx.fillStyle = '#ececec';
      atx.beginPath();
      atx.ellipse(cx, cy, 20 * scale, 15 * scale, 0, 0, Math.PI * 2);
      atx.fill();
    }
  }

  return {
    map: wrapTexture(cCol, 5, 5, true),
    normalMap: heightCanvasToNormalMap(cHgt, 3.0, 5, 5),
    roughnessMap: wrapTexture(cRgh, 5, 5, false),
    aoMap: wrapTexture(cAo, 5, 5, false),
  };
}

/** 512x512 Carrara Veined Marble (Albedo + Normal + Roughness). */
export function createMarblePbrPack(): Pick<PbrTextureSet, 'map' | 'normalMap' | 'roughnessMap'> {
  const size = 512;
  const [cCol, ctx] = makeCanvas(size, size);
  const [cHgt, htx] = makeCanvas(size, size);
  const [cRgh, rtx] = makeCanvas(size, size);

  const imgCol = ctx.createImageData(size, size);
  const imgHgt = htx.createImageData(size, size);
  const imgRgh = rtx.createImageData(size, size);

  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const n = fbm2D(x * 0.015, y * 0.015, 4);
      const vein = Math.pow(1 - Math.abs(Math.sin((x * 0.02 + y * 0.014) + n * 5.2)), 6);
      const base = 247 - vein * 34;
      const idx = (y * size + x) * 4;
      imgCol.data[idx] = Math.floor(base);
      imgCol.data[idx + 1] = Math.floor(base - 4 - vein * 4);
      imgCol.data[idx + 2] = Math.floor(base - 10 - vein * 6);
      imgCol.data[idx + 3] = 255;

      const hv = Math.floor(215 - vein * 28 + n * 16);
      imgHgt.data[idx] = imgHgt.data[idx + 1] = imgHgt.data[idx + 2] = hv;
      imgHgt.data[idx + 3] = 255;

      const rv = Math.floor(58 + vein * 42 + n * 18);
      imgRgh.data[idx] = imgRgh.data[idx + 1] = imgRgh.data[idx + 2] = rv;
      imgRgh.data[idx + 3] = 255;
    }
  }
  ctx.putImageData(imgCol, 0, 0);
  htx.putImageData(imgHgt, 0, 0);
  rtx.putImageData(imgRgh, 0, 0);

  return {
    map: wrapTexture(cCol, 2, 2, true),
    normalMap: heightCanvasToNormalMap(cHgt, 1.2, 2, 2),
    roughnessMap: wrapTexture(cRgh, 2, 2, false),
  };
}

/** Lush Fairytale Meadow Grass (1024x1024 desktop / 512x512 mobile). */
export function createGrassPbrPack(
  isMobile = false
): Pick<PbrTextureSet, 'map' | 'normalMap' | 'roughnessMap'> {
  const scale = isMobile ? 0.5 : 1;
  const size = Math.round(1024 * scale);
  const [cCol, ctx] = makeCanvas(size, size);
  const [cHgt, htx] = makeCanvas(size, size);
  const [cRgh, rtx] = makeCanvas(size, size);
  const rand = mulberry32(9901);

  ctx.fillStyle = '#5f9249';
  ctx.fillRect(0, 0, size, size);
  htx.fillStyle = '#787878';
  htx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#dedede';
  rtx.fillRect(0, 0, size, size);

  // Soft painterly Genshin-style meadow strokes (organic layered brush ellipses instead of noisy dots)
  const count = isMobile ? 3200 : 7600;
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = (4 + rand() * 14) * scale;
    const ry = (2.2 + rand() * 6.5) * scale;
    const ang = (rand() - 0.5) * 0.8;
    const pick = i % 4;
    ctx.fillStyle =
      pick === 0
        ? 'rgba(138, 194, 88, 0.22)'
        : pick === 1
          ? 'rgba(72, 128, 58, 0.18)'
          : pick === 2
            ? 'rgba(174, 212, 108, 0.16)'
            : 'rgba(104, 166, 86, 0.20)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
    ctx.fill();

    const hv = pick === 2 ? 162 : pick === 0 ? 138 : 102;
    htx.fillStyle = `rgba(${hv},${hv},${hv},0.26)`;
    htx.beginPath();
    htx.ellipse(x, y, rx * 0.72, ry * 0.72, ang, 0, Math.PI * 2);
    htx.fill();
  }

  return {
    map: wrapTexture(cCol, 14, 14, true),
    normalMap: heightCanvasToNormalMap(cHgt, 1.35, 14, 14),
    roughnessMap: wrapTexture(cRgh, 14, 14, false),
  };
}

/**
 * Neutral warm-ivory painterly terrain micro-detail map.
 * Lets per-vertex biome colors render pure alpine snow, golden beach sand,
 * sakura moss, lavender fields, and lush emerald grass without green tint bleed!
 */
export function createTerrainDetailMap(isMobile = false): THREE.CanvasTexture {
  const scale = isMobile ? 0.5 : 1;
  const size = Math.round(512 * scale);
  const [cCol, ctx] = makeCanvas(size, size);
  const rand = mulberry32(4419);

  ctx.fillStyle = '#eaede6';
  ctx.fillRect(0, 0, size, size);

  const count = isMobile ? 1600 : 3400;
  for (let i = 0; i < count; i++) {
    const x = rand() * size;
    const y = rand() * size;
    const rx = (3.5 + rand() * 11) * scale;
    const ry = (2.0 + rand() * 5.2) * scale;
    const ang = (rand() - 0.5) * 0.9;
    const pick = i % 3;
    ctx.fillStyle =
      pick === 0
        ? 'rgba(255, 255, 250, 0.22)'
        : pick === 1
          ? 'rgba(202, 208, 198, 0.18)'
          : 'rgba(240, 238, 228, 0.20)';
    ctx.beginPath();
    ctx.ellipse(x, y, rx, ry, ang, 0, Math.PI * 2);
    ctx.fill();
  }

  return wrapTexture(cCol, 14, 14, true);
}

export function createRoyalRugTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 256);
  ctx.fillStyle = '#c45276';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#f2c86b';
  ctx.lineWidth = 10;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(128, 128, 92, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#f5d27a';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.arc(128 + Math.cos(a) * 62, 128 + Math.sin(a) * 62, 9, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#fae5b8';
  ctx.beginPath();
  ctx.arc(128, 128, 30, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createWindowGlassTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(256, 512);
  const g = ctx.createLinearGradient(0, 0, 0, 512);
  g.addColorStop(0, '#fff4c4');
  g.addColorStop(0.55, '#ffc86b');
  g.addColorStop(1, '#e88b3c');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 512);

  // Subtle gothic tracery & candlelit diamond panes
  ctx.strokeStyle = '#5c412c';
  ctx.lineWidth = 10;
  ctx.strokeRect(6, 6, 244, 500);
  ctx.lineWidth = 5;
  for (let y = 74; y < 512; y += 74) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y);
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(128, 0);
  ctx.lineTo(128, 512);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createPetalSpriteTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(64, 64);
  ctx.translate(32, 32);
  ctx.rotate(0.4);
  const grad = ctx.createRadialGradient(-4, -4, 2, 0, 0, 26);
  grad.addColorStop(0, 'rgba(255, 242, 246, 1)');
  grad.addColorStop(0.65, 'rgba(255, 194, 214, 0.95)');
  grad.addColorStop(1, 'rgba(245, 152, 186, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, 24, 15, 0, 0, Math.PI * 2);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Paneled Palace Wainscoting Wall (Baked vertical AO gradient + Trim Moldings + Normal). */
export function createWainscotingWallPack(
  baseHex: string,
  trimHex: string,
  isMobile = false
): Pick<PbrTextureSet, 'map' | 'normalMap'> {
  const size = isMobile ? 256 : 512;
  const s = size / 512;
  const [cCol, ctx] = makeCanvas(size, size);
  const [cHgt, htx] = makeCanvas(size, size);

  // Baked vertical ambient occlusion shading from ceiling cornices to floor dado
  const wallGrad = ctx.createLinearGradient(0, 0, 0, size);
  wallGrad.addColorStop(0, '#ffffff');
  wallGrad.addColorStop(0.68, baseHex);
  wallGrad.addColorStop(1, '#d8c8be');
  ctx.fillStyle = wallGrad;
  ctx.fillRect(0, 0, size, size);

  htx.fillStyle = '#828282';
  htx.fillRect(0, 0, size, size);

  // Crown & dado rails
  ctx.fillStyle = trimHex;
  ctx.fillRect(0, Math.round(16 * s), size, Math.round(14 * s));
  ctx.fillRect(0, Math.round(330 * s), size, Math.round(16 * s));
  htx.fillStyle = '#dadada';
  htx.fillRect(0, Math.round(16 * s), size, Math.round(14 * s));
  htx.fillRect(0, Math.round(330 * s), size, Math.round(16 * s));

  // Twin recessed French molding panels
  const drawPanel = (px: number, py: number, pw: number, ph: number) => {
    ctx.strokeStyle = trimHex;
    ctx.lineWidth = Math.max(2, 6 * s);
    ctx.strokeRect(px, py, pw, ph);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = Math.max(1, 3 * s);
    ctx.strokeRect(px + 8 * s, py + 8 * s, pw - 16 * s, ph - 16 * s);

    htx.strokeStyle = '#cfcfcf';
    htx.lineWidth = Math.max(2, 7 * s);
    htx.strokeRect(px, py, pw, ph);
    htx.fillStyle = '#747474';
    htx.fillRect(px + 10 * s, py + 10 * s, pw - 20 * s, ph - 20 * s);
  };

  drawPanel(28 * s, 56 * s, 206 * s, 248 * s);
  drawPanel(278 * s, 56 * s, 206 * s, 248 * s);
  drawPanel(28 * s, 366 * s, 206 * s, 114 * s);
  drawPanel(278 * s, 366 * s, 206 * s, 114 * s);

  return {
    map: wrapTexture(cCol, 2, 1, true),
    normalMap: heightCanvasToNormalMap(cHgt, 2.2, 2, 1),
  };
}

/** 256x256 Silk Damask / Velvet Brocade Normal & Roughness for gowns & carpets. */
export function createFabricBrocadePack(): Pick<PbrTextureSet, 'normalMap' | 'roughnessMap'> {
  const size = 256;
  const [cHgt, htx] = makeCanvas(size, size);
  const [cRgh, rtx] = makeCanvas(size, size);

  htx.fillStyle = '#808080';
  htx.fillRect(0, 0, size, size);
  rtx.fillStyle = '#d4d4d4';
  rtx.fillRect(0, 0, size, size);

  // Crisp subtle warp/weft linen + rose filigree motif
  for (let y = 0; y < size; y += 8) {
    htx.fillStyle = y % 16 === 0 ? 'rgba(220,220,220,0.22)' : 'rgba(60,60,60,0.18)';
    htx.fillRect(0, y, size, 2);
  }
  for (let x = 0; x < size; x += 8) {
    htx.fillStyle = x % 16 === 0 ? 'rgba(220,220,220,0.2)' : 'rgba(60,60,60,0.16)';
    htx.fillRect(x, 0, 2, size);
  }
  for (let y = 32; y < size; y += 64) {
    for (let x = 32; x < size; x += 64) {
      htx.strokeStyle = 'rgba(215,215,215,0.45)';
      htx.lineWidth = 3;
      htx.beginPath();
      htx.ellipse(x, y, 16, 22, 0, 0, Math.PI * 2);
      htx.stroke();
      rtx.strokeStyle = 'rgba(130,130,130,0.55)';
      rtx.lineWidth = 3;
      rtx.beginPath();
      rtx.ellipse(x, y, 16, 22, 0, 0, Math.PI * 2);
      rtx.stroke();
    }
  }

  return {
    normalMap: heightCanvasToNormalMap(cHgt, 1.5, 4, 4),
    roughnessMap: wrapTexture(cRgh, 4, 4, false),
  };
}

/** Smooth Baked Ground Contact Shadow Disc (128x128). */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  grad.addColorStop(0, 'rgba(18, 10, 28, 0.44)');
  grad.addColorStop(0.55, 'rgba(18, 10, 28, 0.2)');
  grad.addColorStop(1, 'rgba(18, 10, 28, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/** Soft Luminous Fairytale Halo Sprite Texture (128x128). */
export function createWarmGlowHaloTexture(hexRgb = '255, 222, 152'): THREE.CanvasTexture {
  const [c, ctx] = makeCanvas(128, 128);
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, `rgba(255, 250, 240, 0.92)`);
  grad.addColorStop(0.32, `rgba(${hexRgb}, 0.55)`);
  grad.addColorStop(0.7, `rgba(${hexRgb}, 0.16)`);
  grad.addColorStop(1, `rgba(${hexRgb}, 0)`);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Safely injects gentle vertex wind sway into MeshStandardMaterial / MeshPhysicalMaterial.
 * Supports both regular Mesh and InstancedMesh with stable shader cache keys.
 */
export function applyWindSway<T extends THREE.MeshStandardMaterial>(
  material: T,
  windUniform: { value: number },
  amp = 0.14,
  speed = 1.65
): T {
  const key = `wind_sway_${amp.toFixed(3)}_${speed.toFixed(2)}`;
  material.customProgramCacheKey = () => key;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uWindTime = windUniform;
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>',
      `#include <common>
      uniform float uWindTime;`
    );
    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
      vec3 windOrigin = vec3(modelMatrix[3][0], modelMatrix[3][1], modelMatrix[3][2]);
      #ifdef USE_INSTANCING
        windOrigin += vec3(instanceMatrix[3][0], instanceMatrix[3][1], instanceMatrix[3][2]);
      #endif
      float windHeight = max(0.0, transformed.y);
      float windPhase = uWindTime * ${speed.toFixed(3)} + windOrigin.x * 0.27 + windOrigin.z * 0.31;
      transformed.x += sin(windPhase) * windHeight * ${amp.toFixed(4)};
      transformed.z += cos(windPhase * 0.83) * windHeight * ${(amp * 0.72).toFixed(4)};`
    );
  };
  return material;
}
