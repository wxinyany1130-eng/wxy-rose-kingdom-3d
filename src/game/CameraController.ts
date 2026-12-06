import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CameraPreset, CameraPresetKey, ControlMode, SceneZone } from '../types';

export const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  overview: { label: '全景总览', zone: 'exterior', target: [0, 8.0, 2.5], theta: 0.44, phi: 1.15, radius: 56 },
  princess: { label: '公主高塔', zone: 'exterior', target: [-7.3, 14.0, 10.8], theta: 0.28, phi: 1.38, radius: 11.2 },
  prince: { label: '王子马车', zone: 'exterior', target: [9.5, 2.8, 24.0], theta: 0.78, phi: 1.24, radius: 17.0 },
  gate: { label: '城堡正门', zone: 'exterior', target: [0, 5.2, 9.5], theta: 0.08, phi: 1.28, radius: 19.0 },
  garden: { label: '玫瑰花园', zone: 'exterior', target: [-15, 3.2, 18.5], theta: -0.58, phi: 1.18, radius: 34.0 },
  kingdom: { label: '远眺小镇', zone: 'exterior', target: [34, 4.8, -52], theta: 0.56, phi: 1.18, radius: 36.0 },
  town: { label: '玫瑰谷小镇', zone: 'exterior', target: [38, 3.2, -58], theta: 0.45, phi: 1.12, radius: 34.0 },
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

export class CameraController {
  public readonly controls: OrbitControls;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly domElement: HTMLElement;
  private transition: CameraTransition | null = null;
  private mode: ControlMode = 'play';
  private zone: SceneZone = 'exterior';
  private autoRotate = false;

  // Dedicated smooth Action-RPG Play Mode spherical orbit state (OrbitControls disabled in Play Mode!)
  private readonly playTarget = new THREE.Vector3(-17.1, 2.75, 25.15);
  private readonly desiredTarget = new THREE.Vector3(-17.1, 2.75, 25.15);
  private playTheta = 0.24;
  private desiredTheta = 0.24;
  private playPhi = 1.2;
  private desiredPhi = 1.2;
  private playRadius = 14.5;
  private desiredRadius = 14.5;

  private minDistance = 6.0;
  private maxDistance = 145;
  private maxPolar = Math.PI * 0.48;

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
    this.controls.minDistance = 6.0;
    this.controls.maxDistance = 145;
    this.controls.minPolarAngle = 0.16;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = 1.4;
    this.controls.enabled = false; // Play Mode uses smooth native look controller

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
      this.minDistance = 4.5;
      this.maxDistance = 15.5;
      this.maxPolar = Math.PI * 0.43;
      this.controls.minDistance = 4.5;
      this.controls.maxDistance = 26;
      this.controls.maxPolarAngle = Math.PI * 0.44;
    } else {
      this.minDistance = 6.0;
      this.maxDistance = 145;
      this.maxPolar = Math.PI * 0.48;
      this.controls.minDistance = 6.0;
      this.controls.maxDistance = 145;
      this.controls.maxPolarAngle = Math.PI * 0.48;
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
    this.desiredRadius = zone === 'interior' ? 7.8 : 14.2;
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
        this.desiredRadius = zone === 'interior' ? 7.8 : 14.2;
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

    const speed = 26 * dt;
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

  public update(dt: number, mode: ControlMode, actorPos: THREE.Vector3): void {
    if (mode === 'play') {
      if (this.autoRotate && this.lookPointerId === null) {
        this.desiredTheta += dt * 0.42;
      }
      this.desiredTarget.set(actorPos.x, actorPos.y + 2.25, actorPos.z);
      const smooth = 1 - Math.exp(-12.5 * dt);
      this.playTarget.lerp(this.desiredTarget, smooth);
      this.playTheta += (this.desiredTheta - this.playTheta) * smooth;
      this.playPhi += (this.desiredPhi - this.playPhi) * smooth;
      this.playRadius += (this.desiredRadius - this.playRadius) * smooth;

      this.tmpOffset.setFromSphericalCoords(this.playRadius, this.playPhi, this.playTheta);
      this.camera.position.copy(this.playTarget).add(this.tmpOffset);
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
