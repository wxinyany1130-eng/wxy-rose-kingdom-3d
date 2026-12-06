import * as THREE from 'three';
import type { BlessingLantern, QuestState } from '../types';
import type { AudioSystem } from './AudioSystem';

export interface InteractableCandidate {
  type: 'couple' | 'gardener' | 'messenger' | 'lantern';
  label: string;
  dist: number;
  pos: THREE.Vector3;
  lantern?: BlessingLantern;
}

const SWEET_LINES = {
  couple: [
    '蛋蛋公主笑着提起裙摆施礼：「wxy女王日安！潘文鑫王子今天教了我一支新的玫瑰华尔兹，有你在旁边看着我们真幸福呀！」',
    '潘文鑫王子温柔行礼：「尊敬的 wxy女王，谢谢您把玫瑰花园布置得如此梦幻，我会永远守护蛋蛋公主的笑容！」',
    '蛋蛋公主眼眸闪亮：「女王大人快看，花瓣一直在围着我们打转呢，要不要也一起跳一曲呀？」',
  ],
  gardener: [
    '玫瑰花匠爷爷慈祥地笑道：「wxy女王日安！今早新开的粉白玫瑰特别香，特意留了最美的一片在舞池旁呢！」',
    '玫瑰花匠爷爷擦擦额头：「看着蛋蛋公主和潘文鑫王子在花园里起舞，这片花海好像开得更灿烂了！」',
  ],
  messenger: [
    '宫廷小信使蹦蹦跳跳地敬礼：「报告 wxy女王！远处小王国的居民们都托我带话，说今晚的玫瑰灯火真温暖呀！」',
    '宫廷小信使笑道：「护城河里的两只白天鹅今天也一直在成双成对地游呢，整个王国都是甜甜的！」',
  ],
};

export interface QuestDeps {
  queenGroup: THREE.Group;
  coupleWorldCenter: THREE.Vector3;
  gardenerNPC: THREE.Group;
  messengerNPC: THREE.Group;
  blessingLanterns: BlessingLantern[];
  lightLantern: (l: BlessingLantern) => void;
  audio: AudioSystem;
  triggerRoseBurst: (origin: THREE.Vector3, colorHex?: number) => void;
  triggerQueenBless: () => void;
  showToast: (msg: string) => void;
  openDialogue: (speaker: string, text: string) => void;
  onQuestUpdated: (happiness: number, quests: QuestState) => void;
}

export class QuestsAndDialogueSystem {
  public happiness = 0;
  public readonly quests: QuestState = {
    dance: false,
    gardener: false,
    messenger: false,
    lanterns: 0,
    celebrated: false,
  };
  private lineIdx = 0;
  private readonly deps: QuestDeps;

  constructor(deps: QuestDeps) {
    this.deps = deps;
  }

  public getNearestInteractable(): InteractableCandidate | null {
    const qx = this.deps.queenGroup.position.x;
    const qz = this.deps.queenGroup.position.z;
    const candidates: InteractableCandidate[] = [
      {
        type: 'couple',
        label: '祝福蛋蛋公主与潘文鑫王子',
        dist: Math.hypot(qx - this.deps.coupleWorldCenter.x, qz - this.deps.coupleWorldCenter.z),
        pos: this.deps.coupleWorldCenter,
      },
      {
        type: 'gardener',
        label: '问候玫瑰花匠爷爷',
        dist: Math.hypot(qx - this.deps.gardenerNPC.position.x, qz - this.deps.gardenerNPC.position.z),
        pos: this.deps.gardenerNPC.position,
      },
      {
        type: 'messenger',
        label: '和宫廷小信使打招呼',
        dist: Math.hypot(qx - this.deps.messengerNPC.position.x, qz - this.deps.messengerNPC.position.z),
        pos: this.deps.messengerNPC.position,
      },
    ];

    for (const l of this.deps.blessingLanterns) {
      if (!l.lit) {
        candidates.push({
          type: 'lantern',
          lantern: l,
          label: '点亮玫瑰祝福灯',
          dist: Math.hypot(qx - l.x, qz - l.z),
          pos: l.group.position,
        });
      }
    }

    candidates.sort((a, b) => a.dist - b.dist);
    return candidates[0] && candidates[0].dist < 6.4 ? candidates[0] : null;
  }

  public castRoseMagic(): void {
    this.deps.triggerQueenBless();
    this.deps.triggerRoseBurst(this.deps.queenGroup.position, 0xffb3d1);
    this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 987.77, 1046.5], 0.06);
    this.deps.showToast('✨ wxy女王施放了「玫瑰祝福」，暖风与花瓣洒满花园！');
  }

  public triggerInteract(): void {
    const target = this.getNearestInteractable();
    if (!target) {
      this.castRoseMagic();
      return;
    }

    this.lineIdx++;
    if (target.type === 'couple') {
      const msg = SWEET_LINES.couple[this.lineIdx % SWEET_LINES.couple.length];
      this.deps.openDialogue('🌸 蛋蛋公主 & ⚔ 潘文鑫王子', msg);
      this.deps.triggerRoseBurst(target.pos, 0xff9ec4);
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);
      if (!this.quests.dance) {
        this.quests.dance = true;
        this.happiness += 30;
        this.syncQuests();
      }
    } else if (target.type === 'gardener') {
      this.deps.openDialogue('🌷 玫瑰花匠爷爷', SWEET_LINES.gardener[this.lineIdx % SWEET_LINES.gardener.length]);
      this.deps.triggerRoseBurst(target.pos, 0xa8f0b8);
      this.deps.audio.playChimeNotes([440, 554.37, 659.25], 0.09);
      if (!this.quests.gardener) {
        this.quests.gardener = true;
        this.happiness += 20;
        this.syncQuests();
      }
    } else if (target.type === 'messenger') {
      this.deps.openDialogue('🕊 宫廷小信使', SWEET_LINES.messenger[this.lineIdx % SWEET_LINES.messenger.length]);
      this.deps.triggerRoseBurst(target.pos, 0xffd2f0);
      this.deps.audio.playChimeNotes([587.33, 739.99, 880], 0.09);
      if (!this.quests.messenger) {
        this.quests.messenger = true;
        this.happiness += 20;
        this.syncQuests();
      }
    } else if (target.type === 'lantern' && target.lantern) {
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
      this.quests.gardener &&
      this.quests.messenger &&
      this.quests.lanterns >= 5
    ) {
      this.quests.celebrated = true;
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.11);
      this.deps.triggerRoseBurst(this.deps.queenGroup.position, 0xffe08a);
      this.deps.showToast('✨ 恭喜 wxy女王！玫瑰王国今日幸福度圆满，全体臣民为你欢呼！ ✨');
    }
  }
}
