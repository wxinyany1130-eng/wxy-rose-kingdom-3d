import * as THREE from 'three';

export interface StrollPathsBundle {
  gardenerPath: THREE.CatmullRomCurve3;
  messengerPath: THREE.CatmullRomCurve3;
  queenAutoPath: THREE.CatmullRomCurve3;
  allSampled: THREE.Vector3[][];
}

export function createStrollPaths(): StrollPathsBundle {
  // West Rose Garden Promenade (loops cleanly around Left Fountain (-25.5, 14.5))
  const gardenerPath = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-23.8, 0.08, 22.5),
      new THREE.Vector3(-31.8, 0.08, 19.5),
      new THREE.Vector3(-32.2, 0.08, 8.5),
      new THREE.Vector3(-25.5, 0.08, 5.2),
      new THREE.Vector3(-19.6, 0.08, 14.5),
      new THREE.Vector3(-21.5, 0.08, 20.8),
    ],
    true
  );

  // East Rose Garden Promenade (stays east of Carriage Driveway, circles Right Fountain (26.5, 12.5))
  const messengerPath = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(22.4, 0.08, 29.5),
      new THREE.Vector3(28.8, 0.08, 24.5),
      new THREE.Vector3(33.5, 0.08, 14.5),
      new THREE.Vector3(30.2, 0.08, 4.2),
      new THREE.Vector3(24.5, 0.08, 4.8),
      new THREE.Vector3(19.8, 0.08, 13.5),
    ],
    true
  );

  // Queen wxy's Scenic Royal Promenade around the Marble Dance Plaza & Rose Garden
  const queenAutoPath = new THREE.CatmullRomCurve3(
    [
      new THREE.Vector3(-16.2, 0.52, 25.5),
      new THREE.Vector3(-12.5, 0.08, 34.2),
      new THREE.Vector3(-3.2, 0.08, 32.8),
      new THREE.Vector3(2.5, 0.08, 27.8),
      new THREE.Vector3(-5.2, 0.08, 26.2),
      new THREE.Vector3(-13.5, 0.08, 20.5),
      new THREE.Vector3(-17.8, 0.08, 21.0),
    ],
    true
  );

  return {
    gardenerPath,
    messengerPath,
    queenAutoPath,
    allSampled: [
      gardenerPath.getPoints(64),
      messengerPath.getPoints(64),
      queenAutoPath.getPoints(64),
    ],
  };
}
