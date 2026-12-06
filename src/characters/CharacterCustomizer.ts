import type {
  BlushStyleId,
  CharacterCustomStyle,
  HairStyleId,
  HatStyleId,
  PlayableRole,
} from '../types';
import type { CharacterManagerHandle } from './CharacterManager';

export interface OutfitPreset {
  id: string;
  label: string;
  emoji: string;
  style: Partial<CharacterCustomStyle>;
}

export const OUTFIT_PRESETS: OutfitPreset[] = [
  {
    id: 'royal_crimson',
    label: '皇室酒红帝王装',
    emoji: '👑',
    style: {
      outfitColor: '#6b122b',
      accentColor: '#e8b948',
      capeEnabled: true,
      capeColor: '#fbe5d4',
      hatStyle: 'crown',
      blushStyle: 'rosy',
      lipColor: '#c93855',
    },
  },
  {
    id: 'kuromi_sweet',
    label: '紫粉库洛米甜心',
    emoji: '😈',
    style: {
      outfitColor: '#8d5ad8',
      accentColor: '#ff8ec8',
      capeEnabled: true,
      capeColor: '#2c1f3d',
      hairColor: '#2d223c',
      hairStyle: 'twin_tails',
      hatStyle: 'kuromi_ears',
      eyeColor: '#8446c8',
      lipColor: '#ec589a',
      blushStyle: 'hearts',
    },
  },
  {
    id: 'sakura_fairy',
    label: '樱花唯美花仙装',
    emoji: '🌸',
    style: {
      outfitColor: '#f2a2c4',
      accentColor: '#fff3f8',
      capeEnabled: true,
      capeColor: '#ffe4f1',
      hairStyle: 'long_straight',
      hatStyle: 'rose_wreath',
      lipColor: '#f06c90',
      blushStyle: 'hearts',
    },
  },
  {
    id: 'starlight_ice',
    label: '星河冰蓝星梦装',
    emoji: '💎',
    style: {
      outfitColor: '#7cb8f8',
      accentColor: '#eef6ff',
      capeEnabled: true,
      capeColor: '#d4ecff',
      hatStyle: 'star_tiara',
      eyeColor: '#3678d0',
      blushStyle: 'star_gem',
    },
  },
  {
    id: 'paladin_gold',
    label: '白金圣骑士礼服',
    emoji: '🌟',
    style: {
      outfitColor: '#f4ecd6',
      accentColor: '#e8b948',
      capeEnabled: true,
      capeColor: '#b8862e',
      hairStyle: 'prince_short',
      hatStyle: 'crown',
      blushStyle: 'soft',
    },
  },
  {
    id: 'dark_lord',
    label: '暗夜黑金霸主装',
    emoji: '🦁',
    style: {
      outfitColor: '#1b2038',
      accentColor: '#e8b948',
      capeEnabled: true,
      capeColor: '#7a1026',
      hairColor: '#1a161c',
      hatStyle: 'crown',
    },
  },
  {
    id: 'sunny_garden',
    label: '田园向日葵日常',
    emoji: '🌻',
    style: {
      outfitColor: '#f5cb5c',
      accentColor: '#fff5da',
      capeEnabled: false,
      hairStyle: 'wavy_bob',
      hatStyle: 'straw_hat',
      blushStyle: 'rosy',
    },
  },
  {
    id: 'mint_macaron',
    label: '梦幻薄荷甜品装',
    emoji: '🧁',
    style: {
      outfitColor: '#8ee0c6',
      accentColor: '#fff7e8',
      capeEnabled: false,
      hatStyle: 'pearl_band',
      eyeColor: '#2d8a78',
      blushStyle: 'hearts',
    },
  },
];

const STORAGE_KEY = 'wxy_rose_wardrobe_v1';

export class CharacterCustomizer {
  private readonly chars: CharacterManagerHandle;
  private selectedRole: PlayableRole = 'queen';
  private readonly modalEl = document.getElementById('wardrobe-modal')!;
  private readonly roleSelectEl = document.getElementById('wardrobe-role-select') as HTMLSelectElement;
  private readonly presetGridEl = document.getElementById('wardrobe-presets')!;
  private readonly hairSelectEl = document.getElementById('wardrobe-hair-style') as HTMLSelectElement;
  private readonly hatSelectEl = document.getElementById('wardrobe-hat-style') as HTMLSelectElement;
  private readonly blushSelectEl = document.getElementById('wardrobe-blush-style') as HTMLSelectElement;
  private readonly capeCheckEl = document.getElementById('wardrobe-cape-toggle') as HTMLInputElement;
  private readonly onToast: (msg: string) => void;

