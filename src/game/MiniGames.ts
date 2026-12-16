import * as THREE from 'three';
import type { PbrMaterialLibrary } from '../materials/PbrMaterialLibrary';
import type { CollisionWorld } from '../scene/CollisionSystem';
import { getRoomAtPosition } from '../scene/CastleInterior';
import type { MiniGameId, RoomId, SceneZone } from '../types';
import type { AudioSystem } from './AudioSystem';

export interface MiniGameDeps {
  extSceneGroup: THREE.Group;
  intSceneGroup: THREE.Group;
  extCollision: CollisionWorld;
  intCollision: CollisionWorld;
  mats: PbrMaterialLibrary;
  audio: AudioSystem;
  getActiveZone: () => SceneZone;
  getActivePos: () => THREE.Vector3;
  triggerRoseBurst: (origin: THREE.Vector3, colorHex?: number) => void;
  showToast: (msg: string) => void;
  onMiniGameWin: (gameId: MiniGameId, happinessGain: number) => void;
}

interface TreasureOrb {
  mesh: THREE.Group;
  x: number;
  z: number;
  collected: boolean;
}

interface RhythmNote {
  lane: number;
  targetTime: number;
  freq: number;
  hit: boolean;
  missed: boolean;
  el: HTMLDivElement;
}

interface QuizQuestion {
  q: string;
  options: string[];
  answer: number;
  remark: string;
}

