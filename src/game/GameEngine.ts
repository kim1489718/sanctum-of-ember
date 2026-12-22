import type {
  Afterimage,
  AoeVfx,
  BossHazardZone,
  CharacterId,
  ClickRipple,
  ComputedStats,
  CutInState,
  DungeonMap,
  DungeonShrine,
  ElementTheme,
  EquipItem,
  EquipSlot,
  FloatingText,
  GroundCrack,
  GroundDrop,
  HudState,
  ImpactFlash,
  Monster,
  Particle,
  Projectile,
  SlashVfx,
  StagePortal,
  ToastNotice,
} from '../types/game';
import { CHARACTERS, CHARACTER_ORDER } from './characters';
import {
  generateStageDungeon,
  getZoneName,
  MAX_STAGES,
  shuffleElements,
  spawnWaveNearPlayer,
  THEME_META,
} from './dungeon';
import { angleDiff, canStandAt, clamp, dist2D, moveWithSlide, screenToWorld, worldToScreen } from './iso';
import {
  computePlayerStats,
  createStarterEquipment,
  RARITY_COLOR,
  RARITY_LABEL,
  rollMonsterDrops,
  rollShrineDrops,
} from './loot';
import { computeHeroinePose, drawHeroineSprite, renderAfterimages } from './renderCharacter';
import { drawMonsterSprite } from './renderMonsters';
import {
  renderAoeVfx,
  renderBossHazards,
  renderFloatingTexts,
  renderGroundCracks,
  renderImpactFlashes,
  renderParticles,
  renderProjectiles,
  renderSlashVfx,
} from './renderVfx';
import {
  drawDungeonProp,
  drawShrineChest,
  drawStagePortal,
  drawTorchBrazier,
  drawWallOrPillar,
  getIsoDepth,
  getThemeAbyssBg,
  renderClickRipples,
  renderFloorLayer,
  renderFloorLightPools,
  renderGroundDrops,
  renderLightingOverlay,
  renderMinimap,
} from './renderWorld';
import { sound } from './sound';
import { preloadSprites } from './sprites';

