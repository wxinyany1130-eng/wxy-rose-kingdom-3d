import * as THREE from 'three';

interface FireworkBurst {
  points: THREE.Points;
  geo: THREE.BufferGeometry;
  mat: THREE.PointsMaterial;
  vels: THREE.Vector3[];
  age: number;
  maxAge: number;
}

const FIREWORK_PALETTE = [0xff7cc8, 0xffe066, 0x62f2ff, 0xc98eff, 0xff9466];

/**
 * Fairy-tale GTA 5/6 Wanted-Stars inspired "Kingdom Festival Hype (1★ ~ 5★)" System!
 * Stunts, drifting, nitro driving, rose magic, collecting Roseculi & opening chests
 * build up Festival Stars — triggering automatic 3D sky fireworks and kingdom hype buffs!
 */
export class CelebrationHeatSystem {
  private readonly scene: THREE.Scene;
  private readonly bursts: FireworkBurst[] = [];
  private readonly onFireworkBoom?: () => void;

  private hype = 0; // 0..100
  private stars = 0; // 0..5
  private fireworkTimer = 0;
  private colorCursor = 0;

  constructor(scene: THREE.Scene, onFireworkBoom?: () => void) {
    this.scene = scene;
    this.onFireworkBoom = onFireworkBoom;
  }

  public addHype(amount: number, origin?: THREE.Vector3): number {
    const prevStars = this.stars;
    this.hype = Math.min(100, this.hype + amount);
    this.stars = Math.min(5, Math.floor(this.hype / 20));
    if (this.stars > prevStars && origin) {
      this.spawnFirework(origin);
    }
    return this.stars;
  }

  public getStars(): number {
    return this.stars;
  }

  public getHype(): number {
    return Math.round(this.hype);
  }

  public spawnFirework(aroundPos: THREE.Vector3): void {
    if (this.bursts.length >= 6) return;

    const count = 48;
    const geo = new THREE.BufferGeometry();
    const pos = new Float32Array(count * 3);
    const vels: THREE.Vector3[] = [];
    const angOffset = Math.random() * Math.PI * 2;
    const cx = aroundPos.x + Math.cos(angOffset) * (10 + Math.random() * 18);
    const cy = Math.max(22, aroundPos.y + 18 + Math.random() * 14);
    const cz = aroundPos.z + Math.sin(angOffset) * (10 + Math.random() * 18);

    for (let i = 0; i < count; i++) {
      pos[i * 3] = cx;
      pos[i * 3 + 1] = cy;
      pos[i * 3 + 2] = cz;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      const spd = 7 + Math.random() * 9;
      vels.push(
        new THREE.Vector3(
          Math.sin(phi) * Math.cos(theta) * spd,
          Math.cos(phi) * spd + 2.5,
          Math.sin(phi) * Math.sin(theta) * spd
        )
      );
    }
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    const color = FIREWORK_PALETTE[this.colorCursor++ % FIREWORK_PALETTE.length];
    const mat = new THREE.PointsMaterial({
      color,
      size: 1.45,
      transparent: true,
      opacity: 1,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });
    const points = new THREE.Points(geo, mat);
    points.userData.__isEffect = true;
    this.scene.add(points);
    this.bursts.push({ points, geo, mat, vels, age: 0, maxAge: 1.65 });
    if (this.onFireworkBoom) this.onFireworkBoom();
  }

  public update(dt: number, focusPos: THREE.Vector3, isExterior: boolean): void {
    // Smooth natural cooldown
    if (this.hype > 0) {
      this.hype = Math.max(0, this.hype - dt * 1.45);
      this.stars = Math.min(5, Math.floor(this.hype / 20));
    }

    // Periodic celebratory fireworks at 3★+
    if (isExterior && this.stars >= 3) {
      this.fireworkTimer -= dt;
      if (this.fireworkTimer <= 0) {
        this.fireworkTimer = this.stars >= 5 ? 1.5 : this.stars === 4 ? 2.4 : 3.6;
        this.spawnFirework(focusPos);
      }
    }

    // Integrate active bursts
    for (let i = this.bursts.length - 1; i >= 0; i--) {
      const b = this.bursts[i];
      b.age += dt;
      if (b.age >= b.maxAge) {
        this.scene.remove(b.points);
        b.geo.dispose();
        b.mat.dispose();
        this.bursts.splice(i, 1);
        continue;
      }
      const arr = b.geo.attributes.position.array as Float32Array;
      for (let k = 0; k < b.vels.length; k++) {
        b.vels[k].multiplyScalar(1 - dt * 1.25);
        b.vels[k].y -= 6.8 * dt;
        arr[k * 3] += b.vels[k].x * dt;
        arr[k * 3 + 1] += b.vels[k].y * dt;
        arr[k * 3 + 2] += b.vels[k].z * dt;
      }
      b.geo.attributes.position.needsUpdate = true;
      b.mat.opacity = Math.max(0, 1 - b.age / b.maxAge);
    }
  }

  public dispose(): void {
    for (const b of this.bursts) {
      this.scene.remove(b.points);
      b.geo.dispose();
      b.mat.dispose();
    }
    this.bursts.length = 0;
  }
}
