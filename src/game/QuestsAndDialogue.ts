import * as THREE from 'three';
import type { CharacterManagerHandle } from '../characters/CharacterManager';
import type { TownNPCsHandle } from '../characters/TownNPCs';
import type {
  ChestInstance,
  OpenWorldLandmarksHandle,
  WaypointInstance,
} from '../scene/OpenWorldLandmarks';
import type {
  BlessingLantern,
  MiniGameId,
  PlayableRole,
  QuestState,
  SceneZone,
  TownNpcRole,
} from '../types';
import type { AudioSystem } from './AudioSystem';
import type { StorySystem } from './StorySystem';

export interface InteractableCandidate {
  type:
    | 'enter_castle'
    | 'exit_castle'
    | 'piano'
    | 'gametable'
    | 'actor'
    | 'town_npc'
    | 'lantern'
    | 'wardrobe_shop'
    | 'waypoint'
    | 'chest';
  label: string;
  dist: number;
  pos: THREE.Vector3;
  actorRole?: PlayableRole;
  townRole?: TownNpcRole;
  lantern?: BlessingLantern;
  waypoint?: WaypointInstance;
  chest?: ChestInstance;
}

export interface QuestDeps {
  chars: CharacterManagerHandle;
  townNpcs: TownNPCsHandle;
  stories: StorySystem;
  landmarks: OpenWorldLandmarksHandle;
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
  onHypeGain: (amount: number, origin?: THREE.Vector3) => void;
  openMiniGameHub: () => void;
  openWardrobeStudio: () => void;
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
    townVisit: false,
    gardener: false,
    messenger: false,
    lanterns: 0,
    storiesRead: 0,
    miniGameWins: 0,
    celebrated: false,
    waypointsLit: 1,
    roseculi: 0,
    chestsOpened: 0,
    regionsDiscovered: 1,
    starlightCoins: 0,
  };
  private readonly discoveredRegions = new Set<string>(['castle_garden']);
  private readonly deps: QuestDeps;
  private readonly gatePortalPos = new THREE.Vector3(0, 1.65, 8.8);
  private readonly boutiquePos = new THREE.Vector3(26.5, 1.0, -54.0);

  constructor(deps: QuestDeps) {
    this.deps = deps;
  }

  public recordRegionDiscovered(regionId: string): boolean {
    if (this.discoveredRegions.has(regionId)) return false;
    this.discoveredRegions.add(regionId);
    this.quests.regionsDiscovered = this.discoveredRegions.size;
    this.happiness += 20;
    this.quests.starlightCoins += 80;
    this.syncQuests();
    return true;
  }

  public recordRoseculusCollected(origin: THREE.Vector3): void {
    this.quests.roseculi++;
    this.happiness += 15;
    this.quests.starlightCoins += 60;
    this.deps.onHypeGain(16, origin);
    this.syncQuests();
  }

  public markCastleVisited(): void {
    if (!this.quests.castleVisit) {
      this.quests.castleVisit = true;
      this.happiness += 25;
      this.syncQuests();
    }
  }

  public markTownVisited(): void {
    if (!this.quests.townVisit) {
      this.quests.townVisit = true;
      this.happiness += 25;
      this.syncQuests();
      this.deps.showToast('🏘 欢迎来到玫瑰谷活力小镇！快去找 6 位居民听听他们的故事吧~');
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
      const shopDist = Math.hypot(ax - this.boutiquePos.x, az - this.boutiquePos.z);
      if (shopDist < 5.2) {
        candidates.push({
          type: 'wardrobe_shop',
          label: '进入魔法服饰店（换装DIY）',
          dist: shopDist,
          pos: this.boutiquePos,
        });
      }
      for (const wp of this.deps.landmarks.waypoints) {
        if (!wp.lit) {
          const wd = Math.hypot(ax - wp.def.x, az - wp.def.z);
          if (wd < 6.0) {
            candidates.push({
              type: 'waypoint',
              waypoint: wp,
              label: `激活传送锚点「${wp.def.name}」`,
              dist: wd,
              pos: wp.worldPos,
            });
          }
        }
      }
      for (const ch of this.deps.landmarks.chests) {
        if (!ch.opened) {
          const cd = Math.hypot(ax - ch.def.x, az - ch.def.z);
          if (cd < 5.0) {
            candidates.push({
              type: 'chest',
              chest: ch,
              label: `开启「${ch.def.name}」(+${ch.def.rewardCoins}星钻)`,
              dist: cd,
              pos: ch.worldPos,
            });
          }
        }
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
      for (const npc of this.deps.townNpcs.allNpcs) {
        const nd = Math.hypot(ax - npc.group.position.x, az - npc.group.position.z);
        if (nd < 5.4) {
          candidates.push({
            type: 'town_npc',
            townRole: npc.role,
            label: `与${npc.meta.shortTitle}对话（专属故事）`,
            dist: nd,
            pos: npc.group.position,
          });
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
          label: `和${actor.meta.shortTitle}互动（触发故事）`,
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
    if (target.type === 'wardrobe_shop') {
      this.deps.audio.playChimeNotes([523.25, 659.25, 880], 0.06);
      this.deps.openWardrobeStudio();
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
      const story = this.deps.stories.advanceStory(role);
      this.deps.chars.triggerExpression(role, story.beat.expression, story.beat.emoteIcon, 4.8);
      this.deps.chars.showBubble(role, story.beat.text, 4.8);
      this.deps.openDialogue(
        `${actor.meta.displayName} · 📖 ${story.chapter}/${story.total}`,
        story.beat.text
      );
      this.deps.triggerRoseBurst(actor.group.position, 0xff9ec4);
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5], 0.08);

      if (story.isNewChapter) {
        this.happiness += 10;
        this.quests.storiesRead = this.deps.stories.getTotalStoriesRead();
      }
      if ((role === 'dandan' || role === 'wenxing') && !this.quests.dance) {
        this.quests.dance = true;
        this.happiness += 30;
      } else if ((role === 'shanshan' || role === 'jin') && !this.quests.shanshan) {
        this.quests.shanshan = true;
        this.happiness += 30;
      } else if (role === 'gardener' && !this.quests.gardener) {
        this.quests.gardener = true;
        this.happiness += 20;
      } else if (role === 'messenger' && !this.quests.messenger) {
        this.quests.messenger = true;
        this.happiness += 20;
      }
      this.syncQuests();
      return;
    }

    if (target.type === 'town_npc' && target.townRole) {
      const npc = this.deps.townNpcs.npcs[target.townRole];
      const story = this.deps.stories.advanceStory(target.townRole);
      this.deps.townNpcs.triggerExpression(
        target.townRole,
        story.beat.expression,
        story.beat.emoteIcon,
        4.8
      );
      this.deps.townNpcs.showBubble(target.townRole, story.beat.text, 4.8);
      this.deps.openDialogue(
        `${npc.meta.displayName} (${npc.meta.jobTitle}) · 📖 ${story.chapter}/${story.total}`,
        story.beat.text
      );
      this.deps.triggerRoseBurst(npc.group.position, 0xffe094);
      this.deps.audio.playChimeNotes([587.33, 739.99, 880], 0.08);
      if (story.isNewChapter) {
        this.happiness += 15;
        this.quests.storiesRead = this.deps.stories.getTotalStoriesRead();
        this.syncQuests();
      }
      if (target.townRole === 'shopkeeper') {
        this.deps.showToast('👗 提示：点击顶部「👗 换装」或靠近商店即可打开魔法换装工作室~');
      }
      return;
    }

    if (target.type === 'waypoint' && target.waypoint) {
      if (this.deps.landmarks.activateWaypoint(target.waypoint)) {
        this.quests.waypointsLit++;
        this.happiness += 25;
        this.quests.starlightCoins += 100;
        this.syncQuests();
        this.deps.triggerRoseBurst(target.waypoint.worldPos, 0x62f2ff);
        this.deps.audio.playWaypointUnlock();
        this.deps.onHypeGain(22, target.waypoint.worldPos);
        this.deps.showToast(
          `🌀 已激活「${target.waypoint.def.name}」(${this.quests.waypointsLit}/${this.deps.landmarks.waypoints.length})！打开地图(M)可随时传送`
        );
      }
      return;
    }

    if (target.type === 'chest' && target.chest) {
      if (this.deps.landmarks.openChest(target.chest)) {
        this.quests.chestsOpened++;
        this.happiness += 20;
        this.quests.starlightCoins += target.chest.def.rewardCoins;
        this.syncQuests();
        this.deps.triggerRoseBurst(target.chest.worldPos, 0xffe066);
        this.deps.audio.playChestOpen();
        this.deps.onHypeGain(24, target.chest.worldPos);
        this.deps.showToast(
          `🎁 开启「${target.chest.def.name}」！获得 +${target.chest.def.rewardCoins} 星钻 (${this.quests.chestsOpened}/${this.deps.landmarks.chests.length})`
        );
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
      this.quests.townVisit &&
      this.quests.lanterns >= 5
    ) {
      this.quests.celebrated = true;
      const active = this.deps.chars.getActiveActor();
      this.deps.audio.playChimeNotes([523.25, 659.25, 783.99, 1046.5, 1318.5], 0.11);
      this.deps.triggerRoseBurst(active.group.position, 0xffe08a);
      this.deps.showToast('✨ 恭喜！城堡与玫瑰谷小镇圆满达成高幸福度，全体居民为你欢呼！ ✨');
    }
  }
}
