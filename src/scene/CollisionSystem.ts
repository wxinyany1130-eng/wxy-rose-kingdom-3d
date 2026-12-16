import * as THREE from 'three';
import {
  getBaseTerrainHeight,
  getLandmarkDeckHeight,
  getWaterSurfaceHeight,
  WORLD_PLAYABLE_RADIUS,
} from './WorldRegions';

export interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
  maxHeight?: number;
}

export interface BoxObstacle {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  maxHeight?: number;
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
  maxHeight?: number;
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
  private ringRoadPoints: THREE.Vector3[] = [];

  constructor(mode: 'exterior' | 'interior' = 'exterior') {
    this.mode = mode;
  }

  public addCircle(x: number, z: number, radius: number, maxHeight = 3.6): void {
    this.circles.push({ x, z, radius, maxHeight });
  }

  public addBoxObstacle(
    minX: number,
    maxX: number,
    minZ: number,
    maxZ: number,
    maxHeight = 6.5
  ): void {
    this.boxes.push({ minX, maxX, minZ, maxZ, maxHeight });
  }

  public addWalkableRect(minX: number, maxX: number, minZ: number, maxZ: number): void {
    this.walkableRects.push({ minX, maxX, minZ, maxZ });
  }

  public addSegment(
    ax: number,
    az: number,
    bx: number,
    bz: number,
    radius: number,
    maxHeight = 2.4
  ): void {
    this.segments.push({ ax, az, bx, bz, radius, maxHeight });
  }

  public addPolyline(points: THREE.Vector3[], radius: number, maxHeight = 2.4): void {
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      this.addSegment(a.x, a.z, b.x, b.z, radius, maxHeight);
    }
  }

  public setDrivewayCurve(curve: THREE.CatmullRomCurve3): void {
    this.drivewayPoints = curve.getPoints(60);
  }

  public setTownRoadCurve(curve: THREE.CatmullRomCurve3): void {
    this.townRoadPoints = curve.getPoints(72);
  }

  public setRingRoadCurve(curve: THREE.CatmullRomCurve3): void {
    const pts = curve.getPoints(180);
    // Close the loop explicitly
    if (pts.length > 0) pts.push(pts[0].clone());
    this.ringRoadPoints = pts;
  }

  public getRingRoadDistance(x: number, z: number): number {
    return this.getCurveClosestInfo(this.ringRoadPoints, x, z).dist;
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

    let h = getBaseTerrainHeight(x, z);

    // Dance Plaza stepped marble terrace
    const plazaDist = Math.hypot(x + 13.5, z - 25.5);
    if (plazaDist <= 6.6) {
      h = Math.max(h, 0.52);
    } else if (plazaDist < 7.7) {
      const t = 1 - (plazaDist - 6.6) / 1.1;
      const smooth = t * t * (3 - 2 * t);
      h = Math.max(h, 0.08 + smooth * (0.52 - 0.08));
    }

    // Castle carriage driveway bridge & gate threshold
    const dw = this.getCurveClosestInfo(this.drivewayPoints, x, z);
    if (dw.dist <= 2.95) {
      h = Math.max(h, dw.y);
    }
    if (Math.abs(x) <= 2.45 && z >= 8.0 && z <= 11.6) {
      h = Math.max(h, 1.65);
    }

    // Rose Valley Town plateau & approach stone bridge road
    const townDist = Math.hypot(x - 38, z + 58);
    if (townDist <= 24.5) {
      h = Math.max(h, 1.0);
    }
    const tr = this.getCurveClosestInfo(this.townRoadPoints, x, z);
    if (tr.dist <= 3.6) {
      h = Math.max(h, tr.y);
    }

    // Grand Kingdom Ring Boulevard (includes smooth river bridges!)
    const rr = this.getCurveClosestInfo(this.ringRoadPoints, x, z);
    if (rr.dist <= 3.7) {
      h = Math.max(h, rr.y);
    }

    // Elevated Landmark Decks (Ocean Pier, Starsnatch Ruins Dais, Frostcrystal Summit & Gliding Ramp)
    const deckH = getLandmarkDeckHeight(x, z);
    if (deckH !== null) {
      h = Math.max(h, deckH);
    }

    return h;
  }

  public getWaterDepth(x: number, z: number): number {
    if (this.mode === 'interior') return 0;
    const waterY = getWaterSurfaceHeight(x, z);
    if (waterY === null) return 0;
    const groundY = this.getGroundHeight(x, z);
    // Dry if standing on a bridge, pier, or raised road above the water
    if (groundY >= waterY - 0.02) return 0;
    return waterY - groundY;
  }

  public isWalkablePoint(x: number, z: number, actorRadius: number): boolean {
    const res = this.resolveMovement(x, z, actorRadius);
    return Math.hypot(res.x - x, res.z - z) < 0.05;
  }

  public resolveMovement(
    x: number,
    z: number,
    actorRadius: number,
    selfId?: string,
    actorY?: number
  ): { x: number; z: number; collided: boolean; hitWorldRim: boolean } {
    let cx = x;
    let cz = z;
    let collided = false;
    let hitWorldRim = false;

    const baseGroundY = this.mode === 'exterior' ? this.getGroundHeight(cx, cz) : 0.08;
    const altitude = actorY !== undefined ? actorY - Math.max(0.08, baseGroundY) : 0;

    for (let iter = 0; iter < 4; iter++) {
      // 1. Dynamic actors (skipped when soaring well above their heads)
      if (altitude < 2.8) {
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
      }

      // 2. Static circle obstacles (gliding/jumping cleanly clears obstacles below maxHeight!)
      for (const obs of this.circles) {
        if (altitude > (obs.maxHeight ?? 3.6)) continue;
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
        if (altitude > (box.maxHeight ?? 6.5)) continue;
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
        if (altitude > (seg.maxHeight ?? 2.4)) continue;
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
        // 5a. ONLY physical Castle Keep masonry solid core (NO moat air wall, NO garden/town air wall!)
        const onGateThreshold = Math.abs(cx) <= 2.35 && cz >= 7.6 && cz <= 11.6;
        if (onGateThreshold && cz < 8.1 && altitude < 6.0) {
          collided = true;
          cz = 8.1;
        }
        const distCenter = Math.hypot(cx, cz);
        const castleKeepMin = 12.6 + actorRadius;
        if (!onGateThreshold && distCenter < castleKeepMin && altitude < 16.5) {
          collided = true;
          if (distCenter > 1e-5) {
            const s = castleKeepMin / distCenter;
            cx *= s;
            cz *= s;
          } else {
            cz = castleKeepMin;
          }
        }

        // 5b. Natural world horizon boundary (r = 295m, surrounded by scenic mountains & starlight sea)
        if (distCenter > WORLD_PLAYABLE_RADIUS) {
          collided = true;
          hitWorldRim = true;
          const s = WORLD_PLAYABLE_RADIUS / distCenter;
          cx *= s;
          cz *= s;
        }
      } else if (this.walkableRects.length > 0) {
        // 5c. Interior walkable room union clamp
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

    return { x: cx, z: cz, collided, hitWorldRim };
  }
}
