import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export interface BatchResult {
  beforeMeshes: number;
  afterMeshes: number;
  savedDrawCalls: number;
}

interface BatchBucket {
  mat: THREE.Material;
  castShadow: boolean;
  receiveShadow: boolean;
  geos: THREE.BufferGeometry[];
}

const tmpBox = new THREE.Box3();
const tmpSize = new THREE.Vector3();

function flipWindingNonIndexed(geo: THREE.BufferGeometry): void {
  const attrs = ['position', 'normal', 'uv'] as const;
  const posAttr = geo.getAttribute('position');
  if (!posAttr) return;
  const count = posAttr.count;
  for (const name of attrs) {
    const attr = geo.getAttribute(name) as THREE.BufferAttribute | undefined;
    if (!attr) continue;
    const itemSize = attr.itemSize;
    const arr = attr.array as Float32Array;
    for (let i = 0; i + 2 < count; i += 3) {
      const i1 = (i + 1) * itemSize;
      const i2 = (i + 2) * itemSize;
      for (let k = 0; k < itemSize; k++) {
        const tmp = arr[i1 + k];
        arr[i1 + k] = arr[i2 + k];
        arr[i2 + k] = tmp;
      }
    }
    attr.needsUpdate = true;
  }
}

function normalizeForMerge(
  sourceGeo: THREE.BufferGeometry,
  localMat: THREE.Matrix4
): THREE.BufferGeometry | null {
  if (!sourceGeo.attributes.position || sourceGeo.attributes.position.count === 0) {
    return null;
  }
  const g = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo.clone();
  g.morphAttributes = {};
  if (!g.attributes.normal) {
    g.computeVertexNormals();
  }
  g.applyMatrix4(localMat);

  if (localMat.determinant() < 0) {
    flipWindingNonIndexed(g);
  }

  const vertCount = g.attributes.position.count;
  if (!g.attributes.uv) {
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(vertCount * 2), 2));
  }

  for (const attrName of Object.keys(g.attributes)) {
    if (attrName !== 'position' && attrName !== 'normal' && attrName !== 'uv') {
      g.deleteAttribute(attrName);
    }
  }
  return g;
}

/**
 * Merges static non-instanced meshes under `root` by `(material, castShadow, receiveShadow)`
 * while preserving animated subtrees tagged with `userData.__noBatch = true` and disabling
 * costly micro-shadows on tiny decorative parts.
 */
export function batchStaticMeshes(
  root: THREE.Object3D,
  options?: { minCastShadowSize?: number }
): BatchResult {
  const minShadowDiag = options?.minCastShadowSize ?? 0.72;
  root.updateMatrixWorld(true);
  const rootInv = root.matrixWorld.clone().invert();
  const localMat = new THREE.Matrix4();

  const candidates: THREE.Mesh[] = [];
  const walk = (node: THREE.Object3D) => {
    if (node !== root && node.userData.__noBatch === true) {
      return;
    }
    const asMesh = node as THREE.Mesh;
    if (
      asMesh.isMesh &&
      !(asMesh as THREE.InstancedMesh).isInstancedMesh &&
      !(asMesh as THREE.SkinnedMesh).isSkinnedMesh &&
      !asMesh.userData.__isEffect &&
      !asMesh.userData.__isWireOverlay &&
      !Array.isArray(asMesh.material) &&
      asMesh.geometry instanceof THREE.BufferGeometry
    ) {
      candidates.push(asMesh);
    }
    for (const child of node.children) {
      walk(child);
    }
  };
  walk(root);

  if (candidates.length <= 1) {
    return {
      beforeMeshes: candidates.length,
      afterMeshes: candidates.length,
      savedDrawCalls: 0,
    };
  }

  const buckets = new Map<string, BatchBucket>();
  const toRemove: THREE.Mesh[] = [];

  for (const mesh of candidates) {
    localMat.multiplyMatrices(rootInv, mesh.matrixWorld);
    const cloned = normalizeForMerge(mesh.geometry, localMat);
    if (!cloned) continue;

    let shouldCast = mesh.castShadow;
    if (shouldCast && minShadowDiag > 0) {
      tmpBox.setFromObject(mesh);
      tmpBox.getSize(tmpSize);
      if (tmpSize.length() < minShadowDiag) {
        shouldCast = false;
      }
    }

    const singleMat = mesh.material as THREE.Material;
    const key = `${singleMat.uuid}|${shouldCast ? 1 : 0}|${mesh.receiveShadow ? 1 : 0}`;
    let bucket = buckets.get(key);
    if (!bucket) {
      const freshBucket: BatchBucket = {
        mat: singleMat,
        castShadow: shouldCast,
        receiveShadow: mesh.receiveShadow,
        geos: [],
      };
      buckets.set(key, freshBucket);
      bucket = freshBucket;
    }
    bucket.geos.push(cloned);
    toRemove.push(mesh);
  }

  let afterMeshes = 0;
  for (const bucket of buckets.values()) {
    if (bucket.geos.length === 0) continue;
    let merged: THREE.BufferGeometry | null = null;
    if (bucket.geos.length === 1) {
      merged = bucket.geos[0];
    } else {
      merged = mergeGeometries(bucket.geos, false);
      for (const tempGeo of bucket.geos) tempGeo.dispose();
    }
    if (!merged) continue;
    merged.computeBoundingBox();
    merged.computeBoundingSphere();

    const batchMesh = new THREE.Mesh(merged, bucket.mat);
    batchMesh.castShadow = bucket.castShadow;
    batchMesh.receiveShadow = bucket.receiveShadow;
    batchMesh.frustumCulled = true;
    root.add(batchMesh);
    afterMeshes++;
  }

  for (const mesh of toRemove) {
    mesh.parent?.remove(mesh);
  }

  const beforeMeshes = toRemove.length;
  return {
    beforeMeshes,
    afterMeshes,
    savedDrawCalls: Math.max(0, beforeMeshes - afterMeshes),
  };
}