const QUIZ_BANK: QuizQuestion[] = [
  {
    q: '在“月光灯谜会”的童话趣题里，小熊掉进深坑吓得变成了什么颜色？',
    options: ['红色的小熊（吓得脸红啦）', '蓝色的小熊', '绿色的小熊'],
    answer: 0,
    remark: '🌸 蛋蛋公主：「哈哈答对啦，因为小熊吓得害羞脸红咯！」',
  },
  {
    q: '红玫瑰在玫瑰城堡里的“专属浪漫花语”是什么？',
    options: ['今天主角很可爱，快给个抱抱不然花要枯萎啦', '请勿踩踏草坪', '明天会下雨记得带伞'],
    answer: 0,
    remark: '🦁 黄尚泽王子：「没错，这就是城堡限定版花语~」',
  },
  {
    q: '珊珊公主与金王子住在哪一间情侣套房里？',
    options: ['💎 东翼 · 星辰薰衣草情侣房', '🌸 西翼 · 粉钻情侣房', '👑 北翼 · 皇室主套房'],
    answer: 0,
    remark: '💎 珊珊公主：「欢迎常来星辰套房听竖琴看星星！」',
  },
  {
    q: '蛋蛋公主与潘文鑫王子的情侣房是哪种主色调风格？',
    options: ['樱花粉钻甜梦风', '暗夜黑金摇滚风', '荒漠仙人掌风'],
    answer: 0,
    remark: '⚔ 潘文鑫王子：「里面放满了蛋蛋最爱的草莓马卡龙呢。」',
  },
  {
    q: 'wxy女王与黄尚泽王子共同守护的主套房位于城堡大厅的哪个方向？',
    options: ['正北面（玫瑰皇室主套房）', '护城河水底', '花园南门马车上'],
    answer: 0,
    remark: '👑 wxy女王：「穿过红毯朝北走就能看到我们的大彩窗啦！」',
  },
  {
    q: '“什么东西看不到摸不着，只要你一笑它就会像星星一样嘭地炸开？”',
    options: ['不开心逃跑与我们的好天气', '闹钟响了', '寒假作业'],
    answer: 0,
    remark: '🌟 金王子：「记住啦，你的笑容就是城堡最好的晴天！」',
  },
  {
    q: '城堡中央宏伟玫瑰大厅的东边与西边，除了大钢琴还有什么娱乐设施？',
    options: ['王国棋牌小游戏茶桌', '火箭发射井', '冰球溜冰场'],
    answer: 0,
    remark: '🕊 宫廷小信使：「靠近棋牌茶桌随时可以翻牌玩猜谜哦！」',
  },
  {
    q: '在花园里巡园浇花、帽子上别着一朵红玫瑰的是哪位可爱NPC？',
    options: ['🌷 玫瑰花匠爷爷', '🐴 白马骑士', '🐟 护城河锦鲤'],
    answer: 0,
    remark: '🌷 玫瑰花匠爷爷：「哈哈被记住啦，今天的花特别水灵！」',
  },
  {
    q: '护城河里成双成对安静游动的动物是？',
    options: ['两只优雅的白天鹅', '两只企鹅', '两条鲸鱼'],
    answer: 0,
    remark: '🕊 宫廷小信使：「连小天鹅都成双成对的，超级甜！」',
  },
  {
    q: '在游玩模式下按空格键或点“✨ 玫瑰祝福”会产生什么浪漫特效？',
    options: ['绽放金色祝福光环与漫天玫瑰花瓣雨', '下起冰雹', '城堡飞上太空'],
    answer: 0,
    remark: '👑 wxy女王：「玫瑰祝福洒满园，花开得更艳丽啦！」',
  },
  {
    q: '“天冷了月亮为什么偷偷变粉红？”（童话浪漫语录）',
    options: ['因为月亮偷喝了人间的水蜜桃', '因为月亮着凉感冒', '因为太阳忘关灯'],
    answer: 0,
    remark: '💎 珊珊公主：「偷喝水蜜桃的月亮太可爱啦！」',
  },
  {
    q: '星辰薰衣草情侣房的角落里摆放着哪件金色的浪漫乐器？',
    options: ['金色星辰大竖琴', '电吉他', '唢呐'],
    answer: 0,
    remark: '🌟 金王子：「晚上月亮升起时我都会给珊珊弹奏一曲。」',
  },
  {
    q: '下面哪一对是我们在粉钻大理石舞池旁常常看到的华尔兹搭档？',
    options: ['🌸 蛋蛋公主 & ⚔ 潘文鑫王子', '花匠爷爷 & 马车夫', '稻草人 & 白天鹅'],
    answer: 0,
    remark: '🌸 蛋蛋公主：「欢迎大家随时凑近加入我们的舞池！」',
  },
  {
    q: '如果今天“没有带伞又遇到了细碎春雨”，城堡王子的标准回答是？',
    options: ['没带伞，但我带着向你奔跑的勇气！', '那各自回家吧', '明天再说'],
    answer: 0,
    remark: '🦁 黄尚泽王子：「满分标准答案，立刻送上一千朵玫瑰！」',
  },
];

const MEMORY_ICONS = ['👑', '🌹', '🦢', '🏰', '💎', '🎹', '🐎', '🌙'];
const WALTZ_NOTES = [
  523.25, 659.25, 783.99, 659.25, 587.33, 659.25, 523.25, 392.0,
  440.0, 523.25, 659.25, 587.33, 523.25, 659.25, 783.99, 880.0,
  783.99, 659.25, 587.33, 659.25, 783.99, 880.0, 987.77, 1046.5,
  987.77, 880.0, 783.99, 659.25, 587.33, 523.25, 659.25, 523.25,
];

const EXTERIOR_TREASURE_SPOTS: [number, number][] = [
  [-20.5, 29.0],
  [-9.5, 33.0],
  [5.0, 31.0],
  [18.5, 22.0],
  [27.5, 16.0],
  [26.5, 6.0],
  [-26.5, 10.0],
  [-28.5, 20.0],
];

const INTERIOR_TREASURE_SPOTS: [number, number][] = [
  [0, 1.5],
  [-4.0, -1.8],
  [0, -13.0],
  [-3.6, -16.2],
  [-19.0, 2.2],
  [-14.2, 3.0],
  [19.0, 2.2],
  [14.2, 3.0],
];

