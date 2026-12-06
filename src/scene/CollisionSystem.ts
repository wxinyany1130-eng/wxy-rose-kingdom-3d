import * as THREE from 'three';

export interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
}

export interface BoxObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface WalkableRect {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

export interface SegmentObstacle {
  ax: number;
  az: number;
  bx: number;
  bz: number;
  radius: number;
}

export interface DynamicActor {
  id: string;
  x: number;
  z: number;
  radius: number;
}

function closestPointOnSegment2D(
  px: number,
  pz: number,
  ax: number,
  az: number,
  bx: number,
  bz: number
): { x: number; z: number; dist: number; t: number } {
  const abx = bx - ax;
  const abz = bz - az;
  const lenSq = abx * abx + abz * abz;
  if (lenSq < 1e-8) {
    return { x: ax, z: az, dist: Math.hypot(px - ax, pz - az), t: 0 };
  }
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / lenSq));
  const cx = ax + abx * t;
  const cz = az + abz * t;
  return { x: cx, z: cz, dist: Math.hypot(px - cx, pz - cz), t };
}

export function minDistToCurves(x: number, z: number, sampledPaths: THREE.Vector3[][]): number {
  let best = Infinity;
  for (const pts of sampledPaths) {
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i];
      const b = pts[i + 1];
      const hit = closestPointOnSegment2D(x, z, a.x, a.z, b.x, b.z);
      if (hit.dist < best) best = hit.dist;
    }
  }
  return best;
}

export class CollisionWorld {
  private readonly mode: 'exterior' | 'interior';
  private readonly circles: CircleObstacle[] = [];
  private readonly boxes: BoxObstacle[] = [];
  private readonly walkableRects: WalkableRect[] = [];
  private readonly segments: SegmentObstacle[] = [];
  private readonly dynamicActors = new Map<string, DynamicActor>();
  private drivewayPoints: THREE.Vector3[] = [];
  private townRoadPoints: THREE.Vector3[] = [];

  constructor(mode: 'exterior' | 'interior' = 'exterior') {
    this.mode = mode;
  }

  public addCircle(x: number, z: number, radius: number): void {
    this.circles.push({ x, z, radius });
  }

  public addBoxObstacle(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.boxes.push({ minX, maxX, minZ, maxZ });
  }

  public addWalkableRect(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.walkableRects.push({ minX, maxX, minZ, maxZ });
  }

  public addSegment(ax: number, az: number, bx: number, bz: number, radius: number): void {
    this.segments.push({ ax, az, bx, bz, radius });
  }

