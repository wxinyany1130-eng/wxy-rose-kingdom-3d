import * as THREE from 'three';
import type { OpenWorldLandmarksHandle, WaypointInstance } from '../scene/OpenWorldLandmarks';
import type { VehicleMapMarker } from '../game/VehicleSystem';
import {
  GRAND_RING_POINTS_2D,
  WORLD_PLAYABLE_RADIUS,
  WORLD_REGION_LIST,
  getRiverCenterZ,
  type RegionMeta,
} from '../scene/WorldRegions';
import type { PlayableRole, SceneZone } from '../types';
import { ROLE_META } from '../characters/CharacterManager';

export interface WorldMapCallbacks {
  onTeleportWaypoint: (wp: WaypointInstance) => void;
  onSetBeacon: (x: number, z: number) => void;
  onClearBeacon: () => void;
  onSelectRoleFromWheel: (role: PlayableRole) => void;
}

export interface MinimapFrameState {
  playerPos: THREE.Vector3;
  playerYaw: number;
  cameraHeadingRad: number;
  zone: SceneZone;
  vehicles: VehicleMapMarker[];
  stars: number;
}

const COMPASS_LABELS: Array<{ deg: number; label: string; major?: boolean }> = [
  { deg: 0, label: 'N', major: true },
  { deg: 45, label: 'NE' },
  { deg: 90, label: 'E', major: true },
  { deg: 135, label: 'SE' },
  { deg: 180, label: 'S', major: true },
  { deg: 225, label: 'SW' },
  { deg: 270, label: 'W', major: true },
  { deg: 315, label: 'NW' },
];

export class WorldMapUI {
  private readonly landmarks: OpenWorldLandmarksHandle;
  private readonly callbacks: WorldMapCallbacks;

  private readonly minimapCanvas = document.getElementById('minimap-canvas') as HTMLCanvasElement;
  private readonly minimapCtx = this.minimapCanvas.getContext('2d')!;
  private readonly minimapCoordsEl = document.getElementById('minimap-coords')!;
  private readonly compassTrackEl = document.getElementById('compass-track')!;
  private readonly compassDistEl = document.getElementById('compass-beacon-dist')!;

  private readonly regionBannerEl = document.getElementById('region-banner')!;
  private readonly regionBannerTitleEl = document.getElementById('region-banner-title')!;
  private readonly regionBannerSubEl = document.getElementById('region-banner-sub')!;
  private readonly regionBannerTagEl = document.getElementById('region-banner-tagline')!;

  private readonly mapModalEl = document.getElementById('world-map-modal')!;
  private readonly worldMapCanvas = document.getElementById('world-map-canvas') as HTMLCanvasElement;
  private readonly worldMapCtx = this.worldMapCanvas.getContext('2d')!;
  private readonly mapRegionListEl = document.getElementById('world-map-regions')!;
  private readonly mapStatsEl = document.getElementById('world-map-stats')!;

  private readonly wheelModalEl = document.getElementById('character-wheel-modal')!;
  private readonly wheelGridEl = document.getElementById('character-wheel-grid')!;

  private mapOpen = false;
  private wheelOpen = false;
  private bannerTimer = 0;
  private lastFrameState: MinimapFrameState | null = null;
  private minimapTick = 0;

  constructor(landmarks: OpenWorldLandmarksHandle, callbacks: WorldMapCallbacks) {
    this.landmarks = landmarks;
    this.callbacks = callbacks;
    this.buildCharacterWheel();
    this.bindEvents();
  }

