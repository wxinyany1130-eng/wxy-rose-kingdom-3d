import * as THREE from 'three';
import type { VRM } from '@pixiv/three-vrm';
import type { AnimationState } from '../types';
import type { ExpressiveHeadHandle } from './FaceAndHeadBuilder';

export interface RigJoints {
  hips: THREE.Group;
  spine: THREE.Group;
  neck: THREE.Group;
  head: THREE.Group;
  leftShoulder?: THREE.Group;
  leftArm?: THREE.Group;
  leftForearm?: THREE.Group;
  rightShoulder?: THREE.Group;
  rightArm?: THREE.Group;
  rightForearm?: THREE.Group;
  leftUpperLeg?: THREE.Group;
  leftLowerLeg?: THREE.Group;
  rightUpperLeg?: THREE.Group;
  rightLowerLeg?: THREE.Group;
  hairBack?: THREE.Object3D;
  hairLeft?: THREE.Object3D;
  hairRight?: THREE.Object3D;
  cape?: THREE.Object3D;
  skirt?: THREE.Object3D;
}

export interface ExternalModelHandle {
  scene: THREE.Group;
  vrm: VRM | null;
  animations: THREE.AnimationClip[];
  dispose: () => void;
}

export class CharacterRig {
  public readonly root: THREE.Group;
  public readonly proceduralGroup: THREE.Group;
  public readonly joints: RigJoints;
  public readonly headHandle: ExpressiveHeadHandle;
  public nameplate: THREE.Sprite | null = null;

  private externalModel: ExternalModelHandle | null = null;
  private mixer: THREE.AnimationMixer | null = null;
  private state: AnimationState = 'idle';

  private blinkTimer: number;
  private blinkProgress = -1;
  private doubleBlinkPending = false;
  private lookYaw = 0;
  private lookPitch = 0;

  private readonly tmpLocalTarget = new THREE.Vector3();

  constructor(
    root: THREE.Group,
    proceduralGroup: THREE.Group,
    joints: RigJoints,
    headHandle: ExpressiveHeadHandle,
    blinkSeedOffset = 0
  ) {
    this.root = root;
    this.proceduralGroup = proceduralGroup;
    this.joints = joints;
    this.headHandle = headHandle;
    this.blinkTimer = 2.2 + (blinkSeedOffset % 2.4);
  }

  public setState(next: AnimationState): void {
    this.state = next;
  }

  public getState(): AnimationState {
    return this.state;
  }

  public hasExternalModel(): boolean {
    return this.externalModel !== null;
  }

  public attachExternalModel(handle: ExternalModelHandle): void {
    this.clearExternalModel();
    this.externalModel = handle;
    this.proceduralGroup.visible = false;
    this.root.add(handle.scene);

    if (handle.animations.length > 0) {
      this.mixer = new THREE.AnimationMixer(handle.scene);
      const action = this.mixer.clipAction(handle.animations[0]);
      action.play();
    }
  }

  public revertToProcedural(): void {
    this.clearExternalModel();
    this.proceduralGroup.visible = true;
  }

  private clearExternalModel(): void {
    if (this.mixer) {
      this.mixer.stopAllAction();
      this.mixer = null;
    }
    if (this.externalModel) {
      this.root.remove(this.externalModel.scene);
      this.externalModel.dispose();
      this.externalModel = null;
    }
  }

  public updateLookAt(dt: number, worldTarget: THREE.Vector3 | null): void {
    let desiredYaw = 0;
    let desiredPitch = 0;

    if (worldTarget) {
      this.tmpLocalTarget.copy(worldTarget);
      this.root.worldToLocal(this.tmpLocalTarget);
      const dy = this.tmpLocalTarget.y - 2.6;
      const horiz = Math.hypot(this.tmpLocalTarget.x, this.tmpLocalTarget.z);
      if (this.tmpLocalTarget.z > 0.15 && horiz > 0.01) {
        desiredYaw = THREE.MathUtils.clamp(
          Math.atan2(this.tmpLocalTarget.x, this.tmpLocalTarget.z),
          -0.55,
          0.55
        );
        desiredPitch = THREE.MathUtils.clamp(-Math.atan2(dy, horiz), -0.25, 0.25);
      }
    }

    const alpha = Math.min(1, dt * 6.0);
    this.lookYaw += (desiredYaw - this.lookYaw) * alpha;
    this.lookPitch += (desiredPitch - this.lookPitch) * alpha;

    if (this.proceduralGroup.visible) {
      this.joints.neck.rotation.y = this.lookYaw * 0.45;
      this.joints.head.rotation.y = this.lookYaw * 0.55;
      this.joints.head.rotation.x = this.lookPitch;
    } else if (this.externalModel?.vrm?.humanoid) {
      const headBone = this.externalModel.vrm.humanoid.getNormalizedBoneNode('head');
      if (headBone) {
        headBone.rotation.y = this.lookYaw * 0.65;
        headBone.rotation.x = this.lookPitch * 0.65;
      }
    }
  }

  public updateBlinkAndExternal(dt: number, _elapsed: number): void {
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0 && this.blinkProgress < 0) {
      this.blinkProgress = 0;
      this.blinkTimer = 2.6 + Math.random() * 2.8;
      this.doubleBlinkPending = Math.random() < 0.22;
    }

    let blinkAmount = 0;
    if (this.blinkProgress >= 0) {
      this.blinkProgress += dt / 0.16;
      if (this.blinkProgress >= 1) {
        if (this.doubleBlinkPending) {
          this.doubleBlinkPending = false;
          this.blinkProgress = 0;
        } else {
          this.blinkProgress = -1;
        }
      } else {
        blinkAmount = Math.sin(this.blinkProgress * Math.PI);
      }
    }

    if (this.proceduralGroup.visible) {
      const { leftEyelid, rightEyelid } = this.headHandle;
      const showLid = blinkAmount > 0.05;
      leftEyelid.visible = showLid;
      rightEyelid.visible = showLid;
      if (showLid) {
        const sy = 0.1 + blinkAmount * 0.92;
        leftEyelid.scale.y = sy;
        rightEyelid.scale.y = sy;
      }
    }

    if (this.externalModel) {
      if (this.mixer) {
        this.mixer.update(dt);
      }
      if (this.externalModel.vrm) {
        const em = this.externalModel.vrm.expressionManager;
        if (em) {
          em.setValue('blink', blinkAmount);
        }
        this.externalModel.vrm.update(dt);
      }
    }
  }

  public dispose(): void {
    this.clearExternalModel();
    this.headHandle.faceTexture.dispose();
    this.headHandle.eyelidMat.dispose();
  }
}