const ROOM_HINT_NAME: Record<RoomId, string> = {
  garden: '花园',
  hall: '大厅',
  suite_queen: '女王金碧套房',
  suite_dandan: '蛋蛋花蛋房',
  suite_shanshan: '珊珊库洛米房',
  town: '玫瑰谷小镇',
  riviera: '绯红海滨大道',
  highlands: '风语风车圣崖',
  sakura: '樱雪星辰秘境',
  frost_peak: '凛冬雪晶冰宫',
  sunfield: '薰衣草花海庄园',
};

export class MiniGameManager {
  private readonly deps: MiniGameDeps;
  private activeGame: MiniGameId | null = null;

  // Hub modal elements
  private readonly hubEl = document.getElementById('minigame-hub')!;

  // Treasure game state
  private readonly treasureHud = document.getElementById('treasure-hud')!;
  private readonly treasureProg = document.getElementById('treasure-progress')!;
  private readonly treasureTimerEl = document.getElementById('treasure-timer')!;
  private readonly treasureCompassEl = document.getElementById('treasure-compass')!;
  private treasureOrbs: TreasureOrb[] = [];
  private treasureTimeLeft = 75;
  private treasureCollected = 0;

  // Rhythm game state
  private readonly rhythmOverlay = document.getElementById('rhythm-overlay')!;
  private readonly rhythmScoreEl = document.getElementById('rhythm-score')!;
  private readonly rhythmComboEl = document.getElementById('rhythm-combo')!;
  private readonly rhythmJudgeEl = document.getElementById('rhythm-judge')!;
  private readonly rhythmResultEl = document.getElementById('rhythm-result')!;
  private rhythmNotes: RhythmNote[] = [];
  private rhythmTime = 0;
  private rhythmScore = 0;
  private rhythmCombo = 0;
  private rhythmMaxCombo = 0;
  private rhythmHits = 0;
  private rhythmFinished = false;
  private rhythmTrackEls: HTMLDivElement[] = [];

  // Memory game state
  private readonly memoryOverlay = document.getElementById('memory-overlay')!;
  private readonly memoryGridEl = document.getElementById('memory-grid')!;
  private readonly memoryMovesEl = document.getElementById('memory-moves')!;
  private readonly memoryPairsEl = document.getElementById('memory-pairs')!;
  private readonly memoryResultEl = document.getElementById('memory-result')!;
  private memoryFlipped: HTMLButtonElement[] = [];
  private memoryLock = false;
  private memoryMoves = 0;
  private memoryMatched = 0;

  // Quiz game state
  private readonly quizOverlay = document.getElementById('quiz-overlay')!;
  private readonly quizProgEl = document.getElementById('quiz-progress')!;
  private readonly quizScoreEl = document.getElementById('quiz-score')!;
  private readonly quizQuestionEl = document.getElementById('quiz-question')!;
  private readonly quizOptionsEl = document.getElementById('quiz-options')!;
  private readonly quizFeedbackEl = document.getElementById('quiz-feedback')!;
  private quizList: QuizQuestion[] = [];
  private quizIdx = 0;
  private quizCorrect = 0;
  private quizLocked = false;

  constructor(deps: MiniGameDeps) {
    this.deps = deps;
    for (let i = 0; i < 4; i++) {
      const track = document.querySelector<HTMLDivElement>(`.rhythm-lane-track[data-lane="${i}"]`)!;
      this.rhythmTrackEls.push(track);
    }
    this.bindUI();
  }

  public isAnyOverlayBlockingMovement(): boolean {
    return this.activeGame === 'rhythm' || this.activeGame === 'memory' || this.activeGame === 'quiz';
  }

  public getActiveGame(): MiniGameId | null {
    return this.activeGame;
  }

  public openHub(): void {
    this.hubEl.classList.remove('hidden');
  }

  public closeHub(): void {
    this.hubEl.classList.add('hidden');
  }

  public startGame(id: MiniGameId): void {
    this.closeAll();
    this.closeHub();
    this.activeGame = id;
    if (id === 'treasure') this.startTreasure();
    else if (id === 'rhythm') this.startRhythm();
    else if (id === 'memory') this.startMemory();
    else if (id === 'quiz') this.startQuiz();
  }

