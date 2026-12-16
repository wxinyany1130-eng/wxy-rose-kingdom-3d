import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { getBaseTerrainHeight } from '../scene/WorldRegions';
import type { CameraPreset, CameraPresetKey, ControlMode, SceneZone } from '../types';

export const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  overview: { label: '全景总览', zone: 'exterior', target: [0, 8.0, 2.5], theta: 0.44, phi: 1.15, radius: 56 },
  aerial: { label: '高空俯瞰全境', zone: 'exterior', target: [0, 12.0, 0], theta: 0.55, phi: 0.72, radius: 195 },
  princess: { label: '公主高塔', zone: 'exterior', target: [-7.3, 14.0, 10.8], theta: 0.28, phi: 1.38, radius: 11.2 },
  prince: { label: '王子马车', zone: 'exterior', target: [9.5, 2.8, 24.0], theta: 0.78, phi: 1.24, radius: 17.0 },
  gate: { label: '城堡正门', zone: 'exterior', target: [0, 5.2, 9.5], theta: 0.08, phi: 1.28, radius: 19.0 },
  garden: { label: '玫瑰花园', zone: 'exterior', target: [-15, 3.2, 18.5], theta: -0.58, phi: 1.18, radius: 34.0 },
  kingdom: { label: '远眺小镇', zone: 'exterior', target: [34, 4.8, -52], theta: 0.56, phi: 1.18, radius: 36.0 },
  town: { label: '玫瑰谷小镇', zone: 'exterior', target: [38, 3.2, -58], theta: 0.45, phi: 1.12, radius: 34.0 },
  riviera: { label: '绯红海滨大道', zone: 'exterior', target: [-102, 4.5, 118], theta: 0.52, phi: 1.14, radius: 48.0 },
  highlands: { label: '风语风车圣崖', zone: 'exterior', target: [-126, 26.0, -94], theta: 0.65, phi: 1.14, radius: 46.0 },
  sakura: { label: '樱雪星镜秘境', zone: 'exterior', target: [142, 8.5, 22], theta: -0.58, phi: 1.12, radius: 44.0 },
  frost_peak: { label: '凛冬雪晶冰宫', zone: 'exterior', target: [8, 32.0, -172], theta: 0.25, phi: 1.14, radius: 44.0 },
  sunfield: { label: '薰衣草庄园', zone: 'exterior', target: [126, 12.0, 136], theta: -0.68, phi: 1.14, radius: 48.0 },
  dance: { label: '花园起舞', zone: 'exterior', target: [-12.5, 2.4, 25.5], theta: 0.18, phi: 1.36, radius: 12.2 },
  hall: { label: '城堡大厅', zone: 'interior', target: [0, 2.2, 2.5], theta: 0.0, phi: 1.05, radius: 22.0 },
  suite_queen: { label: '皇室金碧套房', zone: 'interior', target: [0, 2.0, -15.5], theta: 0.0, phi: 1.04, radius: 17.5 },
  suite_dandan: { label: '粉钻花蛋房', zone: 'interior', target: [-19.0, 2.0, 2.0], theta: 0.12, phi: 1.05, radius: 17.5 },
  suite_shanshan: { label: '紫粉库洛米房', zone: 'interior', target: [19.0, 2.0, 2.0], theta: -0.12, phi: 1.05, radius: 17.5 },
};

interface CameraTransition {
  target: THREE.Vector3;
  theta: number;
  phi: number;
  radius: number;
}

export interface CameraDynamicState {
  speedRatio?: number; // 0..3 for GTA/Genshin speed FOV surge
  isDriving?: boolean;
  isGliding?: boolean;
  vehicleYaw?: number;
}

export class CameraController {
  public readonly controls: OrbitControls;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private transition: CameraTransition | null = null;
  private mode: ControlMode = 'play';
  private zone: SceneZone = 'exterior';
  private autoRotate = false;

