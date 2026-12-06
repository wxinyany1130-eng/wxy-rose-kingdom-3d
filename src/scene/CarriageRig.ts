import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { buildExpressiveHead } from '../characters/FaceAndHeadBuilder';
import type { CollisionWorld } from './CollisionSystem';
import { addMesh } from './GeometryFactories';

export interface CarriageRigHandle {
  carriageRig: THREE.Group;
  update: (dt: number, elapsed: number, animateCarriage: boolean) => void;
  dispose: () => void;
}

interface HorseEntry {
  group: THREE.Group;
  legs: { upper: THREE.Group; lower: THREE.Group }[];
  tail: THREE.Mesh;
  phase: number;
}

export function buildCarriageRig(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  drivewayCurve: THREE.CatmullRomCurve3,
  maleHeadGeo: THREE.SphereGeometry,
  collision: CollisionWorld
): CarriageRigHandle {
  const carriageRig = new THREE.Group();
  worldGroup.add(carriageRig);

  const carriageGroup = new THREE.Group();
  carriageGroup.position.set(0, 0, -2.8);
  carriageRig.add(carriageGroup);

  addMesh(carriageGroup, new THREE.BoxGeometry(2.15, 0.24, 3.4), mats.gold, 0, 0.98, 0);
  const cabPts = [
    new THREE.Vector2(0.85, 0),
    new THREE.Vector2(1.22, 0.65),
    new THREE.Vector2(1.26, 1.45),
    new THREE.Vector2(0.92, 2.05),
    new THREE.Vector2(0.04, 2.32),
  ];
  const cabShell = addMesh(carriageGroup, new THREE.LatheGeometry(cabPts, 20), mats.gold, 0, 1.05, -0.25);
  cabShell.scale.set(0.95, 1.0, 1.25);
  addMesh(carriageGroup, new THREE.BoxGeometry(1.75, 1.25, 1.85), mats.carriageVelvet, 0, 2.05, -0.25);
  addMesh(carriageGroup, new THREE.SphereGeometry(0.28, 12, 10), mats.gold, 0, 3.45, -0.25);
  addMesh(carriageGroup, new THREE.SphereGeometry(0.15, 8, 8), mats.windowGlow, -1.04, 2.3, 1.05);
  addMesh(carriageGroup, new THREE.SphereGeometry(0.15, 8, 8), mats.windowGlow, 1.04, 2.3, 1.05);

  const wheels: THREE.Group[] = [];
  [
    [-1.18, 0.78, 1.15, 0.78],
    [1.18, 0.78, 1.15, 0.78],
    [-1.22, 1.02, -1.25, 1.02],
    [1.22, 1.02, -1.25, 1.02],
  ].forEach(([wx, wy, wz, wr]) => {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    addMesh(wg, new THREE.TorusGeometry(wr, 0.075, 10, 24), mats.gold, 0, 0, 0, 0, Math.PI / 2, 0);
    addMesh(wg, new THREE.CylinderGeometry(0.16, 0.16, 0.18, 12), mats.gold, 0, 0, 0, 0, 0, Math.PI / 2);
    for (let s = 0; s < 6; s++) {
      addMesh(wg, new THREE.CylinderGeometry(0.028, 0.028, wr * 1.94, 6), mats.gold, 0, 0, 0, (s * Math.PI) / 6, 0, 0);
    }
    carriageGroup.add(wg);
    wheels.push(wg);
  });

  // Prince on Coach Box holding curved golden reins
  const prince = new THREE.Group();
  prince.position.set(0, 1.55, 1.38);
  addMesh(prince, new THREE.CylinderGeometry(0.25, 0.29, 0.9, 14), mats.princeCoat, 0, 0.65, 0);
  addMesh(prince, new THREE.SphereGeometry(0.12, 8, 8), mats.gold, -0.28, 1.05, 0);
  addMesh(prince, new THREE.SphereGeometry(0.12, 8, 8), mats.gold, 0.28, 1.05, 0);
  const driverHead = buildExpressiveHead('wenxing', maleHeadGeo, 0.28);
  driverHead.headGroup.position.set(0, 1.32, 0);
  prince.add(driverHead.headGroup);
  addMesh(prince, new THREE.SphereGeometry(0.29, 14, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), mats.hair, 0, 1.38, -0.05, -0.2, 0, 0);
  addMesh(prince, new THREE.TorusGeometry(0.16, 0.032, 8, 16), mats.gold, 0, 1.54, 0, Math.PI / 2, 0, 0);
  const princeCape = addMesh(prince, new THREE.PlaneGeometry(0.85, 1.15, 6, 6), mats.princeCape, 0, 0.7, -0.36, 0.48, 0, 0);
  addMesh(prince, new THREE.CylinderGeometry(0.06, 0.052, 0.68, 8), mats.princeCoat, -0.3, 0.92, 0.28, 1.18, 0, 0.14);
  addMesh(prince, new THREE.CylinderGeometry(0.06, 0.052, 0.68, 8), mats.princeCoat, 0.3, 0.92, 0.28, 1.18, 0, -0.14);
  carriageGroup.add(prince);

  // Harness shafts & curved golden reins to horses
  addMesh(carriageRig, new THREE.CylinderGeometry(0.05, 0.05, 4.0, 8), mats.gold, -0.82, 1.12, 0.15, Math.PI / 2, 0, 0);
  addMesh(carriageRig, new THREE.CylinderGeometry(0.05, 0.05, 4.0, 8), mats.gold, 0.82, 1.12, 0.15, Math.PI / 2, 0, 0);
  [-0.82, 0.82].forEach((rx) => {
    const reinCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(rx * 0.35, 2.45, -1.05),
      new THREE.Vector3(rx * 0.72, 1.95, 1.0),
      new THREE.Vector3(rx, 2.25, 3.35),
    ]);
    addMesh(carriageRig, new THREE.TubeGeometry(reinCurve, 16, 0.025, 6, false), mats.gold, 0, 0, 0);
  });

  // Two Sculpted White Horses with 2-Joint Articulated Galloping Legs
  const horses: HorseEntry[] = [];
  [-0.86, 0.86].forEach((hx, idx) => {
    const hg = new THREE.Group();
    hg.position.set(hx, 0, 2.15);
    addMesh(hg, new THREE.CylinderGeometry(0.44, 0.48, 1.95, 16), mats.horseWhite, 0, 1.34, 0, Math.PI / 2, 0, 0);
    addMesh(hg, new THREE.SphereGeometry(0.46, 14, 12), mats.horseWhite, 0, 1.36, 0.92);
    addMesh(hg, new THREE.SphereGeometry(0.48, 14, 12), mats.horseWhite, 0, 1.34, -0.94);
    addMesh(hg, new THREE.CylinderGeometry(0.2, 0.34, 1.05, 12), mats.horseWhite, 0, 1.92, 1.12, 0.42, 0, 0);
    addMesh(hg, new THREE.BoxGeometry(0.32, 0.34, 0.74), mats.horseWhite, 0, 2.34, 1.48, 0.28, 0, 0);
    addMesh(hg, new THREE.ConeGeometry(0.06, 0.2, 6), mats.horseWhite, -0.1, 2.58, 1.32);
    addMesh(hg, new THREE.ConeGeometry(0.06, 0.2, 6), mats.horseWhite, 0.1, 2.58, 1.32);
    addMesh(hg, new THREE.BoxGeometry(0.98, 0.48, 0.75), mats.carriageVelvet, 0, 1.42, 0.05);
    addMesh(hg, new THREE.BoxGeometry(1.02, 0.12, 0.78), mats.gold, 0, 1.2, 0.05);
    const tail = addMesh(hg, new THREE.ConeGeometry(0.18, 1.08, 10), mats.horseWhite, 0, 1.22, -1.55, -0.58, 0, 0);

    const legs: { upper: THREE.Group; lower: THREE.Group }[] = [];
    [
      [-0.24, 0.7],
      [0.24, 0.7],
      [-0.24, -0.7],
      [0.24, -0.7],
    ].forEach(([lx, lz]) => {
      const upper = new THREE.Group();
      upper.position.set(lx, 1.22, lz);
      addMesh(upper, new THREE.CylinderGeometry(0.095, 0.075, 0.65, 8), mats.horseWhite, 0, -0.32, 0);
      const lower = new THREE.Group();
      lower.position.set(0, -0.62, 0);
      addMesh(lower, new THREE.CylinderGeometry(0.072, 0.055, 0.62, 8), mats.horseWhite, 0, -0.3, 0);
      addMesh(lower, new THREE.CylinderGeometry(0.075, 0.085, 0.14, 8), mats.woodDark, 0, -0.6, 0);
      upper.add(lower);
      hg.add(upper);
      legs.push({ upper, lower });
    });
    carriageRig.add(hg);
    horses.push({ group: hg, legs, tail, phase: idx * 0.95 });
  });

  let carriageT = 0.26;
  const cabWorldPos = new THREE.Vector3();
  const horsesWorldPos = new THREE.Vector3();

  return {
    carriageRig,
    update(dt: number, elapsed: number, animateCarriage: boolean) {
      if (animateCarriage) {
        carriageT += dt * 0.026;
        if (carriageT > 0.86) carriageT = 0.04;
      }
      const cPos = drivewayCurve.getPointAt(carriageT);
      const cLook = drivewayCurve.getPointAt(Math.min(0.99, carriageT + 0.02));
      carriageRig.position.copy(cPos);
      carriageRig.lookAt(cLook.x, cPos.y, cLook.z);

      const gSpeed = animateCarriage ? elapsed * 5.2 : 0;
      for (const w of wheels) {
        if (animateCarriage) w.rotation.x += dt * 2.2;
      }
      for (const h of horses) {
        const p = gSpeed + h.phase;
        h.group.position.y = animateCarriage ? Math.abs(Math.sin(p)) * 0.14 : 0;
        const swings = [Math.sin(p), Math.sin(p + 0.45), -Math.sin(p), -Math.sin(p + 0.45)];
        h.legs.forEach((leg, li) => {
          leg.upper.rotation.x = animateCarriage ? swings[li] * 0.55 : li % 2 === 0 ? 0.14 : -0.14;
          leg.lower.rotation.x = animateCarriage ? Math.max(0, -swings[li]) * 0.55 : 0.08;
        });
        h.tail.rotation.x = -0.58 + Math.sin(elapsed * 2.4 + h.phase) * 0.12;
      }
      princeCape.rotation.x = 0.48 + Math.sin(elapsed * 3.0) * 0.1;

      carriageRig.updateMatrixWorld();
      cabWorldPos.set(0, 0, -2.8).applyMatrix4(carriageRig.matrixWorld);
      horsesWorldPos.set(0, 0, 2.2).applyMatrix4(carriageRig.matrixWorld);
      collision.setDynamicActor('carriage_cab', cabWorldPos.x, cabWorldPos.z, 1.65);
      collision.setDynamicActor('carriage_horses', horsesWorldPos.x, horsesWorldPos.z, 1.55);
    },
    dispose() {
      driverHead.faceTexture.dispose();
      driverHead.eyelidMat.dispose();
    },
  };
}
