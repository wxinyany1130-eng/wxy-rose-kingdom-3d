import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/addons/loaders/GLTFLoader.js';
import { VRMLoaderPlugin, VRMUtils, type VRM } from '@pixiv/three-vrm';
import type { CharacterRole, CharactersManifest } from '../types';
import type { ExternalModelHandle } from './CharacterRig';

export class CharacterModelLoader {
  private readonly loader: GLTFLoader;

  constructor() {
    this.loader = new GLTFLoader();
    this.loader.register((parser) => new VRMLoaderPlugin(parser));
  }

  private normalizeAndWrap(gltf: GLTF, targetHeight: number): ExternalModelHandle {
    const vrm = (gltf.userData.vrm as VRM | undefined) ?? null;
    const rootScene = vrm ? vrm.scene : gltf.scene;

    if (vrm) {
      VRMUtils.removeUnnecessaryVertices(rootScene);
      VRMUtils.combineSkeletons(rootScene);
      VRMUtils.rotateVRM0(vrm);
    }

    rootScene.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(rootScene);
    const size = new THREE.Vector3();
    box.getSize(size);
    const scale = size.y > 0.05 ? targetHeight / size.y : 1.0;

    const wrapper = new THREE.Group();
    rootScene.scale.setScalar(scale);
    rootScene.updateMatrixWorld(true);

    const scaledBox = new THREE.Box3().setFromObject(rootScene);
    rootScene.position.y -= scaledBox.min.y;

    rootScene.traverse((obj) => {
      if ((obj as THREE.Mesh).isMesh) {
        obj.castShadow = true;
        obj.receiveShadow = true;
      }
    });

    wrapper.add(rootScene);

    return {
      scene: wrapper,
      vrm,
      animations: gltf.animations || [],
      dispose() {
        wrapper.traverse((obj) => {
          const mesh = obj as THREE.Mesh;
          if (!mesh.isMesh) return;
          mesh.geometry?.dispose();
          const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
          for (const m of mats) m?.dispose();
        });
      },
    };
  }

  public async loadFromUrl(url: string, targetHeight: number): Promise<ExternalModelHandle> {
    const gltf = await this.loader.loadAsync(url);
    return this.normalizeAndWrap(gltf, targetHeight);
  }

  public async loadFromFile(file: File, targetHeight: number): Promise<ExternalModelHandle> {
    const blobUrl = URL.createObjectURL(file);
    try {
      const gltf = await this.loader.loadAsync(blobUrl);
      return this.normalizeAndWrap(gltf, targetHeight);
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
  }

  public async fetchManifest(): Promise<CharactersManifest | null> {
    if (window.location.protocol === 'file:') return null;
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}models/characters.json`);
      if (!res.ok) return null;
      return (await res.json()) as CharactersManifest;
    } catch {
      return null;
    }
  }

  public async loadConfiguredSlots(
    onSlotLoaded: (role: CharacterRole, handle: ExternalModelHandle) => void
  ): Promise<void> {
    const manifest = await this.fetchManifest();
    if (!manifest) return;

    const roles: CharacterRole[] = ['queen', 'shangze', 'dandan', 'wenxing', 'shanshan', 'jin'];
    await Promise.all(
      roles.map(async (role) => {
        const cfg = manifest[role];
        if (!cfg || !cfg.url) return;
        try {
          const height = cfg.targetHeight * (cfg.scaleMultiplier ?? 1);
          const handle = await this.loadFromUrl(cfg.url, height);
          onSlotLoaded(role, handle);
        } catch {
          // Keep built-in procedural character if external URL fails
        }
      })
    );
  }
}