  // Smooth Action-RPG Play Mode spherical orbit state
  private readonly playTarget = new THREE.Vector3(-17.1, 2.75, 25.15);
  private readonly desiredTarget = new THREE.Vector3(-17.1, 2.75, 25.15);
  private playTheta = 0.24;
  private desiredTheta = 0.24;
  private playPhi = 1.2;
  private desiredPhi = 1.2;
  private playRadius = 14.5;
  private desiredRadius = 14.5;
  private currentFov = 48;
  private manualLookCooldown = 0;

  private minDistance = 5.0;
  private maxDistance = 260;
  private maxPolar = Math.PI * 0.485;

  // Independent look pointer tracking so Left Joystick + Right Drag work simultaneously at 60fps
  private readonly activePointers = new Map<number, { x: number; y: number }>();
  private lookPointerId: number | null = null;
  private prevPinchDist: number | null = null;

  private readonly spherical = new THREE.Spherical();
  private readonly tmpOffset = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpStep = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.domElement = domElement;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.minDistance = 5.0;
    this.controls.maxDistance = 260;
    this.controls.minPolarAngle = 0.16;
    this.controls.maxPolarAngle = Math.PI * 0.485;
    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = 1.4;
    this.controls.enabled = false;

    this.tmpOffset.setFromSphericalCoords(this.playRadius, this.playPhi, this.playTheta);
    this.camera.position.copy(this.playTarget).add(this.tmpOffset);
    this.camera.lookAt(this.playTarget);

    this.controls.addEventListener('start', () => {
      this.transition = null;
    });

