import type {
  AnyActorRole,
  CameraPresetKey,
  CharacterRole,
  ControlMode,
  PlayableRole,
  QualityMode,
  QuestState,
  RenderMode,
  RoomId,
  SceneZone,
  TimeOfDay,
  WeatherMode,
} from '../types';
import type { ExplorationSnapshot } from '../game/PlayerExplorationController';
import type { VehicleTelemetry } from '../game/VehicleSystem';

export interface HudCallbacks {
  onEnterKingdom: () => void;
  onModeChange: (mode: ControlMode) => void;
  onSelectCharacter: (role: PlayableRole) => void;
  onFocusSpeaker: (role: AnyActorRole) => void;
  onToggleZone: () => void;
  onTeleportRoom: (room: RoomId) => void;
  onGatherAll: () => void;
  onPresetSelect: (preset: CameraPresetKey) => void;
  onResetCam: () => void;
  onRenderModeChange: (mode: RenderMode) => void;
  onTimeChange: (time: TimeOfDay) => void;
  onWeatherChange: (weather: WeatherMode) => void;
  onDayCycleToggle: (enabled: boolean) => void;
  onQualityModeChange: (mode: QualityMode) => void;
  onAutoStrollToggle: (enabled: boolean) => void;
  onAmbientChatToggle: (enabled: boolean) => void;
  onAnimSpeedChange: (speed: number) => void;
  onBloomToggle: (enabled: boolean) => void;
  onColorGradeToggle: (enabled: boolean) => void;
  onCarriageToggle: (enabled: boolean) => void;
  onAutoRotateToggle: (enabled: boolean) => void;
  onPetalsToggle: (enabled: boolean) => void;
  onDanceToggle: (enabled: boolean) => void;
  onLabelsToggle: (enabled: boolean) => void;
  onSoundToggle: () => boolean;
  onSnapshot: () => void;
  onTogglePhotoMode: () => void;
  onOpenWardrobe: () => void;
  onOpenGames: () => void;
  onRoseMagic: () => void;
  onEmoteCycle: () => void;
  onInteract: () => void;
  onJumpOrGlide: () => void;
  onSprintButtonToggle: (active: boolean) => void;
  onElementalSkill: () => void;
  onSummonMount: () => void;
  onBoardVehicle: () => void;
  onVehicleHorn: () => void;
  onZoom: (factor: number) => void;
  onRotate: (rad: number) => void;
  onLoadModelFile: (role: CharacterRole, file: File) => void;
  onResetModelRole: (role: CharacterRole) => void;
}

export class HudController {
  public readonly joystickVec = { x: 0, y: 0 };

