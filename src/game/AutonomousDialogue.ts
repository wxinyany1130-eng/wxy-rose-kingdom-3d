import type * as THREE from 'three';
import type { ActorInstance, CharacterManagerHandle } from '../characters/CharacterManager';
import type { TownNPCsHandle } from '../characters/TownNPCs';
import type { AnyActorRole, PlayableRole, SceneZone, TimeOfDay } from '../types';
import {
  getTimeRemark,
  PAIR_EXCHANGES,
  pickPairExchange,
  ROOM_REMARKS,
  SOLO_MUSINGS,
  TOWN_SOLO_LINES,
} from './DialogueCorpus';

export interface AmbientDialogueCallbacks {
  onAmbientLine: (speakerRole: AnyActorRole, speakerName: string, text: string) => void;
  triggerRoseBurst: (origin: THREE.Vector3, colorHex?: number) => void;
}

interface PendingTurn {
  role: AnyActorRole;
  isTownNpc: boolean;
  text: string;
  delay: number;
  burstColor?: number;
  isCouple?: boolean;
}

export class AutonomousDialogueEngine {
  private enabled = true;
  private cooldown = 3.0;
  private pendingTurns: PendingTurn[] = [];
  private readonly chars: CharacterManagerHandle;
  private readonly townNpcs: TownNPCsHandle;
  private readonly callbacks: AmbientDialogueCallbacks;
  private currentTime: TimeOfDay = 'sunset';

