import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import { getWaterSurfaceHeight } from '../scene/WorldRegions';
import type { SceneZone } from '../types';

export type ExplorationState = 'idle' | 'walk' | 'sprint' | 'jump' | 'glide' | 'swim' | 'drive';

export interface ExplorationSnapshot {
  state: ExplorationState;
  stamina: number;
  maxStamina: number;
  skillCooldown: number;
  skillMaxCooldown: number;
  burstCooldown: number;
  burstMaxCooldown: number;
  isGliding: boolean;
  isSprinting: boolean;
  isSwimming: boolean;
  altitude: number;
  speedMps: number;
  hitWorldRim: boolean;
}

export interface ExplorationInput {
  moveVec: THREE.Vector3;
  sprintHeld: boolean;
  jumpPressed: boolean;
  skillPressed: boolean;
}

export interface ExplorationCallbacks {
  getWindLiftAt: (pos: THREE.Vector3) => number;
  onJump: () => void;
  onGlideOpen: () => void;
  onElementalSkill: (pos: THREE.Vector3) => void;
  onWorldRimTouch: () => void;
  onSplash: (pos: THREE.Vector3) => void;
}

export class PlayerExplorationController {
  public readonly gliderGroup: THREE.Group;
  private readonly leftWing: THREE.Group;
  private readonly rightWing: THREE.Group;
  private readonly ownedMaterials: THREE.Material[] = [];
  private readonly ownedGeos: THREE.BufferGeometry[] = [];

  private readonly callbacks: ExplorationCallbacks;

  private vy = 0;
  private grounded = true;
  private coyoteTimer = 0;
  private gliding = false;
  private swimming = false;
  private stamina = 100;
  private readonly maxStamina = 100;
  private staminaDelay = 0;
  private dashBoostTimer = 0;
  private skillCooldown = 0;
  private readonly skillMaxCooldown = 5.0;
  private burstCooldown = 0;
  private readonly burstMaxCooldown = 7.0;
  private rimToastCooldown = 0;
  private splashTimer = 0;
  private lastSafeDryPos = new THREE.Vector3(0, 0.2, 32);
  private currentSpeedMps = 0;
  private currentState: ExplorationState = 'idle';
  private lastHitWorldRim = false;

  private readonly tmpDir = new THREE.Vector3();

  constructor(mats: PbrMaterialLibrary, callbacks: ExplorationCallbacks) {
    this.callbacks = callbacks;

    // Build ornate 3D Genshin-inspired Rose Starlight Wind Glider Wings!
    this.gliderGroup = new THREE.Group();
    this.gliderGroup.visible = false;
    this.gliderGroup.userData.__noBatch = true;

    const wingMainMat = new THREE.MeshPhysicalMaterial({
      color: 0xff8ec2,
      emissive: 0xc22b74,
      emissiveIntensity: 0.55,
      roughness: 0.25,
      metalness: 0.2,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0.94,
    });
    const wingFeatherMat = new THREE.MeshStandardMaterial({
      color: 0xffe4a8,
      emissive: 0xd89638,
      emissiveIntensity: 0.45,
      roughness: 0.28,
      metalness: 0.55,
      side: THREE.DoubleSide,
    });
    this.ownedMaterials.push(wingMainMat, wingFeatherMat);

    const buildWingShape = (scaleX: number): THREE.ShapeGeometry => {
      const s = new THREE.Shape();
      s.moveTo(0, 0);
      s.bezierCurveTo(0.65 * scaleX, 0.55, 1.65 * scaleX, 0.72, 2.35 * scaleX, 0.22);
      s.bezierCurveTo(1.95 * scaleX, -0.25, 1.45 * scaleX, -0.42, 1.85 * scaleX, -0.78);
      s.bezierCurveTo(1.15 * scaleX, -0.72, 0.55 * scaleX, -0.52, 0, -0.28);
      s.closePath();
      const geo = new THREE.ShapeGeometry(s, 14);
      this.ownedGeos.push(geo);
      return geo;
    };

    const leftGeo = buildWingShape(-1);
    const rightGeo = buildWingShape(1);
    const coreGeo = new THREE.OctahedronGeometry(0.18, 0);
    this.ownedGeos.push(coreGeo);

    const core = new THREE.Mesh(coreGeo, mats.crystalGlow);
    core.userData.__isEffect = true;
    this.gliderGroup.add(core);

    const makeWingSide = (side: -1 | 1, shapeGeo: THREE.ShapeGeometry) => {
      const wg = new THREE.Group();
      const mainPane = new THREE.Mesh(shapeGeo, wingMainMat);
      mainPane.userData.__isEffect = true;
      wg.add(mainPane);

      const trimPane = new THREE.Mesh(shapeGeo, wingFeatherMat);
      trimPane.scale.set(0.76, 0.72, 1);
      trimPane.position.set(side * 0.14, 0.08, -0.04);
      trimPane.userData.__isEffect = true;
      wg.add(trimPane);

      return wg;
    };

    this.leftWing = makeWingSide(-1, leftGeo);
    this.rightWing = makeWingSide(1, rightGeo);
    this.gliderGroup.add(this.leftWing, this.rightWing);
  }