  private readonly callbacks: HudCallbacks;
  private readonly modeHintEl = document.getElementById('mode-hint')!;
  private readonly roomBadgeEl = document.getElementById('room-badge')!;
  private readonly currentFocusEl = document.getElementById('current-focus')!;
  private readonly activeCharSelect = document.getElementById(
    'active-character-select'
  ) as HTMLSelectElement;
  private readonly btnToggleZone = document.getElementById('btn-toggle-zone')!;
  private readonly btnGameMode = document.getElementById('btn-game-mode')!;
  private readonly btnFreeMode = document.getElementById('btn-free-mode')!;
  private readonly btnSound = document.getElementById('btn-sound-toggle')!;
  private readonly panelEl = document.getElementById('control-panel')!;
  private readonly toggleIconEl = document.getElementById('toggle-panel-icon')!;
  private readonly toggleLabelEl = document.getElementById('toggle-panel-label')!;
  private readonly virtualJoystickEl = document.getElementById('virtual-joystick')!;
  private readonly joystickPadEl = document.getElementById('joystick-pad')!;
  private readonly joystickKnobEl = document.getElementById('joystick-knob')!;
  private readonly mobileActionsEl = document.getElementById('mobile-actions')!;
  private readonly questCardEl = document.getElementById('quest-card')!;
  private readonly toastEl = document.getElementById('cozy-toast')!;
  private readonly dialogueBoxEl = document.getElementById('dialogue-box')!;
  private readonly dialogueSpeakerEl = document.getElementById('dialogue-speaker')!;
  private readonly dialogueTextEl = document.getElementById('dialogue-text')!;
  private readonly interactPromptEl = document.getElementById('interact-prompt')!;
  private readonly interactNameEl = document.getElementById('interact-target-name')!;
  private readonly ambientPillEl = document.getElementById('ambient-chat-pill')!;
  private readonly ambientSpeakerEl = document.getElementById('ambient-chat-speaker')!;
  private readonly ambientTextEl = document.getElementById('ambient-chat-text')!;
  private readonly modelStatusEl = document.getElementById('model-status')!;
  private readonly modelRoleSelect = document.getElementById('model-slot-role') as HTMLSelectElement;
  private readonly inputModelFile = document.getElementById('input-model-file') as HTMLInputElement;
  private readonly hudChromeEl = document.getElementById('hud-chrome')!;
  private readonly photoExitEl = document.getElementById('photo-mode-exit')!;
  private readonly cameraQuickBarEl = document.getElementById('camera-quick-bar')!;
  private readonly squadStripEl = document.getElementById('squad-strip')!;
  private readonly hypeStarsEl = document.getElementById('hype-stars')!;
  private readonly coinsBadgeEl = document.getElementById('coins-badge')!;
  private readonly staminaRingWrapEl = document.getElementById('stamina-ring-wrap')!;
  private readonly staminaArcEl = document.getElementById('stamina-arc')!;
  private readonly staminaLabelEl = document.getElementById('stamina-label')!;
  private readonly skillDockEl = document.getElementById('skill-dock')!;
  private readonly skillCdBadgeEl = document.getElementById('skill-cd-badge')!;
  private readonly vehicleHudEl = document.getElementById('vehicle-hud')!;
  private readonly vehNameEl = document.getElementById('veh-name')!;
  private readonly vehSpeedValEl = document.getElementById('veh-speed-val')!;
  private readonly vehNitroBarEl = document.getElementById('veh-nitro-bar')!;
  private readonly vehDriftBadgeEl = document.getElementById('veh-drift-badge')!;
  private readonly vehiclePromptPillEl = document.getElementById('vehicle-prompt-pill')!;
  private readonly vehiclePromptNameEl = document.getElementById('vehicle-prompt-name')!;

  private toastTimer = 0;
  private dialogueTimer = 0;
  private ambientTimer = 0;
  private lastAmbientSpeaker: AnyActorRole | null = null;
  private panelCollapsed = true; // Clean cinematic 3A viewport by default; toggleable via ⚙
  private questsVisible = false;
  private sprintToggled = false;
  private photoMode = false;
  private joyPointerId: number | null = null;

  constructor(callbacks: HudCallbacks) {
    this.callbacks = callbacks;
    this.applyPanelCollapsedState();
    this.bindEvents();
  }

  private applyPanelCollapsedState(): void {
    this.panelEl.classList.toggle('hidden', this.panelCollapsed);
    this.squadStripEl.classList.toggle('md:hidden', !this.panelCollapsed);
    this.toggleIconEl.textContent = this.panelCollapsed ? '☰' : '⚙';
    this.toggleLabelEl.textContent = this.panelCollapsed ? '控制面板' : '隐藏面板';
  }