  public closeAll(): void {
    // Clean up treasure meshes
    for (const o of this.treasureOrbs) {
      if (o.mesh.parent) o.mesh.parent.remove(o.mesh);
    }
    this.treasureOrbs = [];
    this.treasureHud.classList.add('hidden');

    // Clean up rhythm DOM notes
    for (const n of this.rhythmNotes) {
      if (n.el.parentNode) n.el.parentNode.removeChild(n.el);
    }
    this.rhythmNotes = [];
    this.rhythmOverlay.classList.add('hidden');
    this.rhythmResultEl.classList.add('hidden');

    this.memoryOverlay.classList.add('hidden');
    this.quizOverlay.classList.add('hidden');
    this.activeGame = null;
  }

  public hitRhythmLane(lane: number): void {
    if (this.activeGame !== 'rhythm' || this.rhythmFinished) return;
    const hitWindow = 0.28;
    const perfectWindow = 0.12;
    let best: RhythmNote | null = null;
    let bestDiff = Infinity;
    for (const n of this.rhythmNotes) {
      if (n.hit || n.missed || n.lane !== lane) continue;
      const diff = Math.abs(n.targetTime - this.rhythmTime);
      if (diff <= hitWindow && diff < bestDiff) {
        best = n;
        bestDiff = diff;
      }
    }

    const pad = document.querySelector(`.rhythm-pad[data-lane="${lane}"]`);
    if (pad) {
      pad.classList.add('ring-2', 'ring-amber-300', 'scale-95');
      window.setTimeout(() => pad.classList.remove('ring-2', 'ring-amber-300', 'scale-95'), 120);
    }

    if (!best) {
      this.rhythmCombo = 0;
      this.rhythmComboEl.textContent = '0 连击';
      this.rhythmJudgeEl.textContent = '空拍';
      this.rhythmJudgeEl.className = 'text-xs font-bold text-slate-300';
      this.deps.audio.playMissSound();
      return;
    }

    best.hit = true;
    best.el.remove();
    this.rhythmHits++;
    this.rhythmCombo++;
    this.rhythmMaxCombo = Math.max(this.rhythmMaxCombo, this.rhythmCombo);
    this.deps.audio.playNote(best.freq, 0.42, 'triangle', 0.1);

    if (bestDiff <= perfectWindow) {
      this.rhythmScore += 150 + Math.min(100, this.rhythmCombo * 8);
      this.rhythmJudgeEl.textContent = '✨ PERFECT!';
      this.rhythmJudgeEl.className = 'text-xs font-bold text-amber-200';
      this.deps.triggerRoseBurst(this.deps.getActivePos(), 0xff9ed2);
    } else {
      this.rhythmScore += 90 + Math.min(60, this.rhythmCombo * 5);
      this.rhythmJudgeEl.textContent = '💖 GREAT!';
      this.rhythmJudgeEl.className = 'text-xs font-bold text-rose-200';
    }
    this.rhythmScoreEl.textContent = String(this.rhythmScore);
    this.rhythmComboEl.textContent = `${this.rhythmCombo} 连击`;
  }

  public update(dt: number, elapsed: number): void {
    if (this.activeGame === 'treasure') {
      this.updateTreasure(dt, elapsed);
    } else if (this.activeGame === 'rhythm') {
      this.updateRhythm(dt);
    }
  }