  public attachGliderTo(actorGroup: THREE.Group): void {
    if (this.gliderGroup.parent !== actorGroup) {
      actorGroup.add(this.gliderGroup);
    }
    this.gliderGroup.position.set(0, 2.35, -0.34);
  }

  public resetAirborne(groundY: number): void {
    this.vy = 0;
    this.grounded = true;
    this.gliding = false;
    this.swimming = false;
    this.gliderGroup.visible = false;
    this.coyoteTimer = 0;
    this.currentSpeedMps = 0;
    if (Number.isFinite(groundY)) {
      this.lastSafeDryPos.y = groundY;
    }
  }

  public triggerBurstCooldown(): boolean {
    if (this.burstCooldown > 0) return false;
    this.burstCooldown = this.burstMaxCooldown;
    return true;
  }

  public refillStamina(amount = 45): void {
    this.stamina = Math.min(this.maxStamina, this.stamina + amount);
  }

  public getSnapshot(actorPos: THREE.Vector3, groundY: number): ExplorationSnapshot {
    return {
      state: this.currentState,
      stamina: this.stamina,
      maxStamina: this.maxStamina,
      skillCooldown: this.skillCooldown,
      skillMaxCooldown: this.skillMaxCooldown,
      burstCooldown: this.burstCooldown,
      burstMaxCooldown: this.burstMaxCooldown,
      isGliding: this.gliding,
      isSprinting: this.currentState === 'sprint',
      isSwimming: this.swimming,
      altitude: Math.max(0, actorPos.y - groundY),
      speedMps: this.currentSpeedMps,
      hitWorldRim: this.lastHitWorldRim,
    };
  }