  private bindEvents(): void {
    document.getElementById('minimap-wrap')?.addEventListener('click', () => this.openMap());
    document.getElementById('btn-open-map')?.addEventListener('click', () => this.toggleMap());
    document.getElementById('btn-close-map')?.addEventListener('click', () => this.closeMap());
    document.getElementById('btn-clear-beacon')?.addEventListener('click', () => {
      this.callbacks.onClearBeacon();
      this.renderFullMap();
    });
    document.getElementById('btn-open-wheel')?.addEventListener('click', () => this.toggleWheel());
    document.getElementById('btn-close-wheel')?.addEventListener('click', () => this.closeWheel());

    this.mapModalEl.addEventListener('click', (e) => {
      if (e.target === this.mapModalEl) this.closeMap();
    });
    this.wheelModalEl.addEventListener('click', (e) => {
      if (e.target === this.wheelModalEl) this.closeWheel();
    });

    // Interactive Fullscreen Map Click: Click Waypoint = Teleport, Click Anywhere = Set 3D GPS Beacon!
    this.worldMapCanvas.addEventListener('click', (e) => {
      const rect = this.worldMapCanvas.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const nz = (e.clientY - rect.top) / rect.height;
      const worldSpan = WORLD_PLAYABLE_RADIUS * 2.18;
      const wx = (nx - 0.5) * worldSpan;
      const wz = (nz - 0.5) * worldSpan;

      // Check if clicking near a Teleport Waypoint (within 24m)
      let hitWp: WaypointInstance | null = null;
      let bestD = 24;
      for (const wp of this.landmarks.waypoints) {
        const d = Math.hypot(wx - wp.def.x, wz - wp.def.z);
        if (d < bestD) {
          bestD = d;
          hitWp = wp;
        }
      }

      if (hitWp) {
        this.callbacks.onTeleportWaypoint(hitWp);
        this.closeMap();
        return;
      }

      // Otherwise drop GTA/Genshin 3D Sky-High GPS Beacon!
      const clampedR = Math.hypot(wx, wz);
      const scale = clampedR > WORLD_PLAYABLE_RADIUS - 6 ? (WORLD_PLAYABLE_RADIUS - 6) / clampedR : 1;
      this.callbacks.onSetBeacon(wx * scale, wz * scale);
      this.renderFullMap();
    });
  }

