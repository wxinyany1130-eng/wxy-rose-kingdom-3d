import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { buildExpressiveHead } from '../characters/FaceAndHeadBuilder';
import { CharacterRig } from '../characters/CharacterRig';
import type { FlagEntry } from './CastleBuilder';
import { addMesh } from './GeometryFactories';

function buildPrincessOC(
  princessTower: THREE.Group,
  roomY: number,
  mats: PbrMaterialLibrary,
  femaleHeadGeo: THREE.SphereGeometry
): { update: (dt: number, elapsed: number) => void; dispose: () => void } {
  const g = new THREE.Group();
  g.position.set(0.35, roomY + 0.08, 2.05);
  g.userData.__noBatch = true;
  princessTower.add(g);

  const proc = new THREE.Group();
  g.add(proc);
  const hips = new THREE.Group();
  proc.add(hips);

  const pts = [
    new THREE.Vector2(0.84, 0),
    new THREE.Vector2(0.72, 0.36),
    new THREE.Vector2(0.56, 0.8),
    new THREE.Vector2(0.38, 1.25),
    new THREE.Vector2(0.22, 1.56),
    new THREE.Vector2(0.24, 1.94),
    new THREE.Vector2(0.15, 2.04),
  ];
  addMesh(hips, new THREE.LatheGeometry(pts, 24), mats.princessGown, 0, 0, 0);
  addMesh(hips, new THREE.TorusGeometry(0.82, 0.036, 8, 24), mats.princessGownTrim, 0, 0.06, 0, Math.PI / 2, 0, 0);

  const spine = new THREE.Group();
  spine.position.set(0, 1.56, 0);
  hips.add(spine);

  const armL = new THREE.Group();
  armL.position.set(-0.24, 0.38, 0.02);
  addMesh(armL, new THREE.SphereGeometry(0.13, 10, 8), mats.princessGownTrim, 0, 0, 0);
  addMesh(armL, new THREE.CylinderGeometry(0.048, 0.04, 0.56, 8), mats.skin, 0, -0.28, 0.02);
  spine.add(armL);

  const armR = new THREE.Group();
  armR.position.set(0.24, 0.38, 0.02);
  addMesh(armR, new THREE.SphereGeometry(0.13, 10, 8), mats.princessGownTrim, 0, 0, 0);
  addMesh(armR, new THREE.CylinderGeometry(0.048, 0.04, 0.56, 8), mats.skin, 0, -0.28, 0.02);
  spine.add(armR);

  const neck = new THREE.Group();
  neck.position.set(0, 0.5, 0);
  spine.add(neck);
  addMesh(neck, new THREE.CylinderGeometry(0.066, 0.078, 0.18, 10), mats.skin, 0, 0.08, 0);

  const headHandle = buildExpressiveHead('dandan', femaleHeadGeo, 0.28);
  const head = headHandle.headGroup;
  head.position.set(0, 0.3, 0);
  neck.add(head);
  addMesh(head, new THREE.SphereGeometry(0.292, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.62), mats.hair, 0, 0.06, -0.04, -0.22, 0, 0);
  addMesh(head, new THREE.TorusGeometry(0.17, 0.028, 8, 18), mats.gold, 0, 0.25, 0.03, Math.PI / 2 - 0.14, 0, 0);
  addMesh(head, new THREE.SphereGeometry(0.038, 8, 8), mats.jewelPearl, 0, 0.38, 0.16);

  const rig = new CharacterRig(
    g,
    proc,
    { hips, spine, neck, head, leftArm: armL, rightArm: armR },
    headHandle,
    0.5
  );

  return {
    update(dt: number, elapsed: number) {
      g.rotation.y = Math.sin(elapsed * 0.6) * 0.18;
      armL.rotation.set(-0.2 + Math.sin(elapsed * 1.4) * 0.06, 0, -0.15);
      armR.rotation.set(-0.35 + Math.sin(elapsed * 1.8) * 0.12, 0, 0.22);
      rig.updateBlinkAndExternal(dt, elapsed);
    },
    dispose() {
      rig.dispose();
    },
  };
}

export interface PrincessTowerHandle {
  princessTower: THREE.Group;
  update: (dt: number, elapsed: number) => void;
  dispose: () => void;
}

