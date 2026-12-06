import * as THREE from 'three';
import type { FaceRole } from '../types';
import { addMesh } from '../scene/GeometryFactories';

export interface ExpressiveHeadHandle {
  headGroup: THREE.Group;
  leftEyelid: THREE.Mesh;
  rightEyelid: THREE.Mesh;
  eyelidMat: THREE.MeshStandardMaterial;
  faceTexture: THREE.CanvasTexture;
}

/**
 * 1024x1024 Hand-Painted Storybook 3D CGI Face Texture
 * (Queen wxy / Princess Dandan / Prince Pan Wenxing / Gardener / Messenger).
 */
export function createExquisiteFaceTexture(role: FaceRole): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 1024;
  const ctx = c.getContext('2d')!;

  const isMale = role === 'wenxing' || role === 'shangze' || role === 'jin' || role === 'gardener';
  const isFeminine = !isMale;

  // Porcelain warm skin base
  const skinGrad = ctx.createRadialGradient(512, 480, 60, 512, 512, 520);
  if (role === 'gardener') {
    skinGrad.addColorStop(0, '#f5d2b8');
    skinGrad.addColorStop(0.72, '#e6b89a');
    skinGrad.addColorStop(1, '#d39f82');
  } else if (role === 'wenxing' || role === 'shangze' || role === 'jin') {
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

  // Soft rosy cheek blush
  const blushColor = isMale
    ? role === 'gardener'
      ? 'rgba(225, 125, 110, 0.22)'
      : 'rgba(225, 130, 120, 0.16)'
    : role === 'queen'
      ? 'rgba(232, 122, 142, 0.30)'
      : role === 'shanshan'
        ? 'rgba(228, 126, 178, 0.34)'
        : 'rgba(245, 132, 158, 0.38)';
  for (const cx of [364, 660]) {
    const bg = ctx.createRadialGradient(cx, 572, 8, cx, 572, 74);
    bg.addColorStop(0, blushColor);
    bg.addColorStop(1, 'rgba(245,132,158,0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(cx, 572, 74, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle eyeshadow for Queen, Princess & Messenger
  if (isFeminine) {
    ctx.fillStyle =
      role === 'queen'
        ? 'rgba(186, 118, 126, 0.28)'
        : role === 'shanshan'
          ? 'rgba(176, 142, 224, 0.28)'
          : 'rgba(235, 158, 178, 0.25)';
    for (const ex of [412, 612]) {
      ctx.beginPath();
      ctx.ellipse(ex, 464, 56, 30, 0, Math.PI, Math.PI * 2);
      ctx.fill();
    }
  }

  // Expressive Luminous Eyes (placed cleanly around front hemisphere UV u ~ 0.5)
  const eyeY = 488;
  const eyeRX = isMale ? 42 : 48;
  const eyeRY =
    role === 'gardener' ? 24 : isMale ? 29 : role === 'queen' ? 36 : 42;

  [412, 612].forEach((ex, idx) => {
    // Sclera
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, eyeRX, eyeRY, 0, 0, Math.PI * 2);
    ctx.fill();

    // Iris gradient
    const irisR =
      role === 'gardener' ? 20 : isMale ? 24 : role === 'queen' ? 29 : 33;
    const ig = ctx.createRadialGradient(ex, eyeY + 4, 4, ex, eyeY, irisR);
    if (role === 'queen') {
      ig.addColorStop(0, '#2b1b2e');
      ig.addColorStop(0.55, '#683858');
      ig.addColorStop(1, '#261420');
    } else if (role === 'shanshan') {
      ig.addColorStop(0, '#1e1940');
      ig.addColorStop(0.55, '#6854b8');
      ig.addColorStop(1, '#221a48');
    } else if (role === 'dandan' || role === 'messenger') {
      ig.addColorStop(0, '#3a2216');
      ig.addColorStop(0.55, '#855034');
      ig.addColorStop(1, '#2d180e');
    } else if (role === 'gardener') {
      ig.addColorStop(0, '#2c2924');
      ig.addColorStop(0.6, '#574e44');
      ig.addColorStop(1, '#211e1a');
    } else if (role === 'jin') {
      ig.addColorStop(0, '#30220f');
      ig.addColorStop(0.58, '#8a6224');
      ig.addColorStop(1, '#241a0b');
    } else if (role === 'shangze') {
      ig.addColorStop(0, '#1e1714');
      ig.addColorStop(0.6, '#5c3c28');
      ig.addColorStop(1, '#1a1412');
    } else {
      ig.addColorStop(0, '#1a1c28');
      ig.addColorStop(0.6, '#394263');
      ig.addColorStop(1, '#141620');
    }
    ctx.fillStyle = ig;
    ctx.beginPath();
    ctx.arc(ex, eyeY + 2, irisR, 0, Math.PI * 2);
    ctx.fill();

    // Pupil
    ctx.fillStyle = '#0f0c12';
    ctx.beginPath();
    ctx.arc(ex, eyeY + 2, irisR * 0.44, 0, Math.PI * 2);
    ctx.fill();

    // Sparkling dual CG catchlights
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(ex - 10, eyeY - 10, isMale ? 7 : 10, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(ex + 10, eyeY + 10, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // Upper eyelashes & eyeliner
    ctx.strokeStyle = '#1f1419';
    ctx.lineWidth = isMale ? 9 : 12;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(ex, eyeY, eyeRX + 2, eyeRY, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();

    // Delicate eyebrows
    ctx.strokeStyle =
      role === 'gardener'
        ? '#e8e2d8'
        : role === 'jin'
          ? '#8c6528'
          : role === 'dandan' || role === 'messenger'
            ? '#5c3824'
            : '#261c20';
    ctx.lineWidth = isMale ? 13 : 8.5;
    ctx.beginPath();
    const dir = idx === 0 ? -1 : 1;
    ctx.moveTo(ex - dir * 44, eyeY - 54);
    ctx.quadraticCurveTo(ex, eyeY - (isMale ? 66 : 72), ex + dir * 48, eyeY - 50);
    ctx.stroke();
  });

  // Delicate nose shadow
  ctx.strokeStyle = 'rgba(182, 126, 102, 0.45)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(512, 532);
  ctx.quadraticCurveTo(504, 572, 516, 580);
  ctx.stroke();

  // Warm white mustache for Gardener Grandpa
  if (role === 'gardener') {
    ctx.fillStyle = '#f2ede4';
    ctx.beginPath();
    ctx.ellipse(478, 622, 42, 16, -0.18, 0, Math.PI * 2);
    ctx.ellipse(546, 622, 42, 16, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  // Sweet / Noble Smile Lips
  ctx.fillStyle =
    role === 'queen'
      ? '#c93855'
      : role === 'shanshan'
        ? '#df5f96'
        : role === 'dandan' || role === 'messenger'
          ? '#eb6c88'
          : '#c97b6d';
  ctx.beginPath();
  if (isMale) {
    ctx.strokeStyle = '#a85d52';
    ctx.lineWidth = 8.4;
    ctx.moveTo(468, 640);
    ctx.quadraticCurveTo(512, 666, 556, 636);
    ctx.stroke();
  } else {
    ctx.moveTo(468, 636);
    ctx.quadraticCurveTo(512, 618, 556, 636);
    ctx.quadraticCurveTo(512, 676, 468, 636);
    ctx.fill();
    ctx.fillStyle = 'rgba(255, 240, 244, 0.58)';
    ctx.beginPath();
    ctx.ellipse(512, 650, 16, 5, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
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
  const faceTexture = createExquisiteFaceTexture(role);
  const isMaleFace =
    role === 'wenxing' || role === 'shangze' || role === 'jin' || role === 'gardener';
  const faceMat = new THREE.MeshStandardMaterial({
    map: faceTexture,
    roughness: isMaleFace ? 0.5 : 0.44,
    metalness: 0.04,
  });

  // Rotate -PI/2 so UV u=0.5 (painted face) looks toward +Z
  addMesh(headGroup, headGeo, faceMat, 0, 0, 0, 0, -Math.PI / 2, 0);

  // Sculpted skin-toned eyelid patches for smooth natural blinking
  const eyelidMat = new THREE.MeshStandardMaterial({
    color:
      role === 'wenxing' || role === 'shangze' || role === 'jin'
        ? 0xf3cbb1
        : role === 'gardener'
          ? 0xe6b89a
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

  return {
    headGroup,
    leftEyelid: makeLid(-1),
    rightEyelid: makeLid(1),
    eyelidMat,
    faceTexture,
  };
}

export function createNameplateSprite(text: string, bgHex?: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 320;
  c.height = 84;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = bgHex || 'rgba(24, 16, 36, 0.82)';
  ctx.beginPath();
  if (ctx.roundRect) ctx.roundRect(10, 12, 300, 60, 30);
  else ctx.rect(10, 12, 300, 60);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255, 224, 180, 0.85)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#fff8ee';
  ctx.font = 'bold 30px "PingFang SC", "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 160, 43);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sp = new THREE.Sprite(mat);
  sp.scale.set(3.2, 0.84, 1);
  return sp;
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

    // Soft glassmorphic pill + downward pointer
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

    // Word-wrap up to 2 crisp lines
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
