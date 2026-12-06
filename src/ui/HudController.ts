import type * as THREE from 'three';
import type {
  CameraPresetKey,
  CharacterRole,
  ControlMode,
  DpadState,
  PlayableRole,
  QuestState,
  RenderMode,
  RoomId,
  SceneZone,
  TimeOfDay,
} from '../types';
import type { AudioSystem } from '../game/AudioSystem';
import type { CameraController } from '../game/CameraController';

export interface HudCallbacks {
  onModeChange: (mode: ControlMode) => void;
  onActiveCharacterChange: (role: PlayableRole) => void;
  onToggleZone: () => void;
  onTeleportRoom: (room: RoomId) => void;
  onGatherAll: () => void;
  onOpenGames: () => void;
  onAmbientChatToggle: (enabled: boolean) => void;
  onPresetZoneNeeded: (zone: SceneZone) => void;
  onTimeChange: (time: TimeOfDay) => void;
  onRenderModeChange: (mode: RenderMode) => void;
  onBloomToggle: (enabled: boolean) => void;
  onQueenAutoToggle: (enabled: boolean) => void;
  onAnimSpeedChange: (speed: number) => void;
  onCarriageToggle: (enabled: boolean) => void;
  onPetalsToggle: (enabled: boolean) => void;
  onDanceToggle: (enabled: boolean) => void;
  onLabelsToggle: (enabled: boolean) => void;
  onGownColorChange: (hex: string) => void;
  onHairColorChange: (hex: string) => void;
  onSnapshot: () => string;
  onInteract: () => void;
  onRoseMagic: () => void;
  onImportModelFile: (role: CharacterRole, file: File) => Promise<void>;
  onResetModelSlot: (role: CharacterRole) => void;
}

const ROOM_BADGE_TEXT: Record<RoomId, string> = {
  garden: '📍 玫瑰花园',
  hall: '📍 城堡大厅',
  suite_queen: '📍 皇室主套房',
  suite_dandan: '📍 粉钻情侣房',
  suite_shanshan: '📍 星辰情侣房',
};

export class HudController {
  public readonly keys: Record<string, boolean> = {};
  public readonly dpadState: DpadState = { up: false, down: false, left: false, right: false };

  private readonly toastEl = document.getElementById('cozy-toast')!;
  private readonly dialogueBox = document.getElementById('dialogue-box')!;
  private readonly dialogueSpeaker = document.getElementById('dialogue-speaker')!;
  private readonly dialogueText = document.getElementById('dialogue-text')!;
  private readonly interactPrompt = document.getElementById('interact-prompt')!;
  private readonly interactTargetName = document.getElementById('interact-target-name')!;
  private readonly meshStatsEl = document.getElementById('mesh-stats')!;
  private readonly triStatsEl = document.getElementById('tri-stats')!;
  private readonly currentFocusEl = document.getElementById('current-focus')!;
  private readonly modelStatusEl = document.getElementById('model-status')!;
  private readonly roomBadgeEl = document.getElementById('room-badge')!;
  private readonly toggleZoneBtn = document.getElementById('btn-toggle-zone')!;
  private readonly charSelectEl = document.getElementById('active-character-select') as HTMLSelectElement;
  private readonly ambientPillEl = document.getElementById('ambient-chat-pill')!;
  private readonly ambientSpeakerEl = document.getElementById('ambient-chat-speaker')!;
  private readonly ambientTextEl = document.getElementById('ambient-chat-text')!;
  private readonly zoneFadeEl = document.getElementById('zone-fade')!;

  private toastTimer: number | null = null;
  private dialogueTimer: number | null = null;
  private ambientTimer: number | null = null;
  private lastAmbientSpeaker: PlayableRole | null = null;
  private gameMode: ControlMode = 'play';
  private activeCharLabel = '👑 wxy女王';
  private readonly callbacks: HudCallbacks;
  private readonly cameraCtrl: CameraController;
  private readonly audio: AudioSystem;

  constructor(cameraCtrl: CameraController, audio: AudioSystem, callbacks: HudCallbacks) {
    this.cameraCtrl = cameraCtrl;
    this.audio = audio;
    this.callbacks = callbacks;
    this.bindEvents();
  }

  public getGameMode(): ControlMode {
    return this.gameMode;
  }

  public flashZoneVeil(): void {
    this.zoneFadeEl.style.opacity = '0.68';
    window.setTimeout(() => {
      this.zoneFadeEl.style.opacity = '0';
    }, 140);
  }