  constructor(
    chars: CharacterManagerHandle,
    townNpcs: TownNPCsHandle,
    callbacks: AmbientDialogueCallbacks
  ) {
    this.chars = chars;
    this.townNpcs = townNpcs;
    this.callbacks = callbacks;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pendingTurns = [];
      for (const a of this.chars.allActors) a.speechBubble.hide();
      for (const n of this.townNpcs.allNpcs) n.speechBubble.hide();
    }
  }

  public isEnabled(): boolean {
    return this.enabled;
  }

  public setTimeOfDay(time: TimeOfDay): void {
    this.currentTime = time;
  }

  public update(simDt: number, activeZone: SceneZone): void {
    if (!this.enabled) return;

    for (let i = this.pendingTurns.length - 1; i >= 0; i--) {
      const turn = this.pendingTurns[i];
      turn.delay -= simDt;
      if (turn.delay <= 0) {
        this.pendingTurns.splice(i, 1);
        if (turn.isTownNpc) {
          if (activeZone === 'exterior') {
            const npc = this.townNpcs.npcs[turn.role as keyof typeof this.townNpcs.npcs];
            this.townNpcs.showBubble(npc.role, turn.text, 4.3);
            this.townNpcs.triggerExpression(npc.role, 'happy', '💬', 3.6);
            this.callbacks.onAmbientLine(npc.role, npc.meta.displayName, turn.text);
          }
        } else {
          const actor = this.chars.actors[turn.role as PlayableRole];
          if (actor.zone === activeZone) {
            this.chars.showBubble(actor.role, turn.text, 4.3);
            this.chars.triggerExpression(
              actor.role,
              turn.isCouple ? 'love' : 'happy',
              turn.isCouple ? '💖' : '💬',
              3.6
            );
            this.callbacks.onAmbientLine(actor.role, actor.meta.displayName, turn.text);
            if (turn.burstColor !== undefined) {
              this.callbacks.triggerRoseBurst(actor.group.position, turn.burstColor);
            }
          }
        }
      }
    }

    if (this.pendingTurns.length > 0) return;

    this.cooldown -= simDt;
    if (this.cooldown <= 0) {
      this.triggerNow(activeZone);
      this.cooldown = 6.0 + Math.random() * 2.8;
    }
  }

  public triggerNow(activeZone: SceneZone): boolean {
    if (!this.enabled) return false;
    const active = this.chars.getActiveActor();

    // If visitor is near Rose Valley Town, prioritize lively Town NPC chatter!
    if (
      activeZone === 'exterior' &&
      Math.hypot(active.group.position.x - 38, active.group.position.z + 58) < 32
    ) {
      const pairPool = PAIR_EXCHANGES.town_life;
      const turns = pairPool[Math.floor(Math.random() * pairPool.length)];
      const townKeys = this.townNpcs.allNpcs;
      const idxA = Math.floor(Math.random() * townKeys.length);
      const idxB = (idxA + 1 + Math.floor(Math.random() * (townKeys.length - 1))) % townKeys.length;
      const aNpc = townKeys[idxA];
      const bNpc = townKeys[idxB];
      turns.forEach((turn, idx) => {
        const who = turn.speaker === 'a' ? aNpc.role : bNpc.role;
        this.pendingTurns.push({
          role: who,
          isTownNpc: true,
          text: turn.text,
          delay: idx * 3.5,
        });
      });
      return true;
    }

    const activeRole = active.role;
    const zoneActors = this.chars.allActors.filter((a) => a.zone === activeZone);
    if (zoneActors.length === 0) return false;

    const candidates: { a: ActorInstance; b: ActorInstance; score: number }[] = [];
    for (let i = 0; i < zoneActors.length; i++) {
      for (let j = i + 1; j < zoneActors.length; j++) {
        const a = zoneActors[i];
        const b = zoneActors[j];
        const d = Math.hypot(
          a.group.position.x - b.group.position.x,
          a.group.position.z - b.group.position.z
        );
        if (d <= 7.8) {
          const isCouple = a.meta.partner === b.role;
          let score = isCouple ? 3.5 : 1.0;
          if (a.role === activeRole || b.role === activeRole) score += 0.35;
          candidates.push({ a, b, score: score + Math.random() });
        }
      }
    }

    candidates.sort((x, y) => y.score - x.score);
    if (candidates.length > 0) {
      const { a, b } = candidates[0];
      const exchange = pickPairExchange(a.role, b.role);
      const firstRole = exchange.reversed ? b.role : a.role;
      const secondRole = exchange.reversed ? a.role : b.role;
      const totalDuration = exchange.turns.length * 3.6 + 1.2;

      if (a.role !== activeRole && b.role !== activeRole) {
        this.chars.setChatPair(a.role, b.role, totalDuration);
      }

      const isCouple = a.meta.partner === b.role;
      exchange.turns.forEach((turn, idx) => {
        const speakerRole = turn.speaker === 'a' ? firstRole : secondRole;
        const burstColor =
          isCouple && idx === exchange.turns.length - 1 ? 0xff9ec8 : undefined;
        this.pendingTurns.push({
          role: speakerRole,
          isTownNpc: false,
          text: turn.text,
          delay: idx * 3.6,
          burstColor,
          isCouple,
        });
      });
      return true;
    }

    // Fallback: ambient Town line or room/time solo remark
    if (activeZone === 'exterior' && Math.random() < 0.25) {
      const line = TOWN_SOLO_LINES[Math.floor(Math.random() * TOWN_SOLO_LINES.length)];
      const randNpc = this.townNpcs.allNpcs[Math.floor(Math.random() * this.townNpcs.allNpcs.length)];
      this.townNpcs.showBubble(randNpc.role, line, 4.3);
      this.callbacks.onAmbientLine(randNpc.role, randNpc.meta.displayName, line);
      return true;
    }

    const pool = zoneActors.filter((a) => a.role !== activeRole);
    const speaker = pool.length > 0 ? pool[Math.floor(Math.random() * pool.length)] : zoneActors[0];
    const room = this.chars.getActorRoom(speaker.role);
    const soloPool = [
      ...SOLO_MUSINGS[speaker.role],
      ...ROOM_REMARKS[room],
      getTimeRemark(this.currentTime),
    ];
    const text = soloPool[Math.floor(Math.random() * soloPool.length)];
    this.chars.showBubble(speaker.role, text, 4.4);
    this.chars.triggerExpression(speaker.role, 'happy', '✨', 3.4);
    this.callbacks.onAmbientLine(speaker.role, speaker.meta.displayName, text);
    return true;
  }
}