  // -----------------------------------------------------------------------
  // 1. 🌹 3D Treasure Hunt (collision-verified reachable spots + room compass)
  // -----------------------------------------------------------------------
  private startTreasure(): void {
    const zone = this.deps.getActiveZone();
    const spots = zone === 'exterior' ? EXTERIOR_TREASURE_SPOTS : INTERIOR_TREASURE_SPOTS;
    const parent = zone === 'exterior' ? this.deps.extSceneGroup : this.deps.intSceneGroup;
    const col = zone === 'exterior' ? this.deps.extCollision : this.deps.intCollision;

    this.treasureTimeLeft = 90;
    this.treasureCollected = 0;
    this.treasureOrbs = spots.map(([rawX, rawZ]) => {
      const safe = col.resolveMovement(rawX, rawZ, 0.95);
      const sx = safe.x;
      const sz = safe.z;
      const yBase = col.getGroundHeight(sx, sz) + 1.35;
      const g = new THREE.Group();
      g.position.set(sx, yBase, sz);
      const gem = new THREE.Mesh(new THREE.OctahedronGeometry(0.45, 0), this.deps.mats.crystalGlow);
      gem.userData.__isEffect = true;
      const halo = new THREE.Mesh(new THREE.TorusGeometry(0.68, 0.045, 8, 20), this.deps.mats.portalGlow);
      halo.rotation.x = Math.PI / 2;
      halo.userData.__isEffect = true;
      g.add(gem, halo);
      parent.add(g);
      return { mesh: g, x: sx, z: sz, collected: false };
    });

    this.treasureHud.classList.remove('hidden');
    this.updateTreasureHUD();
    this.deps.showToast('🌹 金玫瑰寻宝开始！请沿着指南针走动收集 8 朵发光金玫瑰~');
  }

  private updateTreasureHUD(): void {
    this.treasureProg.textContent = `${this.treasureCollected} / ${this.treasureOrbs.length}`;
    this.treasureTimerEl.textContent = `${Math.ceil(this.treasureTimeLeft)}s`;

    const zone = this.deps.getActiveZone();
    const pos = this.deps.getActivePos();
    let nearest: TreasureOrb | null = null;
    let bestD = Infinity;
    for (const o of this.treasureOrbs) {
      if (o.collected) continue;
      const d = Math.hypot(o.x - pos.x, o.z - pos.z);
      if (d < bestD) {
        bestD = d;
        nearest = o;
      }
    }
    if (nearest) {
      const targetRoom = getRoomAtPosition(zone, nearest.x, nearest.z);
      this.treasureCompassEl.textContent = `🧭 前往${ROOM_HINT_NAME[targetRoom]} ${bestD.toFixed(1)}m`;
    } else {
      this.treasureCompassEl.textContent = '全部集齐！';
    }
  }

  private updateTreasure(dt: number, elapsed: number): void {
    this.treasureTimeLeft = Math.max(0, this.treasureTimeLeft - dt);
    const zone = this.deps.getActiveZone();
    const col = zone === 'exterior' ? this.deps.extCollision : this.deps.intCollision;
    const pos = this.deps.getActivePos();

    for (let i = 0; i < this.treasureOrbs.length; i++) {
      const o = this.treasureOrbs[i];
      if (o.collected) continue;
      o.mesh.rotation.y = elapsed * 2.2 + i;
      const baseH = col.getGroundHeight(o.x, o.z) + 1.32;
      o.mesh.position.y = baseH + Math.sin(elapsed * 3.0 + i) * 0.2;

      const dist = Math.hypot(o.x - pos.x, o.z - pos.z);
      if (dist < 2.75) {
        o.collected = true;
        if (o.mesh.parent) o.mesh.parent.remove(o.mesh);
        this.treasureCollected++;
        this.deps.triggerRoseBurst(new THREE.Vector3(o.x, baseH, o.z), 0xffe084);
        this.deps.audio.playChimeNotes([523.25, 659.25, 783.99 + this.treasureCollected * 40], 0.05);
      }
    }

    this.updateTreasureHUD();

    if (this.treasureCollected >= this.treasureOrbs.length) {
      const secUsed = Math.round(90 - this.treasureTimeLeft);
      const bestKey = 'wxy_rose_treasure_best';
      try {
        const prevBest = Number(localStorage.getItem(bestKey) || '999');
        if (secUsed < prevBest) localStorage.setItem(bestKey, String(secUsed));
      } catch {
        // Ignore storage error
      }
      this.deps.onMiniGameWin('treasure', 50);
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.09);
      this.deps.showToast(`🎉 寻宝大成功！用时 ${secUsed} 秒找齐全部金玫瑰，幸福度 +50！`);
      this.closeAll();
      return;
    }