export function buildPrincessTower(
  castleGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  sharedRoseGeo: THREE.BufferGeometry,
  femaleHeadGeo: THREE.SphereGeometry,
  flags: FlagEntry[]
): PrincessTowerHandle {
  const princessTower = new THREE.Group();
  princessTower.position.set(-7.8, 0, 9.6);
  castleGroup.add(princessTower);

  addMesh(princessTower, new THREE.CylinderGeometry(3.85, 4.15, 1.5, 28), mats.stoneTrim, 0, 0.75, 0);
  addMesh(princessTower, new THREE.CylinderGeometry(3.6, 3.85, 9.6, 28), mats.stone, 0, 5.2, 0);
  addMesh(princessTower, new THREE.TorusGeometry(3.72, 0.16, 10, 28), mats.stoneTrim, 0, 5.4, 0, Math.PI / 2, 0, 0);
  addMesh(princessTower, new THREE.CylinderGeometry(4.15, 3.7, 0.85, 28), mats.stoneTrim, 0, 10.1, 0);

  for (let c = 0; c < 18; c++) {
    const ca = (c / 18) * Math.PI * 2;
    addMesh(
      princessTower,
      new THREE.BoxGeometry(0.32, 0.65, 0.42),
      mats.stoneTrim,
      Math.cos(ca) * 3.72,
      9.45,
      Math.sin(ca) * 3.72,
      0,
      -ca,
      0
    );
  }
  addMesh(princessTower, new THREE.BoxGeometry(1.15, 2.25, 0.3), mats.stoneTrim, 0, 5.0, 3.68);
  addMesh(princessTower, new THREE.BoxGeometry(0.88, 1.92, 0.34), mats.windowGlow, 0, 5.0, 3.7);

  // Royal Bedroom Floor & Patterned Royal Medallion Rug
  const roomY = 10.55;
  addMesh(princessTower, new THREE.CylinderGeometry(3.95, 3.95, 0.36, 28), mats.marble, 0, roomY, 0);
  addMesh(princessTower, new THREE.CylinderGeometry(2.75, 2.75, 0.06, 28), mats.rug, 0, roomY + 0.21, 0);

  // Lathe-turned Stone Balustrade Railing
  addMesh(princessTower, new THREE.TorusGeometry(3.82, 0.16, 10, 36), mats.stoneTrim, 0, roomY + 1.22, 0, Math.PI / 2, 0, 0);
  const balusterPts = [
    new THREE.Vector2(0.11, 0),
    new THREE.Vector2(0.06, 0.25),
    new THREE.Vector2(0.12, 0.52),
    new THREE.Vector2(0.06, 0.85),
    new THREE.Vector2(0.11, 1.05),
  ];
  const balusterGeo = new THREE.LatheGeometry(balusterPts, 10);
  for (let b = 0; b < 24; b++) {
    const ba = (b / 24) * Math.PI * 2;
    addMesh(princessTower, balusterGeo, mats.stoneTrim, Math.cos(ba) * 3.82, roomY + 0.16, Math.sin(ba) * 3.82);
  }

  // Open-Arched Gothic Gallery Columns + Pointed Gothic Arch Ribs & Keystones
  const colAngles = [-0.2, 0.45, 1.1, 1.75, 2.4, 3.15];
  colAngles.forEach((ang) => {
    const cx = Math.cos(ang) * 3.55;
    const cz = Math.sin(ang) * 3.55;
    addMesh(princessTower, new THREE.CylinderGeometry(0.24, 0.28, 5.8, 14), mats.stoneTrim, cx, roomY + 2.9, cz);
    addMesh(princessTower, new THREE.CylinderGeometry(0.38, 0.26, 0.35, 14), mats.stoneTrim, cx, roomY + 5.65, cz);
    addMesh(princessTower, new THREE.CylinderGeometry(0.34, 0.38, 0.35, 14), mats.stoneTrim, cx, roomY + 0.32, cz);
  });

  for (let i = 0; i < colAngles.length - 1; i++) {
    const a1 = colAngles[i];
    const a2 = colAngles[i + 1];
    const aMid = (a1 + a2) * 0.5;
    const rArch = 3.55;
    const pStart = new THREE.Vector3(Math.cos(a1) * rArch, roomY + 3.9, Math.sin(a1) * rArch);
    const pEnd = new THREE.Vector3(Math.cos(a2) * rArch, roomY + 3.9, Math.sin(a2) * rArch);
    const pApex = new THREE.Vector3(Math.cos(aMid) * (rArch + 0.08), roomY + 5.68, Math.sin(aMid) * (rArch + 0.08));
    const ctrl1 = new THREE.Vector3(
      Math.cos(a1 + (aMid - a1) * 0.35) * rArch,
      roomY + 5.25,
      Math.sin(a1 + (aMid - a1) * 0.35) * rArch
    );
    const ctrl2 = new THREE.Vector3(
      Math.cos(a2 - (a2 - aMid) * 0.35) * rArch,
      roomY + 5.25,
      Math.sin(a2 - (a2 - aMid) * 0.35) * rArch
    );
    const leftRib = new THREE.QuadraticBezierCurve3(pStart, ctrl1, pApex);
    const rightRib = new THREE.QuadraticBezierCurve3(pEnd, ctrl2, pApex);
    addMesh(princessTower, new THREE.TubeGeometry(leftRib, 14, 0.16, 8, false), mats.stoneTrim, 0, 0, 0);
    addMesh(princessTower, new THREE.TubeGeometry(rightRib, 14, 0.16, 8, false), mats.stoneTrim, 0, 0, 0);
    addMesh(princessTower, new THREE.OctahedronGeometry(0.22, 0), mats.gold, pApex.x, pApex.y, pApex.z);
  }

  // Climbing rose vines & blossoms spiraling up Princess Tower
  for (let v = 0; v < 2; v++) {
    const vPts: THREE.Vector3[] = [];
    const baseA = v === 0 ? 0.6 : 2.3;
    for (let s = 0; s <= 18; s++) {
      const t = s / 18;
      const ang = baseA + t * 1.45;
      vPts.push(new THREE.Vector3(Math.cos(ang) * 3.82, 0.6 + t * 9.1, Math.sin(ang) * 3.82));
    }
    const vineCurve = new THREE.CatmullRomCurve3(vPts);
    addMesh(princessTower, new THREE.TubeGeometry(vineCurve, 28, 0.09, 6, false), mats.hedge, 0, 0, 0);
    for (let b = 1; b < 17; b++) {
      const vp = vineCurve.getPointAt(b / 17);
      addMesh(princessTower, new THREE.DodecahedronGeometry(0.28, 0), mats.hedgeLight, vp.x, vp.y, vp.z);
      addMesh(
        princessTower,
        sharedRoseGeo,
        b % 2 === 0 ? mats.roseRed : mats.rosePink,
        vp.x * 1.03,
        vp.y + 0.12,
        vp.z * 1.03,
        0.6,
        b,
        0
      );
    }
  }

  // Curved warm interior back wall of bedroom
  const backWall = new THREE.Mesh(
    new THREE.CylinderGeometry(3.65, 3.65, 5.8, 24, 1, true, Math.PI * 0.72, Math.PI * 0.92),
    mats.roomWall
  );
  backWall.position.set(0, roomY + 2.9, 0);
  backWall.receiveShadow = true;
  princessTower.add(backWall);

  // Ornate Upper Cornice & Tall Scalloped Teal Spire Roof with Illuminated Dormer
  const pRoofY = roomY + 5.8;
  addMesh(princessTower, new THREE.CylinderGeometry(4.25, 3.85, 0.95, 28), mats.stoneTrim, 0, pRoofY + 0.42, 0);
  addMesh(princessTower, new THREE.ConeGeometry(4.45, 9.2, 28), mats.roofTeal, 0, pRoofY + 5.45, 0);
  addMesh(princessTower, new THREE.TorusGeometry(4.32, 0.15, 8, 28), mats.gold, 0, pRoofY + 0.9, 0, Math.PI / 2, 0, 0);
  addMesh(princessTower, new THREE.BoxGeometry(1.1, 1.55, 1.2), mats.stoneTrim, 0.2, pRoofY + 2.6, 3.05);
  addMesh(princessTower, new THREE.BoxGeometry(0.75, 1.05, 0.16), mats.windowGlow, 0.2, pRoofY + 2.6, 3.66);
  addMesh(princessTower, new THREE.ConeGeometry(0.95, 1.15, 4), mats.roofTeal, 0.2, pRoofY + 3.9, 3.05, 0, Math.PI / 4, 0);
  addMesh(princessTower, new THREE.CylinderGeometry(0.07, 0.11, 2.6, 8), mats.gold, 0, pRoofY + 10.9, 0);
  addMesh(princessTower, new THREE.SphereGeometry(0.26, 12, 10), mats.gold, 0, pRoofY + 10.1, 0);

  const pfGeo = new THREE.PlaneGeometry(2.3, 0.62, 8, 1);
  pfGeo.translate(1.15, 0, 0);
  const pfMesh = new THREE.Mesh(pfGeo, mats.bannerPink);
  pfMesh.position.set(0, pRoofY + 11.8, 0);
  pfMesh.userData.__noBatch = true;
  princessTower.add(pfMesh);
  flags.push({ flag: pfMesh });

  // Detailed Royal Bedroom Furniture: Sculpted Canopy Bed & Multi-Tier Chandelier
  const bed = new THREE.Group();
  bed.position.set(-1.15, roomY + 0.2, -1.15);
  bed.rotation.y = 0.52;
  addMesh(bed, new THREE.BoxGeometry(2.05, 0.62, 2.45), mats.gold, 0, 0.34, 0);
  addMesh(bed, new THREE.BoxGeometry(1.9, 0.42, 2.28), mats.curtain, 0, 0.82, 0);
  addMesh(bed, new THREE.BoxGeometry(1.94, 0.28, 1.35), mats.bannerPink, 0, 0.94, 0.46);
  addMesh(bed, new THREE.BoxGeometry(0.75, 0.22, 0.48), mats.marble, -0.45, 1.12, -0.78, 0.18, 0, 0);
  addMesh(bed, new THREE.BoxGeometry(0.75, 0.22, 0.48), mats.marble, 0.45, 1.12, -0.78, 0.18, 0, 0);
  [
    [-0.95, -1.12],
    [0.95, -1.12],
    [-0.95, 1.12],
    [0.95, 1.12],
  ].forEach(([bx, bz]) => {
    addMesh(bed, new THREE.CylinderGeometry(0.065, 0.075, 2.8, 8), mats.gold, bx, 1.65, bz);
  });
  addMesh(bed, new THREE.BoxGeometry(2.1, 0.24, 2.5), mats.bannerPink, 0, 3.05, 0);
  princessTower.add(bed);

  const chand = new THREE.Group();
  chand.position.set(0, pRoofY - 1.15, 0.15);
  addMesh(chand, new THREE.CylinderGeometry(0.04, 0.04, 1.25, 8), mats.gold, 0, 0.65, 0);
  addMesh(chand, new THREE.TorusGeometry(0.82, 0.065, 8, 22), mats.gold, 0, 0, 0, Math.PI / 2, 0, 0);
  addMesh(chand, new THREE.TorusGeometry(0.45, 0.05, 8, 18), mats.gold, 0, 0.35, 0, Math.PI / 2, 0, 0);
  for (let c = 0; c < 8; c++) {
    const ca = (c / 8) * Math.PI * 2;
    addMesh(chand, new THREE.CylinderGeometry(0.035, 0.035, 0.24, 6), mats.marble, Math.cos(ca) * 0.82, 0.14, Math.sin(ca) * 0.82);
    addMesh(chand, new THREE.SphereGeometry(0.095, 8, 8), mats.windowGlow, Math.cos(ca) * 0.82, 0.3, Math.sin(ca) * 0.82);
  }
  princessTower.add(chand);

  // Billowing Translucent Silk Curtains with Vertex Wave Displacement
  function makeCurtainMesh(side: -1 | 1): THREE.Mesh {
    const cg = new THREE.PlaneGeometry(1.9, 5.2, 12, 16);
    const pos = cg.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const normY = (2.6 - y) / 5.2;
      const wave = Math.sin(x * 3.6 + normY * 3.2) * 0.22;
      const flare = side * Math.pow(normY, 1.5) * 0.85;
      pos.setXYZ(i, x + flare, y, wave + normY * 0.55);
    }
    cg.computeVertexNormals();
    return new THREE.Mesh(cg, mats.curtain);
  }
  const curtainL = makeCurtainMesh(-1);
  curtainL.position.set(-2.25, roomY + 3.0, 2.85);
  curtainL.rotation.y = 0.42;
  curtainL.userData.__noBatch = true;
  princessTower.add(curtainL);

  const curtainR = makeCurtainMesh(1);
  curtainR.position.set(2.25, roomY + 3.0, 2.85);
  curtainR.rotation.y = -0.42;
  curtainR.userData.__noBatch = true;
  princessTower.add(curtainR);

  const princessOC = buildPrincessOC(princessTower, roomY, mats, femaleHeadGeo);

  return {
    princessTower,
    update(dt: number, elapsed: number) {
      princessOC.update(dt, elapsed);
      curtainL.rotation.z = Math.sin(elapsed * 1.05) * 0.045;
      curtainR.rotation.z = -Math.sin(elapsed * 1.05 + 0.8) * 0.045;
    },
    dispose() {
      princessOC.dispose();
    },
  };
}
