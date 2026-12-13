import * as THREE from 'three';
import type { BlushStyleId, ExpressionType, FaceRole } from '../types';
import { addMesh } from '../scene/GeometryFactories';

export interface FaceMakeupConfig {
  eyeColor: string;
  lipColor: string;
  blushStyle: BlushStyleId;
  eyeshadowColor: string;
}

export interface ExpressiveHeadHandle {
  headGroup: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  eyelidMat: THREE.MeshStandardMaterial;
  faceTexture: THREE.CanvasTexture;
  setExpression: (expr: ExpressionType) => void;
  getExpression: () => ExpressionType;
  setMakeup: (partial: Partial<FaceMakeupConfig>) => void;
  getMakeup: () => FaceMakeupConfig;
}

export function getDefaultMakeupForRole(role: FaceRole): FaceMakeupConfig {
  switch (role) {
    case 'queen':
      return { eyeColor: '#683858', lipColor: '#c93855', blushStyle: 'rosy', eyeshadowColor: 'rgba(186,118,126,0.32)' };
    case 'shangze':
      return { eyeColor: '#5c3c28', lipColor: '#b8685c', blushStyle: 'soft', eyeshadowColor: 'transparent' };
    case 'dandan':
      return { eyeColor: '#855034', lipColor: '#eb6c88', blushStyle: 'hearts', eyeshadowColor: 'rgba(235,158,178,0.28)' };
    case 'wenxing':
      return { eyeColor: '#394263', lipColor: '#b56a5e', blushStyle: 'soft', eyeshadowColor: 'transparent' };
    case 'shanshan':
      return { eyeColor: '#6854b8', lipColor: '#df5f96', blushStyle: 'star_gem', eyeshadowColor: 'rgba(176,142,224,0.32)' };
    case 'jin':
      return { eyeColor: '#8a6224', lipColor: '#c27664', blushStyle: 'soft', eyeshadowColor: 'transparent' };
    case 'shopkeeper':
      return { eyeColor: '#a64d7e', lipColor: '#f05a84', blushStyle: 'hearts', eyeshadowColor: 'rgba(244,148,194,0.3)' };
    case 'doctor':
      return { eyeColor: '#2d6870', lipColor: '#bf7870', blushStyle: 'soft', eyeshadowColor: 'transparent' };
    case 'teacher':
      return { eyeColor: '#7a5230', lipColor: '#e06c7a', blushStyle: 'rosy', eyeshadowColor: 'rgba(246,196,120,0.25)' };
    case 'kid':
      return { eyeColor: '#3c3028', lipColor: '#eb7a8c', blushStyle: 'rosy', eyeshadowColor: 'transparent' };
    case 'baker':
      return { eyeColor: '#544032', lipColor: '#bd7264', blushStyle: 'soft', eyeshadowColor: 'transparent' };
    case 'mayor':
      return { eyeColor: '#484a52', lipColor: '#ad6c62', blushStyle: 'none', eyeshadowColor: 'transparent' };
    case 'gardener':
      return { eyeColor: '#574e44', lipColor: '#c97b6d', blushStyle: 'soft', eyeshadowColor: 'transparent' };
    case 'messenger':
    default:
      return { eyeColor: '#855034', lipColor: '#eb6c88', blushStyle: 'rosy', eyeshadowColor: 'rgba(235,158,178,0.25)' };
  }
}

function isMaleFaceRole(role: FaceRole): boolean {
  return (
    role === 'wenxing' ||
    role === 'shangze' ||
    role === 'jin' ||
    role === 'gardener' ||
    role === 'doctor' ||
    role === 'baker' ||
    role === 'mayor'
  );
}