  private buildCharacterWheel(): void {
    const roles: PlayableRole[] = [
      'queen',
      'shangze',
      'dandan',
      'wenxing',
      'shanshan',
      'jin',
      'gardener',
      'messenger',
    ];
    this.wheelGridEl.innerHTML = roles
      .map((r, idx) => {
        const meta = ROLE_META[r];
        const keyHint = idx < 4 ? `<span class="text-[10px] px-1.5 py-0.5 rounded bg-white/15 text-amber-200">${idx + 1}</span>` : '';
        return `
          <button data-wheel-role="${r}" class="btn-chip glass-panel rounded-2xl p-3 border border-white/20 flex items-center justify-between gap-2 text-left hover:scale-[1.03] transition cursor-pointer">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xl">${meta.emoji}</span>
              <div class="min-w-0">
                <div class="text-xs font-bold text-amber-50 truncate">${meta.shortTitle}</div>
                <div class="text-[10px] text-rose-200/80 truncate">${meta.displayName}</div>
              </div>
            </div>
            ${keyHint}
          </button>`;
      })
      .join('');

    this.wheelGridEl.querySelectorAll<HTMLElement>('button[data-wheel-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onSelectRoleFromWheel(btn.dataset.wheelRole as PlayableRole);
        this.closeWheel();
      });
    });
  }

  public isOverlayOpen(): boolean {
    return this.mapOpen || this.wheelOpen;
  }

  public openMap(): void {
    this.wheelOpen = false;
    this.wheelModalEl.classList.add('hidden');
    this.mapOpen = true;
    this.mapModalEl.classList.remove('hidden');
    this.populateRegionSidebar();
    this.renderFullMap();
  }

  public closeMap(): void {
    this.mapOpen = false;
    this.mapModalEl.classList.add('hidden');
  }

  public toggleMap(): void {
    if (this.mapOpen) this.closeMap();
    else this.openMap();
  }

  public openWheel(): void {
    this.mapOpen = false;
    this.mapModalEl.classList.add('hidden');
    this.wheelOpen = true;
    this.wheelModalEl.classList.remove('hidden');
  }

  public closeWheel(): void {
    this.wheelOpen = false;
    this.wheelModalEl.classList.add('hidden');
  }

  public toggleWheel(): void {
    if (this.wheelOpen) this.closeWheel();
    else this.openWheel();
  }

  public showRegionBanner(region: RegionMeta): void {
    const pct = this.landmarks.getRegionExplorationPercent(region.id);
    this.regionBannerTitleEl.textContent = `${region.emoji} ${region.name}`;
    this.regionBannerSubEl.textContent = `${region.englishName} · 探索度 ${pct}%`;
    this.regionBannerTagEl.textContent = region.tagline;
    this.regionBannerEl.style.borderColor = region.accentHex;
    this.regionBannerEl.classList.remove('hidden', 'opacity-0');
    this.regionBannerEl.classList.add('opacity-100');
    this.bannerTimer = 3.8;
  }

  private populateRegionSidebar(): void {
    const litWp = this.landmarks.waypoints.filter((w) => w.lit).length;
    const rcCount = this.landmarks.roseculi.filter((r) => r.collected).length;
    const chCount = this.landmarks.chests.filter((c) => c.opened).length;
    this.mapStatsEl.textContent = `🌀 锚点 ${litWp}/${this.landmarks.waypoints.length} · 🌹 神瞳 ${rcCount}/${this.landmarks.roseculi.length} · 🎁 宝箱 ${chCount}/${this.landmarks.chests.length}`;

    this.mapRegionListEl.innerHTML = WORLD_REGION_LIST.map((reg) => {
      const pct = this.landmarks.getRegionExplorationPercent(reg.id);
      const wp = this.landmarks.waypoints.find((w) => w.def.region === reg.id);
      return `
        <button data-map-wp="${wp?.def.id ?? ''}" class="w-full text-left rounded-xl p-2 bg-white/5 hover:bg-white/15 border border-white/15 transition cursor-pointer flex flex-col gap-1">
          <div class="flex items-center justify-between gap-1">
            <span class="text-xs font-semibold text-amber-100 truncate">${reg.emoji} ${reg.name}</span>
            <span class="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/10 text-emerald-200">${pct}%</span>
          </div>
          <div class="w-full h-1 rounded-full bg-white/10 overflow-hidden">
            <div class="h-full rounded-full" style="width:${pct}%;background:${reg.accentHex}"></div>
          </div>
          <div class="text-[10px] text-rose-200/75 truncate">${wp ? '🌀 点击一键传送至此大区' : reg.tagline}</div>
        </button>`;
    }).join('');

    this.mapRegionListEl.querySelectorAll<HTMLElement>('button[data-map-wp]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const wp = this.landmarks.waypoints.find((w) => w.def.id === btn.dataset.mapWp);
        if (wp) {
          this.callbacks.onTeleportWaypoint(wp);
          this.closeMap();
        }
      });
    });
  }

  private drawWorldMapLayer(
    ctx: CanvasRenderingContext2D,
    sizeW: number,
    sizeH: number,
    centerX: number,
    centerZ: number,
    scale: number,
    state: MinimapFrameState,
    isFull: boolean
  ): void {
    const toScreen = (wx: number, wz: number): [number, number] => [
      sizeW * 0.5 + (wx - centerX) * scale,
      sizeH * 0.5 + (wz - centerZ) * scale,
    ];

    // Deep slate-emerald map backdrop
    ctx.fillStyle = '#141e2e';
    ctx.fillRect(0, 0, sizeW, sizeH);

    // Playable world circle boundary
    const [oX, oY] = toScreen(0, 0);
    ctx.save();
    ctx.beginPath();
    ctx.arc(oX, oY, WORLD_PLAYABLE_RADIUS * scale, 0, Math.PI * 2);
    ctx.fillStyle = '#1f3636';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 224, 180, 0.25)';
    ctx.lineWidth = isFull ? 2 : 1;
    ctx.stroke();

    // SW Sunset Ocean Bay
    ctx.beginPath();
    ctx.arc(...toScreen(-155, 195), 145 * scale, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(38, 152, 196, 0.48)';
    ctx.fill();

    // Colored biome discs
    for (const reg of WORLD_REGION_LIST) {
      if (reg.id === 'emerald_ring') continue;
      const [rx, ry] = toScreen(reg.center[0], reg.center[1]);
      ctx.beginPath();
      ctx.arc(rx, ry, reg.radius * scale, 0, Math.PI * 2);
      ctx.fillStyle = reg.mapFill;
      ctx.fill();
      if (isFull) {
        ctx.strokeStyle = reg.accentHex + '66';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    // Winding Valley River
    ctx.beginPath();
    for (let rx = -240; rx <= 220; rx += 16) {
      const [sx, sy] = toScreen(rx, getRiverCenterZ(rx));
      if (rx === -240) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    }
    ctx.strokeStyle = 'rgba(72, 198, 238, 0.72)';
    ctx.lineWidth = Math.max(2.5, 11 * scale);
    ctx.lineCap = 'round';
    ctx.stroke();

    // Grand Kingdom Ring Highway
    ctx.beginPath();
    GRAND_RING_POINTS_2D.forEach(([px, pz], idx) => {
      const [sx, sy] = toScreen(px, pz);
      if (idx === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
    });
    ctx.closePath();
    ctx.strokeStyle = 'rgba(248, 212, 146, 0.72)';
    ctx.lineWidth = Math.max(1.8, 5.8 * scale);
    ctx.stroke();

    // Castle core icon
    const [cx, cy] = toScreen(0, 0);
    ctx.beginPath();
    ctx.arc(cx, cy, Math.max(3.5, 16 * scale), 0, Math.PI * 2);
    ctx.fillStyle = '#f8d2df';
    ctx.fill();

    // Uncollected Roseculi dots (pink starlight pips)
    ctx.fillStyle = '#ff72c4';
    for (const rc of this.landmarks.roseculi) {
      if (rc.collected) continue;
      const [sx, sy] = toScreen(rc.def.x, rc.def.z);
      ctx.beginPath();
      ctx.arc(sx, sy, isFull ? 3.2 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    // Unopened Chests (golden squares)
    ctx.fillStyle = '#ffd652';
    for (const ch of this.landmarks.chests) {
      if (ch.opened) continue;
      const [sx, sy] = toScreen(ch.def.x, ch.def.z);
      const s = isFull ? 5.5 : 3.2;
      ctx.fillRect(sx - s * 0.5, sy - s * 0.5, s, s);
    }

    // Teleport Waypoints (cyan diamond if lit, rose diamond if unlit)
    for (const wp of this.landmarks.waypoints) {
      const [sx, sy] = toScreen(wp.def.x, wp.def.z);
      const r = isFull ? 6.5 : 4.2;
      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(Math.PI / 4);
      ctx.fillStyle = wp.lit ? '#42e8ff' : '#ff8ec2';
      ctx.fillRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.strokeRect(-r * 0.65, -r * 0.65, r * 1.3, r * 1.3);
      ctx.restore();
    }

    // Drivable Vehicles (white-cyan markers)
    for (const v of state.vehicles) {
      const [sx, sy] = toScreen(v.x, v.z);
      ctx.beginPath();
      ctx.arc(sx, sy, isFull ? 4.5 : 3.0, 0, Math.PI * 2);
      ctx.fillStyle = v.isActive ? '#fde047' : '#a5f3fc';
      ctx.fill();
    }

    // Active GPS Waypoint Beacon & Dashed Route Line!
    const beacon = this.landmarks.getBeaconPos();
    const [px, py] = toScreen(state.playerPos.x, state.playerPos.z);
    if (beacon) {
      const [bx, by] = toScreen(beacon.x, beacon.z);
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.strokeStyle = '#ff6ec7';
      ctx.lineWidth = isFull ? 2.4 : 1.8;
      ctx.beginPath();
      ctx.moveTo(px, py);
      ctx.lineTo(bx, by);
      ctx.stroke();
      ctx.restore();

      ctx.beginPath();
      ctx.arc(bx, by, isFull ? 8 : 5, 0, Math.PI * 2);
      ctx.strokeStyle = '#ff6ec7';
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(bx, by, isFull ? 3.5 : 2.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff0fa';
      ctx.fill();
    }

    // Region Labels on Fullscreen Map
    if (isFull) {
      ctx.font = 'bold 12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      for (const reg of WORLD_REGION_LIST) {
        if (reg.id === 'emerald_ring') continue;
        const [rx, ry] = toScreen(reg.center[0], reg.center[1]);
        ctx.fillStyle = 'rgba(12, 16, 28, 0.72)';
        const label = `${reg.emoji} ${reg.name}`;
        const tw = ctx.measureText(label).width + 12;
        ctx.fillRect(rx - tw * 0.5, ry - 26, tw, 18);
        ctx.fillStyle = '#fff5e4';
        ctx.fillText(label, rx, ry - 13);
      }
    }

    // Player Directional Arrow & Vision Cone
    ctx.save();
    ctx.translate(px, py);
    // In screen space +X is right, +Y is down (+Z South). Facing vector (sin(yaw), cos(yaw))
    const angleScreen = Math.atan2(Math.cos(state.playerYaw), Math.sin(state.playerYaw));
    ctx.rotate(angleScreen);
    ctx.beginPath();
    ctx.moveTo(isFull ? 9 : 7, 0);
    ctx.lineTo(isFull ? -6 : -5, isFull ? -5.5 : -4.2);
    ctx.lineTo(isFull ? -3 : -2.5, 0);
    ctx.lineTo(isFull ? -6 : -5, isFull ? 5.5 : 4.2);
    ctx.closePath();
    ctx.fillStyle = '#ffe566';
    ctx.fill();
    ctx.strokeStyle = '#241428';
    ctx.lineWidth = 1.4;
    ctx.stroke();
    ctx.restore();
    ctx.restore();
  }

  public renderFullMap(): void {
    if (!this.mapOpen || !this.lastFrameState) return;
    const w = this.worldMapCanvas.width;
    const h = this.worldMapCanvas.height;
    const scale = w / (WORLD_PLAYABLE_RADIUS * 2.18);
    this.drawWorldMapLayer(this.worldMapCtx, w, h, 0, 0, scale, this.lastFrameState, true);
  }

  public update(dt: number, state: MinimapFrameState): void {
    this.lastFrameState = state;

    if (this.bannerTimer > 0) {
      this.bannerTimer = Math.max(0, this.bannerTimer - dt);
      if (this.bannerTimer === 0) {
        this.regionBannerEl.classList.remove('opacity-100');
        this.regionBannerEl.classList.add('opacity-0');
        window.setTimeout(() => {
          if (this.bannerTimer === 0) this.regionBannerEl.classList.add('hidden');
        }, 420);
      }
    }

    // Update Top Compass Bar every frame
    // Convert camera heading (0=+Z South, PI=-Z North, PI/2=+X East) to compass degrees (0=N, 90=E, 180=S, 270=W)
    const compassDeg = ((180 - THREE.MathUtils.radToDeg(state.cameraHeadingRad)) % 360 + 360) % 360;
    const beacon = this.landmarks.getBeaconPos();
    let beaconDeg: number | null = null;
    let beaconDist = 0;
    if (beacon && state.zone === 'exterior') {
      const dx = beacon.x - state.playerPos.x;
      const dz = beacon.z - state.playerPos.z;
      beaconDist = Math.round(Math.hypot(dx, dz));
      beaconDeg = ((180 - THREE.MathUtils.radToDeg(Math.atan2(dx, dz))) % 360 + 360) % 360;
      this.compassDistEl.textContent = `📍 光柱 ${beaconDist}m`;
      this.compassDistEl.classList.remove('hidden');
    } else {
      this.compassDistEl.classList.add('hidden');
    }

    let compassHtml = '';
    for (const item of COMPASS_LABELS) {
      let delta = item.deg - compassDeg;
      while (delta > 180) delta -= 360;
      while (delta < -180) delta += 360;
      if (Math.abs(delta) > 78) continue;
      const leftPct = 50 + (delta / 78) * 46;
      const cls = item.major ? 'text-amber-200 font-bold text-[11px]' : 'text-slate-300/75 text-[10px]';
      compassHtml += `<span class="absolute -translate-x-1/2 ${cls}" style="left:${leftPct.toFixed(1)}%">${item.label}</span>`;
    }
    if (beaconDeg !== null) {
      let bd = beaconDeg - compassDeg;
      while (bd > 180) bd -= 360;
      while (bd < -180) bd += 360;
      const clampedPct = 50 + (THREE.MathUtils.clamp(bd, -74, 74) / 78) * 46;
      compassHtml += `<span class="absolute -translate-x-1/2 text-pink-300 font-bold text-xs drop-shadow" style="left:${clampedPct.toFixed(1)}%">◆</span>`;
    }
    this.compassTrackEl.innerHTML = compassHtml;

    // Update Radar Minimap at ~15fps (butter-smooth & zero CPU overhead!)
    this.minimapTick += dt;
    if (this.minimapTick >= 0.065) {
      this.minimapTick = 0;
      const w = this.minimapCanvas.width;
      const h = this.minimapCanvas.height;
      const zoomScale = w / 230; // Shows 230m diameter tactical radar around player
      this.drawWorldMapLayer(
        this.minimapCtx,
        w,
        h,
        state.playerPos.x,
        state.playerPos.z,
        zoomScale,
        state,
        false
      );
      this.minimapCoordsEl.textContent =
        state.zone === 'interior'
          ? '🏰 城堡室内'
          : `${Math.round(state.playerPos.x)}, ${Math.round(state.playerPos.z)} · H:${Math.round(state.playerPos.y)}m`;

      if (this.mapOpen) {
        this.renderFullMap();
      }
    }
  }
}
