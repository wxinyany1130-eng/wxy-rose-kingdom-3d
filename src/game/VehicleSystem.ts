import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import { addMesh } from '../scene/GeometryFactories';
import { getRiverCenterZ, getWaterSurfaceHeight, WATER_LEVEL } from '../scene/WorldRegions';
import type { SceneZone, VehicleType } from '../types';

export interface VehicleTelemetry {
  active: boolean;
  vehicleId: string | null;
  vehicleType: VehicleType | null;
  vehicleName: string;
  speedKmh: number;
  nitroPct: number;
  isDrifting: boolean;
  isBoosting: boolean;
  nearbyVehicle: { id: string; name: string; type: VehicleType; dist: number } | null;
}

export interface VehicleInput {
  throttle: number; // -1..1 (W/S or joystick Y)
  steer: number; // -1..1 (A/D or joystick X)
  boostHeld: boolean; // Shift
  handbrakeOrJump: boolean; // Space
  hornPressed: boolean; // H
}

export interface VehicleMapMarker {
  id: string;
  type: VehicleType;
  name: string;
  x: number;
  z: number;
  isActive: boolean;
}

interface VehicleInstance {
  id: string;
  type: VehicleType;
  name: string;
  emoji: string;
  group: THREE.Group;
  seatOffset: THREE.Vector3;
  x: number;
  y: number;
  z: number;
  yaw: number;
  pitch: number;
  speed: number;
  vy: number;
  maxSpeed: number;
  boostSpeed: number;
  accel: number;
  turnSpeed: number;
  radius: number;
  waterOnly: boolean;
  wheels: THREE.Object3D[];
  frontWheelPivots: THREE.Object3D[];
  nitroFlames: THREE.Mesh[];
  horseLegs?: { upper: THREE.Group; lower: THREE.Group }[][];
  unicornLegs?: THREE.Group[];
  visible: boolean;
}

export interface VehicleCallbacks {
  onEnterVehicle: (name: string, type: VehicleType) => void;
  onExitVehicle: (name: string) => void;
  onHorn: (type: VehicleType) => void;
  onDriftOrBoost: (pos: THREE.Vector3, intensity: number) => void;
}

export class VehicleSystem {
  private readonly rootGroup = new THREE.Group();
  private readonly vehicles: VehicleInstance[] = [];
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedGeos: THREE.BufferGeometry[] = [];
  private readonly callbacks: VehicleCallbacks;

  private activeVehicle: VehicleInstance | null = null;
  private nitro = 100;
  private isDrifting = false;
  private isBoosting = false;
  private vfxTimer = 0;

  private readonly tmpSeatWorld = new THREE.Vector3();

