import * as THREE from 'three';
import type { CharacterManagerHandle } from '../characters/CharacterManager';
import type { BlessingLantern, MiniGameId, PlayableRole, QuestState, SceneZone } from '../types';
import type { AudioSystem } from './AudioSystem';

export interface InteractableCandidate {
  type:
    | 'enter_castle'
    | 'exit_castle'
    | 'piano'
    | 'gametable'
    | 'actor'
    | 'lantern';
  label: string;
  dist: number;
  pos: THREE.Vector3;
  actorRole?: PlayableRole;
  lantern?: BlessingLantern;
}

const INTERACT_LINES: Record<PlayableRole, string[]> = {
  queen: [
    'wxy女王微笑着扬起手：「今天整座玫瑰王国和三间情侣套房都温暖闪亮，一起来散步或玩桌游吧！」',
    'wxy女王：「不管是室外花海还是城堡大厅，有大家热闹地聊天陪伴，就是最甜的童话~」',
  ],
  shangze: [
    '黄尚泽王子行了一个绅士礼：「放心把一切交给我来守护吧，玫瑰主套房随时为您泡好暖茶！」',
    '黄尚泽王子笑道：「今天晴光与暮色都刚正好，连城堡里的音乐盒听起来都格外温柔呢。」',
  ],
  dandan: [
    '蛋蛋公主笑着提起裙摆施礼：「潘文鑫王子今天又陪我跳了新的玫瑰华尔兹，有你在真幸福呀！」',
    '蛋蛋公主眼眸闪亮：「我们的粉钻情侣房放了超多甜品马卡龙，欢迎随时进来小坐！」',
  ],
  wenxing: [
    '潘文鑫王子温柔致意：「能和蛋蛋在玫瑰王国共舞，哪怕只是漫步聊天也是一辈子的幸福呢。」',
    '潘文鑫王子：「听说大厅的钢琴音游很带感，一会儿也想上去大展身手！」',
  ],
  shanshan: [
    '珊珊公主轻轻拢起星空裙摆：「欢迎来到东翼星辰薰衣草套房！刚刚金王子还想邀我玩记忆翻牌呢~」',
    '珊珊公主笑道：「戴着这顶星辰紫水晶发冠，我觉得自己像住在银河糖果盒里一样！」',
  ],
  jin: [
    '金王子行礼一笑：「这方星辰套房的竖琴和茶歇都已备好，愿玫瑰王国的每一天都像金色糖果一样甜！」',
    '金王子：「随时可以找我或珊珊切换视角逛逛城堡大厅、或者比拼一场玫瑰寻宝挑战哦~」',
  ],
  gardener: [
    '玫瑰花匠爷爷慈祥地笑道：「今早刚剪了几枝最香的粉白玫瑰送进城堡大厅，花开得可旺啦！」',
    '玫瑰花匠爷爷擦擦额头：「看着三对小情侣在园里房里开心斗嘴散步，连花蕾都更精神了哩！」',
  ],
  messenger: [
    '宫廷小信使敬礼道：「报告！大厅里的桌面游戏和钢琴都已擦亮就绪，护城河天鹅今天也很悠闲哦！」',
    '宫廷小信使：「就算不按键盘，大家也会自己逛逛互相聊天呢，超热闹的！」',
  ],
};

export interface QuestDeps {
  chars: CharacterManagerHandle;
  getActiveZone: () => SceneZone;
  enterInterior: () => void;
  exitInterior: () => void;
  pianoPos: THREE.Vector3;
  gameTablePos: THREE.Vector3;
  exitPortalPos: THREE.Vector3;
  blessingLanterns: BlessingLantern[];
  lightLantern: (l: BlessingLantern) => void;
  audio: AudioSystem;
  triggerRoseBurst: (origin: THREE.Vector3, colorHex?: number) => void;
  openMiniGameHub: () => void;
  startMiniGame: (id: MiniGameId) => void;
  showToast: (msg: string) => void;
  openDialogue: (speaker: string, text: string) => void;
  onQuestUpdated: (happiness: number, quests: QuestState) => void;
}

export class QuestsAndDialogueSystem {
  public happiness = 0;
  public readonly quests: QuestState = {
    dance: false,
    shanshan: false,
    castleVisit: false,
    gardener: false,
    messenger: false,
    lanterns: 0,
    miniGameWins: 0,
    celebrated: false,
  };
  private lineIdx = 0;
  private readonly deps: QuestDeps;
  private readonly gatePortalPos = new THREE.Vector3(0, 1.65, 8.8);

  constructor(deps: QuestDeps) {
    this.deps = deps;
  }

  public markCastleVisited(): void {
    if (!this.quests.castleVisit) {
      this.quests.castleVisit = true;
      this.happiness += 25;
      this.syncQuests();
    }
  }

  public recordMiniGameWin(bonusHappiness: number): void {
    this.quests.miniGameWins++;
    this.happiness += bonusHappiness;
    this.syncQuests();
  }

