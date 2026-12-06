import * as THREE from 'three';

export function addMesh(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0,
  rx = 0,
  ry = 0,
  rz = 0
): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.position.set(x, y, z);
  if (rx) m.rotation.x = rx;
  if (ry) m.rotation.y = ry;
  if (rz) m.rotation.z = rz;
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

export function createOnionDomeGeometry(radius: number, height: number): THREE.LatheGeometry {
  const pts: THREE.Vector2[] = [];
  const steps = 24;
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    let r: number;
    if (t < 0.12) {
      r = radius * (0.86 + t * 1.6);
    } else if (t < 0.52) {
      const u = (t - 0.12) / 0.4;
      r = radius * (1.05 + Math.sin(u * Math.PI) * 0.24);
    } else {
      const u = (t - 0.52) / 0.48;
      r = radius * Math.pow(1 - u, 1.55) * 1.05;
    }
    pts.push(new THREE.Vector2(Math.max(0.01, r), t * height));
  }
  return new THREE.LatheGeometry(pts, 28);
}

export function createGothicArchWall(
  width: number,
  height: number,
  archW: number,
  archH: number,
  depth: number
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  const hw = width / 2;
  shape.moveTo(-hw, 0);
  shape.lineTo(hw, 0);
  shape.lineTo(hw, height);
  shape.lineTo(-hw, height);
  shape.closePath();

  const hole = new THREE.Path();
  const ahw = archW / 2;
  const springY = archH * 0.62;
  hole.moveTo(-ahw, 0);
  hole.lineTo(-ahw, springY);
  hole.quadraticCurveTo(-ahw, archH * 0.92, 0, archH);
  hole.quadraticCurveTo(ahw, archH * 0.92, ahw, springY);
  hole.lineTo(ahw, 0);
  hole.closePath();
  shape.holes.push(hole);

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: true,
    bevelThickness: 0.08,
    bevelSize: 0.06,
    bevelSegments: 2,
  });
  geo.translate(0, 0, -depth / 2);
  return geo;
}

export function createRoseGeometry(): THREE.LatheGeometry {
  const pts = [
    new THREE.Vector2(0.01, 0.0),
    new THREE.Vector2(0.14, 0.04),
    new THREE.Vector2(0.24, 0.14),
    new THREE.Vector2(0.28, 0.26),
    new THREE.Vector2(0.21, 0.3),
    new THREE.Vector2(0.16, 0.22),
    new THREE.Vector2(0.12, 0.28),
    new THREE.Vector2(0.06, 0.24),
    new THREE.Vector2(0.01, 0.2),
  ];
  const g = new THREE.LatheGeometry(pts, 8);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const ang = Math.atan2(z, x);
    const wave = 1 + Math.sin(ang * 5.0) * 0.14;
    pos.setXYZ(i, x * wave, y + Math.cos(ang * 5.0) * 0.025, z * wave);
  }
  g.computeVertexNormals();
  return g;
}