  public update(
    dt: number,
    elapsed: number,
    actorPos: THREE.Vector3,
    actorYaw: number,
    actorRadius: number,
    actorRole: string,
    zone: SceneZone,
    collision: CollisionWorld,
    input: ExplorationInput
  ): { x: number; y: number; z: number; yaw: number; state: ExplorationState; speedRatio: number } {
    if (this.skillCooldown > 0) this.skillCooldown = Math.max(0, this.skillCooldown - dt);
    if (this.burstCooldown > 0) this.burstCooldown = Math.max(0, this.burstCooldown - dt);
    if (this.dashBoostTimer > 0) this.dashBoostTimer = Math.max(0, this.dashBoostTimer - dt);
    if (this.rimToastCooldown > 0) this.rimToastCooldown = Math.max(0, this.rimToastCooldown - dt);
    if (this.splashTimer > 0) this.splashTimer = Math.max(0, this.splashTimer - dt);

    const hasInput = input.moveVec.lengthSq() > 0.0004;
    const inputMag = hasInput ? Math.min(1, input.moveVec.length()) : 0;
    if (hasInput) {
      this.tmpDir.copy(input.moveVec).normalize();
    } else {
      this.tmpDir.set(Math.sin(actorYaw), 0, Math.cos(actorYaw));
    }

    const groundY = collision.getGroundHeight(actorPos.x, actorPos.z);
    const waterSurface = zone === 'exterior' ? getWaterSurfaceHeight(actorPos.x, actorPos.z) : null;
    const waterDepth = zone === 'exterior' ? collision.getWaterDepth(actorPos.x, actorPos.z) : 0;

    // 1. Elemental Skill (R): Anemo Rose Dash & Sky Leap!
    if (input.skillPressed && this.skillCooldown <= 0) {
      this.skillCooldown = this.skillMaxCooldown;
      this.dashBoostTimer = 0.42;
      this.vy = Math.max(this.vy, zone === 'exterior' ? 14.5 : 8.5);
      this.grounded = false;
      this.swimming = false;
      if (zone === 'exterior') {
        this.gliding = true;
      }
      this.callbacks.onElementalSkill(actorPos);
    }

    // 2. Wind Current Detection (Auto-deploys Wind Glider and lifts player!)
    const windLift = zone === 'exterior' ? this.callbacks.getWindLiftAt(actorPos) : 0;
    if (windLift > 0) {
      if (!this.gliding) {
        this.gliding = true;
        this.callbacks.onGlideOpen();
      }
      this.grounded = false;
      this.swimming = false;
      this.vy = THREE.MathUtils.lerp(this.vy, windLift, Math.min(1, dt * 6.5));
      this.stamina = Math.min(this.maxStamina, this.stamina + dt * 16); // Wind currents restore stamina!
    }

    // 3. Jump & Mid-Air Wind Glider Toggle (Space)
    if (input.jumpPressed) {
      if (this.grounded || this.coyoteTimer > 0 || this.swimming) {
        this.vy = this.swimming ? 10.5 : 12.2;
        this.grounded = false;
        this.swimming = false;
        this.coyoteTimer = 0;
        this.callbacks.onJump();
      } else if (zone === 'exterior') {
        if (this.gliding) {
          this.gliding = false;
        } else if (this.stamina > 6) {
          this.gliding = true;
          if (this.vy < -2.2) this.vy = -2.2;
          this.callbacks.onGlideOpen();
        }
      }
    }

    // 4. Stamina & Horizontal Speed Selection
    const wantsSprint = input.sprintHeld && hasInput && this.stamina > 2 && !this.gliding;
    let moveSpeed = 0;

    if (this.gliding) {
      moveSpeed = hasInput ? 13.8 * inputMag : 6.2; // Forward glide cruise even with light input
      if (windLift <= 0) {
        this.stamina = Math.max(0, this.stamina - dt * 5.2);
        this.staminaDelay = 0.7;
        if (this.stamina <= 0.1) {
          this.gliding = false;
        }
      }
    } else if (this.swimming) {
      const swimFast = input.sprintHeld && this.stamina > 4;
      moveSpeed = hasInput ? (swimFast ? 7.6 : 4.8) * inputMag : 0;
      if (hasInput) {
        this.stamina = Math.max(0, this.stamina - dt * (swimFast ? 14 : 5.5));
        this.staminaDelay = 0.8;
      }
    } else if (wantsSprint || this.dashBoostTimer > 0) {
      moveSpeed = (this.dashBoostTimer > 0 ? 18.5 : 12.4) * (hasInput ? inputMag : 1);
      if (wantsSprint && this.dashBoostTimer <= 0) {
        this.stamina = Math.max(0, this.stamina - dt * 14.5);
        this.staminaDelay = 0.65;
      }
    } else if (hasInput) {
      moveSpeed = (waterDepth > 0.15 ? 4.8 : 6.2) * inputMag;
    }

    // Recover stamina when not draining
    if (!this.gliding && !wantsSprint && !(this.swimming && hasInput)) {
      if (this.staminaDelay > 0) {
        this.staminaDelay = Math.max(0, this.staminaDelay - dt);
      } else {
        this.stamina = Math.min(this.maxStamina, this.stamina + dt * 26);
      }
    }

    // 5. Horizontal Displacement & Zero-Air-Wall Collision Resolution
    let nextX = actorPos.x;
    let nextZ = actorPos.z;
    let nextYaw = actorYaw;
    this.lastHitWorldRim = false;

    if (moveSpeed > 0.01) {
      const step = moveSpeed * dt;
      const desiredX = actorPos.x + this.tmpDir.x * step;
      const desiredZ = actorPos.z + this.tmpDir.z * step;
      const res = collision.resolveMovement(desiredX, desiredZ, actorRadius, actorRole, actorPos.y);
      nextX = res.x;
      nextZ = res.z;
      this.lastHitWorldRim = res.hitWorldRim;
      if (res.hitWorldRim && this.rimToastCooldown <= 0) {
        this.rimToastCooldown = 4.0;
        this.callbacks.onWorldRimTouch();
      }
      if (hasInput || this.dashBoostTimer > 0) {
        const targetYaw = Math.atan2(this.tmpDir.x, this.tmpDir.z);
        let diff = targetYaw - nextYaw;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        const turnRate = this.gliding ? 5.2 : 11.5;
        nextYaw += diff * Math.min(1, dt * turnRate);
      }
    }
    this.currentSpeedMps = Math.hypot(nextX - actorPos.x, nextZ - actorPos.z) / Math.max(0.001, dt);

    // 6. Vertical Integration (Gravity, Gliding Lift, Slope Follow, Swimming Buoyancy)
    const newGroundY = collision.getGroundHeight(nextX, nextZ);
    const newWaterDepth = zone === 'exterior' ? collision.getWaterDepth(nextX, nextZ) : 0;
    const newWaterSurface = zone === 'exterior' ? getWaterSurfaceHeight(nextX, nextZ) : null;

    let nextY = actorPos.y;

    if (newWaterDepth > 0.78 && newWaterSurface !== null && actorPos.y <= newWaterSurface + 0.35 && !this.gliding) {
      // Smooth Swimming Mode (Genshin / GTA style!)
      this.swimming = true;
      this.grounded = false;
      const swimY = newWaterSurface - 0.62 + Math.sin(elapsed * 3.2) * 0.05;
      nextY = THREE.MathUtils.lerp(actorPos.y, swimY, Math.min(1, dt * 8));
      this.vy = 0;
      if (hasInput && this.splashTimer <= 0) {
        this.splashTimer = 0.45;
        this.callbacks.onSplash(new THREE.Vector3(nextX, newWaterSurface, nextZ));
      }
      // If stamina runs completely dry in deep water, rescue to last safe shore
      if (this.stamina <= 0.1) {
        nextX = this.lastSafeDryPos.x;
        nextZ = this.lastSafeDryPos.z;
        nextY = collision.getGroundHeight(nextX, nextZ);
        this.swimming = false;
        this.grounded = true;
        this.stamina = 40;
      }
    } else {
      this.swimming = false;
      if (this.grounded && windLift <= 0 && this.vy <= 0) {
        const drop = nextY - newGroundY;
        if (drop > 0.85) {
          // Walked off a cliff or high ledge -> start falling smoothly with coyote time!
          this.grounded = false;
          this.coyoteTimer = 0.14;
        } else {
          // Smoothly follow hill slopes up & down
          nextY = THREE.MathUtils.lerp(nextY, newGroundY, Math.min(1, dt * 18));
          if (Math.abs(nextY - newGroundY) < 0.03) nextY = newGroundY;
          this.coyoteTimer = 0.14;
          if (newWaterDepth <= 0.15) {
            this.lastSafeDryPos.set(nextX, newGroundY, nextZ);
          } else if (hasInput && this.splashTimer <= 0 && newWaterSurface !== null) {
            this.splashTimer = 0.55;
            this.callbacks.onSplash(new THREE.Vector3(nextX, newWaterSurface, nextZ));
          }
        }
      } else {
        if (this.coyoteTimer > 0) this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
        if (this.gliding) {
          if (windLift <= 0) {
            this.vy = Math.max(-2.6, this.vy - 9.5 * dt);
          }
        } else {
          this.vy = Math.max(-34, this.vy - 27.5 * dt);
        }
        nextY += this.vy * dt;

        // Touchdown on terrain or water
        if (nextY <= newGroundY) {
          nextY = newGroundY;
          this.vy = 0;
          this.grounded = true;
          this.gliding = false;
        } else if (newWaterDepth > 0.78 && newWaterSurface !== null && nextY <= newWaterSurface - 0.35) {
          this.gliding = false;
          this.swimming = true;
          this.vy = 0;
          this.callbacks.onSplash(new THREE.Vector3(nextX, newWaterSurface, nextZ));
        }
      }
    }

    // 7. Animate 3D Rose Starlight Wind Glider Wings!
    this.gliderGroup.visible = this.gliding && zone === 'exterior';
    if (this.gliderGroup.visible) {
      const flap = Math.sin(elapsed * (windLift > 0 ? 11.0 : 4.2)) * (windLift > 0 ? 0.28 : 0.11);
      this.leftWing.rotation.y = 0.34 + flap;
      this.leftWing.rotation.z = 0.14 + flap * 0.5;
      this.rightWing.rotation.y = -0.34 - flap;
      this.rightWing.rotation.z = -0.14 - flap * 0.5;
    }

    // Determine semantic animation state
    if (this.gliding) this.currentState = 'glide';
    else if (this.swimming) this.currentState = 'swim';
    else if (!this.grounded) this.currentState = 'jump';
    else if (wantsSprint || this.dashBoostTimer > 0) this.currentState = 'sprint';
    else if (hasInput) this.currentState = 'walk';
    else this.currentState = 'idle';

    const speedRatio = Math.min(2.0, this.currentSpeedMps / 5.2);
    return { x: nextX, y: nextY, z: nextZ, yaw: nextYaw, state: this.currentState, speedRatio };
  }

  public dispose(): void {
    for (const m of this.ownedMaterials) m.dispose();
    for (const g of this.ownedGeos) g.dispose();
  }
}