  public showCozyToast(msg: string): void {
    this.toastEl.textContent = msg;
    this.toastEl.classList.remove('hidden');
    if (this.toastTimer !== null) clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.toastEl.classList.add('hidden'), 3600);
  }

  public openDialogue(speaker: string, text: string): void {
    this.dialogueSpeaker.textContent = speaker;
    this.dialogueText.textContent = text;
    this.dialogueBox.classList.remove('hidden');
    if (this.dialogueTimer !== null) clearTimeout(this.dialogueTimer);
    this.dialogueTimer = window.setTimeout(() => this.dialogueBox.classList.add('hidden'), 5600);
  }

  public showAmbientChat(role: PlayableRole, speakerName: string, text: string): void {
    this.lastAmbientSpeaker = role;
    this.ambientSpeakerEl.textContent = speakerName;
    this.ambientTextEl.textContent = text;
    this.ambientPillEl.classList.remove('hidden');
    if (this.ambientTimer !== null) clearTimeout(this.ambientTimer);
    this.ambientTimer = window.setTimeout(() => {
      this.ambientPillEl.classList.add('hidden');
    }, 6200);
  }

  public updateInteractPrompt(label: string | null): void {
    if (label && this.gameMode === 'play') {
      this.interactTargetName.textContent = label;
      this.interactPrompt.classList.remove('hidden');
    } else {
      this.interactPrompt.classList.add('hidden');
    }
  }

  public updateRoomAndZoneUI(zone: SceneZone, room: RoomId): void {
    this.roomBadgeEl.textContent = ROOM_BADGE_TEXT[room];
    this.toggleZoneBtn.textContent = zone === 'interior' ? '🌹 回花园' : '🏰 进城堡';
    document.querySelectorAll('#room-teleports button[data-room]').forEach((b) => {
      b.classList.toggle('active', (b as HTMLElement).dataset.room === room);
    });
  }

  public setActiveCharacterUI(role: PlayableRole, displayName: string): void {
    this.charSelectEl.value = role;
    this.activeCharLabel = displayName;
    if (this.gameMode === 'play') {
      this.currentFocusEl.textContent = displayName;
    }
  }

  public updateQuestUI(happiness: number, quests: QuestState): void {
    document.getElementById('happiness-badge')!.textContent = `幸福度 ${happiness}`;
    document.getElementById('quest-castle')!.innerHTML = `${quests.castleVisit ? '💖' : '⬜'}<span class="truncate">走入城堡大厅 &amp; 套房</span>`;
    document.getElementById('quest-dance')!.innerHTML = `${quests.dance ? '💖' : '⬜'}<span class="truncate">问候蛋蛋与潘文鑫</span>`;
    document.getElementById('quest-shanshan')!.innerHTML = `${quests.shanshan ? '💖' : '⬜'}<span class="truncate">拜访珊珊与金王子</span>`;
    document.getElementById('quest-lanterns')!.innerHTML = `${quests.lanterns >= 5 ? '💖' : '⬜'}<span class="truncate">点亮祝福灯 (${quests.lanterns}/5)</span>`;
    document.getElementById('quest-games')!.innerHTML = `${quests.miniGameWins > 0 ? '💖' : '⬜'}<span class="truncate">游玩城堡小游戏 (${quests.miniGameWins}次)</span>`;
  }

  public setModelStatus(msg: string): void {
    this.modelStatusEl.textContent = msg;
  }

  public setQueenAutoUI(enabled: boolean): void {
    const el = document.getElementById('toggle-queen-auto') as HTMLInputElement;
    el.checked = enabled;
    this.callbacks.onQueenAutoToggle(enabled);
  }

  public setAnimSpeedUI(speed: number): void {
    const slider = document.getElementById('slider-anim-speed') as HTMLInputElement;
    const label = document.getElementById('anim-speed-label')!;
    slider.value = speed.toFixed(1);
    const desc = speed <= 0.65 ? '慢享' : speed <= 1.15 ? '悠闲' : '轻快';
    label.textContent = `${speed.toFixed(1)}× ${desc}`;
    this.callbacks.onAnimSpeedChange(speed);
  }

  public recomputeMeshStats(worldGroup: THREE.Group): { meshCount: number; triCount: number } {
    let meshCount = 0;
    let triCount = 0;
    worldGroup.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh && !mesh.userData.__isWireOverlay) {
        meshCount++;
        const g = mesh.geometry;
        const mult = (mesh as THREE.InstancedMesh).isInstancedMesh
          ? (mesh as THREE.InstancedMesh).count
          : 1;
        if (g.index) {
          triCount += (g.index.count / 3) * mult;
        } else if (g.attributes && g.attributes.position) {
          triCount += (g.attributes.position.count / 3) * mult;
        }
      }
    });
    const rounded = Math.round(triCount);
    this.meshStatsEl.textContent = `3D 网格对象: ${meshCount} 个`;
    this.triStatsEl.textContent = `实时三角面: ${rounded.toLocaleString()} tris`;
    return { meshCount, triCount: rounded };
  }

  public setControlMode(mode: ControlMode): void {
    this.gameMode = mode;
    const btnGameMode = document.getElementById('btn-game-mode')!;
    const btnFreeMode = document.getElementById('btn-free-mode')!;
    const modeHint = document.getElementById('mode-hint')!;
    const questCard = document.getElementById('quest-card')!;
    const mobileControls = document.getElementById('mobile-controls')!;

    btnGameMode.classList.toggle('active', mode === 'play');
    btnFreeMode.classList.toggle('active', mode === 'free');
    questCard.classList.toggle('hidden', mode !== 'play');
    mobileControls.classList.toggle('hidden', mode !== 'play');

    if (mode === 'play') {
      modeHint.textContent = 'WASD/方向键控制当前角色 · E键互动 · 空格施放玫瑰祝福';
      this.currentFocusEl.textContent = this.activeCharLabel;
    } else {
      modeHint.textContent = '左键旋转 · 右键/Shift平移 · 滚轮缩放 · 自由检视3D建模';
      this.interactPrompt.classList.add('hidden');
      this.currentFocusEl.textContent = '自由建模视角';
    }
    this.callbacks.onModeChange(mode);
  }

  public applyPresetUI(key: CameraPresetKey): void {
    if (this.gameMode === 'play') this.setControlMode('free');
    const preset = this.cameraCtrl.applyPreset(key);
    this.callbacks.onPresetZoneNeeded(preset.zone);
    this.currentFocusEl.textContent = preset.label;
    document
      .querySelectorAll('#camera-presets button[data-preset]')
      .forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.preset === key));
  }

  public setTimeUI(time: TimeOfDay): void {
    this.callbacks.onTimeChange(time);
    document
      .querySelectorAll('#time-modes button[data-time]')
      .forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.time === time));
  }

  public setRenderModeUI(mode: RenderMode): void {
    this.callbacks.onRenderModeChange(mode);
    document
      .querySelectorAll('#render-modes button[data-mode]')
      .forEach((b) => b.classList.toggle('active', (b as HTMLElement).dataset.mode === mode));
  }

  private bindEvents(): void {
    document.getElementById('dialogue-close')!.addEventListener('click', () => {
      this.dialogueBox.classList.add('hidden');
    });

    // Welcome Overlay
    const welcomeOverlay = document.getElementById('welcome-overlay')!;
    document.getElementById('btn-enter-kingdom')!.addEventListener('click', () => {
      welcomeOverlay.style.opacity = '0';
      window.setTimeout(() => welcomeOverlay.classList.add('hidden'), 500);
      this.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.1);
      this.audio.startBGM();
    });

    // Mode switch & Quick Strip
    document.getElementById('btn-game-mode')!.addEventListener('click', () => this.setControlMode('play'));
    document.getElementById('btn-free-mode')!.addEventListener('click', () => this.setControlMode('free'));
    this.charSelectEl.addEventListener('change', () => {
      this.callbacks.onActiveCharacterChange(this.charSelectEl.value as PlayableRole);
    });
    this.toggleZoneBtn.addEventListener('click', () => this.callbacks.onToggleZone());
    document.getElementById('btn-open-games')!.addEventListener('click', () => this.callbacks.onOpenGames());
    this.ambientPillEl.addEventListener('click', () => {
      if (this.lastAmbientSpeaker) {
        this.callbacks.onActiveCharacterChange(this.lastAmbientSpeaker);
      }
    });

    // Room teleports & gather all
    document.getElementById('room-teleports')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button[data-room]') as HTMLElement | null;
      if (b?.dataset.room) this.callbacks.onTeleportRoom(b.dataset.room as RoomId);
    });
    document.getElementById('btn-gather-all')!.addEventListener('click', () => this.callbacks.onGatherAll());

    // Sound toggle
    document.getElementById('btn-sound-toggle')!.addEventListener('click', (e) => {
      const next = !this.audio.isEnabled();
      this.audio.setEnabled(next);
      (e.currentTarget as HTMLElement).textContent = next ? '🔊' : '🔇';
    });

    // Snapshot export
    document.getElementById('btn-snapshot')!.addEventListener('click', () => {
      try {
        const url = this.callbacks.onSnapshot();
        const a = document.createElement('a');
        a.href = url;
        a.download = 'wxy_rose_kingdom_3d.png';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        this.audio.playChimeNotes([659.25, 880], 0.07);
        this.showCozyToast('📷 已保存《wxy女王的玫瑰王国》3D 纪念照！');
      } catch {
        this.showCozyToast('当前预览窗口不支持直接下载图片，可使用系统截图留念。');
      }
    });

    // Interact & Magic
    document.getElementById('btn-interact-action')!.addEventListener('click', () => this.callbacks.onInteract());
    this.interactPrompt.addEventListener('click', () => this.callbacks.onInteract());
    document.getElementById('btn-rose-magic')!.addEventListener('click', () => this.callbacks.onRoseMagic());

    // Touch / Mouse D-pad
    document.querySelectorAll('.dpad-btn').forEach((btn) => {
      const dir = (btn as HTMLElement).dataset.dir as keyof DpadState;
      const on = (e: Event) => {
        e.preventDefault();
        this.dpadState[dir] = true;
      };
      const off = () => {
        this.dpadState[dir] = false;
      };
      btn.addEventListener('mousedown', on);
      btn.addEventListener('touchstart', on, { passive: false });
      btn.addEventListener('mouseup', off);
      btn.addEventListener('mouseleave', off);
      btn.addEventListener('touchend', off);
      btn.addEventListener('touchcancel', off);
    });

    // Keyboard controls
    window.addEventListener('keydown', (e) => {
      const tag = (e.target as HTMLElement | null)?.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      this.keys[e.code] = true;
      if (e.code === 'KeyE') this.callbacks.onInteract();
      if (e.code === 'Space' && this.gameMode === 'play') {
        e.preventDefault();
        this.callbacks.onRoseMagic();
      }
    });
    window.addEventListener('keyup', (e) => {
      this.keys[e.code] = false;
    });

    // Camera presets
    document.getElementById('camera-presets')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button[data-preset]') as HTMLElement | null;
      if (b?.dataset.preset) this.applyPresetUI(b.dataset.preset as CameraPresetKey);
    });
    document.getElementById('btn-reset-cam')!.addEventListener('click', () => this.applyPresetUI('overview'));

    // Shading modes
    document.getElementById('render-modes')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button[data-mode]') as HTMLElement | null;
      if (b?.dataset.mode) this.setRenderModeUI(b.dataset.mode as RenderMode);
    });

    // Time of day
    document.getElementById('time-modes')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button[data-time]') as HTMLElement | null;
      if (b?.dataset.time) this.setTimeUI(b.dataset.time as TimeOfDay);
    });

    // Princess OC swatches
    document.getElementById('gown-colors')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button[data-color]') as HTMLElement | null;
      if (!b?.dataset.color) return;
      this.callbacks.onGownColorChange(b.dataset.color);
      document.querySelectorAll('#gown-colors button').forEach((btn) => {
        btn.classList.remove('ring-2', 'ring-rose-300', 'border-white', 'border-2');
        btn.classList.add('border', 'border-white/40');
      });
      b.classList.add('ring-2', 'ring-rose-300', 'border-white', 'border-2');
      b.classList.remove('border', 'border-white/40');
    });

    document.getElementById('hair-colors')!.addEventListener('click', (e) => {
      const b = (e.target as HTMLElement).closest('button[data-hair]') as HTMLElement | null;
      if (!b?.dataset.hair) return;
      this.callbacks.onHairColorChange(b.dataset.hair);
      document.querySelectorAll('#hair-colors button').forEach((btn) => {
        btn.classList.remove('ring-2', 'ring-amber-300', 'border-white', 'border-2');
        btn.classList.add('border', 'border-white/40');
      });
      b.classList.add('ring-2', 'ring-amber-300', 'border-white', 'border-2');
      b.classList.remove('border', 'border-white/40');
    });

    // Toggles & Speed Slider
    (document.getElementById('toggle-queen-auto') as HTMLInputElement).addEventListener('change', (e) => {
      const checked = (e.target as HTMLInputElement).checked;
      this.callbacks.onQueenAutoToggle(checked);
      if (checked) {
        this.showCozyToast('🚶 角色闲置自动散步已开启（按方向键随时接管）');
      }
    });
    (document.getElementById('toggle-ambient-chat') as HTMLInputElement).addEventListener('change', (e) => {
      this.callbacks.onAmbientChatToggle((e.target as HTMLInputElement).checked);
    });
    (document.getElementById('slider-anim-speed') as HTMLInputElement).addEventListener('input', (e) => {
      const val = parseFloat((e.target as HTMLInputElement).value);
      this.setAnimSpeedUI(val);
    });
    (document.getElementById('toggle-bloom') as HTMLInputElement).addEventListener('change', (e) => {
      this.callbacks.onBloomToggle((e.target as HTMLInputElement).checked);
    });
    (document.getElementById('toggle-carriage') as HTMLInputElement).addEventListener('change', (e) => {
      this.callbacks.onCarriageToggle((e.target as HTMLInputElement).checked);
    });
    (document.getElementById('toggle-autorotate') as HTMLInputElement).addEventListener('change', (e) => {
      this.cameraCtrl.setAutoRotate((e.target as HTMLInputElement).checked);
    });
    (document.getElementById('toggle-petals') as HTMLInputElement).addEventListener('change', (e) => {
      this.callbacks.onPetalsToggle((e.target as HTMLInputElement).checked);
    });
    (document.getElementById('toggle-dance') as HTMLInputElement).addEventListener('change', (e) => {
      this.callbacks.onDanceToggle((e.target as HTMLInputElement).checked);
    });
    (document.getElementById('toggle-labels') as HTMLInputElement).addEventListener('change', (e) => {
      this.callbacks.onLabelsToggle((e.target as HTMLInputElement).checked);
    });

    // GLB / VRM Model Slot Loader
    const roleSelect = document.getElementById('model-slot-role') as HTMLSelectElement;
    const fileInput = document.getElementById('input-model-file') as HTMLInputElement;
    document.getElementById('btn-load-model')!.addEventListener('click', () => fileInput.click());
    fileInput.addEventListener('change', async () => {
      const file = fileInput.files?.[0];
      if (!file) return;
      const role = roleSelect.value as CharacterRole;
      this.setModelStatus(`正在载入 ${file.name}...`);
      try {
        await this.callbacks.onImportModelFile(role, file);
        this.setModelStatus(`已替换角色模型：${file.name}`);
        this.showCozyToast(`✨ 已成功导入 3D 模型 ${file.name}！`);
      } catch {
        this.setModelStatus('模型解析失败，请确认有效的 .glb / .vrm 文件');
        this.showCozyToast('模型加载失败，请确认文件为有效 .glb 或 .vrm 格式。');
      } finally {
        fileInput.value = '';
      }
    });
    document.getElementById('btn-reset-model')!.addEventListener('click', () => {
      const role = roleSelect.value as CharacterRole;
      this.callbacks.onResetModelSlot(role);
      this.setModelStatus('已还原为内置高精度骨骼角色');
    });

    // Panel Collapse (auto-collapsed on mobile screens so 3D viewport stays open)
    const panel = document.getElementById('control-panel')!;
    const panelLabel = document.getElementById('toggle-panel-label')!;
    let panelOpen = window.innerWidth >= 768;
    panel.classList.toggle('hidden', !panelOpen);
    panelLabel.textContent = panelOpen ? '隐藏面板' : '展开控制';
    document.getElementById('toggle-panel-btn')!.addEventListener('click', () => {
      panelOpen = !panelOpen;
      panel.classList.toggle('hidden', !panelOpen);
      panelLabel.textContent = panelOpen ? '隐藏面板' : '展开控制';
    });

    // Bottom Quick Camera Bar
    document.getElementById('btn-zoom-in')!.addEventListener('click', () => this.cameraCtrl.zoomBy(0.8));
    document.getElementById('btn-zoom-out')!.addEventListener('click', () => this.cameraCtrl.zoomBy(1.25));
    document.getElementById('btn-rotate-left')!.addEventListener('click', () => this.cameraCtrl.rotateAzimuth(-Math.PI / 4));
    document.getElementById('btn-rotate-right')!.addEventListener('click', () => this.cameraCtrl.rotateAzimuth(Math.PI / 4));
    document.getElementById('btn-rotate-step')!.addEventListener('click', () => this.cameraCtrl.rotateAzimuth(Math.PI / 2));
  }
}
