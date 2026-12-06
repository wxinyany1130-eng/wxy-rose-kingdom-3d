import * as THREE from 'three';
import type { PostProcessingPipeline } from '../engine/PostProcessing';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { RenderMode } from '../types';

export class ViewportModeController {
  private readonly worldGroup: THREE.Group;
  private readonly mats: PbrMaterialLibrary;
  private readonly postProcessing: PostProcessingPipeline;
  private readonly wireOverlays: THREE.Mesh[] = [];
  private currentMode: RenderMode = 'color';

  constructor(
    worldGroup: THREE.Group,
    mats: PbrMaterialLibrary,
    postProcessing: PostProcessingPipeline
  ) {
    this.worldGroup = worldGroup;
    this.mats = mats;
    this.postProcessing = postProcessing;
  }

  public getMode(): RenderMode {
    return this.currentMode;
  }

  private clearWireOverlays(): void {
    while (this.wireOverlays.length) {
      const w = this.wireOverlays.pop();
      if (w?.parent) w.parent.remove(w);
    }
  }

  public setMode(mode: RenderMode): void {
    this.currentMode = mode;
    this.clearWireOverlays();

    this.worldGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || mesh.userData.__isWireOverlay || mesh.userData.__isEffect) return;

      if (!mesh.userData.__origMaterial) {
        mesh.userData.__origMaterial = mesh.material;
      }
      const origMat = mesh.userData.__origMaterial as THREE.Material | THREE.Material[];

      if (mode === 'color') {
        mesh.material = origMat;
      } else if (mode === 'clay') {
        mesh.material = this.mats.clay;
      } else if (mode === 'wireframe') {
        mesh.material = this.mats.wireMat;
      } else if (mode === 'claywire') {
        mesh.material = this.mats.clay;
        if (!(mesh as THREE.InstancedMesh).isInstancedMesh) {
          const overlay = new THREE.Mesh(mesh.geometry, this.mats.wireOverlay);
          overlay.userData.__isWireOverlay = true;
          overlay.scale.set(1.002, 1.002, 1.002);
          mesh.add(overlay);
          this.wireOverlays.push(overlay);
        }
      }
    });

    this.postProcessing.setRenderMode(mode);
  }

  public reapplyCurrentMode(): void {
    this.setMode(this.currentMode);
  }

  public dispose(): void {
    this.clearWireOverlays();
  }
}