    this.bindPlayLookEvents();
  }

  private bindPlayLookEvents(): void {
    const onPointerDown = (e: PointerEvent) => {
      if (this.mode !== 'play') return;
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      this.activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this.activePointers.size === 1) {
        this.lookPointerId = e.pointerId;
        this.prevPinchDist = null;
      } else if (this.activePointers.size === 2) {
        this.lookPointerId = null;
        this.prevPinchDist = this.computePinchDistance();
      }
      this.transition = null;
    };

    const onPointerMove = (e: PointerEvent) => {
      if (this.mode !== 'play') return;
      const prev = this.activePointers.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      prev.x = e.clientX;
      prev.y = e.clientY;

      if (this.activePointers.size === 1 && e.pointerId === this.lookPointerId) {
        this.desiredTheta -= dx * 0.0068;
        this.desiredPhi = THREE.MathUtils.clamp(this.desiredPhi - dy * 0.0052, 0.28, this.maxPolar);
        this.manualLookCooldown = 1.8;
      } else if (this.activePointers.size === 2 && this.prevPinchDist !== null) {
        const dist = this.computePinchDistance();
        if (dist !== null && dist > 10) {
          const factor = this.prevPinchDist / dist;
          this.desiredRadius = THREE.MathUtils.clamp(
            this.desiredRadius * factor,
            this.minDistance,
            this.maxDistance
          );
          this.prevPinchDist = dist;
        }
      }
    };

    const onPointerUpOrCancel = (e: PointerEvent) => {
      this.activePointers.delete(e.pointerId);
      if (this.lookPointerId === e.pointerId) this.lookPointerId = null;
      if (this.activePointers.size < 2) this.prevPinchDist = null;
      if (this.activePointers.size === 1) {
        this.lookPointerId = this.activePointers.keys().next().value ?? null;
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (this.mode !== 'play') return;
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 0.91;
      this.desiredRadius = THREE.MathUtils.clamp(
        this.desiredRadius * factor,
        this.minDistance,
        this.maxDistance
      );
    };

    this.domElement.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUpOrCancel);
    window.addEventListener('pointercancel', onPointerUpOrCancel);
    this.domElement.addEventListener('wheel', onWheel, { passive: false });
  }

  private computePinchDistance(): number | null {
    const pts = Array.from(this.activePointers.values());
    if (pts.length < 2) return null;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  public setZone(zone: SceneZone): void {
    this.zone = zone;
    if (zone === 'interior') {
      this.minDistance = 4.2;
      this.maxDistance = 12.5;
      this.maxPolar = Math.PI * 0.42;
      this.controls.minDistance = 4.2;
      this.controls.maxDistance = 24;
      this.controls.maxPolarAngle = Math.PI * 0.44;
    } else {
      this.minDistance = 5.5;
      this.maxDistance = 260;
      this.maxPolar = Math.PI * 0.485;
      this.controls.minDistance = 5.5;
      this.controls.maxDistance = 260;
      this.controls.maxPolarAngle = Math.PI * 0.485;
    }
    this.desiredRadius = THREE.MathUtils.clamp(this.desiredRadius, this.minDistance, this.maxDistance);
    this.playRadius = THREE.MathUtils.clamp(this.playRadius, this.minDistance, this.maxDistance);
  }

  public snapToActor(actorPos: THREE.Vector3, zone: SceneZone): void {
    this.setZone(zone);
    this.transition = null;
    this.desiredTarget.set(actorPos.x, actorPos.y + 2.25, actorPos.z);
    this.playTarget.copy(this.desiredTarget);
    this.desiredPhi = zone === 'interior' ? 1.04 : 1.2;
    this.playPhi = this.desiredPhi;
    this.desiredRadius = zone === 'interior' ? 7.4 : 14.2;
    this.playRadius = this.desiredRadius;

    if (this.mode === 'free') {
      this.controls.target.copy(this.playTarget);
      this.tmpOffset.setFromSphericalCoords(this.playRadius, this.playPhi, this.playTheta);
      this.camera.position.copy(this.playTarget).add(this.tmpOffset);
      this.controls.update();
    } else {
      this.tmpOffset.setFromSphericalCoords(this.playRadius, this.playPhi, this.playTheta);
      this.camera.position.copy(this.playTarget).add(this.tmpOffset);
      this.camera.lookAt(this.playTarget);
    }
  }

  public setMode(mode: ControlMode, actorPos?: THREE.Vector3, zone: SceneZone = this.zone): void {
    this.mode = mode;
    this.setZone(zone);
    if (mode === 'free') {
      this.controls.target.copy(this.playTarget);
      this.controls.enabled = true;
      this.controls.enablePan = true;
      this.controls.autoRotate = this.autoRotate;
      this.controls.update();
    } else {
      this.controls.enabled = false;
      this.controls.enablePan = false;
      if (actorPos) {
        this.tmpOffset.subVectors(this.camera.position, this.controls.target);
        this.spherical.setFromVector3(this.tmpOffset);
        this.desiredTheta = this.spherical.theta;
        this.playTheta = this.spherical.theta;
        this.desiredPhi = zone === 'interior' ? 1.04 : 1.2;
        this.playPhi = THREE.MathUtils.clamp(this.spherical.phi, 0.3, this.maxPolar);
        this.desiredRadius = zone === 'interior' ? 7.4 : 14.2;
        this.playRadius = THREE.MathUtils.clamp(this.spherical.radius, this.minDistance, this.maxDistance);
        this.playTarget.copy(this.controls.target);
        this.desiredTarget.set(actorPos.x, actorPos.y + 2.25, actorPos.z);
      }
    }
  }

  public applyPreset(key: CameraPresetKey): CameraPreset {
    const p = CAMERA_PRESETS[key];
    this.setZone(p.zone);
    this.transition = {
      target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
      theta: p.theta,
      phi: p.phi,
      radius: p.radius,
    };
    return p;
  }

  public setAutoRotate(enabled: boolean): void {
    this.autoRotate = enabled;
    this.controls.autoRotate = enabled;
  }

  public zoomBy(factor: number): void {
    if (this.mode === 'play') {
      this.desiredRadius = THREE.MathUtils.clamp(
        this.desiredRadius * factor,
        this.minDistance,
        this.maxDistance
      );
      return;
    }
    this.tmpOffset.subVectors(this.camera.position, this.controls.target);
    this.spherical.setFromVector3(this.tmpOffset);
    const currentRadius = this.transition ? this.transition.radius : this.spherical.radius;
    const nextRadius = THREE.MathUtils.clamp(
      currentRadius * factor,
      this.minDistance,
      this.maxDistance
    );
    this.transition = {
      target: this.transition ? this.transition.target : this.controls.target.clone(),
      theta: this.transition ? this.transition.theta : this.spherical.theta,
      phi: this.transition ? this.transition.phi : this.spherical.phi,
      radius: nextRadius,
    };
  }

  public rotateAzimuth(deltaRad: number): void {
    if (this.mode === 'play') {
      this.desiredTheta += deltaRad;
      return;
    }
    this.tmpOffset.subVectors(this.camera.position, this.controls.target);
    this.spherical.setFromVector3(this.tmpOffset);
    this.transition = {
      target: this.transition ? this.transition.target : this.controls.target.clone(),
      theta: (this.transition ? this.transition.theta : this.spherical.theta) + deltaRad,
      phi: this.transition ? this.transition.phi : this.spherical.phi,
      radius: this.transition ? this.transition.radius : this.spherical.radius,
    };
  }

  public panFree(moveF: number, moveR: number, dt: number): void {
    if (moveF === 0 && moveR === 0) return;
    this.transition = null;
    this.camera.getWorldDirection(this.tmpForward);
    this.tmpForward.y = 0;
    if (this.tmpForward.lengthSq() > 0.0001) this.tmpForward.normalize();
    this.tmpRight.crossVectors(this.tmpForward, this.upVec).normalize();

    const speed = 42 * dt;
    this.tmpStep.set(0, 0, 0);
    this.tmpStep.addScaledVector(this.tmpForward, moveF * speed);
    this.tmpStep.addScaledVector(this.tmpRight, moveR * speed);
    this.controls.target.add(this.tmpStep);
    this.camera.position.add(this.tmpStep);
  }

  public getMovementBasis(): { forward: THREE.Vector3; right: THREE.Vector3 } {
    this.camera.getWorldDirection(this.tmpForward);
    this.tmpForward.y = 0;
    if (this.tmpForward.lengthSq() > 0.0001) this.tmpForward.normalize();
    this.tmpRight.crossVectors(this.tmpForward, this.upVec).normalize();
    return { forward: this.tmpForward, right: this.tmpRight };
  }

  /** Returns camera facing heading angle in radians (0 = +Z South, PI = -Z North). */
  public getCameraHeadingRad(): number {
    this.camera.getWorldDirection(this.tmpForward);
    return Math.atan2(this.tmpForward.x, this.tmpForward.z);
  }

  private clampInteriorCamera(camPos: THREE.Vector3, targetPos: THREE.Vector3): void {
    // Softly prevent camera from clipping outside interior castle walls!
    let minX = -10.2;
    let maxX = 10.2;
    let minZ = -7.2;
    let maxZ = 12.2;
    if (targetPos.z < -8.0 && Math.abs(targetPos.x) <= 10.6) {
      minX = -9.1;
      maxX = 9.1;
      minZ = -21.8;
      maxZ = -7.8;
    } else if (targetPos.x < -10.8) {
      minX = -25.8;
      maxX = -11.2;
      minZ = -6.0;
      maxZ = 9.8;
    } else if (targetPos.x > 10.8) {
      minX = 11.2;
      maxX = 25.8;
      minZ = -6.0;
      maxZ = 9.8;
    }
    camPos.x = THREE.MathUtils.clamp(camPos.x, minX, maxX);
    camPos.z = THREE.MathUtils.clamp(camPos.z, minZ, maxZ);
    camPos.y = THREE.MathUtils.clamp(camPos.y, 1.5, 8.2);
  }

  public update(
    dt: number,
    mode: ControlMode,
    actorPos: THREE.Vector3,
    dyn?: CameraDynamicState
  ): void {
    if (this.manualLookCooldown > 0) {
      this.manualLookCooldown = Math.max(0, this.manualLookCooldown - dt);
    }

    // Dynamic AAA Speed FOV (smoothly widens from 48° up to 64° during nitro supercar / gliding!)
    const speedRatio = dyn?.speedRatio ?? 0;
    const targetFov = mode === 'play' ? 48 + Math.min(16, speedRatio * 5.2 + (dyn?.isGliding ? 4.5 : 0)) : 46;
    if (Math.abs(targetFov - this.currentFov) > 0.05) {
      this.currentFov += (targetFov - this.currentFov) * Math.min(1, dt * 6.5);
      this.camera.fov = this.currentFov;
      this.camera.updateProjectionMatrix();
    }

    if (mode === 'play') {
      if (this.autoRotate && this.lookPointerId === null) {
        this.desiredTheta += dt * 0.42;
      }

      // GTA-style gentle chase-cam alignment behind driving vehicle when player isn't dragging mouse
      if (dyn?.isDriving && dyn.vehicleYaw !== undefined && this.lookPointerId === null && this.manualLookCooldown <= 0) {
        const behindTheta = dyn.vehicleYaw + Math.PI;
        let diff = behindTheta - this.desiredTheta;
        while (diff > Math.PI) diff -= Math.PI * 2;
        while (diff < -Math.PI) diff += Math.PI * 2;
        this.desiredTheta += diff * Math.min(1, dt * 2.4);
      }

      const targetRadiusBonus = dyn?.isDriving ? 3.5 : dyn?.isGliding ? 2.2 : 0;
      const effectiveDesiredRadius = THREE.MathUtils.clamp(
        this.desiredRadius + targetRadiusBonus,
        this.minDistance,
        this.maxDistance
      );

      this.desiredTarget.set(actorPos.x, actorPos.y + (dyn?.isDriving ? 2.1 : 2.25), actorPos.z);
      const smooth = 1 - Math.exp(-12.5 * dt);
      this.playTarget.lerp(this.desiredTarget, smooth);
      this.playTheta += (this.desiredTheta - this.playTheta) * smooth;
      this.playPhi += (this.desiredPhi - this.playPhi) * smooth;
      this.playRadius += (effectiveDesiredRadius - this.playRadius) * smooth;

      this.tmpOffset.setFromSphericalCoords(this.playRadius, this.playPhi, this.playTheta);
      this.camera.position.copy(this.playTarget).add(this.tmpOffset);

      if (this.zone === 'interior') {
        this.clampInteriorCamera(this.camera.position, this.playTarget);
      } else {
        // Exterior terrain anti-clip: keep camera cleanly above hills & water!
        const camGround = getBaseTerrainHeight(this.camera.position.x, this.camera.position.z);
        const minCamY = Math.max(camGround + 0.9, 0.85);
        if (this.camera.position.y < minCamY) {
          this.camera.position.y = minCamY;
        }
      }

      this.camera.lookAt(this.playTarget);
      return;
    }

    if (this.transition) {
      const alpha = Math.min(1, dt * 6.5);
      this.controls.target.lerp(this.transition.target, alpha);
      this.tmpOffset.subVectors(this.camera.position, this.controls.target);
      this.spherical.setFromVector3(this.tmpOffset);

      let dTheta = this.transition.theta - this.spherical.theta;
      while (dTheta > Math.PI) dTheta -= Math.PI * 2;
      while (dTheta < -Math.PI) dTheta += Math.PI * 2;

      this.spherical.theta += dTheta * alpha;
      this.spherical.phi += (this.transition.phi - this.spherical.phi) * alpha;
      this.spherical.radius += (this.transition.radius - this.spherical.radius) * alpha;

      this.tmpOffset.setFromSpherical(this.spherical);
      this.camera.position.copy(this.controls.target).add(this.tmpOffset);

      if (
        this.controls.target.distanceTo(this.transition.target) < 0.05 &&
        Math.abs(dTheta) < 0.005 &&
        Math.abs(this.transition.radius - this.spherical.radius) < 0.08
      ) {
        this.transition = null;
      }
    }
    this.controls.update();
  }

  public dispose(): void {
    this.controls.dispose();
  }
}