  public addPolyline(points: THREE.Vector3[], radius: number): void {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      this.addSegment(a.x, a.z, b.x, b.z, radius);
    }
  }

  public setDrivewayCurve(curve: THREE.CatmullRomCurve3): void {
    this.drivewayPoints = curve.getPoints(60);
  }

  public setTownRoadCurve(curve: THREE.CatmullRomCurve3): void {
    this.townRoadPoints = curve.getPoints(72);
  }

  public setDynamicActor(id: string, x: number, z: number, radius: number): void {
    this.dynamicActors.set(id, { id, x, z, radius });
  }

  public removeDynamicActor(id: string): void {
    this.dynamicActors.delete(id);
  }

  private getCurveClosestInfo(
    points: THREE.Vector3[],
    x: number,
    z: number
  ): { dist: number; y: number; cx: number; cz: number } {
    if (points.length < 2) {
      return { dist: Infinity, y: 0.08, cx: x, cz: z };
    }
    let bestDist = Infinity;
    let bestY = 0.08;
    let bestX = x;
    let bestZ = z;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      const hit = closestPointOnSegment2D(x, z, a.x, a.z, b.x, b.z);
      if (hit.dist < bestDist) {
        bestDist = hit.dist;
        bestY = a.y + (b.y - a.y) * hit.t;
        bestX = hit.x;
        bestZ = hit.z;
      }
    }
    return { dist: bestDist, y: bestY, cx: bestX, cz: bestZ };
  }

  public getDrivewayDistance(x: number, z: number): number {
    return this.getCurveClosestInfo(this.drivewayPoints, x, z).dist;
  }

  public isOnDriveway(x: number, z: number, halfWidth = 2.65): boolean {
    return this.getCurveClosestInfo(this.drivewayPoints, x, z).dist <= halfWidth;
  }

  public getGroundHeight(x: number, z: number): number {
    if (this.mode === 'interior') return 0.08;

    const plazaDist = Math.hypot(x + 13.5, z - 25.5);
    let h = 0.08;
    if (plazaDist <= 6.6) {
      h = 0.52;
    } else if (plazaDist < 7.7) {
      const t = 1 - (plazaDist - 6.6) / 1.1;
      const smooth = t * t * (3 - 2 * t);
      h = 0.08 + smooth * (0.52 - 0.08);
    }

    const dw = this.getCurveClosestInfo(this.drivewayPoints, x, z);
    if (dw.dist <= 2.7) {
      h = Math.max(h, dw.y);
    }
    if (Math.abs(x) <= 2.35 && z >= 8.2 && z <= 11.4) {
      h = Math.max(h, 1.65);
    }

    // Rose Valley Town plateau & approach bridge road
    const townDist = Math.hypot(x - 38, z + 58);
    if (townDist <= 25.0) {
      h = Math.max(h, 1.0);
    }
    const tr = this.getCurveClosestInfo(this.townRoadPoints, x, z);
    if (tr.dist <= 4.2) {
      h = Math.max(h, tr.y);
    }

    return h;
  }

  public isWalkablePoint(x: number, z: number, actorRadius: number): boolean {
    const res = this.resolveMovement(x, z, actorRadius);
    return Math.hypot(res.x - x, res.z - z) < 0.05;
  }

  public resolveMovement(
    x: number,
    z: number,
    actorRadius: number,
    selfId?: string
  ): { x: number; z: number; collided: boolean } {
    let cx = x;
    let cz = z;
    let collided = false;

    for (let iter = 0; iter < 4; iter++) {
      // 1. Dynamic actors
      for (const actor of this.dynamicActors.values()) {
        if (actor.id === selfId) continue;
        const dx = cx - actor.x;
        const dz = cz - actor.z;
        const dist = Math.hypot(dx, dz);
        const minDist = actor.radius + actorRadius;
        if (dist < minDist) {
          collided = true;
          if (dist > 1e-5) {
            const push = (minDist - dist) / dist;
            cx += dx * push;
            cz += dz * push;
          } else {
            cx += minDist;
          }
        }
      }

      // 2. Static circle obstacles
      for (const obs of this.circles) {
        const dx = cx - obs.x;
        const dz = cz - obs.z;
        const dist = Math.hypot(dx, dz);
        const minDist = obs.radius + actorRadius;
        if (dist < minDist) {
          collided = true;
          if (dist > 1e-5) {
            const push = (minDist - dist) / dist;
            cx += dx * push;
            cz += dz * push;
          } else {
            cx += minDist;
          }
        }
      }

      // 3. Axis-aligned Box obstacles
      for (const box of this.boxes) {
        const minX = box.minX - actorRadius;
        const maxX = box.maxX + actorRadius;
        const minZ = box.minZ - actorRadius;
        const maxZ = box.maxZ + actorRadius;
        if (cx > minX && cx < maxX && cz > minZ && cz < maxZ) {
          collided = true;
          const dLeft = cx - minX;
          const dRight = maxX - cx;
          const dTop = cz - minZ;
          const dBottom = maxZ - cz;
          const m = Math.min(dLeft, dRight, dTop, dBottom);
          if (m === dLeft) cx = minX;
          else if (m === dRight) cx = maxX;
          else if (m === dTop) cz = minZ;
          else cz = maxZ;
        }
      }

      // 4. Static segment obstacles
      for (const seg of this.segments) {
        const hit = closestPointOnSegment2D(cx, cz, seg.ax, seg.az, seg.bx, seg.bz);
        const minDist = seg.radius + actorRadius;
        if (hit.dist < minDist) {
          collided = true;
          if (hit.dist > 1e-5) {
            const push = (minDist - hit.dist) / hit.dist;
            cx += (cx - hit.x) * push;
            cz += (cz - hit.z) * push;
          } else {
            const dx = seg.bz - seg.az;
            const dz = -(seg.bx - seg.ax);
            const len = Math.hypot(dx, dz) || 1;
            cx += (dx / len) * minDist;
            cz += (dz / len) * minDist;
          }
        }
      }

      if (this.mode === 'exterior') {
        // 5a. Castle Moat & Open Gate Archway boundary
        const onRoad =
          this.isOnDriveway(cx, cz, 2.55) || (Math.abs(cx) <= 2.35 && cz >= 8.2 && cz <= 11.4);
        if (onRoad && cz < 8.4) {
          collided = true;
          cz = 8.4;
        }
        const distCenter = Math.hypot(cx, cz);
        const moatMin = 22.8 + actorRadius;
        if (!onRoad && distCenter < moatMin) {
          collided = true;
          if (distCenter > 1e-5) {
            const s = moatMin / distCenter;
            cx *= s;
            cz *= s;
          } else {
            cz = moatMin;
          }
        }

        // Open-World Union: Castle Garden (r=44.5) ∪ Valley Road Corridor (w=3.6) ∪ Rose Valley Town (r=22.8)
        const gardenR = 44.5;
        const townR = 22.8;
        const townCx = 38;
        const townCz = -58;
        const roadHalfW = 3.6;

        const inGarden = distCenter <= gardenR;
        const townDist = Math.hypot(cx - townCx, cz - townCz);
        const inTown = townDist <= townR;
        const roadHit = this.getCurveClosestInfo(this.townRoadPoints, cx, cz);
        const inTownRoad = roadHit.dist <= roadHalfW;

        if (!inGarden && !inTown && !inTownRoad) {
          collided = true;
          // Project to closest of the 3 connected regions
          const gScale = gardenR / Math.max(1e-5, distCenter);
          const gx = cx * gScale;
          const gz = cz * gScale;
          const gDistSq = (cx - gx) ** 2 + (cz - gz) ** 2;

          const tScale = townR / Math.max(1e-5, townDist);
          const tx = townCx + (cx - townCx) * tScale;
          const tz = townCz + (cz - townCz) * tScale;
          const tDistSq = (cx - tx) ** 2 + (cz - tz) ** 2;

          let bestX = gDistSq <= tDistSq ? gx : tx;
          let bestZ = gDistSq <= tDistSq ? gz : tz;
          let bestSq = Math.min(gDistSq, tDistSq);

          if (this.townRoadPoints.length >= 2) {
            const rDx = cx - roadHit.cx;
            const rDz = cz - roadHit.cz;
            const rLen = Math.hypot(rDx, rDz) || 1;
            const rx = roadHit.cx + (rDx / rLen) * roadHalfW;
            const rz = roadHit.cz + (rDz / rLen) * roadHalfW;
            const rSq = (cx - rx) ** 2 + (cz - rz) ** 2;
            if (rSq < bestSq) {
              bestX = rx;
              bestZ = rz;
            }
          }
          cx = bestX;
          cz = bestZ;
        }
      } else if (this.walkableRects.length > 0) {
        // 5b. Interior walkable room union clamp
        let insideAny = false;
        let bestX = cx;
        let bestZ = cz;
        let bestDistSq = Infinity;
        for (const r of this.walkableRects) {
          const minX = Math.min(r.minX + actorRadius, (r.minX + r.maxX) * 0.5);
          const maxX = Math.max(r.maxX - actorRadius, (r.minX + r.maxX) * 0.5);
          const minZ = Math.min(r.minZ + actorRadius, (r.minZ + r.maxZ) * 0.5);
          const maxZ = Math.max(r.maxZ - actorRadius, (r.minZ + r.maxZ) * 0.5);
          if (cx >= minX && cx <= maxX && cz >= minZ && cz <= maxZ) {
            insideAny = true;
            break;
          }
          const clampedX = Math.max(minX, Math.min(maxX, cx));
          const clampedZ = Math.max(minZ, Math.min(maxZ, cz));
          const dSq = (cx - clampedX) ** 2 + (cz - clampedZ) ** 2;
          if (dSq < bestDistSq) {
            bestDistSq = dSq;
            bestX = clampedX;
            bestZ = clampedZ;
          }
        }
        if (!insideAny) {
          collided = true;
          cx = bestX;
          cz = bestZ;
        }
      }
    }

    return { x: cx, z: cz, collided };
  }
}