const MAX_INVENTORY = 24;
const POTION_MAX_CD = 5.0;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private onHudUpdate: (state: HudState) => void;

  private rafId: number | null = null;
  private lastTs = 0;
  private simTime = 0;
  private hudEmitAccum = 0;

  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;
  private worldZoom = 1;
  private virtualW = 1280;
  private virtualH = 720;

  // World & stage progression
  private map!: DungeonMap;
  private stage = 1;
  private elementOrder: ElementTheme[] = ['wood', 'water', 'earth', 'fire'];
  private stageCleared = false;
  private gameCleared = false;
  private portal: StagePortal | null = null;
  private monsters: Monster[] = [];
  private drops: GroundDrop[] = [];
  private projectiles: Projectile[] = [];
  private slashes: SlashVfx[] = [];
  private aoes: AoeVfx[] = [];
  private bossHazards: BossHazardZone[] = [];
  private particles: Particle[] = [];
  private floatingTexts: FloatingText[] = [];
  private ripples: ClickRipple[] = [];
  private afterimages: Afterimage[] = [];
  private groundCracks: GroundCrack[] = [];
  private impactFlashes: ImpactFlash[] = [];

  // Player state
  private characterId: CharacterId = 'aoi';
  private level = 1;
  private xp = 0;
  private xpToNext = 120;
  private playerWx = 9.5;
  private playerWy = 9.5;
  private playerFacing = Math.PI * 0.25;
  private playerKnockVx = 0;
  private playerKnockVy = 0;
  private playerSlowTimer = 0;
  private playerRootTimer = 0;
  private playerPoisonTimer = 0;
  private playerPoisonTick = 0;
  private hp = 280;
  private mp = 150;
  private gold = 60;
  private kills = 0;
  private hpPotionCd = 0;
  private mpPotionCd = 0;
  private equipped: Partial<Record<EquipSlot, EquipItem>> = {};
  private inventory: EquipItem[] = [];
  private unseenLootCount = 0;
  private autoEquipEnabled = true;
  private autoSalvageEnabled = true;
  private salvageRarities: Record<'normal' | 'magic' | 'rare', boolean> = {
    normal: true,
    magic: true,
    rare: false,
  };
  private bagFullToastCd = 0;
  private stats!: ComputedStats;

  // Motion & combat timers
  private moveTarget: { wx: number; wy: number } | null = null;
  private attackTargetId: string | null = null;
  private pickupTargetId: string | null = null;
  private shrineTargetId: string | null = null;
  private isMoving = false;
  private moveAnimTime = 0;
  private playerWalkTime = 0;
  private wasPlayerMoving = false;
  private attackSwing = 0;
  private comboStep = 0;
  private hitFlash = 0;
  private dashTimer = 0;
  private dashVx = 0;
  private dashVy = 0;
  private pierceDashTimer = 0;
  private pierceDashVx = 0;
  private pierceDashVy = 0;
  private pierceDashHitIds = new Set<string>();
  private stepDustTimer = 0;
  private afterimageTimer = 0;
  private hitStopTimer = 0;
  private hitStopCooldown = 0;
  private basicAtkCd = 0;
  private attackAnimDuration = 0.34;
  private skill1Cd = 0;
  private skill2Cd = 0;
  private dashCd = 0;
  private lowManaFlash = 0;
  private screenShake = 0;
  private shakeAngle = 0;
  private playerDead = false;
  private bossDefeated = false;

  // Camera
  private camWx = 7.6;
  private camWy = 7.6;

  // Input state
  private mouseSx = 640;
  private mouseSy = 320;
  private hasMouseMoved = false;
  private isMouseDownLeft = false;
  private isShiftDown = false;
  private hoveredMonsterId: string | null = null;
  private joyX = 0;
  private joyY = 0;
  private lastTouchTime = -1000;
  private resizeObserver: ResizeObserver | null = null;

  // UI toggles
  private showLootLabels = true;
  private showMinimap = typeof window !== 'undefined' ? window.innerWidth >= 640 : true;
  private inventoryOpen = false;
  private toasts: ToastNotice[] = [];
  private cutIn: CutInState | null = null;
  private cutInTimer = 0;
  private cutInSeq = 1;
  private fxSeq = 1;

  constructor(
    canvas: HTMLCanvasElement,
    onHudUpdate: (state: HudState) => void,
    initialCharacterId: CharacterId = 'aoi'
  ) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;
    this.characterId = initialCharacterId;

    preloadSprites();
    this.initNewRun();
    this.bindEvents();
    this.handleResize();
    this.emitHud();
  }

  private initNewRun(ignoreDevParams = false): void {
    this.elementOrder = shuffleElements();
    let startStage = 1;
    let bossTeleport = false;
    if (import.meta.env.DEV && !ignoreDevParams && typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const elems = params.get('elements')?.split(',') as ElementTheme[] | undefined;
      const valid: ElementTheme[] = ['wood', 'water', 'earth', 'fire'];
      if (elems && elems.length === 4 && valid.every((v) => elems.includes(v))) {
        this.elementOrder = elems;
      }
      const st = Number(params.get('stage'));
      if (Number.isFinite(st) && st >= 1 && st <= MAX_STAGES) {
        startStage = Math.floor(st);
      }
      bossTeleport = params.get('boss') === '1';
    }
    this.level = 1;
    this.xp = 0;
    this.xpToNext = 120;
    this.gold = 60;
    this.kills = 0;
    this.hpPotionCd = 0;
    this.mpPotionCd = 0;
    this.playerSlowTimer = 0;
    this.playerRootTimer = 0;
    this.playerPoisonTimer = 0;
    this.playerPoisonTick = 0;
    this.equipped = createStarterEquipment(this.characterId);
    this.inventory = [];
    this.unseenLootCount = 0;
    this.playerDead = false;
    this.bossDefeated = false;
    this.gameCleared = false;
    this.recomputeStats(true);
    this.loadStage(startStage, true);
    if (import.meta.env.DEV && bossTeleport) {
      this.playerWx = 40.0;
      this.playerWy = 40.0;
      this.camWx = 40.0;
      this.camWy = 40.0;
      this.revealFog(40.0, 40.0, 10.0);
    }
  }

  public loadStage(stageNum: number, isInitial = false): void {
    const clampedStage = Math.max(1, Math.min(MAX_STAGES, Math.floor(stageNum)));
    this.stage = clampedStage;
    this.stageCleared = false;
    this.portal = null;

    const generated = generateStageDungeon(this.stage, this.elementOrder);
    this.map = generated.map;
    this.monsters = generated.monsters;
    this.drops = [];
    this.projectiles = [];
    this.slashes = [];
    this.aoes = [];
    this.bossHazards = [];
    this.particles = [];
    this.floatingTexts = [];
    this.ripples = [];
    this.afterimages = [];
    this.groundCracks = [];
    this.impactFlashes = [];
    this.playerKnockVx = 0;
    this.playerKnockVy = 0;
    this.playerSlowTimer = 0;
    this.playerRootTimer = 0;
    this.playerPoisonTimer = 0;
    this.hitStopTimer = 0;
    this.hitStopCooldown = 0;

    this.playerWx = this.map.playerSpawn.wx;
    this.playerWy = this.map.playerSpawn.wy;
    this.camWx = this.playerWx;
    this.camWy = this.playerWy;
    this.playerFacing = Math.PI * 0.25;
    this.moveTarget = null;
    this.attackTargetId = null;
    this.pickupTargetId = null;
    this.shrineTargetId = null;
    this.isMoving = false;
    this.moveAnimTime = 0;
    this.playerWalkTime = 0;
    this.wasPlayerMoving = false;
    this.basicAtkCd = 0;
    this.pierceDashTimer = 0;
    this.pierceDashHitIds.clear();
    this.stepDustTimer = 0;
    this.skill1Cd = 0;
    this.skill2Cd = 0;
    this.dashCd = 0;
    this.cutIn = null;
    this.cutInTimer = 0;

    if (!isInitial && !this.playerDead) {
      this.hp = Math.min(this.stats.maxHp, this.hp + Math.round(this.stats.maxHp * 0.3));
      this.mp = Math.min(this.stats.maxMp, this.mp + Math.round(this.stats.maxMp * 0.35));
      sound.playLevelUp();
    }

    this.revealFog(this.playerWx, this.playerWy, 8.5);
    const meta = THEME_META[this.map.theme];
    const isBoss = this.monsters.some((m) => m.isBoss);
    if (this.stage === 22) {
      this.pushToast('최종 22층 — 타락한 심문관 벨리알이 내성소에서 기다립니다!', '#ff8a24');
    } else if (this.stage === 21) {
      this.pushToast('21층 정예 구간 — 모든 적을 소탕하고 최종장으로 향하세요!', '#f5d442');
    } else if (isBoss) {
      const boss = this.monsters.find((m) => m.isBoss);
      this.pushToast(`${this.stage}층 보스전 — ${boss?.title ?? ''} ${boss?.name ?? ''} 등장!`, meta.accentHex);
    } else if (isInitial || (this.stage - 1) % 5 === 0) {
      this.pushToast(`${this.stage}층 [${meta.label}] — ${meta.hint}`, meta.accentHex);
    } else {
      this.pushToast(`${this.stage}층 입장 · 적 ${this.monsters.length}기를 토벌하면 포탈이 열립니다.`, meta.accentHex);
    }
    this.emitHud();
  }

  private recomputeStats(healToFull = false): void {
    const prevMaxHp = this.stats?.maxHp ?? 0;
    const prevMaxMp = this.stats?.maxMp ?? 0;
    this.stats = computePlayerStats(CHARACTERS[this.characterId], this.equipped, this.level);
    if (healToFull) {
      this.hp = this.stats.maxHp;
      this.mp = this.stats.maxMp;
    } else {
      if (this.stats.maxHp > prevMaxHp) this.hp += this.stats.maxHp - prevMaxHp;
      if (this.stats.maxMp > prevMaxMp) this.mp += this.stats.maxMp - prevMaxMp;
      this.hp = Math.min(this.hp, this.stats.maxHp);
      this.mp = Math.min(this.mp, this.stats.maxMp);
    }
  }

  private revealFog(wx: number, wy: number, radius: number): void {
    const cx = Math.floor(wx);
    const cy = Math.floor(wy);
    const r = Math.ceil(radius);
    for (let y = cy - r; y <= cy + r; y++) {
      for (let x = cx - r; x <= cx + r; x++) {
        if (x >= 0 && y >= 0 && x < this.map.width && y < this.map.height) {
          if (Math.hypot(x - wx, y - wy) <= radius) {
            this.map.explored[y][x] = true;
          }
        }
      }
    }
  }

  private pushToast(text: string, color = '#f0e6d2'): void {
    const id = `toast_${this.fxSeq++}`;
    this.toasts = [{ id, text, color }, ...this.toasts].slice(0, 4);
    this.emitHud();
    window.setTimeout(() => {
      this.toasts = this.toasts.filter((t) => t.id !== id);
      this.emitHud();
    }, 3400);
  }

  private addFloatingText(
    wx: number,
    wy: number,
    z: number,
    text: string,
    color: string,
    size = 15,
    isCrit = false
  ): void {
    this.floatingTexts.push({
      id: `ft_${this.fxSeq++}`,
      wx: wx + (Math.random() - 0.5) * 0.35,
      wy: wy + (Math.random() - 0.5) * 0.35,
      z,
      text,
      color,
      size,
      age: 0,
      maxAge: isCrit ? 1.05 : 0.85,
      isCrit,
    });
  }

  private spawnParticles(
    wx: number,
    wy: number,
    z: number,
    count: number,
    color: string,
    kind: Particle['kind'],
    speedScale = 1,
    outline?: string
  ): void {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = (0.8 + Math.random() * 2.4) * speedScale;
      this.particles.push({
        wx,
        wy,
        z,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp,
        vz: (70 + Math.random() * 140) * speedScale,
        size: kind === 'bone' ? 5 + Math.random() * 4 : 3.5 + Math.random() * 3.5,
        color,
        outline,
        age: 0,
        maxAge: 0.35 + Math.random() * 0.45,
        gravity: kind === 'ember' ? 40 : 420,
        kind,
      });
    }
  }

  // === PUBLIC API FOR REACT HUD ===
  public start(): void {
    if (this.rafId !== null) return;
    this.lastTs = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTs) / 1000;
      this.lastTs = now;
      const dt = Math.min(0.05, Math.max(0.001, rawDt));
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.unbindEvents();
  }

  public restartGame(): void {
    sound.unlock();
    this.initNewRun(true);
    this.emitHud();
  }

  public switchCharacter(target?: CharacterId): void {
    sound.unlock();
    const next =
      target ?? CHARACTER_ORDER[(CHARACTER_ORDER.indexOf(this.characterId) + 1) % CHARACTER_ORDER.length];
    if (next === this.characterId) return;
    const hpRatio = this.stats.maxHp > 0 ? this.hp / this.stats.maxHp : 1;
    const mpRatio = this.stats.maxMp > 0 ? this.mp / this.stats.maxMp : 1;
    this.characterId = next;
    this.recomputeStats(false);
    this.hp = Math.max(1, Math.round(this.stats.maxHp * hpRatio));
    this.mp = Math.round(this.stats.maxMp * mpRatio);

    const cfg = CHARACTERS[next];
    this.spawnParticles(this.playerWx, this.playerWy, 28, 18, cfg.palette.slashPrimary, 'spark', 1.25, '#120d0a');
    this.spawnParticles(this.playerWx, this.playerWy, 28, 12, cfg.palette.slashSpark, 'ember', 1.0);
    sound.playEquip();
    this.pushToast(`${cfg.name} · ${cfg.title}(으)로 교대했습니다!`, cfg.palette.slashPrimary);
    this.emitHud();
  }

  public toggleInventory(force?: boolean): void {
    sound.unlock();
    this.inventoryOpen = force ?? !this.inventoryOpen;
    if (this.inventoryOpen) {
      this.unseenLootCount = 0;
    }
    this.emitHud();
  }

  public toggleLootLabels(): void {
    this.showLootLabels = !this.showLootLabels;
    this.emitHud();
  }

  public toggleMinimap(): void {
    this.showMinimap = !this.showMinimap;
    this.emitHud();
  }

  public toggleMute(): void {
    sound.setMuted(!sound.muted);
    this.emitHud();
  }

  public triggerBasicAttack(): void {
    sound.unlock();
    if (this.playerDead) return;
    const cfg = CHARACTERS[this.characterId];
    const target = this.getSkillAimWorld(Math.max(4.5, cfg.basicAttack.engageRange + 1.5), true);
    this.castBasicAttack(target.wx, target.wy);
  }

  public triggerSkill1(): void {
    sound.unlock();
    if (this.playerDead) return;
    const target = this.getSkillAimWorld(6.8, true);
    this.castSkill1(target.wx, target.wy);
  }

  public triggerSkill2(): void {
    sound.unlock();
    if (this.playerDead) return;
    const target = this.getSkillAimWorld(7.0, true);
    this.castSkill2(target.wx, target.wy);
  }

  public drinkHpPotion(): void {
    sound.unlock();
    if (this.playerDead || this.hpPotionCd > 0) return;
    this.hpPotionCd = POTION_MAX_CD;
    const heal = Math.round(this.stats.maxHp * 0.48);
    this.hp = Math.min(this.stats.maxHp, this.hp + heal);
    sound.playPotion();
    this.addFloatingText(this.playerWx, this.playerWy, 72, `+${heal} HP`, '#ff6666', 16);
    this.spawnParticles(this.playerWx, this.playerWy, 24, 12, '#e32b32', 'ember', 0.85);
    this.emitHud();
  }

  public drinkMpPotion(): void {
    sound.unlock();
    if (this.playerDead || this.mpPotionCd > 0) return;
    this.mpPotionCd = POTION_MAX_CD;
    const gain = Math.round(this.stats.maxMp * 0.55);
    this.mp = Math.min(this.stats.maxMp, this.mp + gain);
    sound.playPotion();
    this.addFloatingText(this.playerWx, this.playerWy, 72, `+${gain} MP`, '#5ca2ff', 16);
    this.spawnParticles(this.playerWx, this.playerWy, 24, 12, '#2a7dff', 'ember', 0.85);
    this.emitHud();
  }

  public toggleAutoEquip(): void {
    sound.unlock();
    this.autoEquipEnabled = !this.autoEquipEnabled;
    this.pushToast(
      `더 강한 장비 자동 장착: ${this.autoEquipEnabled ? 'ON' : 'OFF'}`,
      this.autoEquipEnabled ? '#b6e61e' : '#b4a790'
    );
    this.emitHud();
  }

  public toggleAutoSalvage(): void {
    sound.unlock();
    this.autoSalvageEnabled = !this.autoSalvageEnabled;
    this.pushToast(
      `하위 등급 자동 분해: ${this.autoSalvageEnabled ? 'ON' : 'OFF'}`,
      this.autoSalvageEnabled ? '#f5d442' : '#b4a790'
    );
    this.emitHud();
  }

  public toggleSalvageRarity(rarity: 'normal' | 'magic' | 'rare'): void {
    sound.unlock();
    this.salvageRarities[rarity] = !this.salvageRarities[rarity];
    this.emitHud();
  }

  public summonWave(): void {
    sound.unlock();
    if (this.playerDead) return;
    const stageLevel = Math.max(1, Math.round(1 + (this.stage - 1) * 0.65));
    const spawned = spawnWaveNearPlayer(this.map, this.playerWx, this.playerWy, Math.max(this.level, stageLevel), this.monsters);
    this.monsters.push(...spawned);
    for (const m of spawned) {
      this.spawnParticles(m.wx, m.wy, 20, 12, THEME_META[this.map.theme].accentHex, 'ember', 1.1);
    }
    sound.playAoeCast();
    this.pushToast(`심연의 무리 ${spawned.length}마리가 소환되었습니다!`, '#ff8a24');
    this.emitHud();
  }

  public equipItem(itemId: string): void {
    sound.unlock();
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const item = { ...this.inventory[idx], isNew: false };
    const prev = this.equipped[item.slot];
    this.inventory.splice(idx, 1);
    if (prev) {
      this.inventory.splice(idx, 0, { ...prev, isNew: false });
    }
    this.equipped[item.slot] = item;
    this.recomputeStats(false);
    sound.playEquip();
    this.pushToast(`[${RARITY_LABEL[item.rarity]}] ${item.name} 장착 완료`, RARITY_COLOR[item.rarity]);
    this.emitHud();
  }

  public unequipSlot(slot: EquipSlot): void {
    sound.unlock();
    const item = this.equipped[slot];
    if (!item) return;
    if (this.inventory.length >= MAX_INVENTORY) {
      this.pushToast('가방이 가득 찼습니다!', '#ff5959');
      return;
    }
    delete this.equipped[slot];
    this.inventory.push({ ...item, isNew: false });
    this.recomputeStats(false);
    sound.playEquip();
    this.emitHud();
  }

  public salvageItem(itemId: string): void {
    sound.unlock();
    const idx = this.inventory.findIndex((i) => i.id === itemId);
    if (idx === -1) return;
    const [removed] = this.inventory.splice(idx, 1);
    this.gold += removed.sellValue;
    sound.playGold();
    this.pushToast(`${removed.name} 분해 (+${removed.sellValue} 골드)`, '#f5d442');
    this.emitHud();
  }

  public autoEquipBest(): void {
    sound.unlock();
    let changed = 0;
    const slots: EquipSlot[] = ['weapon', 'armor', 'helm', 'boots', 'ring', 'amulet'];
    for (const slot of slots) {
      const candidates = this.inventory.filter((i) => i.slot === slot);
      if (candidates.length === 0) continue;
      candidates.sort((a, b) => b.powerScore - a.powerScore);
      const best = candidates[0];
      const cur = this.equipped[slot];
      if (!cur || best.powerScore > cur.powerScore) {
        this.equipItem(best.id);
        changed++;
      }
    }
    if (changed === 0) {
      this.pushToast('현재 장착한 장비가 이미 최적입니다.', '#d4c8b2');
    } else {
      this.pushToast(`최적 장비 ${changed}건을 자동 장착했습니다!`, '#f5d442');
    }
    this.emitHud();
  }

  public batchSalvage(): void {
    sound.unlock();
    const targets = this.inventory.filter(
      (i) => i.rarity !== 'unique' && this.salvageRarities[i.rarity]
    );
    if (targets.length === 0) {
      this.pushToast('선택한 등급 필터에 해당하는 분해 대상 장비가 없습니다.', '#d4c8b2');
      return;
    }
    const targetIds = new Set(targets.map((t) => t.id));
    const totalGold = targets.reduce((sum, i) => sum + i.sellValue, 0);
    this.inventory = this.inventory.filter((i) => !targetIds.has(i.id));
    this.gold += totalGold;
    sound.playGold();
    this.pushToast(`일괄 분해 완료: 장비 ${targets.length}개 → +${totalGold} 골드`, '#f5d442');
    this.emitHud();
  }

  public salvageNormals(): void {
    this.batchSalvage();
  }

  // === INPUT HANDLING ===
  private handleResize = (): void => {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    const parent = this.canvas.parentElement;
    this.viewW = Math.max(1, parent?.clientWidth || window.innerWidth);
    this.viewH = Math.max(1, parent?.clientHeight || window.innerHeight);

    if (this.viewW >= 900 && this.viewH >= 540) {
      this.worldZoom = 1.0;
    } else if (this.viewW < 600) {
      this.worldZoom = clamp(this.viewW / 540, 0.65, 0.82);
    } else {
      this.worldZoom = clamp(Math.min(this.viewW / 860, this.viewH / 540), 0.68, 0.92);
    }

    this.virtualW = this.viewW / this.worldZoom;
    this.virtualH = this.viewH / this.worldZoom;

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.ctx.setTransform(this.dpr * this.worldZoom, 0, 0, this.dpr * this.worldZoom, 0, 0);
  };

  private handlePrimaryDown(sx: number, sy: number): void {
    // Shift + Left-Click attacks immediately in place
    if (this.isShiftDown) {
      const world = screenToWorld(sx, sy, this.camWx, this.camWy, this.virtualW, this.virtualH);
      this.castBasicAttack(world.wx, world.wy);
      return;
    }

    // 0. Open stage portal click priority
    if (this.portal && this.hitTestPortal(sx, sy)) {
      this.attackTargetId = null;
      this.pickupTargetId = null;
      this.shrineTargetId = null;
      if (dist2D(this.playerWx, this.playerWy, this.portal.wx, this.portal.wy) <= 2.8) {
        this.loadStage(this.portal.targetStage);
      } else {
        this.moveTarget = { wx: this.portal.wx, wy: this.portal.wy };
        this.ripples.push({ wx: this.portal.wx, wy: this.portal.wy, age: 0, maxAge: 0.5, color: '#38d2f5' });
      }
      return;
    }

    // 1. PRIORITY: Loot nameplate hit-test so items are effortlessly clickable/tappable
    const clickedDrop = this.hitTestDrop(sx, sy);
    if (clickedDrop) {
      this.attackTargetId = null;
      this.shrineTargetId = null;
      if (dist2D(this.playerWx, this.playerWy, clickedDrop.wx, clickedDrop.wy) <= 2.4) {
        this.pickupDrop(clickedDrop);
        this.moveTarget = null;
      } else {
        this.pickupTargetId = clickedDrop.id;
        this.moveTarget = { wx: clickedDrop.wx, wy: clickedDrop.wy };
      }
      this.ripples.push({ wx: clickedDrop.wx, wy: clickedDrop.wy, age: 0, maxAge: 0.45, color: '#f5d442' });
      return;
    }

    // 2. Interactive shrine chest
    const shrine = this.hitTestShrine(sx, sy);
    if (shrine) {
      this.attackTargetId = null;
      this.pickupTargetId = null;
      if (dist2D(this.playerWx, this.playerWy, shrine.wx, shrine.wy) <= 2.3) {
        this.openShrine(shrine);
      } else {
        this.shrineTargetId = shrine.id;
        this.moveTarget = { wx: shrine.wx, wy: shrine.wy };
      }
      return;
    }

    // 3. Monster attack target
    const mon = this.hitTestMonster(sx, sy);
    if (mon) {
      this.pickupTargetId = null;
      this.shrineTargetId = null;
      this.attackTargetId = mon.id;
      this.moveTarget = null;
      this.ripples.push({ wx: mon.wx, wy: mon.wy, age: 0, maxAge: 0.4, color: '#ff383c' });
      const engage = CHARACTERS[this.characterId].basicAttack.engageRange;
      if (dist2D(this.playerWx, this.playerWy, mon.wx, mon.wy) <= engage + mon.radius) {
        this.castBasicAttack(mon.wx, mon.wy);
      }
      return;
    }

    // 4. Tap/Click-to-move on ground
    const world = screenToWorld(sx, sy, this.camWx, this.camWy, this.virtualW, this.virtualH);
    this.attackTargetId = null;
    this.pickupTargetId = null;
    this.shrineTargetId = null;
    this.moveTarget = { wx: clamp(world.wx, 1, this.map.width - 1), wy: clamp(world.wy, 1, this.map.height - 1) };
    this.ripples.push({ wx: world.wx, wy: world.wy, age: 0, maxAge: 0.5, color: '#e3be78' });
  }

  private handleMouseMove = (e: MouseEvent): void => {
    if (performance.now() - this.lastTouchTime < 450) return;
    const rect = this.canvas.getBoundingClientRect();
    this.mouseSx = (e.clientX - rect.left) / this.worldZoom;
    this.mouseSy = (e.clientY - rect.top) / this.worldZoom;
    this.hasMouseMoved = true;

    for (const d of this.drops) {
      if (d.screenRect) {
        const r = d.screenRect;
        d.hovered =
          this.mouseSx >= r.x &&
          this.mouseSx <= r.x + r.w &&
          this.mouseSy >= r.y &&
          this.mouseSy <= r.y + r.h;
      } else {
        d.hovered = false;
      }
    }

    const m = this.hitTestMonster(this.mouseSx, this.mouseSy);
    this.hoveredMonsterId = m ? m.id : null;
  };

  private handleMouseDown = (e: MouseEvent): void => {
    if (performance.now() - this.lastTouchTime < 450) return;
    sound.unlock();
    if (this.playerDead) return;
    const rect = this.canvas.getBoundingClientRect();
    const sx = (e.clientX - rect.left) / this.worldZoom;
    const sy = (e.clientY - rect.top) / this.worldZoom;
    this.mouseSx = sx;
    this.mouseSy = sy;
    this.hasMouseMoved = true;

    if (e.button === 2) {
      const world = screenToWorld(sx, sy, this.camWx, this.camWy, this.virtualW, this.virtualH);
      this.castSkill2(world.wx, world.wy);
      return;
    }

    if (e.button !== 0) return;
    this.isMouseDownLeft = true;
    this.handlePrimaryDown(sx, sy);
  };

  private handleMouseUp = (): void => {
    this.isMouseDownLeft = false;
  };

  private handleTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 0) return;
    e.preventDefault();
    this.lastTouchTime = performance.now();
    sound.unlock();
    if (this.playerDead) return;

    const touch = e.touches[0];
    const rect = this.canvas.getBoundingClientRect();
    const sx = (touch.clientX - rect.left) / this.worldZoom;
    const sy = (touch.clientY - rect.top) / this.worldZoom;
    this.mouseSx = sx;
    this.mouseSy = sy;
    this.hasMouseMoved = true;
    this.isMouseDownLeft = true;
    this.handlePrimaryDown(sx, sy);
  };

  private handleTouchMove = (e: TouchEvent): void => {
    if (e.touches.length === 0) return;
    e.preventDefault();
    this.lastTouchTime = performance.now();
    const touch = e.touches[0];
    const rect = this.canvas.getBoundingClientRect();
    this.mouseSx = (touch.clientX - rect.left) / this.worldZoom;
    this.mouseSy = (touch.clientY - rect.top) / this.worldZoom;
    this.hasMouseMoved = true;
  };

  private handleTouchEnd = (): void => {
    this.lastTouchTime = performance.now();
    this.isMouseDownLeft = false;
  };

  private handleContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private handleKeyDown = (e: KeyboardEvent): void => {
    if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
    if (e.key === 'Shift') this.isShiftDown = true;

    const k = e.key.toLowerCase();
    if (k === '1') {
      e.preventDefault();
      this.switchCharacter('aoi');
    } else if (k === '2') {
      e.preventDefault();
      this.switchCharacter('edel');
    } else if (k === '3') {
      e.preventDefault();
      this.switchCharacter('scarlet');
    } else if (k === '4') {
      e.preventDefault();
      this.switchCharacter('sylvia');
    } else if (k === 'e') {
      e.preventDefault();
      this.triggerSkill1();
    } else if (k === 'r') {
      e.preventDefault();
      this.triggerSkill2();
    } else if (k === 'q') {
      this.drinkHpPotion();
    } else if (k === 'w') {
      this.drinkMpPotion();
    } else if (k === 'i' || k === 'b') {
      this.toggleInventory();
    } else if (k === 'c') {
      this.switchCharacter();
    } else if (k === 'alt') {
      e.preventDefault();
      this.toggleLootLabels();
    } else if (k === 'tab') {
      e.preventDefault();
      this.toggleMinimap();
    } else if (k === ' ') {
      e.preventDefault();
      this.triggerDash();
    } else if (k === 'f') {
      e.preventDefault();
      this.pickupNearestLoot();
    } else if (import.meta.env.DEV && e.code === 'BracketRight') {
      e.preventDefault();
      for (const m of [...this.monsters]) {
        if (!m.dead) {
          m.hp = 0;
          this.killMonster(m);
        }
      }
    }
  };

  private handleKeyUp = (e: KeyboardEvent): void => {
    if (e.key === 'Shift') this.isShiftDown = false;
  };

  private bindEvents(): void {
    window.addEventListener('resize', this.handleResize);
    window.addEventListener('orientationchange', this.handleResize);
    window.visualViewport?.addEventListener('resize', this.handleResize);
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      this.resizeObserver.observe(this.canvas.parentElement ?? this.canvas);
    }
    window.addEventListener('keydown', this.handleKeyDown);
    window.addEventListener('keyup', this.handleKeyUp);
    window.addEventListener('mouseup', this.handleMouseUp);
    this.canvas.addEventListener('mousemove', this.handleMouseMove);
    this.canvas.addEventListener('mousedown', this.handleMouseDown);
    this.canvas.addEventListener('touchstart', this.handleTouchStart, { passive: false });
    this.canvas.addEventListener('touchmove', this.handleTouchMove, { passive: false });
    this.canvas.addEventListener('touchend', this.handleTouchEnd);
    this.canvas.addEventListener('touchcancel', this.handleTouchEnd);
    this.canvas.addEventListener('contextmenu', this.handleContextMenu);
  }

  private unbindEvents(): void {
    window.removeEventListener('resize', this.handleResize);
    window.removeEventListener('orientationchange', this.handleResize);
    window.visualViewport?.removeEventListener('resize', this.handleResize);
    this.resizeObserver?.disconnect();
    this.resizeObserver = null;
    window.removeEventListener('keydown', this.handleKeyDown);
    window.removeEventListener('keyup', this.handleKeyUp);
    window.removeEventListener('mouseup', this.handleMouseUp);
    this.canvas.removeEventListener('mousemove', this.handleMouseMove);
    this.canvas.removeEventListener('mousedown', this.handleMouseDown);
    this.canvas.removeEventListener('touchstart', this.handleTouchStart);
    this.canvas.removeEventListener('touchmove', this.handleTouchMove);
    this.canvas.removeEventListener('touchend', this.handleTouchEnd);
    this.canvas.removeEventListener('touchcancel', this.handleTouchEnd);
    this.canvas.removeEventListener('contextmenu', this.handleContextMenu);
  }

  private hitTestDrop(sx: number, sy: number): GroundDrop | null {
    const pad = this.worldZoom < 0.9 ? 6 : 2;
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.screenRect) {
        const r = d.screenRect;
        if (sx >= r.x - pad && sx <= r.x + r.w + pad && sy >= r.y - pad && sy <= r.y + r.h + pad) {
          return d;
        }
      }
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      if (d.screenX !== undefined && d.screenY !== undefined) {
        if (Math.hypot(sx - d.screenX, sy - (d.screenY - 10)) <= (this.worldZoom < 0.9 ? 30 : 22)) {
          return d;
        }
      }
    }
    return null;
  }

  private hitTestPortal(sx: number, sy: number): boolean {
    if (!this.portal) return false;
    const p = worldToScreen(this.portal.wx, this.portal.wy, this.camWx, this.camWy, this.virtualW, this.virtualH, 42);
    return Math.hypot(sx - p.x, sy - p.y) <= (this.worldZoom < 0.9 ? 62 : 52);
  }

  private hitTestShrine(sx: number, sy: number): DungeonShrine | null {
    for (const sh of this.map.shrines) {
      if (sh.used) continue;
      const p = worldToScreen(sh.wx, sh.wy, this.camWx, this.camWy, this.virtualW, this.virtualH, 12);
      if (Math.hypot(sx - p.x, sy - p.y) <= (this.worldZoom < 0.9 ? 44 : 34)) {
        return sh;
      }
    }
    return null;
  }

  private hitTestMonster(sx: number, sy: number): Monster | null {
    let best: Monster | null = null;
    let bestDist = Infinity;
    for (const m of this.monsters) {
      if (m.dead) continue;
      const p = worldToScreen(m.wx, m.wy, this.camWx, this.camWy, this.virtualW, this.virtualH, m.isBoss ? 48 : 30);
      const hitR = (m.isBoss ? 58 : m.isElite ? 42 : 34) + (this.worldZoom < 0.9 ? 10 : 0);
      const d = Math.hypot(sx - p.x, sy - p.y);
      if (d <= hitR && d < bestDist) {
        best = m;
        bestDist = d;
      }
    }
    return best;
  }

  private getNearestMonster(maxRange: number): Monster | null {
    let nearest: Monster | null = null;
    let bestD = maxRange;
    for (const m of this.monsters) {
      if (m.dead) continue;
      const d = dist2D(this.playerWx, this.playerWy, m.wx, m.wy);
      if (d < bestD) {
        bestD = d;
        nearest = m;
      }
    }
    return nearest;
  }

  private getSkillAimWorld(nearestRange: number, preferEnemy = false): { wx: number; wy: number } {
    const nearest = this.getNearestMonster(nearestRange);
    if (this.hasMouseMoved && !preferEnemy) {
      return screenToWorld(this.mouseSx, this.mouseSy, this.camWx, this.camWy, this.virtualW, this.virtualH);
    }
    if (this.hasMouseMoved && preferEnemy) {
      const world = screenToWorld(this.mouseSx, this.mouseSy, this.camWx, this.camWy, this.virtualW, this.virtualH);
      if (dist2D(this.playerWx, this.playerWy, world.wx, world.wy) > 0.9) {
        return world;
      }
    }
    if (nearest) {
      return { wx: nearest.wx, wy: nearest.wy };
    }
    return {
      wx: this.playerWx + Math.cos(this.playerFacing) * 2.2,
      wy: this.playerWy + Math.sin(this.playerFacing) * 2.2,
    };
  }

  // === MOBILE TWIN-STICK APIS ===
  public setJoystickVector(nx: number, ny: number): void {
    const mag = Math.hypot(nx, ny);
    if (mag <= 0.08) {
      this.joyX = 0;
      this.joyY = 0;
      return;
    }
    const clamped = Math.min(1, mag);
    this.joyX = (nx / mag) * clamped;
    this.joyY = (ny / mag) * clamped;
    this.moveTarget = null;
    this.attackTargetId = null;
    this.pickupTargetId = null;
    this.shrineTargetId = null;
  }

  public triggerMobileAttack(): void {
    sound.unlock();
    if (this.playerDead) return;
    const cfg = CHARACTERS[this.characterId];
    const searchRange = Math.max(5.2, cfg.basicAttack.engageRange + 2.0);
    const nearest = this.getNearestMonster(searchRange);
    if (nearest) {
      const d = dist2D(this.playerWx, this.playerWy, nearest.wx, nearest.wy);
      this.hoveredMonsterId = nearest.id;
      if (d <= cfg.basicAttack.engageRange + nearest.radius + 0.4) {
        this.castBasicAttack(nearest.wx, nearest.wy);
      } else if (Math.hypot(this.joyX, this.joyY) <= 0.08) {
        this.attackTargetId = nearest.id;
        this.moveTarget = { wx: nearest.wx, wy: nearest.wy };
        this.castBasicAttack(nearest.wx, nearest.wy);
      } else {
        this.castBasicAttack(nearest.wx, nearest.wy);
      }
      return;
    }
    this.castBasicAttack(
      this.playerWx + Math.cos(this.playerFacing) * 3.0,
      this.playerWy + Math.sin(this.playerFacing) * 3.0
    );
  }

  public triggerMobileSkill2(): void {
    sound.unlock();
    if (this.playerDead) return;
    const nearest = this.getNearestMonster(6.2);
    if (nearest) {
      this.hoveredMonsterId = nearest.id;
      this.castSkill2(nearest.wx, nearest.wy);
      return;
    }
    this.castSkill2(
      this.playerWx + Math.cos(this.playerFacing) * 2.4,
      this.playerWy + Math.sin(this.playerFacing) * 2.4
    );
  }

  public pickupNearestLoot(): void {
    sound.unlock();
    if (this.playerDead) return;
    if (this.portal) {
      const dp = dist2D(this.playerWx, this.playerWy, this.portal.wx, this.portal.wy);
      if (dp <= 3.6) {
        this.loadStage(this.portal.targetStage);
        return;
      }
      if (this.drops.length === 0) {
        this.moveTarget = { wx: this.portal.wx, wy: this.portal.wy };
        this.pushToast(`${this.portal.label}(으)로 이동합니다.`, '#38d2f5');
        return;
      }
    }
    let bestShrine: DungeonShrine | null = null;
    let bestShrineDist = 2.6;
    for (const sh of this.map.shrines) {
      if (sh.used) continue;
      const d = dist2D(this.playerWx, this.playerWy, sh.wx, sh.wy);
      if (d < bestShrineDist) {
        bestShrineDist = d;
        bestShrine = sh;
      }
    }
    if (bestShrine) {
      this.openShrine(bestShrine);
      return;
    }

    let bestDrop: GroundDrop | null = null;
    let bestDropDist = 8.5;
    for (const dr of this.drops) {
      const d = dist2D(this.playerWx, this.playerWy, dr.wx, dr.wy);
      if (d < bestDropDist) {
        bestDropDist = d;
        bestDrop = dr;
      }
    }
    if (!bestDrop) {
      if (this.portal) {
        this.moveTarget = { wx: this.portal.wx, wy: this.portal.wy };
        this.pushToast(`${this.portal.label}(으)로 이동합니다.`, '#38d2f5');
        return;
      }
      this.pushToast('주변에 획득할 전리품이 없습니다.', '#b4a790');
      return;
    }
    if (bestDropDist <= 2.6) {
      this.pickupDrop(bestDrop);
      this.moveTarget = null;
    } else {
      this.pickupTargetId = bestDrop.id;
      this.attackTargetId = null;
      this.moveTarget = { wx: bestDrop.wx, wy: bestDrop.wy };
      this.ripples.push({ wx: bestDrop.wx, wy: bestDrop.wy, age: 0, maxAge: 0.45, color: '#f5d442' });
    }
  }

  // === SKILLS ===
  public triggerDash(): void {
    sound.unlock();
    if (this.playerDead || this.dashCd > 0) return;
    this.playerRootTimer = 0; // Dash breaks vine snare!
    let dx = 0;
    let dy = 0;
    if (Math.hypot(this.joyX, this.joyY) > 0.1) {
      dx = this.joyX + this.joyY;
      dy = this.joyY - this.joyX;
    } else {
      const aim = this.getSkillAimWorld(4);
      dx = aim.wx - this.playerWx;
      dy = aim.wy - this.playerWy;
    }
    const len = Math.hypot(dx, dy) || 1;
    this.playerFacing = Math.atan2(dy, dx);
    this.dashVx = (dx / len) * 14.5;
    this.dashVy = (dy / len) * 14.5;
    this.dashTimer = 0.18;
    this.dashCd = 1.9;
    this.afterimageTimer = 0;
    sound.playSlash(false);
    const pal = CHARACTERS[this.characterId].palette;
    this.spawnAfterimage(pal.slashPrimary, 0.34);
    this.spawnParticles(this.playerWx, this.playerWy, 22, 14, pal.slashPrimary, 'flame', 0.95);
    this.spawnParticles(this.playerWx, this.playerWy, 22, 10, pal.slashSpark, 'glow_spark', 1.1);
  }

  private spawnAfterimage(color: string, maxAge = 0.28): void {
    const pose = computeHeroinePose({
      characterId: this.characterId,
      facing: this.playerFacing,
      isMoving: this.isMoving,
      moveTime: this.moveAnimTime,
      walkTime: this.playerWalkTime,
      attackSwing: this.attackSwing,
      comboStep: this.comboStep,
    });
    this.afterimages.push({
      spriteKey: this.characterId,
      wx: this.playerWx,
      wy: this.playerWy,
      dirX: pose.dirX,
      tilt: pose.tilt,
      scaleX: pose.scaleX,
      scaleY: pose.scaleY,
      hopY: pose.hopY,
      walkFrame: pose.walkFrame,
      color,
      age: 0,
      maxAge,
      drawSize: pose.drawSize,
      attackSwing: this.attackSwing,
    });
  }

  private spawnGroundCrack(wx: number, wy: number, radius: number, color: string, coreColor: string, maxAge = 2.6): void {
    this.groundCracks.push({
      id: `crk_${this.fxSeq++}`,
      wx,
      wy,
      radius,
      color,
      coreColor,
      age: 0,
      maxAge,
      seed: Math.random() * 10000,
    });
    if (this.groundCracks.length > 14) {
      this.groundCracks.shift();
    }
  }

  private triggerHitStop(duration: number, shakePower: number, angle = Math.random() * Math.PI * 2): void {
    this.shakeAngle = angle;
    this.screenShake = Math.max(this.screenShake, shakePower);
    if (this.hitStopCooldown <= 0) {
      this.hitStopTimer = Math.max(this.hitStopTimer, duration);
      this.hitStopCooldown = 0.13;
    }
  }

  private applyBleed(m: Monster, duration: number, dpsScale = 0.42): void {
    if (m.dead) return;
    m.bleedTimer = Math.max(m.bleedTimer, duration);
    m.bleedDps = Math.max(m.bleedDps, Math.max(9, Math.round(this.stats.atk * dpsScale)));
    if (m.bleedTickTimer <= 0) m.bleedTickTimer = 0.5;
  }

  private castBasicAttack(tx: number, ty: number): void {
    const cfg = CHARACTERS[this.characterId];
    if (this.basicAtkCd > 0) return;

    const ang = Math.atan2(ty - this.playerWy, tx - this.playerWx);
    this.playerFacing = ang;
    this.basicAtkCd = cfg.basicAttack.cooldown;
    this.attackAnimDuration = cfg.attackMotion === 'bow' ? 0.3 : 0.34;
    this.attackSwing = 1.0;
    this.comboStep = (this.comboStep + 1) % 3;

    // SYLVIA: Fast ranged blue energy arrow
    if (this.characterId === 'sylvia') {
      const sp = 15.8;
      this.projectiles.push({
        id: `pr_${this.fxSeq++}`,
        fromPlayer: true,
        kind: 'arrow',
        wx: this.playerWx + Math.cos(ang) * 0.45,
        wy: this.playerWy + Math.sin(ang) * 0.45,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp,
        radius: 0.36,
        damage: Math.round(this.stats.atk * (0.94 + Math.random() * 0.18)),
        color: cfg.palette.slashPrimary,
        coreColor: cfg.palette.slashSpark,
        life: 0,
        maxLife: 0.65,
        pierceLeft: 0,
        hitMonsterIds: [],
        critBonus: 0.08,
        mpOnHit: 8,
      });
      this.spawnParticles(
        this.playerWx + Math.cos(ang) * 0.6,
        this.playerWy + Math.sin(ang) * 0.6,
        32,
        6,
        cfg.palette.slashSpark,
        'glow_spark',
        0.9
      );
      sound.playBowShot(false);
      return;
    }

    // SCARLET: Long-range linear piercing spear thrust
    if (this.characterId === 'scarlet') {
      const range = 3.75;
      const halfWidth = 0.95;
      this.spawnAfterimage(cfg.palette.slashPrimary, 0.22);
      this.slashes.push({
        id: `sl_${this.fxSeq++}`,
        characterId: 'scarlet',
        style: 'thrust',
        wx: this.playerWx,
        wy: this.playerWy,
        angle: ang,
        radius: range * 0.92,
        arc: 0.4,
        age: 0,
        duration: 0.22,
        comboStep: this.comboStep,
      });

      const dirX = Math.cos(ang);
      const dirY = Math.sin(ang);
      let hits = 0;
      let anyCrit = false;
      for (const m of this.monsters) {
        if (m.dead) continue;
        const rx = m.wx - this.playerWx;
        const ry = m.wy - this.playerWy;
        const proj = rx * dirX + ry * dirY;
        const perp = Math.abs(rx * -dirY + ry * dirX);
        if (proj >= -0.35 && proj <= range + m.radius && perp <= halfWidth + m.radius) {
          const isCrit = Math.random() < this.stats.critRate + 0.06;
          if (isCrit) anyCrit = true;
          const mult = isCrit ? 1.85 : 1.0;
          const dmg = Math.max(9, Math.round((this.stats.atk * (1.02 + Math.random() * 0.2) - m.def * 0.4) * mult));
          this.damageMonster(m, dmg, isCrit, ang);
          hits++;
        }
      }
      if (hits > 0) {
        this.mp = Math.min(this.stats.maxMp, this.mp + hits * 7);
        if (this.stats.lifeOnHit > 0) {
          this.hp = Math.min(this.stats.maxHp, this.hp + hits * this.stats.lifeOnHit);
        }
        this.triggerHitStop(anyCrit ? 0.048 : 0.036, anyCrit ? 8.8 : 4.8, ang);
      }
      sound.playSpearThrust(anyCrit);
      return;
    }

    // AOI & EDEL: Wide crescent melee sword slash
    this.spawnAfterimage(cfg.palette.slashPrimary, 0.24);
    const radius = 2.55;
    const arc = Math.PI * 0.9;
    this.slashes.push({
      id: `sl_${this.fxSeq++}`,
      characterId: this.characterId,
      style: 'crescent',
      wx: this.playerWx,
      wy: this.playerWy,
      angle: ang,
      radius,
      arc,
      age: 0,
      duration: 0.24,
      comboStep: this.comboStep,
    });

    this.spawnParticles(
      this.playerWx + Math.cos(ang) * 0.9,
      this.playerWy + Math.sin(ang) * 0.9,
      26,
      7,
      cfg.palette.slashSecondary,
      'glow_spark',
      1.0
    );

    let hits = 0;
    let anyCrit = false;
    for (const m of this.monsters) {
      if (m.dead) continue;
      const d = dist2D(this.playerWx, this.playerWy, m.wx, m.wy);
      if (d <= radius + m.radius) {
        const toMon = Math.atan2(m.wy - this.playerWy, m.wx - this.playerWx);
        if (d <= 1.25 || Math.abs(angleDiff(ang, toMon)) <= arc * 0.6) {
          const isCrit = Math.random() < this.stats.critRate + (this.characterId === 'edel' ? 0.15 : 0);
          if (isCrit) anyCrit = true;
          const mult = isCrit ? 1.85 : 1.0;
          const dmg = Math.max(8, Math.round((this.stats.atk * (0.95 + Math.random() * 0.22) - m.def * 0.45) * mult));
          this.damageMonster(m, dmg, isCrit, ang);
          hits++;
        }
      }
    }

    if (hits > 0) {
      this.mp = Math.min(this.stats.maxMp, this.mp + hits * 7);
      if (this.stats.lifeOnHit > 0) {
        this.hp = Math.min(this.stats.maxHp, this.hp + hits * this.stats.lifeOnHit);
      }
      this.triggerHitStop(anyCrit ? 0.05 : 0.04, anyCrit ? 9.5 : 5.2, ang);
      if (anyCrit) {
        this.spawnGroundCrack(
          this.playerWx + Math.cos(ang) * 1.45,
          this.playerWy + Math.sin(ang) * 1.45,
          1.15,
          cfg.palette.slashPrimary,
          '#fff0a8',
          1.9
        );
      }
    }
    sound.playSlash(anyCrit);
  }

  private castSkill1(tx: number, ty: number): void {
    const cfg = CHARACTERS[this.characterId];
    if (this.skill1Cd > 0) return;
    if (this.mp < cfg.skills.skill1.manaCost) {
      this.lowManaFlash = 0.55;
      this.pushToast('마나가 부족합니다! (기본 공격으로 회복 / [W] 마나 물약)', '#5ca2ff');
      return;
    }

    const ang = Math.atan2(ty - this.playerWy, tx - this.playerWx);
    this.playerFacing = ang;
    this.mp -= cfg.skills.skill1.manaCost;
    this.skill1Cd = cfg.skills.skill1.cooldown;
    this.attackAnimDuration = 0.36;
    this.attackSwing = 1.0;
    this.comboStep = (this.comboStep + 1) % 3;
    this.spawnAfterimage(cfg.palette.slashPrimary, 0.32);

    if (this.characterId === 'aoi') {
      // 청염 회전참: short forward hop + 360° dual-flame whirl + burn
      const hop = moveWithSlide(this.map, this.playerWx, this.playerWy, Math.cos(ang) * 1.15, Math.sin(ang) * 1.15, 0.3);
      this.playerWx = hop.wx;
      this.playerWy = hop.wy;
      const radius = 2.85;
      this.slashes.push({
        id: `sl_${this.fxSeq++}`,
        characterId: 'aoi',
        style: 'whirl',
        wx: this.playerWx,
        wy: this.playerWy,
        angle: ang,
        radius,
        arc: Math.PI * 2,
        age: 0,
        duration: 0.34,
        comboStep: 0,
      });
      this.spawnParticles(this.playerWx, this.playerWy, 22, 16, cfg.palette.slashPrimary, 'flame', 1.25);
      this.spawnParticles(this.playerWx, this.playerWy, 22, 14, cfg.palette.slashSecondary, 'glow_spark', 1.3);
      let anyCrit = false;
      for (const m of this.monsters) {
        if (m.dead) continue;
        if (dist2D(this.playerWx, this.playerWy, m.wx, m.wy) <= radius + m.radius) {
          const isCrit = Math.random() < this.stats.critRate + 0.12;
          if (isCrit) anyCrit = true;
          const dmg = Math.max(12, Math.round((this.stats.atk * 1.45 - m.def * 0.3) * (isCrit ? 1.75 : 1)));
          this.damageMonster(m, dmg, isCrit, Math.atan2(m.wy - this.playerWy, m.wx - this.playerWx));
          if (!m.dead) {
            m.burnTimer = 3.0;
            m.burnDps = Math.max(9, Math.round(this.stats.atk * 0.38));
          }
        }
      }
      this.triggerHitStop(0.044, 8.8, ang);
      sound.playSlash(anyCrit);
    } else if (this.characterId === 'edel') {
      // 섬광 십자참: rapid forward step + X-cross twin flash slash (+25% crit)
      const hop = moveWithSlide(this.map, this.playerWx, this.playerWy, Math.cos(ang) * 1.35, Math.sin(ang) * 1.35, 0.3);
      this.playerWx = hop.wx;
      this.playerWy = hop.wy;
      const radius = 3.0;
      this.slashes.push({
        id: `sl_${this.fxSeq++}`,
        characterId: 'edel',
        style: 'cross',
        wx: this.playerWx,
        wy: this.playerWy,
        angle: ang,
        radius,
        arc: Math.PI * 0.75,
        age: 0,
        duration: 0.3,
        comboStep: 0,
      });
      this.spawnParticles(this.playerWx + Math.cos(ang) * 1.1, this.playerWy + Math.sin(ang) * 1.1, 28, 16, cfg.palette.slashSpark, 'glow_spark', 1.35);
      let anyCrit = false;
      for (const m of this.monsters) {
        if (m.dead) continue;
        const d = dist2D(this.playerWx, this.playerWy, m.wx, m.wy);
        if (d <= radius + m.radius) {
          const toMon = Math.atan2(m.wy - this.playerWy, m.wx - this.playerWx);
          if (d <= 1.35 || Math.abs(angleDiff(ang, toMon)) <= 0.85) {
            const isCrit = Math.random() < this.stats.critRate + 0.25;
            if (isCrit) anyCrit = true;
            const dmg = Math.max(14, Math.round((this.stats.atk * 1.55 - m.def * 0.28) * (isCrit ? 1.88 : 1)));
            this.damageMonster(m, dmg, isCrit, ang);
          }
        }
      }
      this.triggerHitStop(anyCrit ? 0.05 : 0.04, 9.5, ang);
      sound.playSlash(anyCrit);
    } else if (this.characterId === 'scarlet') {
      // 진홍 돌진창: high-speed forward piercing lance dash + bleed along corridor
      this.pierceDashTimer = 0.22;
      this.pierceDashVx = Math.cos(ang) * 17.5;
      this.pierceDashVy = Math.sin(ang) * 17.5;
      this.pierceDashHitIds.clear();
      this.afterimageTimer = 0;
      this.slashes.push({
        id: `sl_${this.fxSeq++}`,
        characterId: 'scarlet',
        style: 'thrust',
        wx: this.playerWx,
        wy: this.playerWy,
        angle: ang,
        radius: 3.9,
        arc: 0.45,
        age: 0,
        duration: 0.28,
        comboStep: 0,
      });
      this.spawnParticles(this.playerWx, this.playerWy, 24, 14, cfg.palette.slashPrimary, 'glow_spark', 1.35);
      sound.playSpearThrust(true);
    } else {
      // 실비아 창공 5연발 사격: 5 piercing blue energy arrows in a 44° fan
      const sp = 16.5;
      const spread = [-0.38, -0.19, 0, 0.19, 0.38];
      for (const delta of spread) {
        const a = ang + delta;
        this.projectiles.push({
          id: `pr_${this.fxSeq++}`,
          fromPlayer: true,
          kind: 'pierce_arrow',
          wx: this.playerWx + Math.cos(a) * 0.5,
          wy: this.playerWy + Math.sin(a) * 0.5,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp,
          radius: 0.4,
          damage: Math.round(this.stats.atk * 1.18),
          color: cfg.palette.slashPrimary,
          coreColor: cfg.palette.slashSpark,
          life: 0,
          maxLife: 0.72,
          pierceLeft: 99,
          hitMonsterIds: [],
          critBonus: 0.12,
          mpOnHit: 2,
        });
      }
      this.spawnParticles(
        this.playerWx + Math.cos(ang) * 0.7,
        this.playerWy + Math.sin(ang) * 0.7,
        32,
        14,
        cfg.palette.slashSpark,
        'glow_spark',
        1.25
      );
      this.screenShake = Math.max(this.screenShake, 5.5);
      sound.playBowShot(true);
    }
    this.emitHud();
  }

  private castSkill2(tx: number, ty: number): void {
    const cfg = CHARACTERS[this.characterId];
    if (this.skill2Cd > 0) return;
    if (this.mp < cfg.skills.skill2.manaCost) {
      this.lowManaFlash = 0.65;
      this.pushToast('마나가 부족합니다! (기본 공격으로 회복 / [W] 마나 물약)', '#5ca2ff');
      return;
    }

    const dx = tx - this.playerWx;
    const dy = ty - this.playerWy;
    const d = Math.hypot(dx, dy);
    const maxCastRange = this.characterId === 'sylvia' ? 7.8 : 6.2;
    const cx = d > maxCastRange ? this.playerWx + (dx / d) * maxCastRange : tx;
    const cy = d > maxCastRange ? this.playerWy + (dy / d) * maxCastRange : ty;

    this.playerFacing = Math.atan2(cy - this.playerWy, cx - this.playerWx);
    this.mp -= cfg.skills.skill2.manaCost;
    this.skill2Cd = cfg.skills.skill2.cooldown;
    this.attackAnimDuration = 0.36;
    this.attackSwing = 1.0;

    this.cutIn = {
      kind: 'skill',
      themeKey: this.characterId,
      imageUrl: cfg.cutinUrl,
      subtitle: `${cfg.enName} // ${cfg.title}`,
      skillName: cfg.skills.skill2.name,
      active: true,
      key: this.cutInSeq++,
    };
    this.cutInTimer = 0.72;
    this.spawnAfterimage(cfg.palette.slashSpark, 0.35);

    const isSylvia = this.characterId === 'sylvia';
    const isScarlet = this.characterId === 'scarlet';
    this.aoes.push({
      id: `aoe_${this.fxSeq++}`,
      characterId: this.characterId,
      wx: cx,
      wy: cy,
      radius: isSylvia ? 3.15 : isScarlet ? 2.95 : this.characterId === 'edel' ? 2.75 : 2.65,
      age: 0,
      duration: isSylvia ? 1.75 : 1.38,
      hitsTriggered: 0,
      maxHits: isSylvia ? 4 : 3,
      nextHitAt: 0.08,
      damagePerHit: Math.round(this.stats.atk * (isSylvia ? 1.08 : isScarlet ? 1.24 : 1.18)),
    });

    sound.playAoeCast();
    this.screenShake = Math.max(this.screenShake, 9.0);
    this.emitHud();
  }

  private damageMonster(m: Monster, dmg: number, isCrit: boolean, pushAngle?: number): void {
    m.hp -= dmg;
    m.hitFlash = 0.16;
    m.provokedTimer = 4.5;

    // Trigger boss cut-in if attacked from afar before proximity trigger
    if (m.isBoss && !m.introShown && m.cutinUrl && m.hp > 0) {
      this.triggerBossCutIn(m);
    }

    // Smooth physical knockback impulse weighted by monster class
    if (pushAngle !== undefined) {
      const kbMult = m.isBoss ? 0.18 : m.kind === 'hell_demon' ? 0.65 : 1.0;
      const kbSpeed = (isCrit ? 8.2 : 5.4) * kbMult;
      m.knockVx += Math.cos(pushAngle) * kbSpeed;
      m.knockVy += Math.sin(pushAngle) * kbSpeed;
    }

    const pal = CHARACTERS[this.characterId].palette;
    this.addFloatingText(
      m.wx,
      m.wy,
      m.isBoss ? 110 : 76,
      isCrit ? `${dmg}!` : `${dmg}`,
      isCrit ? '#ffb838' : '#fff5e0',
      isCrit ? 24 : 17,
      isCrit
    );
    this.impactFlashes.push({
      wx: m.wx,
      wy: m.wy,
      z: m.isBoss ? 56 : 36,
      color: isCrit ? '#ff9d24' : pal.slashPrimary,
      size: isCrit ? 34 : 22,
      age: 0,
      maxAge: isCrit ? 0.22 : 0.16,
    });
    this.spawnParticles(m.wx, m.wy, 30, isCrit ? 11 : 6, isCrit ? pal.slashSpark : pal.slashPrimary, 'glow_spark', isCrit ? 1.35 : 0.95);
    this.spawnParticles(m.wx, m.wy, 24, isCrit ? 6 : 3, pal.slashPrimary, 'flame', isCrit ? 1.0 : 0.72);
    sound.playHit(isCrit);

    if (m.hp <= 0 && !m.dead) {
      this.killMonster(m);
    }
  }

  private triggerBossCutIn(m: Monster): void {
    m.introShown = true;
    m.provokedTimer = Math.max(m.provokedTimer ?? 0, 6.0);
    if (!m.cutinUrl) return;
    this.cutIn = {
      kind: 'boss',
      themeKey: m.kind,
      imageUrl: m.cutinUrl,
      subtitle: `STAGE ${this.stage} BOSS // ${m.enName ?? ''}`,
      skillName: `${m.title ? `${m.title} · ` : ''}${m.name}`,
      active: true,
      key: this.cutInSeq++,
    };
    this.cutInTimer = 1.65;
    this.screenShake = Math.max(this.screenShake, 7.5);
    this.pushToast(`⚠ 보스 조우: ${m.title ? `${m.title} ` : ''}${m.name}!`, THEME_META[m.bossElement ?? 'abyss'].accentHex);
    sound.playAoeCast();
    this.emitHud();
  }

  private spawnStagePortal(): void {
    if (this.portal || this.stage >= MAX_STAGES) return;
    let px = this.playerWx;
    let py = this.playerWy;
    let found = false;
    for (let attempt = 0; attempt < 24 && !found; attempt++) {
      const ang = (attempt / 12) * Math.PI * 2 + 0.35;
      const dist = attempt < 12 ? 2.8 : 1.9;
      const wx = this.playerWx + Math.cos(ang) * dist;
      const wy = this.playerWy + Math.sin(ang) * dist;
      if (canStandAt(this.map, wx, wy, 0.55)) {
        px = wx;
        py = wy;
        found = true;
      }
    }
    this.portal = {
      wx: px,
      wy: py,
      targetStage: this.stage + 1,
      age: 0,
      label: `${this.stage + 1}층 이동 포탈`,
    };
    this.spawnParticles(px, py, 24, 24, '#38d2f5', 'glow_spark', 1.35);
    this.spawnParticles(px, py, 20, 14, '#f5d442', 'ember', 1.1);
    sound.playLevelUp();
    this.pushToast(
      `★ ${this.stage}층 토벌 완료! ${this.stage + 1}층으로 향하는 차원 포탈이 열렸습니다!`,
      '#38d2f5'
    );
  }

  private killMonster(m: Monster): void {
    m.dead = true;
    m.deathTimer = 0;
    this.kills++;
    sound.playMonsterDeath(m.isBoss);
    this.spawnParticles(m.wx, m.wy, 26, m.isBoss ? 36 : 16, m.kind.startsWith('skeleton') ? '#e3dac9' : '#c92a2a', 'bone', m.isBoss ? 1.55 : 1.0, '#120c0a');
    this.spawnParticles(m.wx, m.wy, 16, m.isBoss ? 24 : 10, '#ff7b00', 'flame', m.isBoss ? 1.6 : 1.0);
    this.particles.push({
      wx: m.wx,
      wy: m.wy,
      z: 6,
      vx: 0,
      vy: 0,
      vz: 0,
      size: m.isBoss ? 58 : 28,
      color: m.isBoss ? THEME_META[m.bossElement ?? 'abyss'].accentHex : '#ff6414',
      age: 0,
      maxAge: 0.42,
      gravity: 0,
      kind: 'shockring',
    });

    this.gainXp(m.xpValue);

    const dropped = rollMonsterDrops(m, this.level);
    let bestRarity: 'normal' | 'magic' | 'rare' | 'unique' | null = null;
    for (const d of dropped) {
      this.drops.push(d);
      if (d.kind === 'item' && d.item) {
        const order = { normal: 1, magic: 2, rare: 3, unique: 4 };
        if (!bestRarity || order[d.item.rarity] > order[bestRarity]) {
          bestRarity = d.item.rarity;
        }
        if (d.item.rarity === 'unique') {
          this.pushToast(`★ 유니크 드랍! [${d.item.name}]`, RARITY_COLOR.unique);
        }
      }
    }
    if (bestRarity) {
      sound.playDrop(bestRarity);
    }

    if (m.isBoss) {
      this.bossHazards = [];
      this.screenShake = 14;
      this.pushToast(`★ ${m.name} 토벌 성공!`, '#ff8a24');
    }

    if (this.attackTargetId === m.id) this.attackTargetId = null;

    // Check stage clear (all enemies dead)
    const remaining = this.monsters.some((mon) => !mon.dead);
    if (!remaining && !this.stageCleared) {
      this.stageCleared = true;
      if (this.stage >= MAX_STAGES) {
        this.bossDefeated = true;
        this.gameCleared = true;
        this.pushToast('★ 최종 22층 클리어! 타락한 심문관 벨리알을 완전히 토벌했습니다!', '#f5d442');
      } else {
        this.spawnStagePortal();
      }
      this.emitHud();
    }
  }

  private gainXp(amount: number): void {
    this.xp += amount;
    while (this.xp >= this.xpToNext) {
      this.xp -= this.xpToNext;
      this.level++;
      this.xpToNext = Math.round(this.xpToNext * 1.42);
      this.recomputeStats(true);
      sound.playLevelUp();
      this.spawnParticles(this.playerWx, this.playerWy, 30, 26, '#f5d442', 'spark', 1.4, '#120c08');
      this.addFloatingText(this.playerWx, this.playerWy, 88, `LEVEL UP! LV.${this.level}`, '#f5d442', 20, true);
      this.pushToast(`레벨 업! LV.${this.level} 달성 (체력·마나 완전 회복)`, '#f5d442');
    }
  }

  private openShrine(sh: DungeonShrine): void {
    if (sh.used) return;
    sh.used = true;
    const loot = rollShrineDrops(sh.wx, sh.wy, this.level);
    this.drops.push(...loot);
    sound.playDrop('rare');
    this.spawnParticles(sh.wx, sh.wy, 22, 18, '#f5d442', 'spark', 1.15);
    this.pushToast(`${sh.label}에서 고귀한 전리품이 쏟아졌습니다!`, '#f5d442');
    this.shrineTargetId = null;
    this.moveTarget = null;
  }

  private shouldAutoSalvage(item: EquipItem, curPower: number): boolean {
    if (!this.autoSalvageEnabled) return false;
    if (item.rarity === 'unique') return false;
    return this.salvageRarities[item.rarity] && item.powerScore <= curPower;
  }

  private pickupDrop(drop: GroundDrop): void {
    const idx = this.drops.findIndex((d) => d.id === drop.id);
    if (idx === -1) return;

    if (drop.kind === 'gold') {
      const amt = drop.goldAmount ?? 0;
      this.gold += amt;
      this.drops.splice(idx, 1);
      sound.playGold();
      this.addFloatingText(this.playerWx, this.playerWy, 66, `+${amt} G`, '#f5d442', 15);
    } else if (drop.kind === 'item' && drop.item) {
      const item = drop.item;
      const cur = this.equipped[item.slot];
      const curPower = cur?.powerScore ?? 0;

      // 1) Auto-equip stronger gear immediately
      if (this.autoEquipEnabled && item.powerScore > curPower) {
        this.drops.splice(idx, 1);
        this.equipped[item.slot] = { ...item, isNew: false };
        if (cur) {
          if (this.autoSalvageEnabled && cur.rarity !== 'unique' && this.salvageRarities[cur.rarity]) {
            this.gold += cur.sellValue;
          } else if (this.inventory.length < MAX_INVENTORY) {
            this.inventory.push({ ...cur, isNew: false });
          } else {
            this.gold += cur.sellValue;
          }
        }
        this.recomputeStats(false);
        sound.playEquip();
        const delta = item.powerScore - curPower;
        this.addFloatingText(this.playerWx, this.playerWy, 78, `▲ 자동 장착! ${item.name}`, '#b6e61e', 14, true);
        this.pushToast(
          `더 강한 장비 자동 장착! [${RARITY_LABEL[item.rarity]}] ${item.name} (+${delta})`,
          '#b6e61e'
        );
      } else if (this.shouldAutoSalvage(item, curPower)) {
        // 2) Auto-salvage weaker items matching selected rarity filter
        this.drops.splice(idx, 1);
        this.gold += item.sellValue;
        sound.playGold();
        this.addFloatingText(this.playerWx, this.playerWy, 68, `자동 분해 +${item.sellValue}G`, '#d8ccb8', 13);
      } else {
        // 3) Store in backpack
        if (this.inventory.length >= MAX_INVENTORY) {
          if (this.bagFullToastCd <= 0) {
            this.bagFullToastCd = 3.5;
            this.pushToast('가방이 가득 찼습니다! [I]에서 일괄 분해를 실행하세요.', '#ff5959');
          }
          this.pickupTargetId = null;
          return;
        }
        this.inventory.push(item);
        if (!this.inventoryOpen) this.unseenLootCount++;
        this.drops.splice(idx, 1);
        sound.playEquip();
        this.addFloatingText(this.playerWx, this.playerWy, 72, item.name, RARITY_COLOR[item.rarity], 14);
        this.pushToast(
          `획득: [${RARITY_LABEL[item.rarity]}] ${item.name}`,
          RARITY_COLOR[item.rarity]
        );
      }
    }
    this.pickupTargetId = null;
    this.emitHud();
  }

  // === UPDATE LOOP ===
  private update(dt: number): void {
    this.simTime += dt;

    // Timers (always tick even during hit-stop)
    this.basicAtkCd = Math.max(0, this.basicAtkCd - dt);
    this.skill1Cd = Math.max(0, this.skill1Cd - dt);
    this.skill2Cd = Math.max(0, this.skill2Cd - dt);
    this.dashCd = Math.max(0, this.dashCd - dt);
    this.hpPotionCd = Math.max(0, this.hpPotionCd - dt);
    this.mpPotionCd = Math.max(0, this.mpPotionCd - dt);
    this.bagFullToastCd = Math.max(0, this.bagFullToastCd - dt);
    this.playerSlowTimer = Math.max(0, this.playerSlowTimer - dt);
    this.playerRootTimer = Math.max(0, this.playerRootTimer - dt);
    this.hitStopCooldown = Math.max(0, this.hitStopCooldown - dt);
    this.lowManaFlash = Math.max(0, this.lowManaFlash - dt);
    this.screenShake = Math.max(0, this.screenShake - dt * 30);

    // Hit-stop freeze (~0.04-0.05s)
    if (this.hitStopTimer > 0) {
      this.hitStopTimer = Math.max(0, this.hitStopTimer - dt);
      for (const fl of this.impactFlashes) fl.age += dt;
      this.impactFlashes = this.impactFlashes.filter((fl) => fl.age < fl.maxAge);
      return;
    }

    this.hitFlash = Math.max(0, this.hitFlash - dt);
    if (this.attackSwing > 0) {
      this.attackSwing = Math.max(0, this.attackSwing - dt / Math.max(0.18, this.attackAnimDuration));
    }
    if (this.cutInTimer > 0) {
      this.cutInTimer -= dt;
      if (this.cutInTimer <= 0) {
        this.cutIn = null;
        this.emitHud();
      }
    }

    // Passive MP & gentle HP regeneration + poison DoT tick
    if (!this.playerDead) {
      this.mp = Math.min(this.stats.maxMp, this.mp + 5.2 * dt);
      this.hp = Math.min(this.stats.maxHp, this.hp + 1.8 * dt);
      if (this.playerPoisonTimer > 0) {
        this.playerPoisonTimer -= dt;
        this.playerPoisonTick -= dt;
        if (this.playerPoisonTick <= 0) {
          this.playerPoisonTick = 0.65;
          const pDmg = Math.max(5, Math.round(this.stats.maxHp * 0.032));
          this.hp = Math.max(1, this.hp - pDmg);
          this.addFloatingText(this.playerWx, this.playerWy, 76, `-${pDmg} 독`, '#7ce858', 13);
        }
      }
    }

    // Hold left click / touch updates ground move cursor smoothly (unless joystick is steering)
    const joyActive = Math.hypot(this.joyX, this.joyY) > 0.08;
    if (
      this.isMouseDownLeft &&
      !joyActive &&
      !this.playerDead &&
      !this.attackTargetId &&
      !this.pickupTargetId &&
      !this.shrineTargetId
    ) {
      const world = screenToWorld(this.mouseSx, this.mouseSy, this.camWx, this.camWy, this.virtualW, this.virtualH);
      this.moveTarget = { wx: clamp(world.wx, 1, this.map.width - 1), wy: clamp(world.wy, 1, this.map.height - 1) };
    }

    this.updatePlayerMovement(dt);
    this.updateMonsters(dt);
    this.updateBossHazards(dt);
    this.updateAoes(dt);
    this.updateProjectiles(dt);
    this.updateDrops(dt);
    this.updateVfx(dt);

    // Stage portal tick & walk-in auto-enter
    if (this.portal) {
      this.portal.age += dt;
      if (
        !this.playerDead &&
        this.portal.age >= 0.85 &&
        dist2D(this.playerWx, this.playerWy, this.portal.wx, this.portal.wy) <= 1.15
      ) {
        const nextStage = this.portal.targetStage;
        this.loadStage(nextStage);
        return;
      }
    }

    // Smooth camera follow
    this.camWx += (this.playerWx - this.camWx) * Math.min(1, dt * 8.5);
    this.camWy += (this.playerWy - this.camWy) * Math.min(1, dt * 8.5);

    this.revealFog(this.playerWx, this.playerWy, 8.5);

    // Biome-matched ambient elemental particles across camera viewport
    if (Math.random() < dt * 20) {
      const th = this.map.theme;
      if (th === 'wood') {
        this.particles.push({
          wx: this.camWx + (Math.random() - 0.5) * 14,
          wy: this.camWy + (Math.random() - 0.5) * 14,
          z: 16 + Math.random() * 68,
          vx: (Math.random() - 0.5) * 0.55,
          vy: (Math.random() - 0.5) * 0.55,
          vz: (Math.random() - 0.5) * 14,
          size: 3.0 + Math.random() * 2.2,
          color: Math.random() > 0.35 ? '#b6e61e' : '#58e868',
          age: 0,
          maxAge: 1.8 + Math.random() * 1.4,
          gravity: 0,
          kind: 'firefly',
        });
      } else if (th === 'water') {
        this.particles.push({
          wx: this.camWx + (Math.random() - 0.5) * 14,
          wy: this.camWy + (Math.random() - 0.5) * 14,
          z: 6 + Math.random() * 24,
          vx: (Math.random() - 0.5) * 0.3,
          vy: (Math.random() - 0.5) * 0.3,
          vz: 30 + Math.random() * 26,
          size: 3.0 + Math.random() * 3.5,
          color: Math.random() > 0.4 ? '#6ee6ff' : '#a8f2ff',
          age: 0,
          maxAge: 1.5 + Math.random() * 1.0,
          gravity: -12,
          kind: 'bubble',
        });
      } else if (th === 'earth') {
        this.particles.push({
          wx: this.camWx + (Math.random() - 0.5) * 15,
          wy: this.camWy + (Math.random() - 0.5) * 15,
          z: 10 + Math.random() * 60,
          vx: 0.75 + Math.random() * 0.65,
          vy: -0.25 + (Math.random() - 0.5) * 0.4,
          vz: 6 + Math.random() * 10,
          size: 1.8 + Math.random() * 2.0,
          color: Math.random() > 0.3 ? '#e3c072' : '#ffe066',
          age: 0,
          maxAge: 1.6 + Math.random() * 1.0,
          gravity: 0,
          kind: 'sand',
        });
      } else {
        const t = this.map.torches[Math.floor(Math.random() * this.map.torches.length)];
        if (t && dist2D(t.wx, t.wy, this.camWx, this.camWy) < 13) {
          this.particles.push({
            wx: t.wx + (Math.random() - 0.5) * 0.45,
            wy: t.wy + (Math.random() - 0.5) * 0.45,
            z: 36,
            vx: (Math.random() - 0.5) * 0.55,
            vy: (Math.random() - 0.5) * 0.55,
            vz: 48 + Math.random() * 34,
            size: 2.5 + Math.random() * 2.1,
            color: th === 'fire' ? (Math.random() > 0.3 ? '#ff5a00' : '#ffd24c') : (Math.random() > 0.35 ? '#ff9824' : '#ffe066'),
            age: 0,
            maxAge: 0.9 + Math.random() * 0.7,
            gravity: -18,
            kind: 'ember',
          });
        }
      }
    }

    this.hudEmitAccum += dt;
    if (this.hudEmitAccum >= 0.08) {
      this.hudEmitAccum = 0;
      this.emitHud();
    }
  }

  private spawnFootDust(wx: number, wy: number, count = 2): void {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        wx: wx + (Math.random() - 0.5) * 0.24,
        wy: wy + (Math.random() - 0.5) * 0.24,
        z: 3 + Math.random() * 4,
        vx: (Math.random() - 0.5) * 0.9,
        vy: (Math.random() - 0.5) * 0.9,
        vz: 16 + Math.random() * 20,
        size: 6 + Math.random() * 5,
        color: '#a38d72',
        age: 0,
        maxAge: 0.34 + Math.random() * 0.18,
        gravity: 35,
        kind: 'dust',
      });
    }
  }

  private updatePlayerMovement(dt: number): void {
    const stepWalk = (speed: number) => {
      this.isMoving = true;
      if (!this.wasPlayerMoving) {
        this.playerWalkTime = 1.0;
      } else {
        this.playerWalkTime += dt * (speed / 4.8) * 8.2;
      }
      this.wasPlayerMoving = true;
    };
    const stopWalk = () => {
      this.isMoving = false;
      this.playerWalkTime = 0;
      this.wasPlayerMoving = false;
    };

    if (this.playerDead) {
      stopWalk();
      return;
    }

    // Apply decaying knockback recoil on player
    if (Math.abs(this.playerKnockVx) > 0.05 || Math.abs(this.playerKnockVy) > 0.05) {
      const kb = moveWithSlide(this.map, this.playerWx, this.playerWy, this.playerKnockVx * dt, this.playerKnockVy * dt, 0.3);
      this.playerWx = kb.wx;
      this.playerWy = kb.wy;
      const damp = Math.exp(-14 * dt);
      this.playerKnockVx *= damp;
      this.playerKnockVy *= damp;
    }

    // Scarlet Skill 1 piercing lance charge dash
    if (this.pierceDashTimer > 0) {
      this.pierceDashTimer -= dt;
      this.afterimageTimer -= dt;
      const res = moveWithSlide(this.map, this.playerWx, this.playerWy, this.pierceDashVx * dt, this.pierceDashVy * dt, 0.3);
      this.playerWx = res.wx;
      this.playerWy = res.wy;
      stepWalk(17.5);
      this.moveAnimTime += dt * 1.8;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.032;
        this.spawnAfterimage('#e02828', 0.28);
        this.spawnFootDust(this.playerWx, this.playerWy, 2);
      }
      const dashAng = Math.atan2(this.pierceDashVy, this.pierceDashVx);
      let hitNew = false;
      for (const m of this.monsters) {
        if (m.dead || this.pierceDashHitIds.has(m.id)) continue;
        if (dist2D(this.playerWx, this.playerWy, m.wx, m.wy) <= 1.35 + m.radius) {
          this.pierceDashHitIds.add(m.id);
          const isCrit = Math.random() < this.stats.critRate + 0.14;
          const dmg = Math.max(14, Math.round((this.stats.atk * 1.55 - m.def * 0.3) * (isCrit ? 1.8 : 1)));
          this.damageMonster(m, dmg, isCrit, dashAng);
          this.applyBleed(m, 3.5, 0.42);
          hitNew = true;
        }
      }
      if (hitNew) {
        this.triggerHitStop(0.038, 7.6, dashAng);
      }
      return;
    }

    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.afterimageTimer -= dt;
      const res = moveWithSlide(this.map, this.playerWx, this.playerWy, this.dashVx * dt, this.dashVy * dt, 0.3);
      this.playerWx = res.wx;
      this.playerWy = res.wy;
      stepWalk(14.5);
      this.moveAnimTime += dt * 1.65;
      if (this.afterimageTimer <= 0) {
        this.afterimageTimer = 0.036;
        const pal = CHARACTERS[this.characterId].palette;
        this.spawnAfterimage(pal.slashPrimary, 0.28);
        this.spawnFootDust(this.playerWx, this.playerWy, 1);
      }
      return;
    }

    const tickDust = () => {
      this.stepDustTimer -= dt;
      if (this.stepDustTimer <= 0) {
        this.stepDustTimer = 0.18;
        this.spawnFootDust(this.playerWx, this.playerWy, 2);
      }
    };

    // Handle active pickup target
    if (this.pickupTargetId) {
      const drop = this.drops.find((d) => d.id === this.pickupTargetId);
      if (!drop) {
        this.pickupTargetId = null;
      } else if (dist2D(this.playerWx, this.playerWy, drop.wx, drop.wy) <= 1.75) {
        this.pickupDrop(drop);
        this.moveTarget = null;
        stopWalk();
        return;
      } else {
        this.moveTarget = { wx: drop.wx, wy: drop.wy };
      }
    }

    // Handle shrine target
    if (this.shrineTargetId) {
      const sh = this.map.shrines.find((s) => s.id === this.shrineTargetId);
      if (!sh || sh.used) {
        this.shrineTargetId = null;
      } else if (dist2D(this.playerWx, this.playerWy, sh.wx, sh.wy) <= 1.9) {
        this.openShrine(sh);
        stopWalk();
        return;
      } else {
        this.moveTarget = { wx: sh.wx, wy: sh.wy };
      }
    }

    // Handle monster chase & auto basic-attack using character engageRange
    if (this.attackTargetId) {
      const mon = this.monsters.find((m) => m.id === this.attackTargetId && !m.dead);
      if (!mon) {
        this.attackTargetId = null;
      } else {
        const engage = CHARACTERS[this.characterId].basicAttack.engageRange;
        const d = dist2D(this.playerWx, this.playerWy, mon.wx, mon.wy);
        if (d <= engage + mon.radius) {
          stopWalk();
          this.moveTarget = null;
          this.castBasicAttack(mon.wx, mon.wy);
          return;
        }
        this.moveTarget = { wx: mon.wx, wy: mon.wy };
      }
    }

    const moveMult = this.playerRootTimer > 0 ? 0 : this.playerSlowTimer > 0 ? 0.6 : 1.0;

    // Virtual joystick movement (maps screen x,y to exact 2:1 isometric world direction)
    const joyMag = Math.hypot(this.joyX, this.joyY);
    if (joyMag > 0.08) {
      const rawWx = this.joyX + this.joyY;
      const rawWy = this.joyY - this.joyX;
      const len = Math.hypot(rawWx, rawWy) || 1;
      const moveSpd = this.stats.moveSpeed * Math.min(1, joyMag) * moveMult;
      const speed = moveSpd * dt;
      this.playerFacing = Math.atan2(rawWy, rawWx);
      if (speed > 0) {
        const res = moveWithSlide(this.map, this.playerWx, this.playerWy, (rawWx / len) * speed, (rawWy / len) * speed, 0.3);
        this.playerWx = res.wx;
        this.playerWy = res.wy;
        stepWalk(moveSpd);
        this.moveAnimTime += dt * Math.max(0.75, Math.min(1.15, joyMag));
        tickDust();
      } else {
        stopWalk();
      }
      return;
    }

    if (this.moveTarget) {
      const dx = this.moveTarget.wx - this.playerWx;
      const dy = this.moveTarget.wy - this.playerWy;
      const d = Math.hypot(dx, dy);
      if (d <= 0.14) {
        this.moveTarget = null;
        stopWalk();
      } else {
        const moveSpd = this.stats.moveSpeed * moveMult;
        const step = Math.min(d, moveSpd * dt);
        this.playerFacing = Math.atan2(dy, dx);
        if (step > 0) {
          const res = moveWithSlide(this.map, this.playerWx, this.playerWy, (dx / d) * step, (dy / d) * step, 0.3);
          this.playerWx = res.wx;
          this.playerWy = res.wy;
          stepWalk(moveSpd);
          this.moveAnimTime += dt;
          tickDust();
        } else {
          stopWalk();
        }
      }
    } else {
      stopWalk();
      this.moveAnimTime += dt * 0.65;
    }
  }

  private updateMonsters(dt: number): void {
    for (const m of this.monsters) {
      if (m.dead) {
        m.deathTimer += dt;
        continue;
      }

      m.animTime += dt;
      m.hitFlash = Math.max(0, m.hitFlash - dt);
      m.attackTimer = Math.max(0, m.attackTimer - dt);
      m.provokedTimer = Math.max(0, (m.provokedTimer ?? 0) - dt);
      if (m.isBoss) {
        m.skillCd1 = Math.max(0, (m.skillCd1 ?? 0) - dt);
        m.skillCd2 = Math.max(0, (m.skillCd2 ?? 0) - dt);
        m.skillCd3 = Math.max(0, (m.skillCd3 ?? 0) - dt);
        m.dashHitCd = Math.max(0, (m.dashHitCd ?? 0) - dt);
      }
      m.isMoving = false;

      // Integrate smooth decaying knockback velocity
      if (Math.abs(m.knockVx) > 0.05 || Math.abs(m.knockVy) > 0.05) {
        const kb = moveWithSlide(this.map, m.wx, m.wy, m.knockVx * dt, m.knockVy * dt, m.radius);
        m.wx = kb.wx;
        m.wy = kb.wy;
        const damp = Math.exp(-13 * dt);
        m.knockVx *= damp;
        m.knockVy *= damp;
      }

      // Burn DoT from Aoi/Edel AoE
      if (m.burnTimer > 0) {
        m.burnTimer -= dt;
        m.burnTickTimer -= dt;
        if (m.burnTickTimer <= 0) {
          m.burnTickTimer = 0.65;
          const bDmg = Math.max(4, Math.round(m.burnDps * 0.65));
          m.hp -= bDmg;
          this.addFloatingText(m.wx, m.wy, 54, `${bDmg}`, '#ff7b00', 12);
          if (m.hp <= 0) {
            this.killMonster(m);
            continue;
          }
        }
      }

      // Bleed DoT from Scarlet's piercing dash & spear tempest
      if (m.bleedTimer > 0) {
        m.bleedTimer -= dt;
        m.bleedTickTimer -= dt;
        if (m.bleedTickTimer <= 0) {
          m.bleedTickTimer = 0.55;
          const blDmg = Math.max(5, Math.round(m.bleedDps * 0.55));
          m.hp -= blDmg;
          this.addFloatingText(m.wx, m.wy, 62, `${blDmg}`, '#ff4d4f', 12);
          this.spawnParticles(m.wx, m.wy, 28, 3, '#c91f24', 'blood', 0.6);
          if (m.hp <= 0) {
            this.killMonster(m);
            continue;
          }
        }
      }

      if (m.slowTimer > 0) {
        m.slowTimer = Math.max(0, m.slowTimer - dt);
      }

      if (this.playerDead) continue;

      const d = dist2D(m.wx, m.wy, this.playerWx, this.playerWy);

      // Boss appearance cut-in on proximity encounter
      if (m.isBoss && !m.introShown && d <= 9.2) {
        this.triggerBossCutIn(m);
      }

      // Active boss dash (Terra spin axe charge / Ignis explosive rush)
      if (m.isBoss && (m.dashTimer ?? 0) > 0) {
        m.dashTimer = Math.max(0, (m.dashTimer ?? 0) - dt);
        const res = moveWithSlide(this.map, m.wx, m.wy, (m.dashVx ?? 0) * dt, (m.dashVy ?? 0) * dt, m.radius);
        m.wx = res.wx;
        m.wy = res.wy;
        m.isMoving = true;
        m.walkTime = (m.walkTime ?? 0) + dt * 11;
        if (m.kind === 'boss_fire') {
          this.spawnParticles(m.wx, m.wy, 16, 2, '#ff6a14', 'flame', 0.75);
        } else {
          this.spawnParticles(m.wx, m.wy, 16, 2, '#f5b822', 'glow_spark', 0.85);
        }
        if (d <= m.radius + 0.95 && (m.dashHitCd ?? 0) <= 0) {
          m.dashHitCd = 0.5;
          this.damagePlayer(Math.round(m.atk * 1.1), m.wx, m.wy);
        }
        // Detonate hellfire nova at the end of Ignis's explosive dash
        if (m.kind === 'boss_fire' && (m.dashTimer ?? 0) <= 0) {
          this.bossHazards.push({
            id: `hz_${this.fxSeq++}`,
            kind: 'hellfire_nova',
            wx: m.wx,
            wy: m.wy,
            radius: 2.35,
            age: 0,
            telegraphDuration: 0.15,
            activeDuration: 0.55,
            tickTimer: 0,
            damage: Math.round(m.atk * 1.15),
          });
          this.spawnGroundCrack(m.wx, m.wy, 1.9, '#ff5a14', '#ffe066', 2.4);
          this.screenShake = Math.max(this.screenShake, 8.5);
          sound.playAoeBlast();
        }
        continue;
      }

      const isEngaged = d <= m.aggroRange || (m.provokedTimer ?? 0) > 0;
      if (!isEngaged) continue;

      const ang = Math.atan2(this.playerWy - m.wy, this.playerWx - m.wx);
      m.facing = ang;

      // Elemental Boss & Belial special skill patterns
      if (m.isBoss && m.windupTimer <= 0) {
        if (m.kind === 'boss_wood') {
          if ((m.skillCd1 ?? 0) <= 0) {
            m.skillCd1 = 5.2;
            // 덩굴 속박 장판 (2 vine snares around player)
            for (let i = 0; i < 2; i++) {
              const ox = i === 0 ? 0 : (Math.random() - 0.5) * 3.0;
              const oy = i === 0 ? 0 : (Math.random() - 0.5) * 3.0;
              this.bossHazards.push({
                id: `hz_${this.fxSeq++}`,
                kind: 'vine_snare',
                wx: this.playerWx + ox,
                wy: this.playerWy + oy,
                radius: 1.85,
                age: 0,
                telegraphDuration: 0.8,
                activeDuration: 2.6,
                tickTimer: 0,
                damage: Math.round(m.atk * 0.45),
              });
            }
            sound.playAoeCast();
            continue;
          }
          if ((m.skillCd2 ?? 0) <= 0) {
            m.skillCd2 = 4.0;
            // 독 포자 탄막 (7-way spore fan)
            for (let i = -3; i <= 3; i++) {
              const a = ang + i * 0.19;
              const sp = 5.2;
              this.projectiles.push({
                id: `pr_${this.fxSeq++}`,
                fromPlayer: false,
                kind: 'spore',
                wx: m.wx,
                wy: m.wy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                radius: 0.34,
                damage: Math.round(m.atk * 0.72),
                color: '#38c848',
                coreColor: '#b6e61e',
                life: 0,
                maxLife: 2.4,
                applyPoison: 3.0,
              });
            }
            sound.playAoeBlast();
            continue;
          }
        } else if (m.kind === 'boss_water') {
          if ((m.skillCd1 ?? 0) <= 0) {
            m.skillCd1 = 3.8;
            // 관통 얼음 화살 연사 (5-way piercing ice arrow volley)
            for (let i = -2; i <= 2; i++) {
              const a = ang + i * 0.17;
              const sp = 8.4;
              this.projectiles.push({
                id: `pr_${this.fxSeq++}`,
                fromPlayer: false,
                kind: 'pierce_arrow',
                wx: m.wx,
                wy: m.wy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                radius: 0.34,
                damage: Math.round(m.atk * 0.8),
                color: '#1e9ce0',
                coreColor: '#a8f2ff',
                life: 0,
                maxLife: 2.2,
                applySlow: 2.0,
              });
            }
            sound.playBowShot(true);
            continue;
          }
          if ((m.skillCd2 ?? 0) <= 0) {
            m.skillCd2 = 5.4;
            // 소용돌이/해파리 수류 장판
            for (let i = 0; i < 2; i++) {
              const ox = i === 0 ? 0.5 : (Math.random() - 0.5) * 3.8;
              const oy = i === 0 ? -0.5 : (Math.random() - 0.5) * 3.8;
              this.bossHazards.push({
                id: `hz_${this.fxSeq++}`,
                kind: 'water_vortex',
                wx: this.playerWx + ox,
                wy: this.playerWy + oy,
                radius: 2.25,
                age: 0,
                telegraphDuration: 0.75,
                activeDuration: 3.4,
                tickTimer: 0,
                damage: Math.round(m.atk * 0.42),
              });
            }
            sound.playAoeCast();
            continue;
          }
        } else if (m.kind === 'boss_earth') {
          if ((m.skillCd1 ?? 0) <= 0) {
            m.skillCd1 = 4.6;
            // 대지 균열 충격파 (3 directional ground fissure shockwaves)
            for (const delta of [-0.32, 0, 0.32]) {
              const a = ang + delta;
              this.spawnGroundCrack(
                m.wx + Math.cos(a) * 2.1,
                m.wy + Math.sin(a) * 2.1,
                1.35,
                '#f5b822',
                '#fff2a8',
                2.2
              );
              const sp = 7.2;
              this.projectiles.push({
                id: `pr_${this.fxSeq++}`,
                fromPlayer: false,
                kind: 'blade_wave',
                wx: m.wx,
                wy: m.wy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                radius: 0.42,
                damage: Math.round(m.atk * 0.85),
                color: '#f5b822',
                coreColor: '#fff2a8',
                life: 0,
                maxLife: 1.9,
              });
            }
            this.screenShake = Math.max(this.screenShake, 7.0);
            sound.playAoeBlast();
            continue;
          }
          if ((m.skillCd2 ?? 0) <= 0) {
            m.skillCd2 = 5.2;
            // 황금 수정 낙하 (4 crystal meteors)
            for (let i = 0; i < 4; i++) {
              const ox = i === 0 ? 0 : (Math.random() - 0.5) * 5.0;
              const oy = i === 0 ? 0 : (Math.random() - 0.5) * 5.0;
              this.bossHazards.push({
                id: `hz_${this.fxSeq++}`,
                kind: 'crystal_fall',
                wx: this.playerWx + ox,
                wy: this.playerWy + oy,
                radius: 1.65,
                age: 0,
                telegraphDuration: 0.9,
                activeDuration: 0.42,
                tickTimer: 0,
                damage: Math.round(m.atk * 1.05),
              });
            }
            sound.playAoeCast();
            continue;
          }
          if ((m.skillCd3 ?? 0) <= 0 && d >= 1.8) {
            m.skillCd3 = 6.4;
            // 도끼 회전 돌진
            m.dashTimer = 0.75;
            m.dashVx = Math.cos(ang) * 7.8;
            m.dashVy = Math.sin(ang) * 7.8;
            m.dashHitCd = 0;
            sound.playSlash(true);
            continue;
          }
        } else if (m.kind === 'boss_fire') {
          if ((m.skillCd1 ?? 0) <= 0) {
            m.skillCd1 = 5.0;
            // 용암 장판 생성 (3 molten pools)
            for (let i = 0; i < 3; i++) {
              const ox = i === 0 ? 0 : (Math.random() - 0.5) * 4.4;
              const oy = i === 0 ? 0 : (Math.random() - 0.5) * 4.4;
              this.bossHazards.push({
                id: `hz_${this.fxSeq++}`,
                kind: 'lava_pool',
                wx: this.playerWx + ox,
                wy: this.playerWy + oy,
                radius: 1.9,
                age: 0,
                telegraphDuration: 0.75,
                activeDuration: 3.6,
                tickTimer: 0,
                damage: Math.round(m.atk * 0.5),
              });
            }
            sound.playAoeCast();
            continue;
          }
          if ((m.skillCd2 ?? 0) <= 0) {
            m.skillCd2 = 3.8;
            // 화염 검기 연사 (4 flame crescent blade waves)
            for (const delta of [-0.36, -0.12, 0.12, 0.36]) {
              const a = ang + delta;
              const sp = 7.8;
              this.projectiles.push({
                id: `pr_${this.fxSeq++}`,
                fromPlayer: false,
                kind: 'blade_wave',
                wx: m.wx,
                wy: m.wy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                radius: 0.38,
                damage: Math.round(m.atk * 0.8),
                color: '#ff5a14',
                coreColor: '#ffd24c',
                life: 0,
                maxLife: 2.0,
              });
            }
            sound.playSlash(true);
            continue;
          }
          if ((m.skillCd3 ?? 0) <= 0 && d >= 1.8) {
            m.skillCd3 = 6.2;
            // 폭발 돌진
            m.dashTimer = 0.45;
            m.dashVx = Math.cos(ang) * 10.5;
            m.dashVy = Math.sin(ang) * 10.5;
            m.dashHitCd = 0;
            sound.playSlash(true);
            continue;
          }
        } else if (m.kind === 'boss_belial') {
          if ((m.skillCd1 ?? 0) <= 0) {
            m.skillCd1 = 4.6;
            for (let i = 0; i < 3; i++) {
              const ox = i === 0 ? 0 : (Math.random() - 0.5) * 4.5;
              const oy = i === 0 ? 0 : (Math.random() - 0.5) * 4.5;
              this.bossHazards.push({
                id: `hz_${this.fxSeq++}`,
                kind: 'hellfire_nova',
                wx: this.playerWx + ox,
                wy: this.playerWy + oy,
                radius: 2.1,
                age: 0,
                telegraphDuration: 0.8,
                activeDuration: 2.2,
                tickTimer: 0,
                damage: Math.round(m.atk * 0.65),
              });
            }
            sound.playAoeCast();
            continue;
          }
          if ((m.skillCd2 ?? 0) <= 0) {
            m.skillCd2 = 3.9;
            for (let i = -2; i <= 2; i++) {
              const a = ang + i * 0.24;
              const sp = 7.6;
              this.projectiles.push({
                id: `pr_${this.fxSeq++}`,
                fromPlayer: false,
                kind: 'blade_wave',
                wx: m.wx,
                wy: m.wy,
                vx: Math.cos(a) * sp,
                vy: Math.sin(a) * sp,
                radius: 0.42,
                damage: Math.round(m.atk * 0.86),
                color: '#ff6a14',
                coreColor: '#ffe066',
                life: 0,
                maxLife: 2.1,
              });
            }
            sound.playSlash(true);
            continue;
          }
        }
      }

      if (m.windupTimer > 0) {
        m.windupTimer -= dt;
        if (!m.hasStruckThisSwing && m.windupTimer <= 0.12) {
          m.hasStruckThisSwing = true;
          if (m.kind === 'skeleton_mage') {
            const sp = 5.4;
            this.projectiles.push({
              id: `pr_${this.fxSeq++}`,
              fromPlayer: false,
              wx: m.wx,
              wy: m.wy,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              radius: 0.28,
              damage: m.atk,
              color: THEME_META[this.map.theme].torchColor,
              coreColor: '#ffe173',
              life: 0,
              maxLife: 2.1,
            });
          } else if (m.kind === 'boss_water') {
            const sp = 8.4;
            this.projectiles.push({
              id: `pr_${this.fxSeq++}`,
              fromPlayer: false,
              kind: 'pierce_arrow',
              wx: m.wx,
              wy: m.wy,
              vx: Math.cos(ang) * sp,
              vy: Math.sin(ang) * sp,
              radius: 0.3,
              damage: m.atk,
              color: '#38d2f5',
              coreColor: '#e8fcff',
              life: 0,
              maxLife: 2.0,
              applySlow: 1.5,
            });
          } else if (d <= m.attackRange + 0.55) {
            this.damagePlayer(m.atk, m.wx, m.wy);
            if (m.kind === 'boss_wood') {
              this.spawnParticles(this.playerWx, this.playerWy, 24, 10, '#4ce85c', 'glow_spark', 1.1);
            }
          }
        }
        continue;
      }

      if (d <= m.attackRange) {
        if (m.attackTimer <= 0) {
          m.windupTimer = 0.42;
          m.hasStruckThisSwing = false;
          m.attackTimer = m.attackCooldown;
        }
      } else {
        const slowMult = m.slowTimer > 0 ? 0.55 : 1.0;
        const speed = m.speed * slowMult * dt;
        const res = moveWithSlide(this.map, m.wx, m.wy, Math.cos(ang) * speed, Math.sin(ang) * speed, m.radius);
        m.wx = res.wx;
        m.wy = res.wy;
        m.isMoving = true;
        m.walkTime = (m.walkTime ?? 0) + dt * ((m.speed * slowMult) / 2.05) * 7.2;

        if (dist2D(m.wx, m.wy, this.camWx, this.camWy) < 12) {
          m.stepDustTimer = (m.stepDustTimer ?? 0) - dt;
          if (m.stepDustTimer <= 0) {
            m.stepDustTimer = 0.28 + Math.random() * 0.1;
            this.spawnFootDust(m.wx, m.wy, 1);
          }
        }
      }

      // Soft separation from other alive monsters
      for (const o of this.monsters) {
        if (o === m || o.dead) continue;
        const odx = m.wx - o.wx;
        const ody = m.wy - o.wy;
        const od = Math.hypot(odx, ody);
        const minD = m.radius + o.radius;
        if (od > 0.001 && od < minD) {
          const push = (minD - od) * dt * 3;
          const sep = moveWithSlide(this.map, m.wx, m.wy, (odx / od) * push, (ody / od) * push, m.radius);
          m.wx = sep.wx;
          m.wy = sep.wy;
        }
      }
    }

    this.monsters = this.monsters.filter((m) => !m.dead || m.deathTimer < 0.6);
  }

  private updateBossHazards(dt: number): void {
    for (const hz of this.bossHazards) {
      hz.age += dt;
      if (hz.age < hz.telegraphDuration) continue;
      if (this.playerDead) continue;

      const d = dist2D(this.playerWx, this.playerWy, hz.wx, hz.wy);

      if (hz.kind === 'crystal_fall') {
        if (!hz.hasBurst) {
          hz.hasBurst = true;
          this.spawnGroundCrack(hz.wx, hz.wy, hz.radius * 0.78, '#f5b822', '#fff2a8', 1.8);
          this.spawnParticles(hz.wx, hz.wy, 22, 16, '#ffd04d', 'glow_spark', 1.3);
          this.screenShake = Math.max(this.screenShake, 7.5);
          sound.playAoeBlast();
          if (d <= hz.radius + 0.25) {
            this.damagePlayer(hz.damage, hz.wx, hz.wy);
          }
        }
        continue;
      }

      // Gentle pull toward center for water vortex jellyfish whirlpool
      if (hz.kind === 'water_vortex' && d <= hz.radius + 0.8 && d > 0.2) {
        const pullAng = Math.atan2(hz.wy - this.playerWy, hz.wx - this.playerWx);
        const pull = moveWithSlide(
          this.map,
          this.playerWx,
          this.playerWy,
          Math.cos(pullAng) * 1.65 * dt,
          Math.sin(pullAng) * 1.65 * dt,
          0.3
        );
        this.playerWx = pull.wx;
        this.playerWy = pull.wy;
      }

      hz.tickTimer -= dt;
      if (hz.tickTimer <= 0 && d <= hz.radius + 0.15) {
        hz.tickTimer = 0.72;
        this.damagePlayer(hz.damage, hz.wx, hz.wy);
        if (hz.kind === 'vine_snare') {
          this.playerRootTimer = Math.max(this.playerRootTimer, 0.85);
          this.playerSlowTimer = Math.max(this.playerSlowTimer, 1.8);
          this.addFloatingText(this.playerWx, this.playerWy, 94, '속박!', '#66f06e', 13);
        } else if (hz.kind === 'water_vortex') {
          this.playerSlowTimer = Math.max(this.playerSlowTimer, 1.4);
        }
      }
    }
    this.bossHazards = this.bossHazards.filter((hz) => hz.age < hz.telegraphDuration + hz.activeDuration);
  }

  private damagePlayer(rawAtk: number, fromWx?: number, fromWy?: number): void {
    if (this.playerDead || this.dashTimer > 0 || this.pierceDashTimer > 0) return;
    const dmg = Math.max(4, Math.round(rawAtk - this.stats.def * 0.55 + (Math.random() - 0.5) * 4));
    this.hp = Math.max(0, this.hp - dmg);
    this.hitFlash = 0.18;
    this.screenShake = Math.max(this.screenShake, 6.2);
    if (fromWx !== undefined && fromWy !== undefined) {
      const ang = Math.atan2(this.playerWy - fromWy, this.playerWx - fromWx);
      this.playerKnockVx += Math.cos(ang) * 4.4;
      this.playerKnockVy += Math.sin(ang) * 4.4;
    }
    this.impactFlashes.push({
      wx: this.playerWx,
      wy: this.playerWy,
      z: 36,
      color: '#ff4d4f',
      size: 20,
      age: 0,
      maxAge: 0.16,
    });
    this.addFloatingText(this.playerWx, this.playerWy, 78, `-${dmg}`, '#ff4d4f', 16);
    sound.playHit(false);

    if (this.hp <= 0) {
      this.playerDead = true;
      this.moveTarget = null;
      this.attackTargetId = null;
      this.pushToast('전투에서 쓰러졌습니다. 다시 부활할 수 있습니다.', '#ff4d4f');
      this.emitHud();
    }
  }

  private updateAoes(dt: number): void {
    for (const aoe of this.aoes) {
      aoe.age += dt;
      if (aoe.hitsTriggered < aoe.maxHits && aoe.age >= aoe.nextHitAt) {
        aoe.hitsTriggered++;
        aoe.nextHitAt += aoe.characterId === 'sylvia' ? 0.34 : 0.36;
        if (aoe.characterId === 'sylvia') {
          sound.playThunderStrike();
        } else {
          sound.playAoeBlast();
        }
        const pal = CHARACTERS[aoe.characterId].palette;

        // Cracked molten/arcane/lightning ground fissure decal on every AoE eruption
        this.spawnGroundCrack(
          aoe.wx,
          aoe.wy,
          aoe.radius * 0.78,
          pal.slashPrimary,
          aoe.characterId === 'aoi' ? '#ffe082' : aoe.characterId === 'scarlet' ? '#ffd280' : '#d8fbff',
          2.6
        );
        if (aoe.characterId === 'sylvia') {
          this.spawnParticles(aoe.wx, aoe.wy, 28, 12, '#26c2f0', 'lightning', 1.4);
          this.spawnParticles(aoe.wx, aoe.wy, 22, 18, '#a8f2ff', 'glow_spark', 1.55);
        } else {
          this.spawnParticles(aoe.wx, aoe.wy, 18, 16, pal.slashPrimary, 'flame', 1.45);
          this.spawnParticles(aoe.wx, aoe.wy, 22, 18, pal.slashSpark, 'glow_spark', 1.5);
        }
        this.particles.push({
          wx: aoe.wx,
          wy: aoe.wy,
          z: 8,
          vx: 0,
          vy: 0,
          vz: 0,
          size: aoe.radius * 26,
          color: pal.slashPrimary,
          age: 0,
          maxAge: 0.38,
          gravity: 0,
          kind: 'shockring',
        });

        let aoeHitAny = false;
        for (const m of this.monsters) {
          if (m.dead) continue;
          if (dist2D(aoe.wx, aoe.wy, m.wx, m.wy) <= aoe.radius + m.radius) {
            const isCrit = Math.random() < this.stats.critRate + 0.1;
            const dmg = Math.max(
              10,
              Math.round((aoe.damagePerHit * (0.9 + Math.random() * 0.25) - m.def * 0.3) * (isCrit ? 1.65 : 1))
            );
            const pushAng = Math.atan2(m.wy - aoe.wy, m.wx - aoe.wx);
            this.damageMonster(m, dmg, isCrit, pushAng);
            aoeHitAny = true;
            if (!m.dead) {
              if (aoe.characterId === 'scarlet') {
                this.applyBleed(m, 4.5, 0.45);
              } else if (aoe.characterId === 'sylvia') {
                m.slowTimer = Math.max(m.slowTimer, 2.5);
              } else {
                m.burnTimer = 3.0;
                m.burnDps = Math.max(8, Math.round(this.stats.atk * 0.38));
              }
            }
          }
        }
        this.triggerHitStop(aoeHitAny ? 0.044 : 0, aoeHitAny ? 10.5 : 6.5);
      }
    }
    this.aoes = this.aoes.filter((a) => a.age < a.duration);
  }

  private updateProjectiles(dt: number): void {
    for (const pr of this.projectiles) {
      pr.life += dt;
      pr.wx += pr.vx * dt;
      pr.wy += pr.vy * dt;
      if (!canStandAt(this.map, pr.wx, pr.wy, 0.12)) {
        pr.life = pr.maxLife;
        this.spawnParticles(pr.wx, pr.wy, 24, 6, pr.color, 'ember', 0.7);
        continue;
      }
      if (pr.fromPlayer) {
        const hitSet = pr.hitMonsterIds ?? (pr.hitMonsterIds = []);
        for (const m of this.monsters) {
          if (m.dead || hitSet.includes(m.id)) continue;
          if (dist2D(pr.wx, pr.wy, m.wx, m.wy) <= pr.radius + m.radius + 0.18) {
            hitSet.push(m.id);
            const ang = Math.atan2(pr.vy, pr.vx);
            const isCrit = Math.random() < this.stats.critRate + (pr.critBonus ?? 0);
            const dmg = Math.max(8, Math.round((pr.damage - m.def * 0.32) * (isCrit ? 1.82 : 1.0)));
            this.damageMonster(m, dmg, isCrit, ang);
            if (pr.mpOnHit) {
              this.mp = Math.min(this.stats.maxMp, this.mp + pr.mpOnHit);
            }
            if (this.stats.lifeOnHit > 0) {
              this.hp = Math.min(this.stats.maxHp, this.hp + this.stats.lifeOnHit);
            }
            if (pr.pierceLeft && pr.pierceLeft > 0) {
              pr.pierceLeft--;
              this.spawnParticles(m.wx, m.wy, 30, 5, pr.coreColor, 'glow_spark', 0.9);
            } else {
              pr.life = pr.maxLife;
              break;
            }
          }
        }
      } else if (!pr.hasHitPlayer && dist2D(pr.wx, pr.wy, this.playerWx, this.playerWy) <= pr.radius + 0.36) {
        pr.hasHitPlayer = true;
        this.damagePlayer(pr.damage, pr.wx, pr.wy);
        if (pr.applySlow) {
          this.playerSlowTimer = Math.max(this.playerSlowTimer, pr.applySlow);
        }
        if (pr.applyPoison) {
          this.playerPoisonTimer = Math.max(this.playerPoisonTimer, pr.applyPoison);
          this.playerPoisonTick = Math.min(this.playerPoisonTick || 0.65, 0.65);
        }
        if (pr.kind !== 'pierce_arrow') {
          pr.life = pr.maxLife;
        }
      }
    }
    this.projectiles = this.projectiles.filter((p) => p.life < p.maxLife);
  }

  private updateDrops(dt: number): void {
    const autoPickupList: GroundDrop[] = [];
    for (const d of this.drops) {
      d.age += dt;
      if (d.z > 0 || d.vz > 0) {
        const res = moveWithSlide(this.map, d.wx, d.wy, d.vx * dt, d.vy * dt, 0.2);
        d.wx = res.wx;
        d.wy = res.wy;
        d.z += d.vz * dt;
        d.vz -= 760 * dt;
        if (d.z <= 0) {
          d.z = 0;
          if (d.bounces < 2 && Math.abs(d.vz) > 85) {
            d.vz = -d.vz * 0.42;
            d.vx *= 0.52;
            d.vy *= 0.52;
            d.bounces++;
          } else {
            d.vz = 0;
            d.vx = 0;
            d.vy = 0;
          }
        }
      }

      // Magnetic auto-pickup for gold & equipment within 3.8 tiles
      if (!this.playerDead && d.age >= 0.25) {
        let canProcess = d.kind === 'gold';
        if (d.kind === 'item' && d.item) {
          const curPower = this.equipped[d.item.slot]?.powerScore ?? 0;
          const willAutoEquip = this.autoEquipEnabled && d.item.powerScore > curPower;
          const willAutoSalvage = this.shouldAutoSalvage(d.item, curPower);
          canProcess = this.inventory.length < MAX_INVENTORY || willAutoEquip || willAutoSalvage;
        }

        const dist = dist2D(this.playerWx, this.playerWy, d.wx, d.wy);
        if (canProcess && dist <= 3.8) {
          if (dist <= 0.95) {
            autoPickupList.push(d);
          } else {
            const ang = Math.atan2(this.playerWy - d.wy, this.playerWx - d.wx);
            const pull = (9.5 + (3.8 - dist) * 4.5) * dt;
            d.wx += Math.cos(ang) * Math.min(dist, pull);
            d.wy += Math.sin(ang) * Math.min(dist, pull);
          }
        } else if (!canProcess && dist <= 1.2 && this.bagFullToastCd <= 0) {
          this.bagFullToastCd = 3.5;
          this.pushToast('가방이 가득 찼습니다! [I]에서 일괄 분해를 실행하세요.', '#ff5959');
        }
      }
    }
    for (const gd of autoPickupList) {
      this.pickupDrop(gd);
    }
  }

  private updateVfx(dt: number): void {
    for (const s of this.slashes) s.age += dt;
    this.slashes = this.slashes.filter((s) => s.age < s.duration);

    for (const r of this.ripples) r.age += dt;
    this.ripples = this.ripples.filter((r) => r.age < r.maxAge);

    for (const gh of this.afterimages) gh.age += dt;
    this.afterimages = this.afterimages.filter((gh) => gh.age < gh.maxAge);

    for (const cr of this.groundCracks) cr.age += dt;
    this.groundCracks = this.groundCracks.filter((cr) => cr.age < cr.maxAge);

    for (const fl of this.impactFlashes) fl.age += dt;
    this.impactFlashes = this.impactFlashes.filter((fl) => fl.age < fl.maxAge);

    for (const p of this.particles) {
      p.age += dt;
      p.wx += p.vx * dt;
      p.wy += p.vy * dt;
      p.z = Math.max(0, p.z + p.vz * dt);
      p.vz -= p.gravity * dt;
    }
    this.particles = this.particles.filter((p) => p.age < p.maxAge);

    for (const ft of this.floatingTexts) {
      ft.age += dt;
      ft.z += 38 * dt;
    }
    this.floatingTexts = this.floatingTexts.filter((ft) => ft.age < ft.maxAge);
  }

  // === RENDER ===
  private render(): void {
    const ctx = this.ctx;
    const vw = this.virtualW;
    const vh = this.virtualH;
    const isCompactMobile = this.worldZoom < 0.9 || this.viewW < 640;
    const theme = this.map.theme;

    ctx.setTransform(this.dpr * this.worldZoom, 0, 0, this.dpr * this.worldZoom, 0, 0);
    ctx.save();

    // Biome-themed abyss background
    ctx.fillStyle = getThemeAbyssBg(theme);
    ctx.fillRect(0, 0, vw, vh);

    // High-frequency directional combat screen shake
    if (this.screenShake > 0.1) {
      const bias = this.hitStopTimer > 0 ? 1.35 : 0.85;
      const sx =
        Math.cos(this.shakeAngle) * Math.sin(this.simTime * 115) * this.screenShake * bias +
        (Math.random() - 0.5) * this.screenShake * 0.85;
      const sy =
        Math.sin(this.shakeAngle) * Math.sin(this.simTime * 115) * this.screenShake * bias * 0.7 +
        (Math.random() - 0.5) * this.screenShake * 0.75;
      ctx.translate(sx, sy);
    }

    // 1. Theme-baked floor tiles + AO + sigil altar
    renderFloorLayer(ctx, this.map, this.camWx, this.camWy, vw, vh, this.simTime);

    // 2. Dynamic theme-colored floor light pools
    renderFloorLightPools(
      ctx,
      this.map,
      this.camWx,
      this.camWy,
      this.playerWx,
      this.playerWy,
      this.slashes,
      this.aoes,
      vw,
      vh,
      this.simTime
    );

    // 3. Molten / arcane floor crack decals
    renderGroundCracks(ctx, this.groundCracks, this.camWx, this.camWy, vw, vh);

    // 4. Click ripples, Boss hazard telegraphs/zones & player AoE magic circles
    renderClickRipples(ctx, this.ripples, this.camWx, this.camWy, vw, vh);
    renderBossHazards(ctx, this.bossHazards, this.camWx, this.camWy, vw, vh, this.simTime);
    renderAoeVfx(ctx, this.aoes, this.camWx, this.camWy, vw, vh);

    // 5. Additive heroine afterimages trailing behind dash/swings
    renderAfterimages(ctx, this.afterimages, this.camWx, this.camWy, vw, vh);

    // 6. Depth-sorted world drawables
    const playerDepth = getIsoDepth(this.playerWx, this.playerWy);
    const playerScreen = worldToScreen(this.playerWx, this.playerWy, this.camWx, this.camWy, vw, vh);

    interface DrawItem {
      depth: number;
      draw: () => void;
    }
    const drawList: DrawItem[] = [];

    for (let y = 0; y < this.map.height; y++) {
      for (let x = 0; x < this.map.width; x++) {
        const k = this.map.tiles[y][x];
        if (k !== 'wall' && k !== 'pillar') continue;
        const wx = x + 0.5;
        const wy = y + 0.5;
        const s = worldToScreen(wx, wy, this.camWx, this.camWy, vw, vh);
        if (s.x < -120 || s.x > vw + 120 || s.y < -160 || s.y > vh + 170) continue;
        const depth = getIsoDepth(wx, wy);
        drawList.push({
          depth,
          draw: () => drawWallOrPillar(ctx, k, s.x, s.y, playerDepth, depth, playerScreen.x, playerScreen.y, x, y, theme),
        });
      }
    }

    for (const pr of this.map.props) {
      const s = worldToScreen(pr.wx, pr.wy, this.camWx, this.camWy, vw, vh);
      if (s.x < -80 || s.x > vw + 80 || s.y < -100 || s.y > vh + 80) continue;
      drawList.push({
        depth: getIsoDepth(pr.wx, pr.wy),
        draw: () => drawDungeonProp(ctx, pr, s.x, s.y, this.simTime),
      });
    }

    for (const t of this.map.torches) {
      const s = worldToScreen(t.wx, t.wy, this.camWx, this.camWy, vw, vh);
      if (s.x < -80 || s.x > vw + 80 || s.y < -80 || s.y > vh + 80) continue;
      drawList.push({
        depth: getIsoDepth(t.wx, t.wy),
        draw: () => drawTorchBrazier(ctx, s.x, s.y, this.simTime, t.phase, theme),
      });
    }

    for (const sh of this.map.shrines) {
      const s = worldToScreen(sh.wx, sh.wy, this.camWx, this.camWy, vw, vh);
      if (s.x < -100 || s.x > vw + 100 || s.y < -100 || s.y > vh + 100) continue;
      drawList.push({
        depth: getIsoDepth(sh.wx, sh.wy),
        draw: () => drawShrineChest(ctx, sh, s.x, s.y, this.simTime),
      });
    }

    if (this.portal) {
      const portalRef = this.portal;
      const ps = worldToScreen(portalRef.wx, portalRef.wy, this.camWx, this.camWy, vw, vh);
      if (ps.x >= -140 && ps.x <= vw + 140 && ps.y >= -180 && ps.y <= vh + 140) {
        drawList.push({
          depth: getIsoDepth(portalRef.wx, portalRef.wy),
          draw: () => drawStagePortal(ctx, portalRef, ps.x, ps.y, this.simTime),
        });
      }
    }

    for (const m of this.monsters) {
      const s = worldToScreen(m.wx, m.wy, this.camWx, this.camWy, vw, vh);
      if (s.x < -140 || s.x > vw + 140 || s.y < -180 || s.y > vh + 130) continue;
      const isTarget = m.id === this.attackTargetId || m.id === this.hoveredMonsterId;
      drawList.push({
        depth: getIsoDepth(m.wx, m.wy),
        draw: () => drawMonsterSprite(ctx, m, s.x, s.y, isTarget, this.simTime),
      });
    }

    drawList.push({
      depth: playerDepth,
      draw: () =>
        drawHeroineSprite(ctx, {
          characterId: this.characterId,
          sx: playerScreen.x,
          sy: playerScreen.y,
          facing: this.playerFacing,
          isMoving: this.isMoving,
          moveTime: this.moveAnimTime,
          walkTime: this.playerWalkTime,
          attackSwing: this.attackSwing,
          comboStep: this.comboStep,
          hitFlash: this.hitFlash,
          weaponRarity: this.equipped.weapon?.rarity ?? 'normal',
          dashAlpha: this.dashTimer > 0 ? 1 : 0,
        }),
    });

    drawList.sort((a, b) => a.depth - b.depth);
    for (const item of drawList) item.draw();

    // 7. Additive slash waves, projectiles, flashes & ambient elemental particles
    renderSlashVfx(ctx, this.slashes, this.camWx, this.camWy, vw, vh);
    renderProjectiles(ctx, this.projectiles, this.camWx, this.camWy, vw, vh);
    renderImpactFlashes(ctx, this.impactFlashes, this.camWx, this.camWy, vw, vh);
    renderParticles(ctx, this.particles, this.camWx, this.camWy, vw, vh);

    // 8. Theme atmospheric haze + gothic vignette
    renderLightingOverlay(
      ctx,
      this.map,
      this.camWx,
      this.camWy,
      this.playerWx,
      this.playerWy,
      vw,
      vh,
      this.simTime
    );

    // 9. Ground drops & crisp nameplates
    renderGroundDrops(
      ctx,
      this.drops,
      this.camWx,
      this.camWy,
      vw,
      vh,
      this.simTime,
      this.showLootLabels,
      isCompactMobile
    );

    // 10. Floating damage & loot texts
    renderFloatingTexts(ctx, this.floatingTexts, this.camWx, this.camWy, vw, vh);

    ctx.restore();

    // 11. Automap with stage portal marker
    if (this.showMinimap) {
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      renderMinimap(
        ctx,
        this.map,
        this.playerWx,
        this.playerWy,
        this.monsters,
        this.drops,
        this.viewW,
        this.viewW < 640,
        this.portal
      );
    }
  }

  private emitHud(): void {
    const cfg = CHARACTERS[this.characterId];
    const alive = this.monsters.filter((m) => !m.dead);
    const bossMon = alive.find((m) => m.isBoss) ?? null;
    const explicitTarget =
      alive.find((m) => m.id === this.hoveredMonsterId || m.id === this.attackTargetId) ?? null;
    // Keep Boss HP bar + portrait pinned throughout the boss encounter!
    const targetMon =
      explicitTarget ??
      (bossMon && (bossMon.introShown || dist2D(this.playerWx, this.playerWy, bossMon.wx, bossMon.wy) <= 11.0)
        ? bossMon
        : null);
    const bossAlive = Boolean(bossMon);

    let nearbyLootCount = 0;
    let nearestLootLabel: string | null = null;
    let nearestLootDist = 6.5;
    if (this.portal) {
      const dp = dist2D(this.playerWx, this.playerWy, this.portal.wx, this.portal.wy);
      if (dp <= 5.5) {
        nearbyLootCount++;
        nearestLootLabel = this.portal.label;
        nearestLootDist = dp;
      }
    }
    for (const sh of this.map.shrines) {
      if (sh.used) continue;
      const d = dist2D(this.playerWx, this.playerWy, sh.wx, sh.wy);
      if (d <= 2.6) {
        nearbyLootCount++;
        if (d < nearestLootDist) {
          nearestLootDist = d;
          nearestLootLabel = sh.label;
        }
      }
    }
    for (const dr of this.drops) {
      const d = dist2D(this.playerWx, this.playerWy, dr.wx, dr.wy);
      if (d <= 6.5) {
        nearbyLootCount++;
        if (d < nearestLootDist) {
          nearestLootDist = d;
          nearestLootLabel = dr.label;
        }
      }
    }

    this.onHudUpdate({
      characterId: this.characterId,
      level: this.level,
      xp: this.xp,
      xpToNext: this.xpToNext,
      hp: Math.round(this.hp),
      maxHp: this.stats.maxHp,
      mp: Math.round(this.mp),
      maxMp: this.stats.maxMp,
      gold: this.gold,
      kills: this.kills,
      stage: this.stage,
      maxStages: MAX_STAGES,
      stageTheme: this.map.theme,
      portalOpen: Boolean(this.portal),
      gameCleared: this.gameCleared,
      stats: { ...this.stats },
      basicAtkCd: this.basicAtkCd,
      basicAtkMaxCd: cfg.basicAttack.cooldown,
      skill1Cd: this.skill1Cd,
      skill1MaxCd: cfg.skills.skill1.cooldown,
      skill2Cd: this.skill2Cd,
      skill2MaxCd: cfg.skills.skill2.cooldown,
      dashCd: this.dashCd,
      dashMaxCd: 1.9,
      hpPotionCd: this.hpPotionCd,
      hpPotionMaxCd: POTION_MAX_CD,
      mpPotionCd: this.mpPotionCd,
      mpPotionMaxCd: POTION_MAX_CD,
      lowManaFlash: this.lowManaFlash,
      zoneName: getZoneName(this.map, this.playerWx, this.playerWy),
      monstersAlive: alive.length,
      bossAlive,
      inventory: [...this.inventory],
      equipped: { ...this.equipped },
      unseenLootCount: this.unseenLootCount,
      autoEquipEnabled: this.autoEquipEnabled,
      autoSalvageEnabled: this.autoSalvageEnabled,
      salvageRarities: { ...this.salvageRarities },
      showLootLabels: this.showLootLabels,
      showMinimap: this.showMinimap,
      muted: sound.muted,
      inventoryOpen: this.inventoryOpen,
      targetMonster: targetMon
        ? {
            id: targetMon.id,
            name: targetMon.name,
            title: targetMon.title,
            portraitUrl: targetMon.portraitUrl,
            bossElement: targetMon.bossElement,
            hp: Math.max(0, Math.round(targetMon.hp)),
            maxHp: targetMon.maxHp,
            level: targetMon.level,
            isElite: targetMon.isElite,
            isBoss: targetMon.isBoss,
          }
        : null,
      playerDead: this.playerDead,
      bossDefeated: this.bossDefeated,
      toasts: [...this.toasts],
      cutIn: this.cutIn,
      nearbyLootCount,
      nearestLootLabel,
    });
  }
}