    if (this.treasureTimeLeft <= 0) {
      this.deps.showToast(`⏱ 时间到啦！共收集 ${this.treasureCollected}/8 朵金玫瑰，下次再来挑战吧~`);
      this.closeAll();
    }
  }

  // -----------------------------------------------------------------------
  // 2. 🎵 Romantic Rhythm Waltz
  // -----------------------------------------------------------------------
  private startRhythm(): void {
    this.rhythmTime = 0;
    this.rhythmScore = 0;
    this.rhythmCombo = 0;
    this.rhythmMaxCombo = 0;
    this.rhythmHits = 0;
    this.rhythmFinished = false;
    this.rhythmNotes = [];
    this.rhythmScoreEl.textContent = '0';
    this.rhythmComboEl.textContent = '0 连击';
    this.rhythmJudgeEl.textContent = '跟着节拍按键 (D / F / J / K) 或触屏拍击';
    this.rhythmJudgeEl.className = 'text-xs font-medium text-rose-100';
    this.rhythmResultEl.classList.add('hidden');
    for (const track of this.rhythmTrackEls) track.innerHTML = '';

    const notePattern = [0, 1, 2, 3, 2, 1, 0, 2, 1, 3, 2, 0, 1, 2, 3, 2];
    for (let i = 0; i < 28; i++) {
      const lane = notePattern[i % notePattern.length];
      const targetTime = 1.6 + i * 0.85;
      const freq = WALTZ_NOTES[i % WALTZ_NOTES.length];
      const el = document.createElement('div');
      el.className =
        'absolute left-1/2 -translate-x-1/2 w-8 h-5 rounded-full bg-gradient-to-r from-rose-400 to-amber-300 border border-white/80 shadow-md flex items-center justify-center text-[10px] font-bold text-slate-900 pointer-events-none';
      el.textContent = ['🌹', '✨', '💖', '👑'][lane];
      el.style.top = '-24px';
      this.rhythmTrackEls[lane].appendChild(el);
      this.rhythmNotes.push({ lane, targetTime, freq, hit: false, missed: false, el });
    }

    this.rhythmOverlay.classList.remove('hidden');
  }

  private updateRhythm(dt: number): void {
    if (this.rhythmFinished) return;
    this.rhythmTime += dt;
    const travelSec = 1.65;
    const hitLineRatio = 0.84;

    let remainingCount = 0;
    for (const n of this.rhythmNotes) {
      if (n.hit || n.missed) continue;
      remainingCount++;
      const timeUntil = n.targetTime - this.rhythmTime;
      const progress = 1 - timeUntil / travelSec;
      const pct = progress * hitLineRatio * 100;
      n.el.style.top = `${pct}%`;
      n.el.style.opacity = progress >= 0 && progress <= 1.18 ? '1' : '0';

      if (timeUntil < -0.28) {
        n.missed = true;
        n.el.remove();
        this.rhythmCombo = 0;
        this.rhythmComboEl.textContent = '0 连击';
        this.rhythmJudgeEl.textContent = 'MISS';
        this.rhythmJudgeEl.className = 'text-xs font-bold text-slate-400';
      }
    }

    if (remainingCount === 0 && !this.rhythmFinished) {
      this.rhythmFinished = true;
      const rank = this.rhythmHits >= 22 ? 'SSS 皇室舞神' : this.rhythmHits >= 14 ? 'A 优雅舞者' : 'B 甜蜜节拍手';
      this.rhythmResultEl.textContent = `🎉 舞曲结束！得分 ${this.rhythmScore} · 最高 ${this.rhythmMaxCombo} 连击 · 评级 ${rank}（幸福度 +35）`;
      this.rhythmResultEl.classList.remove('hidden');
      this.deps.onMiniGameWin('rhythm', 35);
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);
    }
  }

  // -----------------------------------------------------------------------
  // 3. 🃏 Rose Memory Flip Cards
  // -----------------------------------------------------------------------
  private startMemory(): void {
    this.memoryFlipped = [];
    this.memoryLock = false;
    this.memoryMoves = 0;
    this.memoryMatched = 0;
    this.memoryMovesEl.textContent = '0 步';
    this.memoryPairsEl.textContent = '0 / 8 对';
    this.memoryResultEl.classList.add('hidden');
    this.memoryGridEl.innerHTML = '';

    const deck = [...MEMORY_ICONS, ...MEMORY_ICONS].sort(() => Math.random() - 0.5);
    deck.forEach((icon) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.icon = icon;
      btn.className =
        'aspect-square rounded-xl border border-rose-200/35 bg-white/10 hover:bg-white/20 text-2xl sm:text-3xl font-bold flex items-center justify-center transition transform active:scale-95 cursor-pointer select-none';
      btn.textContent = '🌹';
      btn.addEventListener('click', () => this.flipCard(btn));
      this.memoryGridEl.appendChild(btn);
    });

    this.memoryOverlay.classList.remove('hidden');
  }

  private flipCard(btn: HTMLButtonElement): void {
    if (this.memoryLock || btn.dataset.matched === '1' || this.memoryFlipped.includes(btn)) return;
    btn.textContent = btn.dataset.icon!;
    btn.classList.add('bg-rose-400/35', 'border-amber-200');
    this.deps.audio.playNote(659.25, 0.16, 'sine', 0.06);
    this.memoryFlipped.push(btn);

    if (this.memoryFlipped.length === 2) {
      this.memoryMoves++;
      this.memoryMovesEl.textContent = `${this.memoryMoves} 步`;
      const [a, b] = this.memoryFlipped;
      if (a.dataset.icon === b.dataset.icon) {
        a.dataset.matched = '1';
        b.dataset.matched = '1';
        a.classList.add('ring-2', 'ring-amber-300');
        b.classList.add('ring-2', 'ring-amber-300');
        this.memoryMatched++;
        this.memoryPairsEl.textContent = `${this.memoryMatched} / 8 对`;
        this.memoryFlipped = [];
        this.deps.audio.playChimeNotes([523.25, 783.99], 0.06);

        if (this.memoryMatched >= 8) {
          this.memoryResultEl.textContent = `🎉 太棒啦！仅用 ${this.memoryMoves} 步全部配对完成，幸福度 +30！`;
          this.memoryResultEl.classList.remove('hidden');
          this.deps.onMiniGameWin('memory', 30);
          this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);
        }
      } else {
        this.memoryLock = true;
        window.setTimeout(() => {
          [a, b].forEach((card) => {
            card.textContent = '🌹';
            card.classList.remove('bg-rose-400/35', 'border-amber-200');
          });
          this.memoryFlipped = [];
          this.memoryLock = false;
        }, 620);
      }
    }
  }

  // -----------------------------------------------------------------------
  // 4. 💌 Royal Sweet Quiz & Riddles
  // -----------------------------------------------------------------------
  private startQuiz(): void {
    this.quizList = [...QUIZ_BANK].sort(() => Math.random() - 0.5).slice(0, 6);
    this.quizIdx = 0;
    this.quizCorrect = 0;
    this.quizLocked = false;
    this.renderQuizQuestion();
    this.quizOverlay.classList.remove('hidden');
  }

  private renderQuizQuestion(): void {
    this.quizLocked = false;
    this.quizFeedbackEl.textContent = '';
    if (this.quizIdx >= this.quizList.length) {
      this.quizProgEl.textContent = '答题完成';
      this.quizScoreEl.textContent = `答对 ${this.quizCorrect} / ${this.quizList.length}`;
      this.quizQuestionEl.textContent = `🎉 恭喜完成甜蜜默契大考验！共答对 ${this.quizCorrect} 题，全城堡都为你喝彩（幸福度 +30）！`;
      this.quizOptionsEl.innerHTML = '';
      const replay = document.createElement('button');
      replay.className =
        'w-full py-2.5 rounded-xl bg-gradient-to-r from-rose-400 to-amber-400 text-white font-semibold text-sm cursor-pointer';
      replay.textContent = '🔄 再挑战一轮';
      replay.addEventListener('click', () => this.startQuiz());
      this.quizOptionsEl.appendChild(replay);
      this.deps.onMiniGameWin('quiz', 30);
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);
      return;
    }

    const item = this.quizList[this.quizIdx];
    this.quizProgEl.textContent = `第 ${this.quizIdx + 1} / ${this.quizList.length} 题`;
    this.quizScoreEl.textContent = `答对 ${this.quizCorrect} 题`;
    this.quizQuestionEl.textContent = item.q;
    this.quizOptionsEl.innerHTML = '';

    // Shuffle options cleanly while tracking original index 0
    const indexed = item.options.map((text, idx) => ({ text, isCorrect: idx === item.answer }));
    indexed.sort(() => Math.random() - 0.5);

    indexed.forEach((opt) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className =
        'w-full text-left px-3.5 py-2.5 rounded-xl border border-white/20 bg-white/10 hover:bg-rose-400/25 text-xs sm:text-sm text-rose-50 transition cursor-pointer';
      btn.textContent = opt.text;
      btn.addEventListener('click', () => {
        if (this.quizLocked) return;
        this.quizLocked = true;
        if (opt.isCorrect) {
          this.quizCorrect++;
          btn.classList.add('bg-emerald-500/35', 'border-emerald-300');
          this.quizFeedbackEl.textContent = `💖 答对啦！${item.remark}`;
          this.deps.audio.playChimeNotes([587.33, 880], 0.06);
        } else {
          btn.classList.add('bg-rose-500/35', 'border-rose-300');
          this.quizFeedbackEl.textContent = `✨ 差点点哦！${item.remark}`;
          this.deps.audio.playMissSound();
        }
        window.setTimeout(() => {
          this.quizIdx++;
          this.renderQuizQuestion();
        }, 1250);
      });
      this.quizOptionsEl.appendChild(btn);
    });
  }

  private bindUI(): void {
    document.getElementById('btn-close-hub')!.addEventListener('click', () => this.closeHub());
    document.querySelectorAll<HTMLElement>('#minigame-hub [data-minigame]').forEach((card) => {
      card.addEventListener('click', () => {
        const id = card.dataset.minigame as MiniGameId;
        this.startGame(id);
      });
    });

    document.getElementById('btn-exit-treasure')!.addEventListener('click', () => this.closeAll());
    document.getElementById('btn-exit-rhythm')!.addEventListener('click', () => this.closeAll());
    document.getElementById('btn-exit-memory')!.addEventListener('click', () => this.closeAll());
    document.getElementById('btn-restart-memory')!.addEventListener('click', () => this.startMemory());
    document.getElementById('btn-exit-quiz')!.addEventListener('click', () => this.closeAll());

    document.querySelectorAll<HTMLElement>('.rhythm-pad').forEach((pad) => {
      const lane = Number(pad.dataset.lane);
      pad.addEventListener('touchstart', (e) => {
        e.preventDefault();
        this.hitRhythmLane(lane);
      }, { passive: false });
      pad.addEventListener('mousedown', (e) => {
        e.preventDefault();
        this.hitRhythmLane(lane);
      });
    });

    window.addEventListener('keydown', (e) => {
      if (this.activeGame !== 'rhythm') return;
      const map: Record<string, number> = { KeyD: 0, KeyF: 1, KeyJ: 2, KeyK: 3 };
      if (e.code in map) {
        e.preventDefault();
        this.hitRhythmLane(map[e.code]);
      }
    });
  }
}