  constructor(chars: CharacterManagerHandle, onToast: (msg: string) => void) {
    this.chars = chars;
    this.onToast = onToast;
    this.restoreSaved();
    this.renderPresets();
    this.bindEvents();
  }

  public open(role?: PlayableRole): void {
    this.selectedRole = role ?? this.chars.getActiveRole();
    this.roleSelectEl.value = this.selectedRole;
    this.syncControlsFromActor();
    this.modalEl.classList.remove('hidden');
  }

  public close(): void {
    this.modalEl.classList.add('hidden');
  }

  public applyPreset(presetId: string, role?: PlayableRole): void {
    const targetRole = role ?? this.selectedRole;
    const preset = OUTFIT_PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    this.chars.applyCustomStyle(targetRole, preset.style);
    this.saveAll();
    if (targetRole === this.selectedRole) this.syncControlsFromActor();
    this.chars.triggerExpression(targetRole, 'happy', '👗', 3.0);
    this.onToast(`👗 ${this.chars.actors[targetRole].meta.shortTitle} 换上了「${preset.label}」！`);
  }

  private restoreSaved(): void {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as Partial<Record<PlayableRole, Partial<CharacterCustomStyle>>>;
      (Object.keys(parsed) as PlayableRole[]).forEach((role) => {
        const st = parsed[role];
        if (st && this.chars.actors[role]) {
          this.chars.applyCustomStyle(role, st);
        }
      });
    } catch {
      // Ignore storage failures in sandboxed browsers
    }
  }

  private saveAll(): void {
    try {
      const dump: Partial<Record<PlayableRole, CharacterCustomStyle>> = {};
      for (const a of this.chars.allActors) {
        dump[a.role] = a.currentStyle;
      }
      localStorage.setItem(STORAGE_KEY, JSON.stringify(dump));
    } catch {
      // Ignore storage failures
    }
  }

  private syncControlsFromActor(): void {
    const st = this.chars.getCustomStyle(this.selectedRole);
    this.hairSelectEl.value = st.hairStyle;
    this.hatSelectEl.value = st.hatStyle;
    this.blushSelectEl.value = st.blushStyle;
    this.capeCheckEl.checked = st.capeEnabled;
  }

  private renderPresets(): void {
    this.presetGridEl.innerHTML = '';
    for (const p of OUTFIT_PRESETS) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.presetId = p.id;
      btn.className =
        'btn-chip rounded-xl px-2.5 py-2 border border-white/15 bg-white/5 hover:bg-rose-400/20 text-left flex items-center gap-1.5 text-xs cursor-pointer';
      btn.innerHTML = `<span class="w-3.5 h-3.5 rounded-full border border-white/70 shrink-0" style="background:${p.style.outfitColor ?? '#fff'}"></span><span class="truncate">${p.emoji} ${p.label}</span>`;
      btn.addEventListener('click', () => this.applyPreset(p.id, this.selectedRole));
      this.presetGridEl.appendChild(btn);
    }
  }

  private updateSelected(patch: Partial<CharacterCustomStyle>): void {
    this.chars.applyCustomStyle(this.selectedRole, patch);
    this.saveAll();
  }

  private bindEvents(): void {
    document.getElementById('btn-close-wardrobe')!.addEventListener('click', () => this.close());
    this.roleSelectEl.addEventListener('change', () => {
      this.selectedRole = this.roleSelectEl.value as PlayableRole;
      this.syncControlsFromActor();
    });

    this.hairSelectEl.addEventListener('change', () => {
      this.updateSelected({ hairStyle: this.hairSelectEl.value as HairStyleId });
    });
    this.hatSelectEl.addEventListener('change', () => {
      this.updateSelected({ hatStyle: this.hatSelectEl.value as HatStyleId });
    });
    this.blushSelectEl.addEventListener('change', () => {
      this.updateSelected({ blushStyle: this.blushSelectEl.value as BlushStyleId });
    });
    this.capeCheckEl.addEventListener('change', () => {
      this.updateSelected({ capeEnabled: this.capeCheckEl.checked });
    });

    document.querySelectorAll<HTMLElement>('[data-diy-field][data-diy-val]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.dataset.diyField as keyof CharacterCustomStyle;
        const val = btn.dataset.diyVal!;
        this.updateSelected({ [field]: val } as Partial<CharacterCustomStyle>);
      });
    });

    document.getElementById('btn-reset-wardrobe')!.addEventListener('click', () => {
      this.chars.resetCustomStyle(this.selectedRole);
      this.syncControlsFromActor();
      this.saveAll();
      this.onToast(`✨ 已还原 ${this.chars.actors[this.selectedRole].meta.shortTitle} 的默认皇家装扮`);
    });
  }
}