  public getNearestInteractable(): InteractableCandidate | null {
    const active = this.deps.chars.getActiveActor();
    const zone = this.deps.getActiveZone();
    const ax = active.group.position.x;
    const az = active.group.position.z;
    const candidates: InteractableCandidate[] = [];

    if (zone === 'exterior') {
      const gateDist = Math.hypot(ax - this.gatePortalPos.x, az - this.gatePortalPos.z);
      if (gateDist < 4.5) {
        candidates.push({
          type: 'enter_castle',
          label: '推开大门进入城堡大厅',
          dist: gateDist,
          pos: this.gatePortalPos,
        });
      }
      for (const l of this.deps.blessingLanterns) {
        if (!l.lit) {
          const ld = Math.hypot(ax - l.x, az - l.z);
          if (ld < 5.2) {
            candidates.push({
              type: 'lantern',
              lantern: l,
              label: '点亮玫瑰祝福灯',
              dist: ld,
              pos: l.group.position,
            });
          }
        }
      }
    } else {
      const exitDist = Math.hypot(ax - this.deps.exitPortalPos.x, az - this.deps.exitPortalPos.z);
      if (exitDist < 4.2) {
        candidates.push({
          type: 'exit_castle',
          label: '返回室外玫瑰花园',
          dist: exitDist,
          pos: this.deps.exitPortalPos,
        });
      }
      const pianoDist = Math.hypot(ax - this.deps.pianoPos.x, az - this.deps.pianoPos.z);
      if (pianoDist < 4.4) {
        candidates.push({
          type: 'piano',
          label: '弹奏玫瑰大钢琴（音游）',
          dist: pianoDist,
          pos: this.deps.pianoPos,
        });
      }
      const tableDist = Math.hypot(ax - this.deps.gameTablePos.x, az - this.deps.gameTablePos.z);
      if (tableDist < 4.4) {
        candidates.push({
          type: 'gametable',
          label: '打开王国桌面小游戏',
          dist: tableDist,
          pos: this.deps.gameTablePos,
        });
      }
    }

    for (const actor of this.deps.chars.allActors) {
      if (actor.role === active.role || actor.zone !== zone) continue;
      const d = Math.hypot(ax - actor.group.position.x, az - actor.group.position.z);
      if (d < 5.6) {
        candidates.push({
          type: 'actor',
          actorRole: actor.role,
          label: `和${actor.meta.shortTitle}互动聊天`,
          dist: d,
          pos: actor.group.position,
        });
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0] ?? null;
  }

  public castRoseMagic(): void {
    const active = this.deps.chars.getActiveActor();
    this.deps.chars.triggerBless(active.role);
    this.deps.triggerRoseBurst(active.group.position, 0xffb3d1);
    this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 987.77, 1046.5], 0.06);
    this.deps.showToast(`✨ ${active.meta.displayName} 施放了「玫瑰祝福」，暖风与花瓣洒满四周！`);
  }

  public triggerInteract(): void {
    const target = this.getNearestInteractable();
    if (!target) {
      this.castRoseMagic();
      return;
    }

    this.lineIdx++;
    if (target.type === 'enter_castle') {
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99], 0.08);
      this.deps.enterInterior();
      return;
    }
    if (target.type === 'exit_castle') {
      this.deps.audio.playChimeNotes([659.25, 523.25], 0.08);
      this.deps.exitInterior();
      return;
    }
    if (target.type === 'piano') {
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.06);
      this.deps.startMiniGame('rhythm');
      return;
    }
    if (target.type === 'gametable') {
      this.deps.audio.playChimeNotes([440, 554.37, 659.25], 0.07);
      this.deps.openMiniGameHub();
      return;
    }

    if (target.type === 'actor' && target.actorRole) {
      const role = target.actorRole;
      const actor = this.deps.chars.actors[role];
      const pool = INTERACT_LINES[role];
      const text = pool[this.lineIdx % pool.length];
      this.deps.openDialogue(actor.meta.displayName, text);
      this.deps.chars.showBubble(role, text.replace(/^[^「]+「|」$/g, ''), 4.5);
      this.deps.triggerRoseBurst(actor.group.position, 0xff9ec4);
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);

      if ((role === 'dandan' || role === 'wenxing') && !this.quests.dance) {
        this.quests.dance = true;
        this.happiness += 30;
        this.syncQuests();
      } else if ((role === 'shanshan' || role === 'jin') && !this.quests.shanshan) {
        this.quests.shanshan = true;
        this.happiness += 30;
        this.syncQuests();
      } else if (role === 'gardener' && !this.quests.gardener) {
        this.quests.gardener = true;
        this.happiness += 20;
        this.syncQuests();
      } else if (role === 'messenger' && !this.quests.messenger) {
        this.quests.messenger = true;
        this.happiness += 20;
        this.syncQuests();
      }
      return;
    }

    if (target.type === 'lantern' && target.lantern) {
      const l = target.lantern;
      this.deps.lightLantern(l);
      this.quests.lanterns++;
      this.happiness += 10;
      this.syncQuests();
      this.deps.triggerRoseBurst(l.group.position, 0xffe084);
      this.deps.audio.playChimeNotes([523.25, 659.25, 987.77], 0.07);
      this.deps.showToast(`🏮 点亮了第 ${this.quests.lanterns}/5 盏玫瑰祝福灯，花园更温暖了！`);
    }
  }

  private syncQuests(): void {
    this.deps.onQuestUpdated(this.happiness, this.quests);
    if (
      !this.quests.celebrated &&
      this.quests.dance &&
      this.quests.shanshan &&
      this.quests.castleVisit &&
      this.quests.lanterns >= 5
    ) {
      this.quests.celebrated = true;
      const active = this.deps.chars.getActiveActor();
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.11);
      this.deps.triggerRoseBurst(active.group.position, 0xffe08a);
      this.deps.showToast('✨ 恭喜！三对情侣与玫瑰城堡都幸福圆满，全体王室成员为你欢呼！ ✨');
    }
  }
}
