import type * as THREE from 'three';
import type { ActorInstance, CharacterManagerHandle } from '../characters/CharacterManager';
import type { PlayableRole, SceneZone, TimeOfDay } from '../types';
import { getTimeRemark, pickPairExchange, ROOM_REMARKS, SOLO_MUSINGS } from './DialogueCorpus';

export interface AmbientDialogueCallbacks {
  onAmbientLine: (speakerRole: PlayableRole, speakerName: string, text: string) => void;
  triggerRoseBurst: (origin: THREE.Vector3, colorHex?: number) => void;
}

interface PendingTurn {
  role: PlayableRole;
  text: string;
  delay: number;
  burstColor?: number;
}

export class AutonomousDialogueEngine {
  private enabled = true;
  private cooldown = 3.2;
  private pendingTurns: PendingTurn[] = [];
  private readonly chars: CharacterManagerHandle;
  private readonly callbacks: AmbientDialogueCallbacks;
  private currentTime: TimeOfDay = 'sunset';

  constructor(chars: CharacterManagerHandle, callbacks: AmbientDialogueCallbacks) {
    this.chars = chars;
    this.callbacks = callbacks;
  }

  public setEnabled(enabled: boolean): void {
    this.enabled = enabled;
    if (!enabled) {
      this.pendingTurns = [];
      for (const a of this.chars.allActors) {
        a.speechBubble.hide();
      }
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

    // Dispatch staggered multi-turn speech bubbles
    for (let i = this.pendingTurns.length - 1; i >= 0; i--) {
      const turn = this.pendingTurns[i];
      turn.delay -= simDt;
      if (turn.delay <= 0) {
        this.pendingTurns.splice(i, 1);
        const actor = this.chars.actors[turn.role];
        if (actor.zone === activeZone) {
          this.chars.showBubble(turn.role, turn.text, 4.3);
          this.callbacks.onAmbientLine(turn.role, actor.meta.displayName, turn.text);
          if (turn.burstColor !== undefined) {
            this.callbacks.triggerRoseBurst(actor.group.position, turn.burstColor);
          }
        }
      }
    }

    if (this.pendingTurns.length > 0) return;

    this.cooldown -= simDt;
    if (this.cooldown <= 0) {
      this.triggerNow(activeZone);
      this.cooldown = 6.2 + Math.random() * 3.0;
    }
  }

  public triggerNow(activeZone: SceneZone): boolean {
    if (!this.enabled) return false;
    const activeRole = this.chars.getActiveRole();
    const zoneActors = this.chars.allActors.filter((a) => a.zone === activeZone);
    if (zoneActors.length === 0) return false;

    // 1. Prefer nearby pairs (especially couples!) within 7.2 units who aren't actively user-driven
    const candidates: { a: ActorInstance; b: ActorInstance; score: number }[] = [];
    for (let i = 0; i < zoneActors.length; i++) {
      for (let j = i + 1; j < zoneActors.length; j++) {
        const a = zoneActors[i];
        const b = zoneActors[j];
        const d = Math.hypot(
          a.group.position.x - b.group.position.x,
          a.group.position.z - b.group.position.z
        );
        if (d <= 7.2) {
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
          text: turn.text,
          delay: idx * 3.6,
          burstColor,
        });
      });
      return true;
    }

    // 2. Fallback: Pick a room/time-aware solo ambient remark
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
    this.callbacks.onAmbientLine(speaker.role, speaker.meta.displayName, text);
    return true;
  }
}