  private bindEvents(): void {
    const welcomeEl = document.getElementById('welcome-overlay')!;
    document.getElementById('btn-enter-kingdom')!.addEventListener('click', () => {
      welcomeEl.style.opacity = '0';
      welcomeEl.style.pointerEvents = 'none';
      setTimeout(() => welcomeEl.classList.add('hidden'), 500);
      this.callbacks.onEnterKingdom();
    });

    document.getElementById('toggle-panel-btn')!.addEventListener('click', () => {
      this.panelCollapsed = !this.panelCollapsed;
      this.applyPanelCollapsedState();
    });

    this.btnGameMode.addEventListener('click', () => this.callbacks.onModeChange('play'));
    this.btnFreeMode.addEventListener('click', () => this.callbacks.onModeChange('free'));

    this.activeCharSelect.addEventListener('change', () => {
      this.callbacks.onSelectCharacter(this.activeCharSelect.value as PlayableRole);
    });

    this.btnToggleZone.addEventListener('click', () => this.callbacks.onToggleZone());
    document.getElementById('btn-open-wardrobe')!.addEventListener('click', () => {
      this.callbacks.onOpenWardrobe();
    });
    document.getElementById('btn-open-games')!.addEventListener('click', () => {
      this.callbacks.onOpenGames();
    });

    document.getElementById('btn-toggle-quests')!.addEventListener('click', () => {
      this.questsVisible = !this.questsVisible;
      this.questCardEl.classList.toggle('hidden', !this.questsVisible);
      this.questCardEl.classList.toggle('flex', this.questsVisible);
    });

    document.getElementById('btn-photo-mode')!.addEventListener('click', () => {
      this.callbacks.onTogglePhotoMode();
    });
    this.photoExitEl.addEventListener('click', () => {
      this.callbacks.onTogglePhotoMode();
    });

    document.querySelectorAll<HTMLElement>('#squad-strip button[data-squad-role]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onSelectCharacter(btn.dataset.squadRole as PlayableRole);
      });
    });

    document.getElementById('btn-jump-glide')!.addEventListener('click', () => this.callbacks.onJumpOrGlide());
    document.getElementById('btn-mobile-jump')?.addEventListener('click', () => this.callbacks.onJumpOrGlide());
    document.getElementById('btn-mobile-skill')?.addEventListener('click', () => this.callbacks.onElementalSkill());
    document.getElementById('btn-mobile-mount')?.addEventListener('click', () => this.callbacks.onSummonMount());
    document.getElementById('btn-mobile-vehicle')?.addEventListener('click', () => this.callbacks.onBoardVehicle());
    document.getElementById('btn-sprint-toggle')!.addEventListener('click', (e) => {
      this.sprintToggled = !this.sprintToggled;
      (e.currentTarget as HTMLElement).classList.toggle('active', this.sprintToggled);
      this.callbacks.onSprintButtonToggle(this.sprintToggled);
    });
    document.getElementById('btn-elem-skill')!.addEventListener('click', () => this.callbacks.onElementalSkill());
    document.getElementById('btn-summon-mount')!.addEventListener('click', () => this.callbacks.onSummonMount());
    document.getElementById('btn-board-vehicle')!.addEventListener('click', () => this.callbacks.onBoardVehicle());
    this.vehiclePromptPillEl.addEventListener('click', () => this.callbacks.onBoardVehicle());
    document.getElementById('btn-veh-exit')!.addEventListener('click', () => this.callbacks.onBoardVehicle());
    document.getElementById('btn-veh-horn')!.addEventListener('click', () => this.callbacks.onVehicleHorn());

    document.getElementById('btn-gather-all')!.addEventListener('click', () => {
      this.callbacks.onGatherAll();
    });

    this.btnSound.addEventListener('click', () => {
      const on = this.callbacks.onSoundToggle();
      this.btnSound.textContent = on ? '🔊' : '🔇';
    });

    document.getElementById('btn-snapshot')!.addEventListener('click', () => {
      this.callbacks.onSnapshot();
    });

    document.getElementById('btn-rose-magic')!.addEventListener('click', () => {
      this.callbacks.onRoseMagic();
    });
    document.getElementById('btn-emote-cycle')!.addEventListener('click', () => {
      this.callbacks.onEmoteCycle();
    });
    document.getElementById('btn-interact-action')!.addEventListener('click', () => {
      this.callbacks.onInteract();
    });
    this.interactPromptEl.addEventListener('click', () => this.callbacks.onInteract());
    document.getElementById('dialogue-close')!.addEventListener('click', () => this.closeDialogue());

    this.ambientPillEl.addEventListener('click', () => {
      if (this.lastAmbientSpeaker) {
        this.callbacks.onFocusSpeaker(this.lastAmbientSpeaker);
      }
    });

    document.querySelectorAll<HTMLElement>('#room-teleports button[data-room]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.callbacks.onTeleportRoom(btn.dataset.room as RoomId);
      });
    });

    document.querySelectorAll<HTMLElement>('#camera-presets button[data-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document
          .querySelectorAll('#camera-presets button')
          .forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onPresetSelect(btn.dataset.preset as CameraPresetKey);
      });
    });

    document.getElementById('btn-reset-cam')!.addEventListener('click', () => {
      this.callbacks.onResetCam();
    });

    document.querySelectorAll<HTMLElement>('#render-modes button[data-mode]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#render-modes button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onRenderModeChange(btn.dataset.mode as RenderMode);
      });
    });

    document.querySelectorAll<HTMLElement>('#time-modes button[data-time]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#time-modes button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onTimeChange(btn.dataset.time as TimeOfDay);
      });
    });

    document.querySelectorAll<HTMLElement>('#weather-modes button[data-weather]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#weather-modes button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onWeatherChange(btn.dataset.weather as WeatherMode);
      });
    });

    (document.getElementById('toggle-day-cycle') as HTMLInputElement).addEventListener('change', (e) =>
      this.callbacks.onDayCycleToggle((e.target as HTMLInputElement).checked)
    );

    document.querySelectorAll<HTMLElement>('#quality-modes button[data-quality]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('#quality-modes button').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.callbacks.onQualityModeChange(btn.dataset.quality as QualityMode);
      });
    });

    const speedSlider = document.getElementById('slider-anim-speed') as HTMLInputElement;
    const speedLabel = document.getElementById('anim-speed-label')!;
    speedSlider.addEventListener('input', () => {
      const val = parseFloat(speedSlider.value);
      const desc = val <= 0.65 ? '舒缓' : val <= 1.05 ? '悠闲' : '轻快';
      speedLabel.textContent = `${val.toFixed(1)}× ${desc}`;
      this.callbacks.onAnimSpeedChange(val);
    });

    (document.getElementById('toggle-queen-auto') as HTMLInputElement).addEventListener(
      'change',
      (e) => this.callbacks.onAutoStrollToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-ambient-chat') as HTMLInputElement).addEventListener(
      'change',
      (e) => this.callbacks.onAmbientChatToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-bloom') as HTMLInputElement).addEventListener('change', (e) =>
      this.callbacks.onBloomToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-color-grade') as HTMLInputElement).addEventListener(
      'change',
      (e) => this.callbacks.onColorGradeToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-carriage') as HTMLInputElement).addEventListener('change', (e) =>
      this.callbacks.onCarriageToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-autorotate') as HTMLInputElement).addEventListener(
      'change',
      (e) => this.callbacks.onAutoRotateToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-petals') as HTMLInputElement).addEventListener('change', (e) =>
      this.callbacks.onPetalsToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-dance') as HTMLInputElement).addEventListener('change', (e) =>
      this.callbacks.onDanceToggle((e.target as HTMLInputElement).checked)
    );
    (document.getElementById('toggle-labels') as HTMLInputElement).addEventListener('change', (e) =>
      this.callbacks.onLabelsToggle((e.target as HTMLInputElement).checked)
    );

    document.getElementById('btn-zoom-in')!.addEventListener('click', () => this.callbacks.onZoom(0.84));
    document.getElementById('btn-zoom-out')!.addEventListener('click', () => this.callbacks.onZoom(1.18));
    document
      .getElementById('btn-rotate-left')!
      .addEventListener('click', () => this.callbacks.onRotate(-0.35));
    document
      .getElementById('btn-rotate-right')!
      .addEventListener('click', () => this.callbacks.onRotate(0.35));
    document
      .getElementById('btn-rotate-step')!
      .addEventListener('click', () => this.callbacks.onRotate(Math.PI * 0.5));

    this.bindVirtualJoystick();

    document.getElementById('btn-load-model')!.addEventListener('click', () => {
      this.inputModelFile.click();
    });
    this.inputModelFile.addEventListener('change', () => {
      const file = this.inputModelFile.files?.[0];
      if (!file) return;
      this.callbacks.onLoadModelFile(this.modelRoleSelect.value as CharacterRole, file);
      this.inputModelFile.value = '';
    });
    document.getElementById('btn-reset-model')!.addEventListener('click', () => {
      this.callbacks.onResetModelRole(this.modelRoleSelect.value as CharacterRole);
    });
  }

  private resetJoystick(): void {
    this.joyPointerId = null;
    this.joystickVec.x = 0;
    this.joystickVec.y = 0;
    this.joystickKnobEl.style.transform = 'translate3d(0px, 0px, 0)';
  }

  private updateJoystickFromClient(clientX: number, clientY: number): void {
    const rect = this.joystickPadEl.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const maxRadius = Math.max(28, rect.width * 0.34);
    const dist = Math.hypot(dx, dy);
    const clamped = Math.min(maxRadius, dist);
    const scale = dist > 0.001 ? clamped / dist : 0;
    const kx = dx * scale;
    const ky = dy * scale;

    this.joystickKnobEl.style.transform = `translate3d(${kx.toFixed(1)}px, ${ky.toFixed(1)}px, 0)`;

    const norm = clamped / maxRadius;
    if (norm < 0.08) {
      this.joystickVec.x = 0;
      this.joystickVec.y = 0;
    } else {
      this.joystickVec.x = kx / maxRadius;
      this.joystickVec.y = -ky / maxRadius;
    }
  }

  private bindVirtualJoystick(): void {
    this.joystickPadEl.addEventListener('pointerdown', (e) => {
      if (this.joyPointerId !== null) return;
      e.preventDefault();
      e.stopPropagation();
      this.joyPointerId = e.pointerId;
      this.joystickPadEl.setPointerCapture(e.pointerId);
      this.updateJoystickFromClient(e.clientX, e.clientY);
    });

    this.joystickPadEl.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.preventDefault();
      e.stopPropagation();
      this.updateJoystickFromClient(e.clientX, e.clientY);
    });

    const release = (e: PointerEvent) => {
      if (e.pointerId !== this.joyPointerId) return;
      e.stopPropagation();
      if (this.joystickPadEl.hasPointerCapture(e.pointerId)) {
        this.joystickPadEl.releasePointerCapture(e.pointerId);
      }
      this.resetJoystick();
    };

    this.joystickPadEl.addEventListener('pointerup', release);
    this.joystickPadEl.addEventListener('pointercancel', release);
    this.joystickPadEl.addEventListener('lostpointercapture', () => {
      if (this.joyPointerId !== null) this.resetJoystick();
    });
  }

  public setControlMode(mode: ControlMode, activeShortTitle: string): void {
    this.btnGameMode.classList.toggle('active', mode === 'play');
    this.btnFreeMode.classList.toggle('active', mode === 'free');
    this.virtualJoystickEl.classList.toggle('hidden', mode === 'free');
    this.mobileActionsEl.classList.toggle('hidden', mode === 'free');
    this.cameraQuickBarEl.classList.toggle('hidden', mode === 'play');
    this.cameraQuickBarEl.classList.toggle('flex', mode === 'free');
    this.skillDockEl.classList.toggle('sm:hidden', mode === 'free');
    if (mode === 'free') {
      this.resetJoystick();
      this.modeHintEl.textContent = '自由视角 · WASD平移 · 拖动旋转 · 滚轮缩放';
      this.currentFocusEl.textContent = '自由视角摄影';
    } else {
      this.modeHintEl.textContent = `操控 ${activeShortTitle} · Space跳/翼 · F驾车 · M地图`;
      this.currentFocusEl.textContent = activeShortTitle;
    }
  }

  public setActiveCharacterUI(role: PlayableRole, shortTitle: string, mode: ControlMode): void {
    this.activeCharSelect.value = role;
    document.querySelectorAll<HTMLElement>('#squad-strip button[data-squad-role]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.squadRole === role);
    });
    if (mode === 'play') {
      this.currentFocusEl.textContent = shortTitle;
      this.modeHintEl.textContent = `操控 ${shortTitle} · Space跳/翼 · F驾车 · M地图`;
    }
  }

  public setPhotoMode(enabled: boolean): void {
    this.photoMode = enabled;
    this.hudChromeEl.classList.toggle('hud-hidden-for-photo', enabled);
    this.photoExitEl.classList.toggle('hidden', !enabled);
  }

  public isPhotoMode(): boolean {
    return this.photoMode;
  }

  public setTimeButtonActive(time: TimeOfDay): void {
    document.querySelectorAll<HTMLElement>('#time-modes button[data-time]').forEach((b) => {
      b.classList.toggle('active', b.dataset.time === time);
    });
  }

  public updateExplorationHud(
    snap: ExplorationSnapshot,
    veh: VehicleTelemetry,
    stars: number,
    mode: ControlMode
  ): void {
    // 1. GTA-style Festival Hype Stars (★☆☆☆☆ ~ ★★★★★)
    let starHtml = '';
    for (let i = 1; i <= 5; i++) {
      starHtml += i <= stars ? '<span class="hype-star-lit">★</span>' : '<span>☆</span>';
    }
    this.hypeStarsEl.innerHTML = starHtml;

    // 2. Genshin-style Circular Stamina Ring (only visible while stamina < 99% & on-foot!)
    const showStamina = mode === 'play' && !veh.active && snap.stamina < snap.maxStamina - 0.5;
    this.staminaRingWrapEl.classList.toggle('hidden', !showStamina);
    if (showStamina) {
      const pct = Math.max(0, Math.min(1, snap.stamina / snap.maxStamina));
      const circum = 100.53;
      this.staminaArcEl.setAttribute('stroke-dashoffset', (circum * (1 - pct)).toFixed(1));
      this.staminaArcEl.setAttribute('stroke', pct < 0.25 ? '#fb7185' : snap.isGliding ? '#6ee7b7' : '#fde047');
      this.staminaLabelEl.textContent = snap.isGliding ? '风翼' : snap.isSwimming ? '游泳' : '体力';
    }

    // 3. Elemental Skill Cooldown readout
    if (snap.skillCooldown > 0.05) {
      this.skillCdBadgeEl.textContent = `${snap.skillCooldown.toFixed(1)}s`;
      this.skillCdBadgeEl.classList.remove('hidden');
    } else {
      this.skillCdBadgeEl.classList.add('hidden');
    }

    // 4. Vehicle Speedometer vs On-Foot Action Dock
    const showVehicleHud = mode === 'play' && veh.active;
    this.vehicleHudEl.classList.toggle('hidden', !showVehicleHud);
    this.skillDockEl.classList.toggle('sm:flex', mode === 'play' && !veh.active);
    this.skillDockEl.classList.toggle('sm:hidden', mode !== 'play' || veh.active);

    if (showVehicleHud) {
      this.vehNameEl.textContent = veh.vehicleName;
      this.vehSpeedValEl.textContent = String(veh.speedKmh);
      this.vehNitroBarEl.style.width = `${veh.nitroPct}%`;
      this.vehDriftBadgeEl.classList.toggle('hidden', !veh.isDrifting);
      this.vehiclePromptPillEl.classList.add('hidden');
    } else if (mode === 'play' && veh.nearbyVehicle) {
      this.vehiclePromptNameEl.textContent = veh.nearbyVehicle.name;
      this.vehiclePromptPillEl.classList.remove('hidden');
    } else {
      this.vehiclePromptPillEl.classList.add('hidden');
    }
  }

  public setZoneUI(zone: SceneZone): void {
    this.btnToggleZone.textContent = zone === 'exterior' ? '🏰 进城堡' : '🌹 出花园';
  }

  public setRoomBadge(room: RoomId, displayName: string): void {
    this.roomBadgeEl.textContent = `📍 ${displayName}`;
    document.querySelectorAll<HTMLElement>('#room-teleports button[data-room]').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.room === room);
    });
  }

  public setModelStatus(msg: string): void {
    this.modelStatusEl.textContent = msg;
  }

  public setMeshStats(meshCount: number, totalTriangles: number): void {
    document.getElementById('mesh-stats')!.textContent = `渲染批次: ${meshCount}`;
    document.getElementById('tri-stats')!.textContent =
      `三角面片: ${(totalTriangles / 1000).toFixed(1)}k`;
  }

  public setPerfStats(fps: number, drawCalls: number, dpr: number, modeLabel: string): void {
    const el = document.getElementById('perf-stats');
    if (el) {
      el.textContent = `FPS: ${fps} · Draw Calls: ${drawCalls} · DPR: ${dpr.toFixed(2)} (${modeLabel})`;
    }
  }

  public showToast(msg: string, duration = 3.2): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    this.toastTimer = duration;
  }

  public openDialogue(speaker: string, text: string, duration = 5.4): void {
    this.dialogueSpeakerEl.textContent = speaker;
    this.dialogueTextEl.textContent = text;
    this.dialogueBoxEl.classList.remove('hidden');
    this.dialogueTimer = duration;
  }

  public closeDialogue(): void {
    this.dialogueBoxEl.classList.add('hidden');
    this.dialogueTimer = 0;
  }

  public setAmbientChat(speakerRole: AnyActorRole, speakerName: string, text: string): void {
    this.lastAmbientSpeaker = speakerRole;
    this.ambientSpeakerEl.textContent = speakerName;
    this.ambientTextEl.textContent = text;
    this.ambientPillEl.classList.remove('hidden');
    this.ambientTimer = 6.0;
  }

  public clearAmbientChat(): void {
    this.ambientPillEl.classList.add('hidden');
    this.ambientTimer = 0;
  }

  public updateInteractPrompt(label: string | null): void {
    if (!label) {
      this.interactPromptEl.classList.add('hidden');
    } else {
      this.interactNameEl.textContent = label;
      this.interactPromptEl.classList.remove('hidden');
    }
  }

  public updateQuestUI(happiness: number, quests: QuestState): void {
    document.getElementById('happiness-badge')!.textContent = `幸福度 ${happiness}`;
    this.coinsBadgeEl.textContent = `💎 ${quests.starlightCoins}`;
    const setItem = (id: string, done: boolean, label: string, icon?: string) => {
      const el = document.getElementById(id);
      if (!el) return;
      el.innerHTML = `<span>${done ? '✅' : icon ?? '⬜'}</span><span class="truncate">${label}</span>`;
    };
    setItem('quest-regions', quests.regionsDiscovered >= 8, `发现开放大区 (${quests.regionsDiscovered}/8)`, '🗺');
    setItem('quest-waypoints', quests.waypointsLit >= 8, `激活传送锚点 (${quests.waypointsLit}/8)`, '🌀');
    setItem('quest-roseculi', quests.roseculi >= 24, `收集玫瑰神瞳 (${quests.roseculi}/24)`, '🌹');
    setItem('quest-chests', quests.chestsOpened >= 12, `开启奇珍宝箱 (${quests.chestsOpened}/12)`, '🎁');
    setItem('quest-castle', quests.castleVisit, '走入城堡大厅 & 套房');
    setItem('quest-town', quests.townVisit, '逛逛玫瑰谷小镇店铺');
    setItem('quest-dance', quests.dance, '听蛋蛋与潘文鑫故事');
    setItem('quest-shanshan', quests.shanshan, '拜访珊珊与金王子');
    setItem('quest-lanterns', quests.lanterns >= 5, `点亮祝福灯 (${quests.lanterns}/5)`);
    setItem('quest-games', quests.miniGameWins > 0, `游玩城堡小游戏 (${quests.miniGameWins}次)`);
  }

  public updateTimers(dt: number): void {
    if (this.toastTimer > 0) {
      this.toastTimer = Math.max(0, this.toastTimer - dt);
      if (this.toastTimer === 0) this.toastEl.classList.add('hidden');
    }
    if (this.dialogueTimer > 0) {
      this.dialogueTimer = Math.max(0, this.dialogueTimer - dt);
      if (this.dialogueTimer === 0) this.dialogueBoxEl.classList.add('hidden');
    }
    if (this.ambientTimer > 0) {
      this.ambientTimer = Math.max(0, this.ambientTimer - dt);
      if (this.ambientTimer === 0) this.ambientPillEl.classList.add('hidden');
    }
  }
}