function drawFaceCanvas(
  ctx: CanvasRenderingContext2D,
  role: FaceRole,
  makeup: FaceMakeupConfig,
  expr: ExpressionType
): void {
  const s = 0.5; // 512x512 canvas using scaled coordinates from 1024 design space
  ctx.save();
  ctx.clearRect(0, 0, 512, 512);
  ctx.scale(s, s);

  const isMale = isMaleFaceRole(role);
  const isFeminine = !isMale;

  // Skin base
  const skinGrad = ctx.createRadialGradient(512, 480, 60, 512, 512, 520);
  if (role === 'gardener' || role === 'mayor') {
    skinGrad.addColorStop(0, '#f5d2b8');
    skinGrad.addColorStop(0.72, '#e6b89a');
    skinGrad.addColorStop(1, '#d39f82');
  } else if (isMale) {
    skinGrad.addColorStop(0, '#fbe2ce');
    skinGrad.addColorStop(0.7, '#f3cbb1');
    skinGrad.addColorStop(1, '#e8ba9f');
  } else {
    skinGrad.addColorStop(0, '#fff2e8');
    skinGrad.addColorStop(0.7, '#f9d7c2');
    skinGrad.addColorStop(1, '#e8ba9f');
  }
  ctx.fillStyle = skinGrad;
  ctx.fillRect(0, 0, 1024, 1024);

  // Blush
  const blushAlpha = expr === 'shy' ? 0.54 : makeup.blushStyle === 'rosy' || makeup.blushStyle === 'hearts' ? 0.42 : makeup.blushStyle === 'none' ? 0 : 0.24;
  if (blushAlpha > 0) {
    for (const cx of [364, 660]) {
      const bg = ctx.createRadialGradient(cx, 572, 8, cx, 572, 78);
      bg.addColorStop(0, `rgba(244, 118, 152, ${blushAlpha})`);
      bg.addColorStop(1, 'rgba(245, 132, 158, 0)');
      ctx.fillStyle = bg;
      ctx.beginPath();
      ctx.arc(cx, 572, 78, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Manga shy blush hatch strokes
  if (expr === 'shy') {
    ctx.strokeStyle = 'rgba(235, 92, 130, 0.72)';
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    for (const cx of [356, 652]) {
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(cx + i * 18 - 8, 560);
        ctx.lineTo(cx + i * 18 + 8, 594);
        ctx.stroke();
      }
    }
  }

  // Cheek stickers (hearts / star_gem)
  if (makeup.blushStyle === 'hearts') {
    ctx.fillStyle = '#ff5a8a';
    for (const hx of [340, 684]) {
      ctx.beginPath();
      ctx.arc(hx - 7, 566, 8, 0, Math.PI * 2);
      ctx.arc(hx + 7, 566, 8, 0, Math.PI * 2);
      ctx.moveTo(hx - 14, 570);
      ctx.lineTo(hx, 590);
      ctx.lineTo(hx + 14, 570);
      ctx.fill();
    }
  } else if (makeup.blushStyle === 'star_gem') {
    ctx.fillStyle = '#d8b4ff';
    ctx.beginPath();
    ctx.moveTo(512, 368);
    ctx.lineTo(526, 392);
    ctx.lineTo(512, 416);
    ctx.lineTo(498, 392);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ffe8ff';
    ctx.beginPath();
    ctx.arc(512, 392, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  // Eyeshadow
  if (isFeminine && makeup.eyeshadowColor && makeup.eyeshadowColor !== 'transparent') {
    ctx.fillStyle = makeup.eyeshadowColor;
    for (const ex of [412, 612]) {
      ctx.beginPath();
      ctx.ellipse(ex, 464, 56, 30, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  const eyeY = 488;
  const eyeRX = isMale ? 42 : 48;
  const eyeRY = role === 'gardener' || role === 'mayor' ? 24 : isMale ? 29 : role === 'queen' ? 36 : 42;

  [412, 612].forEach((ex, idx) => {
    const dir = idx === 0 ? -1 : 1;

    // Expression override: happy smiling crescent eyes or proud wink on right eye
    if (expr === 'happy' || (expr === 'proud' && idx === 1)) {
      ctx.strokeStyle = '#1f1419';
      ctx.lineWidth = 14;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 12, 40, Math.PI * 1.12, Math.PI * 1.88);
      ctx.stroke();
    } else {
      // Sclera
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeRX, expr === 'surprised' ? eyeRY * 1.15 : eyeRY, 0, 0, Math.PI * 2);
      ctx.fill();

      // Iris gradient
      const irisR = role === 'gardener' || role === 'mayor' ? 20 : isMale ? 24 : role === 'queen' ? 29 : 33;
      const ig = ctx.createRadialGradient(ex, eyeY + 4, 4, ex, eyeY, irisR);
      ig.addColorStop(0, '#18141f');
      ig.addColorStop(0.55, makeup.eyeColor);
      ig.addColorStop(1, '#120e18');
      ctx.fillStyle = ig;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 2, irisR, 0, Math.PI * 2);
      ctx.fill();

      // Pupil
      ctx.fillStyle = '#0f0c12';
      ctx.beginPath();
      ctx.arc(ex, eyeY + 2, irisR * 0.44, 0, Math.PI * 2);
      ctx.fill();

      // Catchlights / Love Sparkle
      if (expr === 'love') {
        ctx.fillStyle = '#ff7eb6';
        ctx.beginPath();
        ctx.arc(ex - 7, eyeY - 8, 9, 0, Math.PI * 2);
        ctx.arc(ex + 7, eyeY - 8, 9, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + 10, eyeY + 11, 6, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex - 10, eyeY - 10, isMale ? 7 : 10, 0, Math.PI * 2);
        ctx.fill();
        ctx.beginPath();
        ctx.arc(ex + 10, eyeY + 10, 4.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // Eyelashes
      ctx.strokeStyle = '#1f1419';
      ctx.lineWidth = isMale ? 9 : 12;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.ellipse(ex, eyeY, eyeRX + 2, eyeRY, 0, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }

    // Eyebrows
    ctx.strokeStyle =
      role === 'gardener' || role === 'mayor'
        ? '#e8e2d8'
        : role === 'jin'
          ? '#8c6528'
          : role === 'dandan' || role === 'messenger'
            ? '#5c3824'
            : '#261c20';
    ctx.lineWidth = isMale ? 13 : 8.5;
    const browLift = expr === 'surprised' ? -14 : expr === 'happy' || expr === 'love' ? -6 : 0;
    ctx.beginPath();
    ctx.moveTo(ex - dir * 44, eyeY - 54 + browLift);
    ctx.quadraticCurveTo(ex, eyeY - (isMale ? 66 : 72) + browLift, ex + dir * 48, eyeY - 50 + browLift);
    ctx.stroke();
  });

  // Nose shadow
  ctx.strokeStyle = 'rgba(182, 126, 102, 0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(512, 532);
  ctx.quadraticCurveTo(504, 572, 516, 580);
  ctx.stroke();

  // Warm white mustache for Gardener & Mayor
  if (role === 'gardener' || role === 'mayor') {
    ctx.fillStyle = '#f2ede4';
    ctx.beginPath();
    ctx.ellipse(478, 622, 42, 16, -0.18, 0, Math.PI * 2);
    ctx.ellipse(546, 622, 42, 16, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Mouth / Lips driven by expression & DIY lipColor
  ctx.fillStyle = makeup.lipColor;
  ctx.strokeStyle = makeup.lipColor;
  if (expr === 'surprised') {
    ctx.beginPath();
    ctx.ellipse(512, 646, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (expr === 'happy' || expr === 'love') {
    ctx.beginPath();
    ctx.moveTo(462, 628);
    ctx.quadraticCurveTo(512, 686, 562, 628);
    ctx.quadraticCurveTo(512, 648, 462, 628);
    ctx.fill();
  } else if (isMale) {
    ctx.lineWidth = 8.4;
    ctx.beginPath();
    ctx.moveTo(468, 640);
    ctx.quadraticCurveTo(512, 666, 556, 636);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.moveTo(468, 636);
    ctx.quadraticCurveTo(512, 618, 556, 636);
    ctx.quadraticCurveTo(512, 676, 468, 636);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 244, 0.58)';
    ctx.beginPath();
    ctx.ellipse(512, 650, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

export function createSculptedHeadGeometry(radius: number, isMale: boolean): THREE.SphereGeometry {
  const geo = new THREE.SphereGeometry(radius, 32, 24);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i);
    let y = pos.getY(i);
    let z = pos.getZ(i);
    const nx = x / radius;
    const ny = y / radius;
    const nz = z / radius;
    if (ny < -0.1) {
      const chinT = Math.min(1, (-ny - 0.1) / 0.9);
      const jawFactor = isMale ? 1 - chinT * 0.18 : 1 - chinT * 0.28;
      z *= jawFactor;
      if (nx > 0) x *= 1 - chinT * 0.1;
      y -= chinT * radius * (isMale ? 0.08 : 0.11);
    }
    if (nx > 0.25) {
      const cheek = Math.exp(
        -Math.pow((Math.abs(nz) - 0.45) / 0.26, 2) - Math.pow((ny + 0.08) / 0.28, 2)
      );
      x += cheek * radius * 0.065;
      const eyeSoc = Math.exp(
        -Math.pow((Math.abs(nz) - 0.34) / 0.16, 2) - Math.pow((ny - 0.06) / 0.15, 2)
      );
      x -= eyeSoc * radius * 0.045;
      const nose = Math.exp(-Math.pow(nz / 0.11, 2) - Math.pow((ny + 0.04) / 0.18, 2));
      x += nose * radius * (isMale ? 0.14 : 0.105);
      const lips = Math.exp(-Math.pow(nz / 0.18, 2) - Math.pow((ny + 0.29) / 0.08, 2));
      x += lips * radius * 0.055;
      const chin = Math.exp(-Math.pow(nz / 0.18, 2) - Math.pow((ny + 0.56) / 0.16, 2));
      x += chin * radius * 0.06;
    }
    pos.setXYZ(i, x, y, z);
  }
  geo.computeVertexNormals();
  return geo;
}

export function buildExpressiveHead(
  role: FaceRole,
  headGeo: THREE.SphereGeometry,
  radius = 0.28
): ExpressiveHeadHandle {
  const headGroup = new THREE.Group();
  const faceSize = typeof window !== 'undefined' && window.innerWidth < 768 ? 384 : 512;
  const ctxScale = faceSize / 512;
  const c = document.createElement('canvas');
  c.width = faceSize;
  c.height = faceSize;
  const ctx = c.getContext('2d')!;
  let makeup = getDefaultMakeupForRole(role);
  let currentExpr: ExpressionType = 'neutral';

  ctx.setTransform(ctxScale, 0, 0, ctxScale, 0, 0);
  drawFaceCanvas(ctx, role, makeup, currentExpr);
  const faceTexture = new THREE.CanvasTexture(c);
  faceTexture.colorSpace = THREE.SRGBColorSpace;

  const isMaleFace = isMaleFaceRole(role);
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: isMaleFace ? 0.5 : 0.44,
    metalness: 0.04,
  });

  addMesh(headGroup, headGeo, faceMat, 0, 0, 0, 0, -Math.PI / 2, 0);

  const eyelidMat = new THREE.MeshStandardMaterial({
    color:
      role === 'gardener' || role === 'mayor'
        ? 0xe6b89a
        : isMaleFace
          ? 0xf3cbb1
          : 0xf9d7c2,
    roughness: 0.52,
    metalness: 0.02,
  });
  const lidGeo = new THREE.SphereGeometry(radius * 0.19, 10, 8);
  const makeLid = (side: -1 | 1): THREE.Mesh => {
    const m = new THREE.Mesh(lidGeo, eyelidMat);
    m.position.set(side * radius * 0.34, radius * 0.065, radius * 0.94);
    m.rotation.y = side * 0.34;
    m.scale.set(1.28, 0.1, 0.32);
    m.visible = false;
    headGroup.add(m);
    return m;
  };

  const redraw = () => {
    ctx.setTransform(ctxScale, 0, 0, ctxScale, 0, 0);
    drawFaceCanvas(ctx, role, makeup, currentExpr);
    faceTexture.needsUpdate = true;
  };

  return {
    headGroup,
    leftEyelid: makeLid(-1),
    rightEyelid: makeLid(1),
    eyelidMat,
    faceTexture,
    setExpression(expr: ExpressionType) {
      if (currentExpr === expr) return;
      currentExpr = expr;
      redraw();
    },
    getExpression: () => currentExpr,
    setMakeup(partial: Partial<FaceMakeupConfig>) {
      makeup = { ...makeup, ...partial };
      redraw();
    },
    getMakeup: () => ({ ...makeup }),
  };
}

export function createContactShadowDisc(
  material: THREE.Material,
  radius = 0.56
): THREE.Mesh {
  const geo = new THREE.CircleGeometry(radius, 18);
  geo.rotateX(-Math.PI / 2);
  const disc = new THREE.Mesh(geo, material);
  disc.position.y = 0.03;
  disc.renderOrder = 1;
  disc.userData.__isEffect = true;
  disc.castShadow = false;
  disc.receiveShadow = false;
  return disc;
}

export function createNameplateSprite(text: string, bgHex?: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 340;
  c.height = 84;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex || 'rgba(24, 16, 36, 0.82)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(10, 12, 320, 60, 30);
  else ctx.rect(10, 12, 320, 60);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff8ee';
  ctx.font = 'bold 28px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 170, 43);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: true });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(2.15, 0.54, 1);
  return sp;
}

export interface EmoteIconHandle {
  sprite: THREE.Sprite;
  show: (icon: string, durationSec?: number) => void;
  update: (dt: number, elapsed: number) => void;
}

export function createEmoteIconSprite(baseY: number): EmoteIconHandle {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, opacity: 0, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(0.95, 0.95, 1);
  sprite.position.set(0.82, baseY, 0.15);
  sprite.visible = false;

  let remaining = 0;

  return {
    sprite,
    show(icon: string, durationSec = 2.8) {
      ctx.clearRect(0, 0, 128, 128);
      ctx.fillStyle = 'rgba(255, 250, 252, 0.92)';
      ctx.beginPath();
      ctx.arc(64, 64, 50, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 158, 194, 0.9)';
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.font = '56px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(icon, 64, 68);
      tex.needsUpdate = true;
      remaining = durationSec;
      sprite.visible = true;
      mat.opacity = 1;
    },
    update(dt: number, elapsed: number) {
      if (remaining <= 0) return;
      remaining -= dt;
      sprite.position.y = baseY + Math.sin(elapsed * 5.0) * 0.12;
      if (remaining <= 0) {
        remaining = 0;
        sprite.visible = false;
        mat.opacity = 0;
      } else if (remaining < 0.4) {
        mat.opacity = Math.max(0, remaining / 0.4);
      }
    },
  };
}

export interface SpeechBubbleHandle {
  sprite: THREE.Sprite;
  show: (text: string, borderHex?: string, durationSec?: number) => void;
  hide: () => void;
  update: (dt: number) => void;
}

export function createSpeechBubbleSprite(): SpeechBubbleHandle {
  const c = document.createElement('canvas');
  c.width = 560;
  c.height = 180;
  const ctx = c.getContext('2d')!;
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({
    map: tex,
    transparent: true,
    opacity: 0,
    depthTest: false,
  });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(4.9, 1.58, 1);
  sprite.visible = false;

  let remaining = 0;

  const drawTextBubble = (raw: string, borderHex: string) => {
    ctx.clearRect(0, 0, c.width, c.height);

    ctx.fillStyle = 'rgba(26, 17, 40, 0.88)';
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(14, 10, 532, 134, 28);
    else ctx.rect(14, 10, 532, 134);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(262, 144);
    ctx.lineTo(280, 172);
    ctx.lineTo(298, 144);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = borderHex;
    ctx.lineWidth = 4;
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(14, 10, 532, 134, 28);
    else ctx.rect(14, 10, 532, 134);
    ctx.stroke();

    ctx.fillStyle = '#fff9f2';
    ctx.font = '600 26px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const maxWidth = 492;
    const lines: string[] = [];
    let current = '';
    for (const ch of raw) {
      const test = current + ch;
      if (ctx.measureText(test).width > maxWidth && current.length > 0) {
        lines.push(current);
        current = ch;
        if (lines.length >= 2) break;
      } else {
        current = test;
      }
    }
    if (lines.length < 2 && current.length > 0) lines.push(current);
    if (lines.length === 2 && raw.length > lines[0].length + lines[1].length) {
      lines[1] = `${lines[1].slice(0, Math.max(1, lines[1].length - 1))}…`;
    }

    if (lines.length === 1) {
      ctx.fillText(lines[0], 280, 77);
    } else {
      ctx.fillText(lines[0], 280, 56);
      ctx.fillText(lines[1], 280, 100);
    }
    tex.needsUpdate = true;
  };

  return {
    sprite,
    show(text: string, borderHex = 'rgba(255, 198, 224, 0.92)', durationSec = 4.2) {
      drawTextBubble(text, borderHex);
      remaining = durationSec;
      sprite.visible = true;
      mat.opacity = 1;
    },
    hide() {
      remaining = 0;
      sprite.visible = false;
      mat.opacity = 0;
    },
    update(dt: number) {
      if (remaining <= 0) return;
      remaining -= dt;
      if (remaining <= 0) {
        remaining = 0;
        sprite.visible = false;
        mat.opacity = 0;
      } else if (remaining < 0.45) {
        mat.opacity = Math.max(0, remaining / 0.45);
      } else {
        mat.opacity = 1;
      }
    },
  };
}