  constructor(
    extSceneGroup: THREE.Group,
    mats: PbrMaterialLibrary,
    collision: CollisionWorld,
    callbacks: VehicleCallbacks
  ) {
    this.callbacks = callbacks;
    extSceneGroup.add(this.rootGroup);

    const trackMat = <T extends THREE.Material>(m: T): T => {
      this.ownedMaterials.push(m);
      return m;
    };
    const trackGeo = <T extends THREE.BufferGeometry>(g: T): T => {
      this.ownedGeos.push(g);
      return g;
    };

    const carPaintMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xe62e7b,
        metalness: 0.55,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const carCyanPaintMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0x38c9f0,
        metalness: 0.55,
        roughness: 0.16,
        clearcoat: 1.0,
        clearcoatRoughness: 0.08,
      })
    );
    const tireMat = trackMat(new THREE.MeshStandardMaterial({ color: 0x1b1d28, roughness: 0.85 }));
    const glassMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xc2ecff,
        roughness: 0.08,
        metalness: 0.1,
        transparent: true,
        opacity: 0.55,
      })
    );
    const neonUnderMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0xff5ce6,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const headlightMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xfff8dc, emissive: 0xffe49e, emissiveIntensity: 2.2 })
    );
    const taillightMat = trackMat(
      new THREE.MeshStandardMaterial({ color: 0xff3068, emissive: 0xff1e56, emissiveIntensity: 2.4 })
    );
    const flameMat = trackMat(
      new THREE.MeshBasicMaterial({
        color: 0x52f2ff,
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      })
    );
    const unicornGlowMat = trackMat(
      new THREE.MeshPhysicalMaterial({
        color: 0xfff8ff,
        emissive: 0x8a56c4,
        emissiveIntensity: 0.24,
        roughness: 0.22,
        clearcoat: 0.7,
      })
    );

    const buildSportsCar = (id: string, name: string, x: number, z: number, yaw: number, paint: THREE.Material) => {
      const g = new THREE.Group();
      const gy = collision.getGroundHeight(x, z);
      g.position.set(x, gy, z);
      g.rotation.y = yaw;

      // Sleek Vice City convertible chassis
      addMesh(g, new THREE.BoxGeometry(2.35, 0.52, 4.95), paint, 0, 0.66, 0);
      addMesh(g, new THREE.BoxGeometry(2.15, 0.34, 1.85), paint, 0, 0.96, 1.38, 0.08, 0, 0); // Hood
      addMesh(g, new THREE.BoxGeometry(2.18, 0.36, 1.35), paint, 0, 0.98, -1.65); // Rear deck
      // Gold rear spoiler wing
      addMesh(g, new THREE.BoxGeometry(2.38, 0.08, 0.42), mats.gold, 0, 1.42, -2.28, 0.14, 0, 0);
      addMesh(g, new THREE.BoxGeometry(0.1, 0.32, 0.24), mats.gold, -0.82, 1.24, -2.2);
      addMesh(g, new THREE.BoxGeometry(0.1, 0.32, 0.24), mats.gold, 0.82, 1.24, -2.2);
      // Open-top cockpit interior & swept windshield
      addMesh(g, new THREE.BoxGeometry(1.88, 0.42, 1.75), mats.carriageVelvet, 0, 0.72, -0.1);
      addMesh(g, new THREE.BoxGeometry(2.08, 0.72, 0.08), glassMat, 0, 1.34, 0.65, -0.58, 0, 0);
      addMesh(g, new THREE.BoxGeometry(2.16, 0.07, 0.1), mats.gold, 0, 1.65, 0.44);
      // Steering wheel
      addMesh(g, new THREE.TorusGeometry(0.24, 0.035, 8, 16), mats.gold, 0, 1.18, 0.42, -0.4, 0, 0);
      // LED Headlights & Taillight bar
      addMesh(g, new THREE.BoxGeometry(0.55, 0.18, 0.14), headlightMat, -0.78, 0.78, 2.48);
      addMesh(g, new THREE.BoxGeometry(0.55, 0.18, 0.14), headlightMat, 0.78, 0.78, 2.48);
      addMesh(g, new THREE.BoxGeometry(2.08, 0.16, 0.12), taillightMat, 0, 0.84, -2.48);
      // Neon Vice City underglow strip
      const under = new THREE.Mesh(trackGeo(new THREE.PlaneGeometry(2.7, 5.2)), neonUnderMat);
      under.rotation.x = -Math.PI / 2;
      under.position.y = 0.09;
      under.userData.__isEffect = true;
      g.add(under);

      // Twin Nitro Exhaust Flames (hidden until Shift boost)
      const nitroFlames: THREE.Mesh[] = [];
      [-0.58, 0.58].forEach((ex) => {
        const fl = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.22, 1.65, 8)), flameMat);
        fl.rotation.x = -Math.PI / 2;
        fl.position.set(ex, 0.52, -3.28);
        fl.visible = false;
        fl.userData.__isEffect = true;
        g.add(fl);
        nitroFlames.push(fl);
      });

      // 4 Wheels with gold rims (front 2 pivot for steering!)
      const wheels: THREE.Object3D[] = [];
      const frontWheelPivots: THREE.Object3D[] = [];
      const wheelPos: [number, number, number, boolean][] = [
        [-1.18, 0.44, 1.56, true],
        [1.18, 0.44, 1.56, true],
        [-1.18, 0.46, -1.52, false],
        [1.18, 0.46, -1.52, false],
      ];
      wheelPos.forEach(([wx, wy, wz, isFront]) => {
        const pivot = new THREE.Group();
        pivot.position.set(wx, wy, wz);
        const w = new THREE.Group();
        addMesh(w, new THREE.CylinderGeometry(0.44, 0.44, 0.34, 16), tireMat, 0, 0, 0, 0, 0, Math.PI / 2);
        addMesh(w, new THREE.CylinderGeometry(0.26, 0.26, 0.38, 10), mats.gold, 0, 0, 0, 0, 0, Math.PI / 2);
        pivot.add(w);
        g.add(pivot);
        wheels.push(w);
        if (isFront) frontWheelPivots.push(pivot);
      });

      this.rootGroup.add(g);
      this.vehicles.push({
        id,
        type: 'sportscar',
        name,
        emoji: '🏎',
        group: g,
        seatOffset: new THREE.Vector3(0, 0.28, -0.22),
        x,
        y: gy,
        z,
        yaw,
        pitch: 0,
        speed: 0,
        vy: 0,
        maxSpeed: 32,
        boostSpeed: 47,
        accel: 24,
        turnSpeed: 2.25,
        radius: 2.1,
        waterOnly: false,
        wheels,
        frontWheelPivots,
        nitroFlames,
        visible: true,
      });
    };

    const buildDrivableCarriage = (id: string, x: number, z: number, yaw: number) => {
      const g = new THREE.Group();
      const gy = collision.getGroundHeight(x, z);
      g.position.set(x, gy, z);
      g.rotation.y = yaw;

      // Golden royal carriage cab
      addMesh(g, new THREE.BoxGeometry(2.15, 0.24, 3.4), mats.gold, 0, 0.98, -1.6);
      addMesh(g, new THREE.BoxGeometry(1.85, 1.45, 2.05), mats.carriageVelvet, 0, 1.9, -1.9);
      addMesh(g, new THREE.CylinderGeometry(1.15, 1.28, 0.42, 16), mats.gold, 0, 2.82, -1.9);
      addMesh(g, new THREE.BoxGeometry(1.4, 0.32, 0.72), mats.gold, 0, 1.42, -0.35);

      const wheels: THREE.Object3D[] = [];
      [
        [-1.18, 0.78, -0.55, 0.78],
        [1.18, 0.78, -0.55, 0.78],
        [-1.22, 0.96, -2.75, 0.96],
        [1.22, 0.96, -2.75, 0.96],
      ].forEach(([wx, wy, wz, wr]) => {
        const wg = new THREE.Group();
        wg.position.set(wx, wy, wz);
        addMesh(wg, new THREE.TorusGeometry(wr, 0.075, 8, 20), mats.gold, 0, 0, 0, 0, Math.PI / 2, 0);
        addMesh(wg, new THREE.CylinderGeometry(0.03, 0.03, wr * 1.9, 6), mats.gold, 0, 0, 0);
        addMesh(wg, new THREE.CylinderGeometry(0.03, 0.03, wr * 1.9, 6), mats.gold, 0, 0, 0, Math.PI / 2, 0, 0);
        g.add(wg);
        wheels.push(wg);
      });

      // Twin Royal White Horses with articulated legs
      const horseLegs: { upper: THREE.Group; lower: THREE.Group }[][] = [];
      [-0.84, 0.84].forEach((hx) => {
        const hg = new THREE.Group();
        hg.position.set(hx, 0, 2.15);
        addMesh(hg, new THREE.CylinderGeometry(0.42, 0.46, 1.85, 12), mats.horseWhite, 0, 1.32, 0, Math.PI / 2, 0, 0);
        addMesh(hg, new THREE.SphereGeometry(0.44, 10, 10), mats.horseWhite, 0, 1.34, 0.88);
        addMesh(hg, new THREE.CylinderGeometry(0.2, 0.32, 1.0, 10), mats.horseWhite, 0, 1.88, 1.08, 0.4, 0, 0);
        addMesh(hg, new THREE.BoxGeometry(0.3, 0.32, 0.7), mats.horseWhite, 0, 2.28, 1.42, 0.26, 0, 0);
        addMesh(hg, new THREE.BoxGeometry(0.92, 0.44, 0.72), mats.carriageVelvet, 0, 1.4, 0.05);
        const legs: { upper: THREE.Group; lower: THREE.Group }[] = [];
        [
          [-0.22, 0.68],
          [0.22, 0.68],
          [-0.22, -0.68],
          [0.22, -0.68],
        ].forEach(([lx, lz]) => {
          const upper = new THREE.Group();
          upper.position.set(lx, 1.2, lz);
          addMesh(upper, new THREE.CylinderGeometry(0.09, 0.072, 0.62, 8), mats.horseWhite, 0, -0.31, 0);
          const lower = new THREE.Group();
          lower.position.set(0, -0.6, 0);
          addMesh(lower, new THREE.CylinderGeometry(0.07, 0.055, 0.6, 8), mats.horseWhite, 0, -0.3, 0);
          upper.add(lower);
          hg.add(upper);
          legs.push({ upper, lower });
        });
        g.add(hg);
        horseLegs.push(legs);
      });

      this.rootGroup.add(g);
      this.vehicles.push({
        id,
        type: 'carriage',
        name: '皇家双白马金车',
        emoji: '🐎',
        group: g,
        seatOffset: new THREE.Vector3(0, 0.85, -0.35),
        x,
        y: gy,
        z,
        yaw,
        pitch: 0,
        speed: 0,
        vy: 0,
        maxSpeed: 19,
        boostSpeed: 26,
        accel: 14,
        turnSpeed: 1.65,
        radius: 2.3,
        waterOnly: false,
        wheels,
        frontWheelPivots: [],
        nitroFlames: [],
        horseLegs,
        visible: true,
      });
    };

    const buildStarlightBoat = (id: string, name: string, x: number, z: number, yaw: number) => {
      const g = new THREE.Group();
      g.position.set(x, WATER_LEVEL, z);
      g.rotation.y = yaw;

      addMesh(g, new THREE.BoxGeometry(2.4, 0.65, 5.4), mats.horseWhite, 0, 0.28, 0);
      const bow = addMesh(g, new THREE.ConeGeometry(1.65, 2.2, 4), mats.horseWhite, 0, 0.34, 3.7, Math.PI / 2, Math.PI / 4, 0);
      bow.scale.set(1.0, 1.0, 0.42);
      addMesh(g, new THREE.BoxGeometry(2.5, 0.14, 5.5), neonUnderMat, 0, 0.56, 0);
      addMesh(g, new THREE.BoxGeometry(1.9, 0.4, 2.4), mats.carriageVelvet, 0, 0.55, -0.4);
      addMesh(g, new THREE.BoxGeometry(2.15, 0.62, 0.08), glassMat, 0, 0.96, 1.05, -0.52, 0, 0);
      addMesh(g, new THREE.TorusGeometry(0.24, 0.035, 8, 16), mats.gold, 0, 0.94, 0.72, -0.4, 0, 0);

      const jetFlame = new THREE.Mesh(trackGeo(new THREE.ConeGeometry(0.32, 2.2, 8)), flameMat);
      jetFlame.rotation.x = -Math.PI / 2;
      jetFlame.position.set(0, 0.25, -3.5);
      jetFlame.visible = false;
      jetFlame.userData.__isEffect = true;
      g.add(jetFlame);

      this.rootGroup.add(g);
      this.vehicles.push({
        id,
        type: 'boat',
        name,
        emoji: '🚤',
        group: g,
        seatOffset: new THREE.Vector3(0, 0.18, -0.2),
        x,
        y: WATER_LEVEL,
        z,
        yaw,
        pitch: 0,
        speed: 0,
        vy: 0,
        maxSpeed: 24,
        boostSpeed: 34,
        accel: 16,
        turnSpeed: 1.9,
        radius: 2.2,
        waterOnly: true,
        wheels: [],
        frontWheelPivots: [],
        nitroFlames: [jetFlame],
        visible: true,
      });
    };

    const buildSummonableUnicorn = () => {
      const g = new THREE.Group();
      g.visible = false;
      addMesh(g, new THREE.CylinderGeometry(0.46, 0.5, 2.05, 14), unicornGlowMat, 0, 1.42, 0, Math.PI / 2, 0, 0);
      addMesh(g, new THREE.SphereGeometry(0.48, 12, 10), unicornGlowMat, 0, 1.45, 0.95);
      addMesh(g, new THREE.SphereGeometry(0.5, 12, 10), unicornGlowMat, 0, 1.42, -0.96);
      addMesh(g, new THREE.CylinderGeometry(0.22, 0.35, 1.15, 12), unicornGlowMat, 0, 2.05, 1.18, 0.42, 0, 0);
      addMesh(g, new THREE.BoxGeometry(0.34, 0.36, 0.78), unicornGlowMat, 0, 2.52, 1.56, 0.28, 0, 0);
      // Radiant golden spiraled unicorn horn + rose saddle + glowing mane!
      addMesh(g, new THREE.ConeGeometry(0.08, 0.85, 8), mats.crystalGlow, 0, 2.95, 1.86, 0.52, 0, 0);
      addMesh(g, new THREE.BoxGeometry(1.02, 0.32, 0.88), mats.shopAwningPink, 0, 1.72, 0.02);
      addMesh(g, new THREE.BoxGeometry(0.18, 0.95, 0.42), mats.rosePink, 0, 2.22, 0.95, 0.4, 0, 0);
      addMesh(g, new THREE.ConeGeometry(0.22, 1.25, 10), mats.rosePink, 0, 1.32, -1.58, -0.62, 0, 0);

      const unicornLegs: THREE.Group[] = [];
      [
        [-0.26, 0.72],
        [0.26, 0.72],
        [-0.26, -0.72],
        [0.26, -0.72],
      ].forEach(([lx, lz]) => {
        const lg = new THREE.Group();
        lg.position.set(lx, 1.32, lz);
        addMesh(lg, new THREE.CylinderGeometry(0.1, 0.075, 1.32, 8), unicornGlowMat, 0, -0.66, 0);
        addMesh(lg, new THREE.CylinderGeometry(0.09, 0.1, 0.16, 8), mats.gold, 0, -1.26, 0);
        g.add(lg);
        unicornLegs.push(lg);
      });

      this.rootGroup.add(g);
      this.vehicles.push({
        id: 'veh_unicorn',
        type: 'unicorn',
        name: '幻影星光独角兽',
        emoji: '🦄',
        group: g,
        seatOffset: new THREE.Vector3(0, 1.05, 0.05),
        x: 0,
        y: 0.2,
        z: 36,
        yaw: 0,
        pitch: 0,
        speed: 0,
        vy: 0,
        maxSpeed: 22,
        boostSpeed: 31,
        accel: 22,
        turnSpeed: 2.55,
        radius: 1.25,
        waterOnly: false,
        wheels: [],
        frontWheelPivots: [],
        nitroFlames: [],
        unicornLegs,
        visible: false,
      });
    };

    // Spawn Open-World Fleet across prime landmarks!
    buildSportsCar('veh_gt_castle', '绯红霓虹超跑 · Vice Rose GT', 12, 46, -Math.PI * 0.45, carPaintMat);
    buildSportsCar('veh_gt_riviera', '冰蓝星辰敞篷超跑 · Azure GT', -76, 88, -Math.PI * 0.5, carCyanPaintMat);
    buildDrivableCarriage('veh_carriage_plaza', 26, 36, -Math.PI * 0.65);
    buildStarlightBoat('veh_boat_riviera', '星光天鹅快艇（海滨港）', -102, 134, Math.PI * 0.25);
    buildStarlightBoat('veh_boat_river', '玫瑰河谷快艇（北河渡口）', -42, getRiverCenterZ(-42), Math.PI * 0.45);
    buildSummonableUnicorn();
  }

  public isDriving(): boolean {
    return this.activeVehicle !== null;
  }

  public getActiveVehicleType(): VehicleType | null {
    return this.activeVehicle?.type ?? null;
  }

  public getNearestVehicle(pos: THREE.Vector3, maxDist = 7.0): VehicleInstance | null {
    let best: VehicleInstance | null = null;
    let bestD = maxDist;
    for (const v of this.vehicles) {
      if (!v.visible || v === this.activeVehicle) continue;
      const d = Math.hypot(pos.x - v.x, pos.z - v.z);
      if (d < bestD) {
        bestD = d;
        best = v;
      }
    }
    return best;
  }

  public toggleBoardOrExit(
    playerPos: THREE.Vector3,
    zone: SceneZone,
    collision: CollisionWorld
  ): { boarded: boolean; exitPos?: THREE.Vector3 } {
    if (zone !== 'exterior') return { boarded: false };

    if (this.activeVehicle) {
      const v = this.activeVehicle;
      const name = v.name;
      // Compute clean side exit position
      const sideX = v.x + Math.cos(v.yaw) * (v.radius + 1.15);
      const sideZ = v.z - Math.sin(v.yaw) * (v.radius + 1.15);
      const safe = collision.resolveMovement(sideX, sideZ, 0.85, 'player_exit');
      const ey = Math.max(collision.getGroundHeight(safe.x, safe.z), WATER_LEVEL);
      v.speed *= 0.25;
      for (const f of v.nitroFlames) f.visible = false;
      if (v.type === 'unicorn') {
        v.visible = false;
        v.group.visible = false;
      }
      this.activeVehicle = null;
      this.isDrifting = false;
      this.isBoosting = false;
      this.callbacks.onExitVehicle(name);
      return { boarded: false, exitPos: new THREE.Vector3(safe.x, ey, safe.z) };
    }

    const near = this.getNearestVehicle(playerPos, 7.2);
    if (!near) return { boarded: false };

    this.activeVehicle = near;
    this.callbacks.onEnterVehicle(near.name, near.type);
    return { boarded: true };
  }

  public toggleSummonUnicorn(
    playerPos: THREE.Vector3,
    playerYaw: number,
    zone: SceneZone,
    collision: CollisionWorld
  ): { mounted: boolean; exitPos?: THREE.Vector3 } {
    if (zone !== 'exterior') return { mounted: false };

    if (this.activeVehicle) {
      const res = this.toggleBoardOrExit(playerPos, zone, collision);
      return { mounted: false, exitPos: res.exitPos };
    }

    const unicorn = this.vehicles.find((v) => v.type === 'unicorn');
    if (!unicorn) return { mounted: false };
    unicorn.x = playerPos.x;
    unicorn.z = playerPos.z;
    unicorn.y = collision.getGroundHeight(playerPos.x, playerPos.z);
    unicorn.yaw = playerYaw;
    unicorn.speed = 0;
    unicorn.vy = 0;
    unicorn.visible = true;
    unicorn.group.visible = true;
    unicorn.group.position.set(unicorn.x, unicorn.y, unicorn.z);
    unicorn.group.rotation.set(0, unicorn.yaw, 0);

    this.activeVehicle = unicorn;
    this.callbacks.onEnterVehicle(unicorn.name, 'unicorn');
    return { mounted: true };
  }

  public forceDismount(): void {
    if (!this.activeVehicle) return;
    for (const f of this.activeVehicle.nitroFlames) f.visible = false;
    if (this.activeVehicle.type === 'unicorn') {
      this.activeVehicle.visible = false;
      this.activeVehicle.group.visible = false;
    }
    this.activeVehicle = null;
    this.isDrifting = false;
    this.isBoosting = false;
  }

  public update(
    dt: number,
    elapsed: number,
    zone: SceneZone,
    collision: CollisionWorld,
    input: VehicleInput
  ): { driverPos: THREE.Vector3; driverYaw: number; speedKmh: number } | null {
    if (zone !== 'exterior') {
      this.forceDismount();
      return null;
    }

    if (this.vfxTimer > 0) this.vfxTimer = Math.max(0, this.vfxTimer - dt);

    // Gentle wave bob on idle moored boats
    for (const v of this.vehicles) {
      if (v.waterOnly && v !== this.activeVehicle && v.visible) {
        v.group.position.y = WATER_LEVEL + Math.sin(elapsed * 2.1 + v.x * 0.1) * 0.06;
        v.group.rotation.z = Math.sin(elapsed * 1.6 + v.z * 0.1) * 0.03;
      }
    }

    const v = this.activeVehicle;
    if (!v) return null;

    if (input.hornPressed) {
      this.callbacks.onHorn(v.type);
    }

    // Nitro energy management
    const wantsBoost = input.boostHeld && input.throttle > 0.1 && this.nitro > 2;
    this.isBoosting = wantsBoost;
    if (wantsBoost) {
      this.nitro = Math.max(0, this.nitro - dt * 26);
    } else {
      this.nitro = Math.min(100, this.nitro + dt * 16);
    }

    const topSpeed = wantsBoost ? v.boostSpeed : v.maxSpeed;
    const accelRate = wantsBoost ? v.accel * 1.75 : v.accel;

    if (input.throttle > 0.05) {
      v.speed = Math.min(topSpeed, v.speed + input.throttle * accelRate * dt);
    } else if (input.throttle < -0.05) {
      v.speed = Math.max(-v.maxSpeed * 0.42, v.speed + input.throttle * accelRate * 1.15 * dt);
    } else {
      // Natural rolling / water drag
      const drag = v.waterOnly ? 6.5 : 8.5;
      if (Math.abs(v.speed) <= drag * dt) v.speed = 0;
      else v.speed -= Math.sign(v.speed) * drag * dt;
    }

    // Handbrake drift (cars/boats) OR Unicorn Sky Leap!
    this.isDrifting = false;
    if (v.type === 'unicorn') {
      if (input.handbrakeOrJump && v.vy === 0) {
        v.vy = 14.2;
      }
    } else if (input.handbrakeOrJump && Math.abs(v.speed) > 6) {
      this.isDrifting = true;
      v.speed *= 1 - dt * 0.65;
    }

    // Steering responsiveness (scales smoothly with speed, extra crisp while drifting!)
    const speedFactor = v.type === 'unicorn' ? 1.0 : Math.min(1, Math.abs(v.speed) / 5.5);
    const reverseSign = v.speed >= -0.2 ? 1 : -1;
    const driftTurnMul = this.isDrifting ? 1.55 : 1.0;
    v.yaw -= input.steer * v.turnSpeed * driftTurnMul * speedFactor * reverseSign * dt;

    // Horizontal motion with zero-air-wall world bounds & water validation for boats
    const fwdX = Math.sin(v.yaw);
    const fwdZ = Math.cos(v.yaw);
    const candX = v.x + fwdX * v.speed * dt;
    const candZ = v.z + fwdZ * v.speed * dt;

    if (v.waterOnly) {
      const waterY = getWaterSurfaceHeight(candX, candZ);
      const groundAtCand = collision.getGroundHeight(candX, candZ);
      // Boats glide freely on water (moat, valley river, Sunset Ocean Bay) and gently bounce off shore!
      if (waterY !== null && groundAtCand < waterY - 0.06) {
        const res = collision.resolveMovement(candX, candZ, v.radius, v.id, waterY);
        v.x = res.x;
        v.z = res.z;
        v.y = waterY + Math.sin(elapsed * 3.8) * 0.06;
      } else {
        v.speed *= -0.25;
      }
    } else {
      // Prevent land vehicles from driving out into deep ocean/river water (keep shores & bridges smooth!)
      const waterDepthAtCand = collision.getWaterDepth(candX, candZ);
      if (waterDepthAtCand > 0.55) {
        v.speed *= -0.25;
      } else {
        const res = collision.resolveMovement(candX, candZ, v.radius, v.id, v.y);
        v.x = res.x;
        v.z = res.z;
        if (res.collided) {
          v.speed *= 0.45;
        }
      }

      const targetGround = collision.getGroundHeight(v.x, v.z);
      if (v.type === 'unicorn' && (v.vy !== 0 || v.y > targetGround + 0.05)) {
        v.vy -= 28 * dt;
        v.y += v.vy * dt;
        if (v.y <= targetGround) {
          v.y = targetGround;
          v.vy = 0;
        }
      } else {
        v.y = THREE.MathUtils.lerp(v.y, targetGround, Math.min(1, dt * 16));
      }

      // Compute smooth pitch along terrain slope
      const aheadY = collision.getGroundHeight(v.x + fwdX * 2.2, v.z + fwdZ * 2.2);
      const targetPitch = THREE.MathUtils.clamp(-Math.atan2(aheadY - v.y, 2.2), -0.35, 0.35);
      v.pitch = THREE.MathUtils.lerp(v.pitch, targetPitch, Math.min(1, dt * 10));
    }

    // Apply transform + subtle drift body roll
    v.group.position.set(v.x, v.y, v.z);
    v.group.rotation.order = 'YXZ';
    v.group.rotation.y = v.yaw;
    v.group.rotation.x = v.waterOnly ? -Math.min(0.14, Math.abs(v.speed) * 0.004) : v.pitch;
    v.group.rotation.z = THREE.MathUtils.clamp(
      input.steer * (this.isDrifting ? 0.14 : 0.06) * speedFactor,
      -0.18,
      0.18
    );

    // Animate wheels, front steering, horses, unicorn legs & nitro flames!
    const wheelSpin = v.speed * dt * 2.2;
    for (const w of v.wheels) w.rotation.x += wheelSpin;
    for (const fp of v.frontWheelPivots) fp.rotation.y = -input.steer * 0.44;
    for (const fl of v.nitroFlames) {
      fl.visible = wantsBoost;
      if (wantsBoost) {
        fl.scale.set(1, 0.75 + Math.sin(elapsed * 42) * 0.35, 1);
      }
    }

    if (v.horseLegs) {
      const gallop = elapsed * (3.5 + Math.abs(v.speed) * 0.48);
      v.horseLegs.forEach((legs, hi) => {
        const p = gallop + hi * 0.9;
        const moving = Math.abs(v.speed) > 0.4;
        const sw = [Math.sin(p), Math.sin(p + 0.45), -Math.sin(p), -Math.sin(p + 0.45)];
        legs.forEach((leg, li) => {
          leg.upper.rotation.x = moving ? sw[li] * 0.62 : 0;
          leg.lower.rotation.x = moving ? Math.max(0, -sw[li]) * 0.55 : 0;
        });
      });
    }
    if (v.unicornLegs) {
      const gallop = elapsed * (4.0 + Math.abs(v.speed) * 0.52);
      const moving = Math.abs(v.speed) > 0.4 || v.vy !== 0;
      const sw = [Math.sin(gallop), Math.sin(gallop + 0.4), -Math.sin(gallop), -Math.sin(gallop + 0.4)];
      v.unicornLegs.forEach((lg, li) => {
        lg.rotation.x = moving ? sw[li] * 0.68 : 0;
      });
    }

    // Trigger drift/boost sparkles & Hype callback
    if ((wantsBoost || this.isDrifting) && Math.abs(v.speed) > 10 && this.vfxTimer <= 0) {
      this.vfxTimer = 0.28;
      this.callbacks.onDriftOrBoost(v.group.position, wantsBoost ? 1.2 : 0.9);
    }

    // Compute driver world seat transform so character visibly sits inside & drives!
    v.group.updateMatrixWorld();
    this.tmpSeatWorld.copy(v.seatOffset).applyMatrix4(v.group.matrixWorld);
    return {
      driverPos: this.tmpSeatWorld.clone(),
      driverYaw: v.yaw,
      speedKmh: Math.round(Math.abs(v.speed) * 3.6),
    };
  }

  public getTelemetry(playerPos: THREE.Vector3, zone: SceneZone): VehicleTelemetry {
    const near = zone === 'exterior' && !this.activeVehicle ? this.getNearestVehicle(playerPos, 7.2) : null;
    return {
      active: this.activeVehicle !== null,
      vehicleId: this.activeVehicle?.id ?? null,
      vehicleType: this.activeVehicle?.type ?? null,
      vehicleName: this.activeVehicle ? `${this.activeVehicle.emoji} ${this.activeVehicle.name}` : '',
      speedKmh: this.activeVehicle ? Math.round(Math.abs(this.activeVehicle.speed) * 3.6) : 0,
      nitroPct: Math.round(this.nitro),
      isDrifting: this.isDrifting,
      isBoosting: this.isBoosting,
      nearbyVehicle: near
        ? {
            id: near.id,
            name: `${near.emoji} ${near.name}`,
            type: near.type,
            dist: Math.hypot(playerPos.x - near.x, playerPos.z - near.z),
          }
        : null,
    };
  }

  public getMapMarkers(): VehicleMapMarker[] {
    return this.vehicles
      .filter((v) => v.visible)
      .map((v) => ({
        id: v.id,
        type: v.type,
        name: v.name,
        x: v.x,
        z: v.z,
        isActive: v === this.activeVehicle,
      }));
  }

  public dispose(): void {
    for (const m of this.ownedMaterials) m.dispose();
    for (const g of this.ownedGeos) g.dispose();
  }
}
