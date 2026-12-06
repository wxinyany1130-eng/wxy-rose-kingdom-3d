import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import type { CameraPreset, CameraPresetKey, ControlMode } from '../types';

export const CAMERA_PRESETS: Record<CameraPresetKey, CameraPreset> = {
  overview: { label: '全景总览', target: [0, 8.0, 2.5], theta: 0.44, phi: 1.15, radius: 56 },
  princess: { label: '公主房间', target: [-7.3, 14.0, 10.8], theta: 0.28, phi: 1.38, radius: 11.2 },
  prince: { label: '王子马车', target: [9.5, 2.8, 24.0], theta: 0.78, phi: 1.24, radius: 17.0 },
  gate: { label: '城堡正门', target: [0, 6.2, 9.0], theta: 0.08, phi: 1.28, radius: 22.0 },
  garden: { label: '玫瑰花园', target: [-15, 3.2, 18.5], theta: -0.58, phi: 1.18, radius: 34.0 },
  kingdom: { label: '远处小王国', target: [34, 4.8, -52], theta: 0.56, phi: 1.18, radius: 36.0 },
  dance: { label: '花园起舞', target: [-13.5, 2.4, 25.5], theta: 0.18, phi: 1.36, radius: 12.2 },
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
  private transition: CameraTransition | null = null;
  private readonly spherical = new THREE.Spherical();
  private readonly tmpOffset = new THREE.Vector3();
  private readonly tmpForward = new THREE.Vector3();
  private readonly tmpRight = new THREE.Vector3();
  private readonly tmpDesiredTarget = new THREE.Vector3();
  private readonly tmpStep = new THREE.Vector3();
  private readonly upVec = new THREE.Vector3(0, 1, 0);

  constructor(camera: THREE.PerspectiveCamera, domElement: HTMLElement) {
    this.camera = camera;
    this.controls = new OrbitControls(camera, domElement);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.085;
    this.controls.minDistance = 7.5;
    this.controls.maxDistance = 145;
    this.controls.minPolarAngle = 0.16;
    this.controls.maxPolarAngle = Math.PI * 0.48;
    this.controls.enablePan = false;
    this.controls.autoRotateSpeed = 1.4;

    // Initial Play-Mode third-person framing on wxy女王
    this.controls.target.set(-15.5, 2.6, 25.2);
    this.spherical.set(15.5, 1.24, 0.18);
    this.tmpOffset.setFromSpherical(this.spherical);
    this.camera.position.copy(this.controls.target).add(this.tmpOffset);
    this.controls.update();

    this.controls.addEventListener('start', () => {
      this.transition = null;
    });
  }

  public setMode(mode: ControlMode, queenPos?: THREE.Vector3): void {
    this.controls.enablePan = mode === 'free';
    if (mode === 'play' && queenPos) {
      this.tmpOffset.subVectors(this.camera.position, this.controls.target);
      this.spherical.setFromVector3(this.tmpOffset);
      this.transition = {
        target: new THREE.Vector3(queenPos.x, queenPos.y + 2.35, queenPos.z),
        theta: this.spherical.theta,
        phi: 1.24,
        radius: 14.5,
      };
    }
  }

  public applyPreset(key: CameraPresetKey): string {
    const p = CAMERA_PRESETS[key];
    this.transition = {
      target: new THREE.Vector3(p.target[0], p.target[1], p.target[2]),
      theta: p.theta,
      phi: p.phi,
      radius: p.radius,
    };
    return p.label;
  }

  public setAutoRotate(enabled: boolean): void {
    this.controls.autoRotate = enabled;
  }

  public zoomBy(factor: number): void {
    this.tmpOffset.subVectors(this.camera.position, this.controls.target);
    this.spherical.setFromVector3(this.tmpOffset);
    const currentRadius = this.transition ? this.transition.radius : this.spherical.radius;
    const nextRadius = THREE.MathUtils.clamp(
      currentRadius * factor,
      this.controls.minDistance,
      this.controls.maxDistance
    );
    this.transition = {
      target: this.transition ? this.transition.target : this.controls.target.clone(),
      theta: this.transition ? this.transition.theta : this.spherical.theta,
      phi: this.transition ? this.transition.phi : this.spherical.phi,
      radius: nextRadius,
    };
  }

  public rotateAzimuth(deltaRad: number): void {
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

  public update(dt: number, mode: ControlMode, queenPos: THREE.Vector3): void {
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
    } else if (mode === 'play') {
      this.tmpDesiredTarget.set(queenPos.x, queenPos.y + 2.35, queenPos.z);
      this.tmpStep.subVectors(this.tmpDesiredTarget, this.controls.target);
      const followAlpha = Math.min(1, dt * 8.5);
      this.tmpStep.multiplyScalar(followAlpha);
      this.controls.target.add(this.tmpStep);
      this.camera.position.add(this.tmpStep);
    }

    this.controls.update();
  }

  public dispose(): void {
    this.controls.dispose();
  }
}
