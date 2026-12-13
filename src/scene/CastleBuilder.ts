import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import { createNameplateSprite } from '../characters/FaceAndHeadBuilder';
import { addMesh, createGothicArchWall, createOnionDomeGeometry } from './GeometryFactories';

export interface FlagEntry {
  flag: THREE.Mesh | null;
}

export interface CastleBuilderHandle {
  castleGroup: THREE.Group;
  flags: FlagEntry[];
}

export function buildCastle(
  worldGroup: THREE.Group,
  mats: PbrMaterialLibrary,
  nameplates?: THREE.Sprite[]
): CastleBuilderHandle {
  const castleGroup = new THREE.Group();
  castleGroup.position.set(0, 1.6, 0);
  worldGroup.add(castleGroup);

  const flags: FlagEntry[] = [];
  const onionDomeGeoMedium = createOnionDomeGeometry(2.15, 4.4);
  const onionDomeGeoLarge = createOnionDomeGeometry(2.55, 5.2);

  function buildDetailedTower(
    parent: THREE.Object3D,
    x: number,
    z: number,
    radius: number,
    height: number,
    roofStyle: 'roseDome' | 'teal',
    hasBanner: boolean
  ): FlagEntry {
    const g = new THREE.Group();
    g.position.set(x, 0, z);

    addMesh(g, new THREE.CylinderGeometry(radius * 1.06, radius * 1.18, 1.4, 24), mats.stoneTrim, 0, 0.7, 0);
    addMesh(g, new THREE.CylinderGeometry(radius, radius * 1.05, height, 24), mats.stone, 0, height / 2, 0);
    addMesh(g, new THREE.TorusGeometry(radius * 1.03, 0.14, 8, 24), mats.stoneTrim, 0, height * 0.52, 0, Math.PI / 2, 0, 0);

    addMesh(g, new THREE.CylinderGeometry(radius * 1.16, radius * 1.02, 0.85, 24), mats.stoneTrim, 0, height + 0.35, 0);
    const corbelCount = 12;
    for (let c = 0; c < corbelCount; c++) {
      const ca = (c / corbelCount) * Math.PI * 2;
      addMesh(
        g,
        new THREE.BoxGeometry(0.28, 0.55, 0.32),
        mats.stoneTrim,
        Math.cos(ca) * (radius * 1.06),
        height - 0.15,
        Math.sin(ca) * (radius * 1.06),
        0,
        -ca,
        0
      );
    }

    for (let wy = 3.6; wy < height - 1.6; wy += 3.8) {
      for (let w = 0; w < 3; w++) {
        const wa = (w / 3) * Math.PI * 2 + 0.35;
        const wx = Math.cos(wa) * (radius + 0.03);
        const wz = Math.sin(wa) * (radius + 0.03);
        addMesh(g, new THREE.BoxGeometry(0.86, 1.62, 0.22), mats.stoneTrim, wx, wy, wz, 0, -wa + Math.PI / 2, 0);
        addMesh(g, new THREE.BoxGeometry(0.66, 1.38, 0.26), mats.windowGlow, wx, wy, wz, 0, -wa + Math.PI / 2, 0);
      }
    }

    let topY = height + 0.78;
    if (roofStyle === 'roseDome') {
      const domeGeo = radius > 2.0 ? onionDomeGeoLarge : onionDomeGeoMedium;
      const dome = addMesh(g, domeGeo, mats.roseGold, 0, topY, 0);
      const scaleFactor = radius / (radius > 2.0 ? 2.55 : 2.15);
      dome.scale.set(scaleFactor, scaleFactor, scaleFactor);
      addMesh(g, new THREE.TorusGeometry(radius * 1.12, 0.16, 10, 24), mats.gold, 0, topY + 0.12, 0, Math.PI / 2, 0, 0);
      for (let f = 0; f < 10; f++) {
        const fa = (f / 10) * Math.PI * 2;
        addMesh(g, new THREE.ConeGeometry(0.14, 0.45, 6), mats.gold, Math.cos(fa) * radius * 1.12, topY + 0.38, Math.sin(fa) * radius * 1.12);
      }
      topY += (radius > 2.0 ? 5.2 : 4.4) * scaleFactor;
    } else {
      const coneH = radius * 3.35;
      addMesh(g, new THREE.ConeGeometry(radius * 1.24, coneH, 24), mats.roofTeal, 0, topY + coneH / 2, 0);
      addMesh(g, new THREE.TorusGeometry(radius * 1.18, 0.13, 8, 24), mats.gold, 0, topY + 0.05, 0, Math.PI / 2, 0, 0);
      addMesh(g, new THREE.BoxGeometry(0.75, 1.1, 0.85), mats.stoneTrim, 0, topY + coneH * 0.25, radius * 0.85);
      addMesh(g, new THREE.BoxGeometry(0.52, 0.75, 0.15), mats.windowGlow, 0, topY + coneH * 0.25, radius * 0.85 + 0.42);
      addMesh(g, new THREE.ConeGeometry(0.62, 0.85, 4), mats.roofTeal, 0, topY + coneH * 0.25 + 0.92, radius * 0.85, 0, Math.PI / 4, 0);
      topY += coneH;
    }

    addMesh(g, new THREE.CylinderGeometry(0.05, 0.09, 2.5, 8), mats.gold, 0, topY + 1.2, 0);
    addMesh(g, new THREE.SphereGeometry(0.22, 10, 10), mats.gold, 0, topY + 0.38, 0);
    addMesh(g, new THREE.SphereGeometry(0.14, 10, 10), mats.gold, 0, topY + 1.1, 0);

    let flag: THREE.Mesh | null = null;
    if (hasBanner) {
      const fg = new THREE.PlaneGeometry(2.2, 0.58, 8, 1);
      fg.translate(1.1, 0, 0);
      flag = new THREE.Mesh(fg, mats.bannerPink);
      flag.position.set(0, topY + 2.05, 0);
      flag.castShadow = true;
      flag.userData.__noBatch = true;
      g.add(flag);
    }
    parent.add(g);
    return { flag };
  }

  // Central Grand Palace Keep & Stepped Upper Galleries
  addMesh(castleGroup, new THREE.BoxGeometry(13.2, 13.5, 11.2), mats.stone, 0, 6.75, -1.8);
  addMesh(castleGroup, new THREE.BoxGeometry(13.9, 0.85, 11.9), mats.stoneTrim, 0, 13.6, -1.8);
  const keepRoof = addMesh(castleGroup, new THREE.ConeGeometry(10.2, 9.0, 4), mats.roofTeal, 0, 18.4, -1.8, 0, Math.PI / 4, 0);
  keepRoof.scale.set(1.0, 1.0, 0.85);
  addMesh(castleGroup, new THREE.CylinderGeometry(0.06, 0.08, 2.4, 8), mats.gold, 0, 23.8, -1.8);

  // Soaring Multi-Tier Fairy Spires
  flags.push(buildDetailedTower(castleGroup, 0, -2.4, 2.45, 22.8, 'teal', true));
  flags.push(buildDetailedTower(castleGroup, -6.2, -6.2, 2.2, 17.5, 'teal', true));
  flags.push(buildDetailedTower(castleGroup, 6.2, -6.0, 2.35, 18.0, 'roseDome', true));
  flags.push(buildDetailedTower(castleGroup, 9.8, -0.6, 1.95, 14.2, 'teal', true));
  flags.push(buildDetailedTower(castleGroup, -10.8, -3.2, 1.85, 13.6, 'teal', true));
  flags.push(buildDetailedTower(castleGroup, 3.6, -9.2, 1.65, 15.2, 'teal', false));

  // Grand Front Gatehouse with Extruded Gothic Pointed Archway
  const gateGroup = new THREE.Group();
  gateGroup.position.set(0, 0, 8.2);
  castleGroup.add(gateGroup);

  const gateArchGeo = createGothicArchWall(6.4, 8.6, 3.6, 5.6, 2.4);
  addMesh(gateGroup, gateArchGeo, mats.stone, 0, 0, 0);

  // Paved threshold landing connecting carriage driveway to open castle archway
  addMesh(gateGroup, new THREE.BoxGeometry(4.6, 0.14, 3.6), mats.cobble, 0, 0.04, 1.0);

  // Grand double doors pivoted wide open to welcome players inside
  const buildOpenDoorLeaf = (side: -1 | 1) => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 1.82, 0.05, -0.35);
    pivot.rotation.y = side * 1.12;
    const leafW = 1.78;
    const offsetX = -side * (leafW * 0.5);
    addMesh(pivot, new THREE.BoxGeometry(leafW, 5.1, 0.22), mats.woodDark, offsetX, 2.55, 0);
    addMesh(pivot, new THREE.BoxGeometry(0.14, 4.9, 0.28), mats.gold, offsetX, 2.55, 0);
    for (let h = 1.1; h <= 4.1; h += 1.45) {
      addMesh(pivot, new THREE.BoxGeometry(leafW - 0.16, 0.12, 0.26), mats.gold, offsetX, h, 0);
    }
    gateGroup.add(pivot);
  };
  buildOpenDoorLeaf(-1);
  buildOpenDoorLeaf(1);

  // Glowing rose-gold portal inside the open archway
  const portalVeil = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 4.7), mats.portalGlow);
  portalVeil.position.set(0, 2.45, -0.78);
  portalVeil.userData.__isEffect = true;
  gateGroup.add(portalVeil);

  // Flanking golden welcome lanterns
  [-2.2, 2.2].forEach((lx) => {
    addMesh(gateGroup, new THREE.CylinderGeometry(0.08, 0.11, 2.2, 8), mats.gold, lx, 1.1, 1.45);
    addMesh(gateGroup, new THREE.OctahedronGeometry(0.24, 0), mats.crystalGlow, lx, 2.35, 1.45);
  });

  const gatePromptSprite = createNameplateSprite('🏰 步入玫瑰城堡大厅', 'rgba(122, 26, 56, 0.88)');
  gatePromptSprite.position.set(0, 6.2, 1.75);
  gateGroup.add(gatePromptSprite);
  if (nameplates) nameplates.push(gatePromptSprite);
  const gateGable = addMesh(gateGroup, new THREE.ConeGeometry(3.7, 5.2, 4), mats.roofTeal, 0, 11.1, -0.2, 0, Math.PI / 4, 0);
  gateGable.scale.set(0.96, 1, 0.68);
  addMesh(gateGroup, new THREE.CylinderGeometry(0.06, 0.08, 1.9, 8), mats.gold, 0, 14.4, -0.2);
  addMesh(gateGroup, new THREE.CylinderGeometry(0.85, 0.85, 0.35, 18), mats.windowGlow, 0, 7.1, 1.18, Math.PI / 2, 0, 0);
  addMesh(gateGroup, new THREE.TorusGeometry(0.88, 0.14, 8, 20), mats.stoneTrim, 0, 7.1, 1.32);

  [-2.55, 2.55].forEach((bx) => {
    addMesh(gateGroup, new THREE.PlaneGeometry(0.95, 3.1), mats.bannerPink, bx, 5.4, 1.34);
    addMesh(gateGroup, new THREE.BoxGeometry(1.05, 0.12, 0.12), mats.gold, bx, 6.95, 1.34);
  });

  flags.push(buildDetailedTower(castleGroup, -3.95, 8.2, 2.05, 9.6, 'roseDome', true));
  flags.push(buildDetailedTower(castleGroup, 3.95, 8.2, 2.05, 9.6, 'roseDome', true));

  // Gothic Colonnade Arcade Gallery connecting Gatehouse & Princess Tower
  const arcadeGroup = new THREE.Group();
  arcadeGroup.position.set(-6.0, 0, 4.4);
  arcadeGroup.rotation.y = 0.42;
  castleGroup.add(arcadeGroup);
  for (let a = 0; a < 3; a++) {
    const archSeg = createGothicArchWall(2.6, 5.8, 1.85, 4.3, 0.85);
    addMesh(arcadeGroup, archSeg, mats.stone, (a - 1) * 2.55, 0, 0);
  }
  addMesh(arcadeGroup, new THREE.BoxGeometry(8.2, 0.55, 1.3), mats.stoneTrim, 0, 6.0, 0);
  addMesh(castleGroup, new THREE.BoxGeometry(9.6, 5.6, 1.45), mats.stone, 7.4, 2.8, 4.8, 0, -0.45, 0);

  return { castleGroup, flags };
}
