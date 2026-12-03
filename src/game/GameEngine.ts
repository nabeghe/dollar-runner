import * as THREE from 'three';
import { AudioEngine, type AudioSettings, type SuspendedDialogueVoice } from '../audio/AudioEngine';
import {
  ACHIEVEMENTS,
  CHAPTERS,
  CUTSCENES,
  DOLLAR_BOOP_ESCAPE_LINES,
  DOLLAR_CAUGHT_LINES,
  DOLLAR_ESCAPE_LINES,
  DOLLAR_POKE_LINES,
  DOLLAR_SNEAK_BACK_LINES,
  DOLLAR_TAUNT_LINES,
  GAME_OVER_EPITAPHS,
  HISTORICAL_MILESTONES,
  INFINITE_WAVE_1_END_DISTANCE,
  RIAL_HURT_LINES,
  RIAL_TAG_LINES,
  SKINS,
  TURNING_POINT_300K_DISTANCE,
  UPGRADES,
  formatToman,
  getMilestoneAtDistance,
  toPersianDigits,
  type CutsceneBeat,
  type CutsceneDef,
  type Milestone,
  type VehicleType,
} from '../data/milestones';
import {
  CentralBankDollRig,
  MrDollarRig,
  UncleRialRig,
  type DollarBehaviorMode,
} from '../graphics/CharacterBuilder';
import { createProceduralTextures, type ProceduralTexturePack } from '../graphics/ProceduralTextures';
import {
  LANE_X,
  TRAIN_ROOF_Y,
  WorldBuilder,
  type ActiveBarrier,
  type ActiveCollectible,
  type ActiveObstacle,
  type CollectibleKind,
  type ObstacleKind,
} from '../graphics/WorldBuilder';

const STORAGE_KEY = 'dollar_runner_3d_save_v1';

export type GameState = 'menu' | 'playing' | 'cutscene' | 'infinite_welcome' | 'paused' | 'gameover';
export type RunMode = 'auto' | 'manual';
export type PaceState = 'stop' | 'walk' | 'jog' | 'run';
export type QualityPreset = 'auto' | 'low' | 'medium' | 'high';
export type CutscenePref = 'full' | 'fast' | 'off';

export interface UserSettings {
  audio: AudioSettings;
  defaultRunMode: RunMode;
  mobileButtonsMode: 'swipe_plus_actions' | 'full_buttons';
  haptics: boolean;
  cutscenes: CutscenePref;
  quality: QualityPreset;
  pixelRatioCap: number; // 1, 1.5, 2
  cameraShake: boolean;
  showFps: boolean;
}

export interface SaveData {
  highScore: number;
  bestPrice: number;
  bestDistance: number;
  bankCoins: number;
  totalTags: number;
  unlockedChapter: number;
  upgrades: Record<'sneakers' | 'tea_flask' | 'magnet' | 'shield', number>;
  ownedSkins: string[];
  selectedSkin: string;
  achievements: string[];
  seenCutscenes: string[];
  settings: UserSettings;
}

export interface DialogueBannerState {
  speaker: 'rial' | 'dollar' | 'doll' | 'narrator';
  speakerName: string;
  avatar: string;
  text: string;
  timer: number;
  maxTimer: number;
}

export interface FloatingPopup {
  id: number;
  text: string;
  color: string;
  xPct: number;
  yPct: number;
  life: number;
}

export interface HudSnapshot {
  gameState: GameState;
  score: number;
  runCoins: number;
  bankCoins: number;
  combo: number;
  multiplier: number;
  hearts: number;
  maxHearts: number;
  turbo: number;
  turboReady: boolean;
  turboCooldown: number;
  hasShield: boolean;
  magnetTimer: number;
  distance: number;
  displayPrice: number;
  milestone: Milestone;
  isInfinite: boolean;
  progressTo300k: number;
  dollarTagsThisRun: number;
  dollarDistanceMeters: number;
  dollarMode: DollarBehaviorMode;
  canAmbushDollar: boolean;
  dollarBubble: { text: string; screenX: number; screenY: number; visible: boolean };
  runMode: RunMode;
  paceState: PaceState;
  manualHeld: boolean;
  dollPhase: 'none' | 'warning' | 'red';
  dollTimer: number;
  dialogue: DialogueBannerState | null;
  chapterBanner: { title: string; subtitle: string; color: string; timer: number } | null;
  achievementToast: { title: string; icon: string; reward: number; timer: number } | null;
  turningPointBanner: { timer: number } | null;
  cutscene: { def: CutsceneDef; beatIndex: number; beat: CutsceneBeat } | null;
  fps: number;
  gameOverEpitaph: string;
  saveData: SaveData;
}

function defaultSettings(): UserSettings {
  const isTouch = typeof window !== 'undefined' && ('ontouchstart' in window || navigator.maxTouchPoints > 0);
  return {
    audio: {
      muted: false,
      masterVolume: 0.78,
      musicVolume: 0.44,
      sfxVolume: 0.85,
      voiceVolume: 0.92,
      persianVoiceMode: 'auto',
    },
    defaultRunMode: 'auto',
    mobileButtonsMode: isTouch ? 'swipe_plus_actions' : 'swipe_plus_actions',
    haptics: true,
    cutscenes: 'full',
    quality: 'auto',
    pixelRatioCap: isTouch ? 1.5 : 2,
    cameraShake: true,
    showFps: false,
  };
}

function defaultSaveData(): SaveData {
  return {
    highScore: 0,
    bestPrice: 792,
    bestDistance: 0,
    bankCoins: 25,
    totalTags: 0,
    unlockedChapter: 0,
    upgrades: { sneakers: 0, tea_flask: 0, magnet: 0, shield: 0 },
    ownedSkins: ['classic_792'],
    selectedSkin: 'classic_792',
    achievements: [],
    seenCutscenes: [],
    settings: defaultSettings(),
  };
}

function pickRandom<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export class GameEngine {
  private readonly container: HTMLElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly textures: ProceduralTexturePack;
  private readonly world: WorldBuilder;
  private readonly rialRig: UncleRialRig;
  private readonly dollarRig: MrDollarRig;
  private readonly dollRig: CentralBankDollRig;
  public readonly audio: AudioEngine;

  private onHudUpdate: (snap: HudSnapshot) => void;
  private onPopup: (text: string, color: string) => void;

  public saveData: SaveData;
  public gameState: GameState = 'menu';

  // Core run state
  private animTime = 0;
  private lastFrameTs = 0;
  private hudEmitAccum = 0;
  private fpsFrames = 0;
  private fpsAccum = 0;
  private currentFps = 60;

  private distance = 0;
  private manualRunDistance = 0;
  private score = 0;
  private runCoins = 0;
  private combo = 0;
  private comboTimer = 0;
  private dollarTagsThisRun = 0;
  private currentChapterId = 0;
  private lastMilestoneIdx = -1;
  private lastVehicle: VehicleType = 'walk';
  private reached300kThisRun = false;
  private gameOverEpitaph = GAME_OVER_EPITAPHS[0];

  // Player physics (Subway Surfers 3-Lane!)
  private lane = 1; // 0 = left, 1 = center, 2 = right
  private prevLane = 1;
  private playerX = 0;
  private playerY = 0;
  private playerVy = 0;
  private isGrounded = true;
  private onTrainRoof = false;
  private jumpsLeft = 2;
  private coyoteTimer = 0;
  private jumpBuffer = 0;
  private rollTimer = 0;
  private rollDuration = 0.62;
  private lungeTimer = 0;
  private turboCooldown = 0;
  private stumbleTimer = 0;
  private invulnTimer = 0;
  private hearts = 5;
  private maxHearts = 5;
  private turbo = 0;
  private hasShield = false;
  private magnetTimer = 0;
  private bankAngle = 0;
  private footstepAccum = 0;

  // Auto-Run vs Manual Run / Walk / Stop mechanics!
  private runMode: RunMode = 'auto';
  private paceState: PaceState = 'run';
  private manualHeld = false;
  private forwardSpeed = 0;
  private idleStopTimer = 0;
  private pantTimer = 0;

  // Mr. Dollar "گرگم به هوا" AI + Full 3D Parkour Physics State!
  private dollarLane = 1;
  private dollarX = 0;
  private dollarY = 0;
  private dollarVy = 0;
  private dollarGrounded = true;
  private dollarGroundY = 0;
  private dollarRollTimer = 0;
  private dollarJumpCooldown = 0;
  private dollarZ = -14;
  private dollarMode: DollarBehaviorMode = 'fleeing';
  private dollarStateTimer = 0;
  private dollarLaneSwitchTimer = 2.4;
  private dollarTauntCooldown = 0;
  private dollarBubbleText = '';
  private dollarBubbleTimer = 0;
  private caughtSlowMoTimer = 0;
  private wasAmbushCatch = false;

  // Dynamic Entities
  private obstacles: ActiveObstacle[] = [];
  private collectibles: ActiveCollectible[] = [];
  private barrier: ActiveBarrier | null = null;
  private spawnDistanceAccum = 0;
  private powerupCooldown = 6.5;

  // Special Scenarios & Overlays
  private pendingDollFreeze = false;
  private dollEvent: {
    phase: 'none' | 'warning' | 'red';
    timer: number;
    redElapsed: number;
    punished: boolean;
    introText: string | null;
    introStarted: boolean;
    redText: string;
    redStarted: boolean;
  } = {
    phase: 'none',
    timer: 0,
    redElapsed: 0,
    punished: false,
    introText: null,
    introStarted: false,
    redText: 'چراغ قرمز! تکون نخور و بایست!!',
    redStarted: false,
  };
  private dialogue: DialogueBannerState | null = null;
  private isCatchDialogueActive = false;
  private suspendedDialogue: {
    banner: DialogueBannerState;
    voice: SuspendedDialogueVoice | null;
  } | null = null;
  private dialogueQueue: {
    speaker: DialogueBannerState['speaker'];
    speakerName: string;
    avatar: string;
    text: string;
    duration: number;
    mood: string;
  }[] = [];
  private dialogueQueuePause = 0;
  private infiniteWelcomeShown = false;
  private infiniteNoMoreStoryDialogues = false;
  private chapterBanner: { title: string; subtitle: string; color: string; timer: number } | null = null;
  private achievementToast: { title: string; icon: string; reward: number; timer: number } | null = null;
  private turningPointBanner: { timer: number } | null = null;

  // Live 3D Cutscene Director (manual player-paced dialogue advance!)
  private activeCutscene: { def: CutsceneDef; beatIndex: number; inputLock: number } | null = null;
  private pendingCutsceneId: string | null = null;
  private pendingCutsceneWait = 0;
  private pendingBarrier: { label: string; subLabel: string } | null = null;

  // Camera state
  private shakeIntensity = 0;
  private camPos = new THREE.Vector3(0, 6.2, 10.5);
  private camLook = new THREE.Vector3(0, 2.2, -12);
  private projVec = new THREE.Vector3();

  private rafId = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(
    container: HTMLElement,
    onHudUpdate: (snap: HudSnapshot) => void,
    onPopup: (text: string, color: string) => void
  ) {
    this.container = container;
    this.onHudUpdate = onHudUpdate;
    this.onPopup = onPopup;

    this.saveData = this._loadSave();
    this.runMode = this.saveData.settings.defaultRunMode;

    this.audio = new AudioEngine();
    this.audio.applySettings(this.saveData.settings.audio);

    const effectiveHigh = this._isHighQuality();
    this.renderer = new THREE.WebGLRenderer({
      antialias: effectiveHigh,
      powerPreference: 'high-performance',
      alpha: false,
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.enabled = effectiveHigh;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.container.appendChild(this.renderer.domElement);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(62, 16 / 9, 0.25, 220);

    this.textures = createProceduralTextures();
    this.world = new WorldBuilder(this.scene, this.textures, effectiveHigh);

    this.rialRig = new UncleRialRig(this.textures);
    this._applySelectedSkin();
    this.scene.add(this.rialRig.root);

    this.dollarRig = new MrDollarRig(this.textures);
    this.dollarRig.root.position.set(0, 0, this.dollarZ);
    this.scene.add(this.dollarRig.root);

    this.dollRig = new CentralBankDollRig(this.textures);
    this.dollRig.root.position.set(0, -14, -44);
    this.scene.add(this.dollRig.root);

    this._handleResize();
    window.addEventListener('resize', () => this._handleResize());
    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this._handleResize());
      this.resizeObserver.observe(this.container);
    }

    this.lastFrameTs = performance.now();
    this._emitHud(true);
    this.rafId = requestAnimationFrame((ts) => this._loop(ts));
  }

  private _isHighQuality(): boolean {
    const q = this.saveData.settings.quality;
    if (q === 'high') return true;
    if (q === 'low') return false;
    const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
    return q === 'medium' ? !isMobile : !isMobile;
  }

  private _handleResize(): void {
    const w = Math.max(1, this.container.clientWidth);
    const h = Math.max(1, this.container.clientHeight);
    const dpr = Math.min(window.devicePixelRatio || 1, this.saveData.settings.pixelRatioCap);
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);

    const aspect = w / h;
    this.camera.aspect = aspect;
    // Widen FOV cleanly on Portrait phones so all 3 Subway Surfers lanes fit comfortably!
    this.camera.fov = aspect < 0.85 ? 74 : aspect < 1.15 ? 67 : 58;
    this.camera.updateProjectionMatrix();
  }

  // ==================== SAVE & SETTINGS PERSISTENCE ====================
  private _loadSave(): SaveData {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        const def = defaultSaveData();
        return {
          ...def,
          ...parsed,
          upgrades: { ...def.upgrades, ...(parsed.upgrades || {}) },
          settings: {
            ...def.settings,
            ...(parsed.settings || {}),
            audio: { ...def.settings.audio, ...(parsed.settings?.audio || {}) },
          },
        };
      }
    } catch {
      // ignore corrupted storage
    }
    return defaultSaveData();
  }

  private _persistSave(): void {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.saveData));
    } catch {
      // ignore quota error
    }
  }

  public updateSettings(partial: Partial<UserSettings>): void {
    this.saveData.settings = {
      ...this.saveData.settings,
      ...partial,
      audio: partial.audio ? { ...this.saveData.settings.audio, ...partial.audio } : this.saveData.settings.audio,
    };
    this.audio.applySettings(this.saveData.settings.audio);
    if (partial.defaultRunMode) {
      this.runMode = partial.defaultRunMode;
      if (this.runMode === 'auto' && this.gameState === 'playing' && this.paceState === 'stop' && !this.manualHeld) {
        this.paceState = 'run';
      }
    }
    if (partial.pixelRatioCap !== undefined || partial.quality !== undefined) {
      this._handleResize();
    }
    this._persistSave();
    this._emitHud(true);
  }

  public unlockAllChapters(): void {
    this.saveData.unlockedChapter = CHAPTERS.length - 1;
    this._persistSave();
    this.audio.playCelebrate();
    this._emitHud(true);
  }

  public resetAllProgress(): void {
    const keepSettings = this.saveData.settings;
    this.saveData = defaultSaveData();
    this.saveData.settings = keepSettings;
    this._applySelectedSkin();
    this._persistSave();
    this._emitHud(true);
  }

  // ==================== SHOP & SKINS ====================
  public buyUpgrade(id: 'sneakers' | 'tea_flask' | 'magnet' | 'shield'): boolean {
    const def = UPGRADES.find((u) => u.id === id);
    if (!def) return false;
    const curLv = this.saveData.upgrades[id] || 0;
    if (curLv >= def.maxLevel) return false;
    const cost = def.baseCost + curLv * def.costStep;
    if (this.saveData.bankCoins < cost) return false;

    this.saveData.bankCoins -= cost;
    this.saveData.upgrades[id] = curLv + 1;
    this._persistSave();
    this.audio.init();
    this.audio.playPowerup();
    this._emitHud(true);
    return true;
  }

  public selectOrBuySkin(skinId: string): boolean {
    const skin = SKINS.find((s) => s.id === skinId);
    if (!skin) return false;
    this.audio.init();
    if (!this.saveData.ownedSkins.includes(skinId)) {
      if (this.saveData.bankCoins < skin.cost) return false;
      this.saveData.bankCoins -= skin.cost;
      this.saveData.ownedSkins.push(skinId);
      this.audio.playCelebrate();
    } else {
      this.audio.playUiClick();
    }
    this.saveData.selectedSkin = skinId;
    this._applySelectedSkin();
    this._persistSave();
    this._emitHud(true);
    return true;
  }

  private _applySelectedSkin(): void {
    const skin = SKINS.find((s) => s.id === this.saveData.selectedSkin) || SKINS[0];
    this.rialRig.applySkin(skin);
  }

  private _unlockAchievement(id: string): void {
    if (this.saveData.achievements.includes(id)) return;
    const def = ACHIEVEMENTS.find((a) => a.id === id);
    if (!def) return;
    this.saveData.achievements.push(id);
    this.saveData.bankCoins += def.rewardCoins;
    this._persistSave();
    this.achievementToast = {
      title: def.title,
      icon: def.icon,
      reward: def.rewardCoins,
      timer: 4.2,
    };
    this.audio.playCelebrate();
  }

  private _vibrate(ms: number): void {
    if (this.saveData.settings.haptics && navigator.vibrate) {
      try {
        navigator.vibrate(ms);
      } catch {
        // ignore unsupported
      }
    }
  }

  // ==================== PUBLIC GAME FLOW ====================
  public startChapter(chapterId = 0): void {
    this.audio.init();
    const ch = CHAPTERS[Math.max(0, Math.min(CHAPTERS.length - 1, chapterId))];

    this._clearEntities();

    if (ch.isInfinite) {
      this.distance = TURNING_POINT_300K_DISTANCE + 2;
    } else {
      const m = HISTORICAL_MILESTONES[ch.startMilestoneIdx] || HISTORICAL_MILESTONES[0];
      this.distance = m.startDistance;
    }

    this.currentChapterId = ch.id;
    this.lastMilestoneIdx = -1;
    this.reached300kThisRun = ch.isInfinite === true;
    this.manualRunDistance = 0;

    this.score = 0;
    this.runCoins = 0;
    this.combo = 0;
    this.comboTimer = 0;
    this.dollarTagsThisRun = 0;

    // Reset player
    this.lane = 1;
    this.prevLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.onTrainRoof = false;
    this.jumpsLeft = 2;
    this.coyoteTimer = 0;
    this.jumpBuffer = 0;
    this.rollTimer = 0;
    this.lungeTimer = 0;
    this.turboCooldown = 0;
    this.stumbleTimer = 0;
    this.invulnTimer = 1.4;
    this.maxHearts = 5 + (this.saveData.upgrades.tea_flask || 0);
    this.hearts = this.maxHearts;
    this.turbo = (this.saveData.upgrades.sneakers || 0) * 4;
    this.hasShield = false;
    this.magnetTimer = 0;
    this.bankAngle = 0;

    // Movement mode
    this.runMode = this.saveData.settings.defaultRunMode;
    this.manualHeld = false;
    this.paceState = this.runMode === 'auto' ? 'run' : 'walk';
    this.forwardSpeed = this.runMode === 'auto' ? 16 : 6;
    this.idleStopTimer = 0;

    // Reset Mr. Dollar right in front of us!
    const snap = getMilestoneAtDistance(this.distance);
    this.lastVehicle = snap.milestone.vehicle;
    this.dollarRig.setVehicle(snap.milestone.vehicle);
    this.dollarRig.setCoronaMask(snap.milestone.gag === 'corona');
    this.dollarLane = 1;
    this.dollarX = 0;
    this.dollarY = 0;
    this.dollarVy = 0;
    this.dollarGrounded = true;
    this.dollarGroundY = 0;
    this.dollarRollTimer = 0;
    this.dollarJumpCooldown = 0;
    this.dollarZ = -13;
    this.dollarMode = 'fleeing';
    this.dollarStateTimer = 0;
    this.dollarBubbleText = '';
    this.dollarBubbleTimer = 0;
    this.caughtSlowMoTimer = 0;

    this.pendingDollFreeze = false;
    this.dollEvent = {
      phase: 'none',
      timer: 0,
      redElapsed: 0,
      punished: false,
      introText: null,
      introStarted: false,
      redText: 'چراغ قرمز! تکون نخور و بایست!!',
      redStarted: false,
    };
    this.audio.preloadDialogue(this.dollEvent.redText);
    for (const line of DOLLAR_CAUGHT_LINES) {
      this.audio.preloadDialogue(line);
    }
    this.dialogue = null;
    this.isCatchDialogueActive = false;
    this.suspendedDialogue = null;
    this.dialogueQueue = [];
    this.dialogueQueuePause = 0;
    this.infiniteWelcomeShown = false;
    this.infiniteNoMoreStoryDialogues = false;
    this.turningPointBanner = null;
    this.pendingCutsceneId = null;
    this.pendingBarrier = null;
    this.spawnDistanceAccum = 0;
    this.powerupCooldown = 5.5;

    this.chapterBanner = {
      title: ch.name,
      subtitle: ch.subtitle,
      color: ch.color,
      timer: 3.0,
    };

    this.gameState = 'playing';
    this.audio.setPlaying(true);

    // Trigger intro milestone & cutscene if appropriate (mark milestone seen so frame 1 doesn't re-trigger it!)
    this.lastMilestoneIdx = snap.milestone.index;
    this._onMilestoneEnter(snap.milestone, true);
    this._emitHud(true);
  }

  public togglePause(): void {
    if (this.gameState === 'playing') {
      this.gameState = 'paused';
      this.audio.setPlaying(false);
      this.audio.stopDialogueVoice();
      this._emitHud(true);
    } else if (this.gameState === 'paused') {
      this.gameState = 'playing';
      this.audio.setPlaying(true);
      this.lastFrameTs = performance.now();
      this._emitHud(true);
    }
  }

  public returnToMenu(): void {
    this._clearEntities();
    this.activeCutscene = null;
    this.pendingCutsceneId = null;
    this.pendingBarrier = null;
    this.pendingDollFreeze = false;
    this.dollEvent.phase = 'none';
    this.dialogue = null;
    this.isCatchDialogueActive = false;
    this.suspendedDialogue = null;
    this.dialogueQueue = [];
    this.dialogueQueuePause = 0;
    this.infiniteWelcomeShown = false;
    this.infiniteNoMoreStoryDialogues = false;
    this.gameState = 'menu';
    this.audio.setMood('menu');
    this.audio.setPlaying(false);
    this.audio.stopDialogueVoice();
    this.lane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.dollarX = 0;
    this.dollarY = 0;
    this.dollarVy = 0;
    this.dollarGrounded = true;
    this.dollarGroundY = 0;
    this.dollarRollTimer = 0;
    this.dollarZ = -11;
    this.dollarMode = 'taunting';
    this._emitHud(true);
  }

  // ==================== PLAYER INPUT ACTIONS ====================
  public moveLeft(): void {
    if (this.gameState !== 'playing') return;
    if (this.dollEvent.phase === 'red') {
      this._punishRedLight();
      return;
    }
    if (this.lane > 0) {
      const targetLane = this.lane - 1;
      if (this.lungeTimer <= 0 && this._isLaneSideBlocked(targetLane, 0, this.playerY, this.rollTimer > 0)) {
        // Blocked by a solid train/ramp/obstacle right next to Uncle Rial — bump cleanly instead of walking inside it!
        this.bankAngle = 0.24;
        this.audio.playFootstep(true);
        this._addShake(0.1);
        this._vibrate(14);
        return;
      }
      this.prevLane = this.lane;
      this.lane = targetLane;
      this.bankAngle = 0.34;
      this.audio.playLaneSwitch();
      this._vibrate(10);
    }
  }

  public moveRight(): void {
    if (this.gameState !== 'playing') return;
    if (this.dollEvent.phase === 'red') {
      this._punishRedLight();
      return;
    }
    if (this.lane < 2) {
      const targetLane = this.lane + 1;
      if (this.lungeTimer <= 0 && this._isLaneSideBlocked(targetLane, 0, this.playerY, this.rollTimer > 0)) {
        // Blocked by a solid train/ramp/obstacle right next to Uncle Rial — bump cleanly instead of walking inside it!
        this.bankAngle = -0.24;
        this.audio.playFootstep(true);
        this._addShake(0.1);
        this._vibrate(14);
        return;
      }
      this.prevLane = this.lane;
      this.lane = targetLane;
      this.bankAngle = -0.34;
      this.audio.playLaneSwitch();
      this._vibrate(10);
    }
  }

  // Unified solid-obstacle lateral collision check shared by BOTH Uncle Rial and Mr. Dollar!
  private _isLaneSideBlocked(targetLane: number, z: number, y: number, isRolling: boolean): boolean {
    for (const ob of this.obstacles) {
      if (ob.lane !== targetLane) continue;
      const halfL = ob.length * 0.5;
      const frontZ = ob.z + halfL;
      const backZ = ob.z - halfL;

      if (ob.kind === 'train' || ob.kind === 'train_ramp') {
        // Solid train hull
        if (z <= frontZ + 0.85 && z >= backZ - 0.85) {
          if (y < TRAIN_ROOF_Y - 0.6) return true;
        }
        // Solid side wall of the yellow boarding ramp
        if (ob.hasRamp) {
          const rampStartZ = frontZ + ob.rampLen;
          if (z <= rampStartZ + 0.3 && z >= frontZ - 0.1) {
            const t = Math.max(0, Math.min(1, (rampStartZ - z) / ob.rampLen));
            const rampH = t * TRAIN_ROOF_Y;
            if (rampH > 0.35 && y < rampH - 0.35) return true;
          }
        }
      } else if (ob.kind === 'overhead') {
        if (z <= frontZ + 0.9 && z >= backZ - 0.9) {
          if (!isRolling && y < 2.55) return true;
        }
      } else {
        // bill / hurdle / corona / meteor
        if (z <= frontZ + 0.9 && z >= backZ - 0.9) {
          if (y < ob.height - 0.1) return true;
        }
      }
    }
    return false;
  }

  public jump(): void {
    if (this.gameState === 'cutscene') {
      this.advanceCutscene();
      return;
    }
    if (this.gameState !== 'playing') return;
    if (this.dollEvent.phase === 'red') {
      this._punishRedLight();
      return;
    }
    this.jumpBuffer = 0.14;
    this._tryExecuteJump();
  }

  private _tryExecuteJump(): void {
    if (this.isGrounded || this.coyoteTimer > 0) {
      this.playerVy = 15.8;
      this.isGrounded = false;
      this.onTrainRoof = false;
      this.coyoteTimer = 0;
      this.jumpBuffer = 0;
      this.jumpsLeft = 1;
      this.rollTimer = 0;
      this.audio.playRialJump(false);
      this.world.spawnBurst(this.playerX, this.playerY + 0.15, 0, 7, [0xe2e8f0, 0xfef08a], 3.5, 3, 0.7);
      this._vibrate(12);
    } else if (this.jumpsLeft > 0) {
      this.playerVy = 13.8;
      this.jumpsLeft = 0;
      this.jumpBuffer = 0;
      this.rollTimer = 0;
      this.audio.playRialJump(true);
      this.world.spawnBurst(this.playerX, this.playerY, 0, 10, [0x38bdf8, 0xffffff], 4.5, 2, 0.75);
      this._vibrate(15);
    }
  }

  public slide(): void {
    if (this.gameState !== 'playing') return;
    if (this.dollEvent.phase === 'red') {
      this._punishRedLight();
      return;
    }
    this.rollTimer = this.rollDuration;
    if (!this.isGrounded) {
      // Iconic Subway Surfers instant fast-fall slam!
      this.playerVy = Math.min(this.playerVy, -26);
    }
    this.audio.playRialSlide();
    this._vibrate(12);
  }

  public triggerTurboLunge(): void {
    if (this.gameState !== 'playing') return;
    if (this.dollEvent.phase === 'red') {
      this._punishRedLight();
      return;
    }

    // Special Ambush Catch: if Mr. Dollar is poking/sneaking right in front of us, allow instant lunge even without full turbo!
    const isAmbushReady =
      (this.dollarMode === 'poking' || (this.dollarMode === 'sneaking_back' && this.dollarZ > -8.5)) &&
      this.paceState === 'stop';

    if (!isAmbushReady) {
      if (this.lungeTimer > 0) return;
      if (this.turboCooldown > 0) {
        this.onPopup(`⏳ توربو در حال خنک‌شدن (${toPersianDigits(Math.ceil(this.turboCooldown))}ث)`, '#94a3b8');
        return;
      }
      if (this.turbo < 100) {
        this.onPopup('⚡ توربو هنوز پر نشده! سکه جمع کن!', '#94a3b8');
        return;
      }
    }

    if (!isAmbushReady) {
      this.turbo = 0;
      this.turboCooldown = 4.0;
    } else {
      this.wasAmbushCatch = true;
    }

    // Resume running on lunge!
    this.paceState = 'run';
    this.idleStopTimer = 0;
    this.lungeTimer = 0.72 + (this.saveData.upgrades.sneakers || 0) * 0.08;
    this.invulnTimer = Math.max(this.invulnTimer, this.lungeTimer + 0.25);
    this.rollTimer = 0;
    this._addShake(0.35);
    this.audio.playRialLunge();
    this.world.spawnBurst(this.playerX, this.playerY + 1.1, 0.5, 18, [0x38bdf8, 0xfacc15, 0xffffff], 6, 5, 0.9);
    this._vibrate(25);
    this.onPopup(isAmbushReady ? '🦊 کمینِ ناگهانی!! بگیرش!!' : '⚡ شیرجه توربو!!', '#38bdf8');
  }

  // ---- Auto / Manual & Stop / Walk / Run Controls! ----
  public toggleRunMode(): void {
    this.runMode = this.runMode === 'auto' ? 'manual' : 'auto';
    this.saveData.settings.defaultRunMode = this.runMode;
    this._persistSave();
    this.audio.init();
    this.audio.playUiClick();

    if (this.runMode === 'auto') {
      this.paceState = 'run';
      this.manualHeld = false;
      this.onPopup('🏃 حالت دویدن خودکار فعال شد!', '#22e58b');
    } else {
      this.paceState = 'stop';
      this.manualHeld = false;
      this.onPopup('🎮 حالت دستی! کلید دویدن رو نگه دار یا ول کن تا بایستی!', '#facc15');
    }
    this._emitHud(true);
  }

  public setPaceState(pace: PaceState): void {
    if (this.gameState !== 'playing') return;
    const prev = this.paceState;

    // If Mr. Dollar is poking right in front of us and player hits RUN/JOG -> instant Ambush Lunge!
    if ((pace === 'run' || pace === 'jog') && prev === 'stop' && (this.dollarMode === 'poking' || (this.dollarMode === 'sneaking_back' && this.dollarZ > -8.2))) {
      this.triggerTurboLunge();
      return;
    }

    this.paceState = pace;
    this.audio.init();
    this.audio.playUiClick();

    if (pace === 'stop') {
      this.manualHeld = false;
      if (prev === 'run' || prev === 'jog') {
        this.audio.playRialPant();
      }
      if (this.dollEvent.phase === 'red') {
        this.onPopup('🛑 عالی! تکون نخور!', '#22e58b');
      }
    } else if (this.dollEvent.phase === 'red') {
      this._punishRedLight();
    }
    this._emitHud(true);
  }

  public cyclePaceState(): void {
    if (this.gameState !== 'playing') return;
    const order: PaceState[] = ['stop', 'walk', 'jog', 'run'];
    const next = order[(order.indexOf(this.paceState) + 1) % order.length];
    this.setPaceState(next);
  }

  public toggleStopResume(): void {
    if (this.gameState !== 'playing') return;
    if (this.paceState === 'stop') {
      this.setPaceState('run');
    } else {
      this.setPaceState('stop');
    }
  }

  public setManualRunHeld(held: boolean): void {
    if (this.gameState !== 'playing') {
      this.manualHeld = false;
      return;
    }
    const wasHeld = this.manualHeld;
    this.manualHeld = held;

    if (this.runMode === 'manual') {
      if (held && !wasHeld) {
        if (this.dollEvent.phase === 'red') {
          this._punishRedLight();
          return;
        }
        // Ambush trigger if Dollar tiptoed right up to our nose!
        if (this.dollarMode === 'poking' || (this.dollarMode === 'sneaking_back' && this.dollarZ > -8.2)) {
          this.triggerTurboLunge();
          return;
        }
        this.paceState = 'run';
      } else if (!held && wasHeld) {
        this.paceState = 'stop';
        this.audio.playRialPant();
      }
    } else {
      // Even in Auto mode, holding the run pedal guarantees running (or launches ambush!)
      if (held && this.paceState !== 'run') {
        this.setPaceState('run');
      }
    }
  }

  // ==================== CUTSCENE CONTROLS ====================
  private _startCutscene(id: string): void {
    const pref = this.saveData.settings.cutscenes;
    if (pref === 'off') return;
    const def = CUTSCENES[id];
    if (!def) return;

    // In 'fast' mode, only show short dialogue banner instead of pausing for full camera cutscene (except 300k!)
    if (pref === 'fast' && id !== 'turning_point_300k') {
      const b = def.beats[0];
      this._playOrEnqueueDialogue(b.speaker, b.speakerName, b.avatar, b.text, 6.8, b.voiceMood);
      return;
    }

    // Don't replay intro cutscene twice unless first time? Actually players love seeing story beats when replaying chapters,
    // and there's always a crisp 1-tap Skip button!
    if (!this.saveData.seenCutscenes.includes(id)) {
      this.saveData.seenCutscenes.push(id);
      this._persistSave();
    }

    // Clear all obstacles and settle characters cleanly onto the open center track so cutscenes NEVER clip into trains/obstacles!
    this._clearAllObstaclesForStage();
    this.pendingCutsceneId = null;
    this.dollEvent.phase = 'none';
    this.dialogue = null;
    this.isCatchDialogueActive = false;
    this.suspendedDialogue = null;
    this.dialogueQueue = [];
    this.dialogueQueuePause = 0;
    this.lane = 1;
    this.prevLane = 1;
    this.playerX = 0;
    this.playerY = 0;
    this.playerVy = 0;
    this.isGrounded = true;
    this.onTrainRoof = false;
    this.rollTimer = 0;
    this.lungeTimer = 0;
    this.dollarLane = 1;
    this.dollarX = 0;
    this.dollarY = 0;
    this.dollarVy = 0;
    this.dollarGrounded = true;
    this.dollarRollTimer = 0;
    if (this.barrier) {
      this.barrier.mesh.visible = false;
    }

    this.activeCutscene = { def, beatIndex: 0, inputLock: 0.3 };
    this.gameState = 'cutscene';
    this.audio.setMood('cutscene');
    for (const beat of def.beats) {
      this.audio.preloadDialogue(beat.text);
    }
    this._playCutsceneBeatVoice(def.beats[0]);
    this._emitHud(true);
  }

  public advanceCutscene(): void {
    if (!this.activeCutscene || this.activeCutscene.inputLock > 0) return;
    const nextIdx = this.activeCutscene.beatIndex + 1;
    if (nextIdx >= this.activeCutscene.def.beats.length) {
      this.skipCutscene();
      return;
    }
    this.activeCutscene.beatIndex = nextIdx;
    this.activeCutscene.inputLock = 0.22;
    const beat = this.activeCutscene.def.beats[nextIdx];
    this._playCutsceneBeatVoice(beat);
    this._emitHud(true);
  }

  public skipCutscene(): void {
    if (!this.activeCutscene) return;
    const finishedId = this.activeCutscene.def.id;
    this.activeCutscene = null;
    this.audio.stopDialogueVoice();
    this.gameState = 'playing';
    this.lastFrameTs = performance.now();
    this.invulnTimer = Math.max(this.invulnTimer, 1.5);
    this.spawnDistanceAccum = -22; // Clean runway exiting the cutscene!
    if (this.barrier) {
      this.barrier.mesh.visible = true;
    }
    if (this.pendingDollFreeze) {
      this.pendingDollFreeze = false;
      this._beginDollEvent(null);
    }
    if (this.pendingBarrier && this.dollEvent.phase === 'none') {
      const pb = this.pendingBarrier;
      this.pendingBarrier = null;
      this._spawnBarrier(pb.label, pb.subLabel);
    }
    if (finishedId === 'turning_point_300k') {
      this.turningPointBanner = { timer: 4.5 };
    }
    this._emitHud(true);
  }

  public dismissInfiniteWelcome(): void {
    if (this.gameState !== 'infinite_welcome') return;
    this.gameState = 'playing';
    this.lastFrameTs = performance.now();
    this.invulnTimer = Math.max(this.invulnTimer, 1.5);
    this.audio.setPlaying(true);
    this.audio.playUiClick();
    this._emitHud(true);
  }

  private _triggerInfiniteWelcome(): void {
    this.infiniteWelcomeShown = true;
    this.infiniteNoMoreStoryDialogues = true;
    this.dialogue = null;
    this.isCatchDialogueActive = false;
    this.suspendedDialogue = null;
    this.dialogueQueue = [];
    this.dialogueQueuePause = 0;
    this.gameState = 'infinite_welcome';
    this.audio.setPlaying(false);
    this.audio.stopDialogueVoice();
    this.audio.playCelebrate();
    this.world.spawnBurst(this.playerX, 2.5, -4, 42, [0xfacc15, 0x38bdf8, 0xc084fc, 0x22e58b], 12, 10, 1.3);
    this._emitHud(true);
  }

  private _playCutsceneBeatVoice(beat: CutsceneBeat): void {
    if (beat.voiceMood === 'epic') {
      this.audio.playCelebrate();
    }
    this.audio.speakDialogue(beat.speaker, beat.text, beat.voiceMood, true);
  }

  // ==================== MAIN ANIMATION LOOP ====================
  private _loop(ts: number): void {
    this.rafId = requestAnimationFrame((nextTs) => this._loop(nextTs));

    const rawDt = Math.min(0.05, Math.max(0.001, (ts - this.lastFrameTs) / 1000));
    this.lastFrameTs = ts;

    // FPS tracking
    this.fpsFrames++;
    this.fpsAccum += rawDt;
    if (this.fpsAccum >= 0.5) {
      this.currentFps = Math.round(this.fpsFrames / this.fpsAccum);
      this.fpsFrames = 0;
      this.fpsAccum = 0;
    }

    // Slow-motion juice when grabbing Mr. Dollar!
    const timeScale = this.caughtSlowMoTimer > 0 ? 0.35 : 1.0;
    if (this.caughtSlowMoTimer > 0) {
      this.caughtSlowMoTimer = Math.max(0, this.caughtSlowMoTimer - rawDt);
    }
    const dt = rawDt * timeScale;
    this.animTime += dt;

    if (this.gameState === 'menu') {
      this._updateMenuShowcase(dt);
    } else if (this.gameState === 'cutscene') {
      this._updateCutscene(rawDt);
    } else if (this.gameState === 'playing') {
      this._updatePlaying(dt, rawDt);
    }

    this.renderer.render(this.scene, this.camera);

    // Emit HUD smoothly (~20Hz) to keep DOM ultra-lightweight on mobile!
    this.hudEmitAccum += rawDt;
    if (this.hudEmitAccum >= 0.05) {
      this.hudEmitAccum = 0;
      this._emitHud(false);
    }
  }

  private _updateMenuShowcase(dt: number): void {
    // Live vibrant 3D animated background behind Main Menu!
    this.world.updateWorld(dt, this.animTime, 12, 'tehran_day');

    this.rialRig.root.position.set(Math.sin(this.animTime * 0.8) * 1.4, 0, 0);
    this.rialRig.update(
      {
        time: this.animTime,
        pace: 'run',
        speedNorm: 0.4,
        isGrounded: true,
        vy: 0,
        isRolling: false,
        rollProgress: 0,
        isLunging: false,
        isInvuln: false,
        hasShield: false,
        hasMagnet: false,
        isSpaceEra: false,
        isJetpackEra: false,
        bankAngle: Math.cos(this.animTime * 0.8) * 0.12,
        stumbleTimer: 0,
        shockLevel: 0.15,
      },
      0
    );

    this.dollarRig.setVehicle('walk');
    this.dollarRig.root.position.set(Math.sin(this.animTime * 0.9 + 1.2) * 1.8, 0, -9.5);
    this.dollarRig.update(dt, this.animTime, 'taunting', 0);

    // Gentle heroic camera orbit on Menu
    this.camera.position.set(Math.sin(this.animTime * 0.45) * 2.4, 4.9, 8.6);
    this.camera.lookAt(0, 2.0, -9.0);
  }

  private _updateCutscene(rawDt: number): void {
    if (!this.activeCutscene) return;
    if (this.obstacles.length > 0) {
      this._clearAllObstaclesForStage();
    }
    const snap = getMilestoneAtDistance(this.distance);

    this.world.updateWorld(rawDt * 0.25, this.animTime, 4, snap.milestone.biome);
    this.audio.update(0.85);

    const beat = this.activeCutscene.def.beats[this.activeCutscene.beatIndex];
    if (this.activeCutscene.inputLock > 0) {
      this.activeCutscene.inputLock = Math.max(0, this.activeCutscene.inputLock - rawDt);
    }

    // Pose characters dramatically for the cutscene!
    this.rialRig.root.position.set(this.playerX, 0, 0);
    this.rialRig.update(
      {
        time: this.animTime,
        pace: 'stop',
        speedNorm: 0,
        isGrounded: true,
        vy: 0,
        isRolling: false,
        rollProgress: 0,
        isLunging: false,
        isInvuln: false,
        hasShield: this.hasShield,
        hasMagnet: false,
        isSpaceEra: snap.milestone.chapterId >= 3,
        isJetpackEra: snap.milestone.chapterId >= 2,
        bankAngle: 0,
        stumbleTimer: 0,
        shockLevel: beat.voiceMood === 'rial_shock' ? 1 : 0.3,
      },
      0
    );

    this.dollarRig.root.position.set(0, 0, -10.5);
    const dMode: DollarBehaviorMode =
      beat.voiceMood === 'panic' ? 'caught' : beat.speaker === 'dollar' ? 'taunting' : 'fleeing';
    this.dollarRig.update(rawDt, this.animTime, dMode, 0);
    const cutsceneDollPhase =
      beat.cameraMode === 'doll_tower' ? 'red' : this.activeCutscene.def.id === 'doll_4200' ? 'warning' : 'none';
    this.dollRig.update(rawDt, this.animTime, cutsceneDollPhase);

    // Dynamic 3D Cinema Camera Choreography!
    const targetPos = new THREE.Vector3();
    const targetLook = new THREE.Vector3();
    const orbit = Math.sin(this.animTime * 0.85);

    switch (beat.cameraMode) {
      case 'hero_closeup':
        targetPos.set(this.playerX + 2.2 + orbit * 0.6, 2.5, -3.4);
        targetLook.set(this.playerX, 1.85, 0);
        break;
      case 'dollar_closeup':
        targetPos.set(2.4 + orbit * 0.8, 3.1, -5.2);
        targetLook.set(0, 2.1, -10.5);
        break;
      case 'doll_tower':
        targetPos.set(3.2, 5.2, -16);
        targetLook.set(0, 6.2, -44);
        break;
      case 'overhead_dramatic':
        targetPos.set(6.5, 9.5, 4.0);
        targetLook.set(0, 2.0, -9.0);
        break;
      case 'cosmos_orbit':
        targetPos.set(Math.sin(this.animTime * 0.9) * 8.5, 5.2, -4.5 + Math.cos(this.animTime * 0.9) * 8.5);
        targetLook.set(0, 2.1, -7.0);
        break;
      default: // wide_standoff
        targetPos.set(5.4, 3.6, 4.8);
        targetLook.set(0, 1.9, -6.0);
        break;
    }

    this.camPos.lerp(targetPos, Math.min(1, rawDt * 4.5));
    this.camLook.lerp(targetLook, Math.min(1, rawDt * 5.0));
    this.camera.position.copy(this.camPos);
    this.camera.lookAt(this.camLook);
  }

  private _updatePlaying(dt: number, rawDt: number): void {
    const snap = getMilestoneAtDistance(this.distance);
    const m = snap.milestone;

    // 1. Determine target forward speed based on Pace (Stop / Walk / Jog / Run) + Chapter + Lunge!
    const eraBaseRunSpeed = Math.min(35, 19.5 + m.chapterId * 2.4 + (snap.isInfinite ? Math.min(7, (this.distance - TURNING_POINT_300K_DISTANCE) * 0.0025) : 0));
    let targetSpeed = 0;
    if (this.lungeTimer > 0) {
      targetSpeed = eraBaseRunSpeed * 1.68;
    } else if (this.paceState === 'run') {
      targetSpeed = eraBaseRunSpeed;
    } else if (this.paceState === 'jog') {
      targetSpeed = eraBaseRunSpeed * 0.64;
    } else if (this.paceState === 'walk') {
      targetSpeed = 7.2;
    } else {
      targetSpeed = 0;
    }

    // Smooth acceleration & ultra-snappy braking when stopping!
    const accel = targetSpeed === 0 ? 38 : targetSpeed > this.forwardSpeed ? 15 : 22;
    this.forwardSpeed += (targetSpeed - this.forwardSpeed) * Math.min(1, dt * accel);
    if (targetSpeed === 0 && this.forwardSpeed < 0.6) this.forwardSpeed = 0;

    // Advance distance & score (gating chapter / Infinite Wave 1 transitions until all current dialogues complete!)
    const distStep = this.forwardSpeed * dt;
    const prevSnap = getMilestoneAtDistance(this.distance);
    let nextDistance = this.distance + distStep;
    const nextSnap = getMilestoneAtDistance(nextDistance);
    const crossingChapter = nextSnap.milestone.chapterId !== this.currentChapterId;
    const crossingInfiniteLoop = !this.infiniteWelcomeShown && nextDistance >= INFINITE_WAVE_1_END_DISTANCE;

    if ((crossingChapter || crossingInfiniteLoop) && this._hasPendingChapterDialogues()) {
      const boundaryDist = crossingChapter
        ? prevSnap.milestone.endDistance - 0.05
        : INFINITE_WAVE_1_END_DISTANCE - 0.05;
      nextDistance = Math.max(this.distance, boundaryDist);
    }

    this.distance = nextDistance;
    const activeSnap = getMilestoneAtDistance(this.distance);
    const activeM = activeSnap.milestone;

    if (!this.infiniteWelcomeShown && !this._hasPendingChapterDialogues() && this.distance >= INFINITE_WAVE_1_END_DISTANCE) {
      this._triggerInfiniteWelcome();
      return;
    }

    if (this.runMode === 'manual' && this.paceState === 'run') {
      this.manualRunDistance += distStep;
      if (this.manualRunDistance >= 100) {
        this._unlockAchievement('manual_runner');
      }
    }

    const mult = 1 + Math.min(5, Math.floor(this.combo / 5)) + this.dollarTagsThisRun;
    if (this.forwardSpeed > 1) {
      this.score += distStep * 2.2 * mult;
    }

    // Track best historical price & distance achievements
    if (activeSnap.displayPrice > this.saveData.bestPrice) {
      this.saveData.bestPrice = Math.round(activeSnap.displayPrice);
    }
    if (this.distance > this.saveData.bestDistance) {
      this.saveData.bestDistance = Math.round(this.distance);
    }
    if (activeSnap.displayPrice >= 10000) this._unlockAchievement('reach_10k');
    if (activeSnap.displayPrice >= 100000) this._unlockAchievement('reach_100k');
    if (activeSnap.displayPrice >= 1000000) this._unlockAchievement('reach_1m');

    // Detect crossing the 300,000 Toman Mid-Game Turning Point!
    if (!this.reached300kThisRun && this.distance >= TURNING_POINT_300K_DISTANCE - 10) {
      this.reached300kThisRun = true;
      this.saveData.unlockedChapter = CHAPTERS.length - 1;
      this._persistSave();
      this._unlockAchievement('reach_300k');
      this.world.spawnBurst(0, 3, -8, 45, [0xfacc15, 0xf43f5e, 0x38bdf8, 0xc084fc], 14, 12, 1.4);
      this.audio.playCelebrate();
    }

    // Audio mood adapts to stopped idle vs current inflation phase!
    const musicMood = this.paceState === 'stop' && this.dollEvent.phase === 'none' ? 'stopped_idle' : activeM.phase;
    this.audio.setMood(musicMood);
    this.audio.update(this.lungeTimer > 0 ? 1.25 : this.paceState === 'walk' ? 0.78 : this.paceState === 'jog' ? 0.9 : 1.0);

    // 2. Milestone Transitions!
    if (activeM.index !== this.lastMilestoneIdx) {
      this.lastMilestoneIdx = activeM.index;
      this._onMilestoneEnter(activeM, false);
      // CRITICAL: If milestone entered a 3D Cutscene, stop this gameplay frame immediately so spawner/obstacles don't run on frame 0!
      if ((this.gameState as GameState) !== 'playing') return;
    }

    // 3. Update Timers
    if (this.turboCooldown > 0) this.turboCooldown = Math.max(0, this.turboCooldown - dt);
    if (this.forwardSpeed > 6) {
      this.turbo = Math.min(100, this.turbo + dt * (0.28 + (this.saveData.upgrades.sneakers || 0) * 0.07));
    }
    if (this.lungeTimer > 0) this.lungeTimer = Math.max(0, this.lungeTimer - dt);
    if (this.invulnTimer > 0) this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    if (this.stumbleTimer > 0) this.stumbleTimer = Math.max(0, this.stumbleTimer - dt);
    if (this.magnetTimer > 0) this.magnetTimer = Math.max(0, this.magnetTimer - dt);
    if (this.rollTimer > 0) this.rollTimer = Math.max(0, this.rollTimer - dt);
    if (this.jumpBuffer > 0) this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.comboTimer > 0) {
      this.comboTimer -= dt;
      if (this.comboTimer <= 0) this.combo = 0;
    }
    const voiceStillPlaying = this.audio.isDialoguePlaying();
    if (this.dialogue) {
      this.dialogue.timer -= rawDt;
      // Never hide or cut off the dialogue banner while its Persian voice is still speaking!
      if (voiceStillPlaying) {
        this.dialogue.timer = Math.max(this.dialogue.timer, 0.35);
      } else if (this.dialogue.timer <= 0) {
        this.dialogue = null;
        this.isCatchDialogueActive = false;
      }
    }
    // Resume any dialogue that was smoothly paused when catching Mr. Dollar BEFORE advancing queued lines!
    if (this.suspendedDialogue && !voiceStillPlaying) {
      if (this.dialogue && this.dialogue.timer > 0.18) {
        this.dialogue.timer = 0.18;
      }
      if (!this.dialogue) {
        this.dialogueQueuePause += rawDt;
        if (this.dialogueQueuePause >= 0.1) {
          const saved = this.suspendedDialogue;
          this.suspendedDialogue = null;
          this.dialogueQueuePause = 0;
          this._resumeSuspendedDialogue(saved);
        }
      }
    } else if (!this.suspendedDialogue) {
      // Keep queued dialogues intact; only wait for the doll's own Red-Light announcement once her warning has started.
      const holdQueueForDollRed =
        this.dollEvent.phase === 'red' ||
        (this.dollEvent.phase === 'warning' && this.dollEvent.introStarted);
      if (this.dialogueQueue.length > 0 && !voiceStillPlaying && !holdQueueForDollRed) {
        if (this.dialogue && this.dialogue.timer > 0.25) {
          this.dialogue.timer = 0.25;
        }
        if (!this.dialogue) {
          this.dialogueQueuePause += rawDt;
          if (this.dialogueQueuePause >= 0.1) {
            const nextD = this.dialogueQueue[0];
            if (!this.audio.isDialoguePlaying()) {
              this.dialogueQueue.shift();
              this.dialogueQueuePause = 0;
              this._showDialogue(nextD.speaker, nextD.speakerName, nextD.avatar, nextD.text, nextD.duration, true, nextD.mood, false);
            }
          }
        }
      } else if (this.dialogueQueue.length === 0) {
        this.dialogueQueuePause = 0;
      }
    }
    if (this.chapterBanner) {
      this.chapterBanner.timer -= rawDt;
      if (this.chapterBanner.timer <= 0) this.chapterBanner = null;
    }
    if (this.achievementToast) {
      this.achievementToast.timer -= rawDt;
      if (this.achievementToast.timer <= 0) this.achievementToast = null;
    }
    if (this.turningPointBanner) {
      this.turningPointBanner.timer -= rawDt;
      if (this.turningPointBanner.timer <= 0) this.turningPointBanner = null;
    }

    // 4. Update World Scenery
    this.world.updateWorld(dt, this.animTime, this.forwardSpeed, activeM.biome);

    // 5. Update Player Physics & Roof Support
    this._updatePlayerPhysics(dt, activeM);

    // 6. Update Red-Light Doll Challenge
    this._updateDollEvent(dt, rawDt);

    // 7. Spawn & Update Obstacles, Collectibles, Psychological Barriers FIRST so Mr. Dollar sees exact same-frame obstacle positions!
    this._updateSpawner(dt, distStep, activeM);
    this._updateBarrier(dt);
    this._updateCollectibles(dt);
    this._updateObstacles(dt);

    // If a cutscene was waiting for nearby obstacles AND any active voice/doll event to finish cleanly, launch it now on a spotless stage!
    if (this.pendingCutsceneId) {
      this.pendingCutsceneWait += rawDt;
      const trackReady = !this._hasObstaclesOnTrack() || this.pendingCutsceneWait >= 2.8;
      const voiceReady =
        (!this.audio.isDialoguePlaying() && !this.dialogue && this.dialogueQueue.length === 0 && !this.suspendedDialogue) ||
        this.pendingCutsceneWait >= 12.0;
      const dollReady = this.dollEvent.phase === 'none';
      if (trackReady && voiceReady && dollReady) {
        const id = this.pendingCutsceneId;
        this.pendingCutsceneId = null;
        this.pendingCutsceneWait = 0;
        this._startCutscene(id);
        if ((this.gameState as GameState) !== 'playing') return;
      }
    }

    // 8. Update Mr. Dollar "گرگم به هوا" AI + Full 3D Obstacle Physics (Jump / Duck / Train Roofs / Dodge!)
    this._updateDollarAI(dt, rawDt, activeM);

    // 9. Update Dynamic Subway Surfers Camera
    this._updateGameplayCamera(rawDt, activeM);
  }

  private _hasPendingChapterDialogues(): boolean {
    return (
      this.dialogue !== null ||
      this.audio.isDialoguePlaying() ||
      this.dialogueQueue.length > 0 ||
      this.suspendedDialogue !== null ||
      this.dollEvent.phase !== 'none' ||
      this.pendingDollFreeze ||
      this.pendingCutsceneId !== null ||
      this.pendingBarrier !== null ||
      (this.barrier !== null && !this.barrier.smashed)
    );
  }

  private _onMilestoneEnter(m: Milestone, isInitial: boolean): void {
    // Chapter checkpoint unlock!
    if (m.chapterId !== this.currentChapterId && !isInitial) {
      this.currentChapterId = m.chapterId;
      const ch = CHAPTERS[m.chapterId];
      if (ch && ch.id > this.saveData.unlockedChapter) {
        this.saveData.unlockedChapter = ch.id;
        this._persistSave();
      }
      if (ch) {
        this.chapterBanner = {
          title: ch.name,
          subtitle: ch.subtitle,
          color: ch.color,
          timer: 3.4,
        };
      }
      this.audio.playCelebrate();
      this.score += 600;
      this.onPopup('🏁 چک‌پوینت فصل جدید ذخیره شد! +۶۰۰', '#22e58b');
    }

    // Vehicle evolution!
    if (m.vehicle !== this.lastVehicle) {
      this.lastVehicle = m.vehicle;
      this.dollarRig.setVehicle(m.vehicle);
      if (!isInitial) {
        this.audio.playVehicleChange(m.vehicle);
        this.world.spawnBurst(this.dollarX, 1.6, this.dollarZ, 22, [0x22e58b, 0xfacc15, 0xffffff], 8, 6, 1.1);
      }
    }
    this.dollarRig.setCoronaMask(m.gag === 'corona');

    const cutPref = this.saveData.settings.cutscenes;
    const willPlayFullCutscene = Boolean(
      m.cutsceneId && (cutPref === 'full' || (cutPref === 'fast' && m.cutsceneId === 'turning_point_300k'))
    );

    // Psychological Barrier Wall!
    // If this milestone ALSO opens a full cutscene or Red-Light Doll, queue the barrier so it appears cleanly right AFTER!
    if (m.barrier && (!isInitial || Boolean(m.cutsceneId))) {
      const sub = `${toPersianDigits(m.date)} • ${formatToman(m.price)} تومان`;
      if (willPlayFullCutscene || m.gag === 'doll_freeze') {
        this.pendingBarrier = { label: m.barrier, subLabel: sub };
      } else {
        this._spawnBarrier(m.barrier, sub);
      }
    }

    // Cooldown Coin Rain Celebration!
    if (m.gag === 'celebrate' && !isInitial) {
      this.audio.playCelebrate();
      for (let i = 0; i < 10; i++) {
        const lane = i % 3;
        this._addCollectible('coin', lane, 1.0 + Math.sin(i * 0.7) * 0.5, -24 - i * 3.8);
      }
    }

    // After all story/wave-1 dialogues end in Pure Infinite Mode, no story, cutscene, or doll dialogues repeat!
    if (this.infiniteNoMoreStoryDialogues) {
      return;
    }

    // Cutscene or readable comic Dialogue Banner!
    let dollIntroText: string | null = null;
    if (m.cutsceneId) {
      // Never cut into a cutscene while obstacles remain on track or current voice/doll hasn't finished!
      if (!isInitial && willPlayFullCutscene && (this._hasObstaclesOnTrack() || this.audio.isDialoguePlaying() || this.dialogueQueue.length > 0 || this.suspendedDialogue !== null || this.dollEvent.phase !== 'none')) {
        this.pendingCutsceneId = m.cutsceneId;
        this.pendingCutsceneWait = 0;
      } else {
        this._startCutscene(m.cutsceneId);
      }
      if (!willPlayFullCutscene && cutPref === 'fast') {
        dollIntroText = CUTSCENES[m.cutsceneId]?.beats[0]?.text ?? null;
      }
    } else {
      const spInfo = this._speakerMeta(m.speaker);
      const mood = m.speaker === 'dollar' ? 'taunt' : m.speaker === 'doll' ? 'doll' : 'normal';
      this._playOrEnqueueDialogue(m.speaker, spInfo.name, spInfo.avatar, m.dialogue, 5.5, mood);
      if (m.gag === 'doll_freeze') {
        dollIntroText = m.dialogue;
      }
    }

    // Red-Light Central Bank Doll Event (ارز جهانگیری ۴,۲۰۰)!
    if (m.gag === 'doll_freeze' && (!isInitial || Boolean(m.cutsceneId))) {
      if (willPlayFullCutscene) {
        this.pendingDollFreeze = true;
      } else {
        this._beginDollEvent(dollIntroText);
      }
    }
  }

  private _speakerMeta(s: Milestone['speaker']): { name: string; avatar: string } {
    switch (s) {
      case 'dollar': return { name: 'آقای دلار', avatar: '💵' };
      case 'doll': return { name: 'عروسکِ ارز جهانگیری (۴۲۰۰)', avatar: '🤖' };
      case 'narrator': return { name: 'گزارشگر بازار', avatar: '📡' };
      default: return { name: 'عمو ریال', avatar: '🧔' };
    }
  }

  private _enqueueDialogue(
    item: {
      speaker: DialogueBannerState['speaker'];
      speakerName: string;
      avatar: string;
      text: string;
      duration: number;
      mood: string;
    },
    toFront = false
  ): void {
    if (this.dialogue?.text === item.text || this.dialogueQueue.some((q) => q.text === item.text)) {
      return;
    }
    this.audio.preloadDialogue(item.text);
    if (toFront) {
      this.dialogueQueue.unshift(item);
    } else {
      this.dialogueQueue.push(item);
    }
  }

  private _playOrEnqueueDialogue(
    speaker: DialogueBannerState['speaker'],
    speakerName: string,
    avatar: string,
    text: string,
    duration = 5.5,
    mood = 'normal',
    toFront = false
  ): void {
    this.audio.preloadDialogue(text);
    const busy =
      this.audio.isDialoguePlaying() ||
      (this.dialogue !== null && this.dialogue.timer > 0.35) ||
      this.suspendedDialogue !== null ||
      this.dialogueQueue.length > 0;
    if (!busy && !this.pendingCutsceneId) {
      this._showDialogue(speaker, speakerName, avatar, text, duration, true, mood, false);
    } else {
      this._enqueueDialogue({ speaker, speakerName, avatar, text, duration, mood }, toFront);
    }
  }

  private _hasActiveStoryLock(): boolean {
    return (
      this.dialogue !== null ||
      this.suspendedDialogue !== null ||
      this.dialogueQueue.length > 0 ||
      this.dollEvent.phase !== 'none' ||
      this.pendingCutsceneId !== null ||
      this.activeCutscene !== null
    );
  }

  private _canPlayBackgroundBubbleVoice(): boolean {
    return !this.infiniteNoMoreStoryDialogues && !this._hasActiveStoryLock() && !this.audio.isDialoguePlaying();
  }

  private _speakBubbleVoice(text: string, mood = 'taunt'): void {
    if (!this._canPlayBackgroundBubbleVoice()) return;
    this.audio.speakDialogue('dollar', text, mood, false);
  }

  private _showSyncedBackgroundBubble(text: string, duration: number, mood = 'taunt'): void {
    if (!this._canPlayBackgroundBubbleVoice()) return;
    this._setDollarBubble(text, duration);
    this.audio.speakDialogue('dollar', text, mood, false);
  }

  private _triggerInteractiveDollarBubble(text: string, duration: number, mood = 'taunt'): void {
    if (this.infiniteNoMoreStoryDialogues || this._hasActiveStoryLock()) return;
    this._setDollarBubble(text, duration);
    if (this.audio.isDialoguePlaying()) {
      // Smoothly crossfade out Mr. Dollar's prior background bubble voice so new stop/resume lines never go silent!
      this.audio.pauseCurrentDialogueSmoothly();
      this.audio.speakDialogue('dollar', text, mood, true, 0.04, 0.06);
    } else {
      this.audio.speakDialogue('dollar', text, mood, false);
    }
  }

  private _resumeSuspendedDialogue(saved: {
    banner: DialogueBannerState;
    voice: SuspendedDialogueVoice | null;
  }): void {
    this.isCatchDialogueActive = false;
    this.dialogue = {
      ...saved.banner,
      timer: Math.max(1.8, saved.banner.timer),
    };
    if (saved.voice) {
      this.audio.resumeDialogueVoice(saved.voice, 0.16);
    }
  }

  private _showDialogue(
    speaker: DialogueBannerState['speaker'],
    speakerName: string,
    avatar: string,
    text: string,
    duration = 5.5,
    speak = true,
    mood = 'normal',
    allowInterrupt = false,
    delaySec = 0,
    fadeInSec = 0.03
  ): void {
    if (!allowInterrupt && (this.audio.isDialoguePlaying() || (this.dialogue && this.dialogue.timer > 0.35))) {
      return;
    }
    this.dialogue = { speaker, speakerName, avatar, text, timer: duration, maxTimer: duration };
    if (speak) {
      this.audio.speakDialogue(speaker, text, mood, allowInterrupt, delaySec, fadeInSec);
    }
  }

  // ==================== PLAYER PHYSICS ====================
  private _computeSupportGroundY(): { groundY: number; isRoof: boolean } {
    let supportY = 0;
    let isRoof = false;

    for (const ob of this.obstacles) {
      if (ob.kind !== 'train' && ob.kind !== 'train_ramp') continue;
      if (Math.abs(this.playerX - ob.x) > 1.35) continue;

      const halfLen = ob.length * 0.5;
      const frontZ = ob.z + halfLen;
      const backZ = ob.z - halfLen;

      // On top of train body!
      if (0 <= frontZ + 0.5 && 0 >= backZ - 0.5) {
        if (this.playerY >= TRAIN_ROOF_Y - 0.85) {
          supportY = Math.max(supportY, TRAIN_ROOF_Y);
          isRoof = true;
        }
      }

      // Climbing the front yellow boarding ramp!
      if (ob.hasRamp) {
        const rampStartZ = frontZ + ob.rampLen;
        if (0 <= rampStartZ + 0.4 && 0 >= frontZ - 0.3) {
          const t = Math.max(0, Math.min(1, (rampStartZ - 0) / ob.rampLen));
          const rampY = t * TRAIN_ROOF_Y;
          if (this.playerY >= rampY - 1.1) {
            supportY = Math.max(supportY, rampY);
            isRoof = true;
          }
        }
      }
    }

    return { groundY: supportY, isRoof };
  }

  private _enforcePlayerSolidWalls(prevX: number): void {
    if (this.lungeTimer > 0) return;
    const isRolling = this.rollTimer > 0;
    for (const ob of this.obstacles) {
      const halfL = ob.length * 0.5;
      const frontZ = ob.z + halfL;
      const backZ = ob.z - halfL;

      let blockingHeight = -1;
      if (ob.kind === 'train' || ob.kind === 'train_ramp') {
        if (0 <= frontZ + 0.7 && 0 >= backZ - 0.7) {
          blockingHeight = TRAIN_ROOF_Y - 0.6;
        } else if (ob.hasRamp) {
          const rampStartZ = frontZ + ob.rampLen;
          if (0 <= rampStartZ + 0.25 && 0 >= frontZ - 0.1) {
            const t = Math.max(0, Math.min(1, (rampStartZ - 0) / ob.rampLen));
            const rampH = t * TRAIN_ROOF_Y;
            if (rampH > 0.4) blockingHeight = rampH - 0.35;
          }
        }
      } else if (ob.kind === 'overhead') {
        if (0 <= frontZ + 0.75 && 0 >= backZ - 0.75 && !isRolling && this.playerY < 2.55) {
          blockingHeight = 2.55;
        }
      } else if (0 <= frontZ + 0.75 && 0 >= backZ - 0.75) {
        blockingHeight = ob.height - 0.1;
      }

      if (blockingHeight < 0 || this.playerY >= blockingHeight) continue;

      const minSepX = ob.width * 0.5 + 0.5;
      const wasOutside = Math.abs(prevX - ob.x) >= minSepX - 0.15;
      if (Math.abs(this.playerX - ob.x) < minSepX && (wasOutside || (this.paceState === 'stop' && this.forwardSpeed < 5.0))) {
        const pushDir = prevX < ob.x ? -1 : prevX > ob.x ? 1 : this.prevLane < ob.lane ? -1 : 1;
        this.playerX = ob.x + pushDir * minSepX;
        if (this.lane === ob.lane) {
          this.lane = Math.max(0, Math.min(2, ob.lane + pushDir));
        }
      }
    }
  }

  private _updatePlayerPhysics(dt: number, m: Milestone): void {
    // Smooth Subway Surfers lane glide with hard lateral solid-wall enforcement!
    const prevX = this.playerX;
    const targetX = LANE_X[this.lane];
    this.playerX += (targetX - this.playerX) * Math.min(1, dt * 15.5);
    this._enforcePlayerSolidWalls(prevX);
    this.bankAngle += (0 - this.bankAngle) * Math.min(1, dt * 10);

    const { groundY, isRoof } = this._computeSupportGroundY();

    // Gravity & vertical position
    const gravity = 41.0;
    this.playerVy -= gravity * dt;
    this.playerY += this.playerVy * dt;

    if (this.playerY <= groundY) {
      this.playerY = groundY;
      this.playerVy = 0;
      this.isGrounded = true;
      this.onTrainRoof = isRoof && groundY > 2.2;
      this.jumpsLeft = 2;
      this.coyoteTimer = 0.11;

      if (this.onTrainRoof) {
        this._unlockAchievement('roof_runner');
      }

      if (this.jumpBuffer > 0 && this.dollEvent.phase !== 'red') {
        this._tryExecuteJump();
      }
    } else {
      this.isGrounded = false;
      this.onTrainRoof = false;
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    // Footstep SFX synced with running pace!
    if (this.isGrounded && this.forwardSpeed > 2.5 && this.rollTimer <= 0 && this.lungeTimer <= 0) {
      this.footstepAccum += dt * (this.forwardSpeed / 18);
      if (this.footstepAccum >= 0.24) {
        this.footstepAccum = 0;
        this.audio.playFootstep(this.onTrainRoof);
      }
    }

    // Idle panting sound occasionally when stopped
    if (this.paceState === 'stop' && this.forwardSpeed < 0.5) {
      this.pantTimer += dt;
      if (this.pantTimer > 4.2) {
        this.pantTimer = 0;
        this.audio.playRialPant();
      }
    } else {
      this.pantTimer = 0;
    }

    // Update 3D Rig
    this.rialRig.root.position.set(this.playerX, this.playerY, 0);
    const shockLevel = Math.min(1, Math.max(0, (Math.log10(Math.max(792, m.price)) - 2.9) / 2.6));
    this.rialRig.update(
      {
        time: this.animTime,
        pace:
          this.forwardSpeed < 1.2
            ? 'stop'
            : this.forwardSpeed < 9.5
              ? 'walk'
              : this.paceState === 'jog' && this.lungeTimer <= 0
                ? 'jog'
                : 'run',
        speedNorm: Math.min(1, this.forwardSpeed / 32),
        isGrounded: this.isGrounded,
        vy: this.playerVy,
        isRolling: this.rollTimer > 0,
        rollProgress: this.rollTimer > 0 ? 1 - this.rollTimer / this.rollDuration : 0,
        isLunging: this.lungeTimer > 0,
        isInvuln: this.invulnTimer > 0,
        hasShield: this.hasShield,
        hasMagnet: this.magnetTimer > 0,
        isSpaceEra: m.chapterId >= 3,
        isJetpackEra: m.chapterId >= 2,
        bankAngle: this.bankAngle,
        stumbleTimer: this.stumbleTimer,
        shockLevel,
      },
      groundY
    );
  }

  // ==================== MR. DOLLAR "گرگم به هوا" AI ====================
  private _updateDollarAI(dt: number, rawDt: number, m: Milestone): void {
    if (this.dollarBubbleTimer > 0) this.dollarBubbleTimer -= rawDt;
    if (this.dollarTauntCooldown > 0) this.dollarTauntCooldown -= rawDt;

    // 1. If currently CAUGHT / TAGGED by Uncle Rial!
    if (this.dollarMode === 'caught') {
      this.dollarStateTimer -= rawDt;
      // Keep Dollar shaking right in front of Uncle Rial at safe vertical height during the comic grab!
      this.dollarX += (this.playerX - this.dollarX) * Math.min(1, rawDt * 12);
      this.dollarZ += (-2.8 - this.dollarZ) * Math.min(1, rawDt * 10);
      this.dollarGroundY = this._computeDollarSupportGroundY(this.dollarX, this.dollarZ, Math.max(this.playerY, this.dollarY));
      const targetCatchY = Math.max(this.playerY, this.dollarGroundY);
      this.dollarY += (targetCatchY - this.dollarY) * Math.min(1, rawDt * 12);
      this.dollarVy = 0;
      if (this.dollarStateTimer <= 0) {
        // He slips out of our hands and rockets ahead!
        this.dollarMode = 'zooming';
        this.dollarStateTimer = 1.15;
        const escLine = pickRandom(DOLLAR_ESCAPE_LINES);
        this._setDollarBubble(escLine, 3.0);
        this._speakBubbleVoice(escLine, 'laugh');
        this.world.spawnBurst(this.dollarX, this.dollarY + 1.5, this.dollarZ, 24, [0x22e58b, 0xfacc15, 0xffffff], 9, 7, 1.0);
      }
      this._syncDollarRig(dt);
      return;
    }

    // 2. Zooming away after escaping or booping!
    if (this.dollarMode === 'zooming') {
      this.dollarStateTimer -= dt;
      this.dollarZ += (-20 - this.dollarZ) * Math.min(1, dt * 4.5);
      if (this.dollarStateTimer <= 0) {
        this.dollarMode = 'fleeing';
      }
      this._updateDollarObstaclePhysics(dt, m);
      this._syncDollarRig(dt);
      return;
    }

    // 3. Red-Light Doll Freeze!
    // During Jahangiri Doll alert, freeze Mr. Dollar on Red Light OR as soon as Uncle Rial hits Stop!
    const shouldFreezeForDoll =
      this.dollEvent.phase === 'red' || (this.dollEvent.phase !== 'none' && this.paceState === 'stop');
    if (shouldFreezeForDoll) {
      this.dollarMode = 'frozen';
      this.idleStopTimer = 0;
      this.dollarRollTimer = 0;
      const supportY = this._computeDollarSupportGroundY(this.dollarX, this.dollarZ, this.dollarY);
      this.dollarGroundY = supportY;
      if (this.dollarY > supportY) {
        this.dollarVy -= 41.0 * dt;
        this.dollarY += this.dollarVy * dt;
        if (this.dollarY <= supportY) {
          this.dollarY = supportY;
          this.dollarVy = 0;
          this.dollarGrounded = true;
        }
      } else {
        this.dollarY = supportY;
        this.dollarVy = 0;
        this.dollarGrounded = true;
      }
      this._syncDollarRig(dt);
      return;
    }

    // 4. Check if Uncle Rial STOPPED (triggers hilarious brake → taunt → sneak back → poke routine!)
    const playerIsStopped = this.paceState === 'stop' && this.forwardSpeed < 1.2 && this.dollEvent.phase === 'none';

    if (playerIsStopped) {
      this.idleStopTimer += rawDt;

      if (this.dollarMode === 'frozen') {
        this.dollarMode = 'fleeing';
      }

      if (this.dollarMode === 'fleeing') {
        // Pull away slightly first, then realize Uncle Rial stopped!
        this.dollarZ -= 9.0 * dt;
        if (this.idleStopTimer >= 0.7 || this.dollarZ <= -22) {
          this.dollarMode = 'braking';
          this.dollarStateTimer = 0.55;
          this.audio.playCarBrakeSkid();
          this.world.spawnBurst(this.dollarX, 0.3, this.dollarZ, 12, [0xe2e8f0, 0xfef08a], 4, 2, 0.8);
          for (const line of DOLLAR_TAUNT_LINES) this.audio.preloadDialogue(line);
          for (const line of DOLLAR_SNEAK_BACK_LINES) this.audio.preloadDialogue(line);
          this.audio.preloadDialogue('اِه بیدار شد!! فرار کن!! 😱');
          this.audio.preloadDialogue('آها اومدی؟! بپر دنبالم! 😎');
        }
      } else if (this.dollarMode === 'braking') {
        this.dollarStateTimer -= rawDt;
        // Wait briefly if a story dialogue is finishing so the taunt bubble + audio appear together,
        // without blocking Stop-and-Ambush too long if a multi-line chapter dialogue is playing.
        if (this.dollarStateTimer <= 0 && (!this._hasActiveStoryLock() || this.dollarStateTimer <= -1.6)) {
          this.dollarMode = 'taunting';
          this.dollarStateTimer = 2.6;
          this.dollarLane = this._pickBestLaneForDollar(this.lane, this.dollarZ, false);
          const taunt = pickRandom(DOLLAR_TAUNT_LINES);
          this._triggerInteractiveDollarBubble(taunt, 3.6, 'taunt');
        }
      } else if (this.dollarMode === 'taunting') {
        this.dollarStateTimer -= rawDt;
        this.dollarLane = this._pickBestLaneForDollar(this.lane, this.dollarZ, false);
        // Drift gently in view (-15..-19)
        this.dollarZ += (-16.5 - this.dollarZ) * Math.min(1, dt * 3);
        const tauntVoiceDone = !this.audio.isDialoguePlaying() || this.dollarStateTimer <= -3.0;
        if (this.dollarStateTimer <= 0 && tauntVoiceDone) {
          // Now he gets curious & tiptoes slowly BACK toward Uncle Rial!!
          this.dollarMode = 'sneaking_back';
          const sneakLine = pickRandom(DOLLAR_SNEAK_BACK_LINES);
          this.audio.playDollarSneak();
          this._triggerInteractiveDollarBubble(sneakLine, 3.8, 'taunt');
        }
      } else if (this.dollarMode === 'sneaking_back') {
        // Cute slow tiptoe approaching Uncle Rial (steering around any parked trains cleanly!)
        this.dollarLane = this._pickBestLaneForDollar(this.lane, this.dollarZ, false);
        this.dollarZ += 3.9 * dt; // Moves from -16.5 towards -4.5!
        if (this.dollarZ >= -4.8) {
          this.dollarZ = -4.8;
          this.dollarMode = 'poking';
          this.dollarStateTimer = 3.2; // Generous window for player to AMBUSH him!
          const pokeLine = pickRandom(DOLLAR_POKE_LINES);
          this._showSyncedBackgroundBubble(pokeLine, 3.2, 'taunt');
        }
      } else if (this.dollarMode === 'poking') {
        this.dollarLane = this._pickBestLaneForDollar(this.lane, this.dollarZ, false);
        this.dollarZ = -4.6 + Math.sin(this.animTime * 8) * 0.45;
        this.dollarStateTimer -= rawDt;
        if (this.dollarStateTimer <= 0) {
          // Player waited too long! He boops Uncle Rial's nose and zooms off laughing!
          this.dollarMode = 'zooming';
          this.dollarStateTimer = 1.25;
          const boop = pickRandom(DOLLAR_BOOP_ESCAPE_LINES);
          this.audio.playDollarBoop();
          this._triggerInteractiveDollarBubble(boop, 3.0, 'laugh');
          this.onPopup('👃 بوق زد رو دماغت در رفت!! 😂', '#facc15');
        }
      }
    } else {
      // Uncle Rial IS MOVING (Walk or Run or Lunge)!
      this.idleStopTimer = 0;

      // If player resumed running while Dollar was taunting/sneaking/poking!
      if (this.dollarMode === 'poking' || (this.dollarMode === 'sneaking_back' && this.dollarZ > -8.0)) {
        // Catch him immediately if lunging OR very close!
        if (this.lungeTimer > 0 || this.dollarZ > -6.5) {
          this.wasAmbushCatch = true;
          this._triggerDollarCaught();
          this._syncDollarRig(dt);
          return;
        } else {
          // He gets startled and dashes back to fleeing!
          this.dollarMode = 'fleeing';
          this._triggerInteractiveDollarBubble('اِه بیدار شد!! فرار کن!! 😱', 2.2, 'panic');
        }
      } else if (this.dollarMode === 'braking' || this.dollarMode === 'taunting' || this.dollarMode === 'sneaking_back') {
        this.dollarMode = 'fleeing';
        this._triggerInteractiveDollarBubble('آها اومدی؟! بپر دنبالم! 😎', 2.0, 'taunt');
      } else if (this.dollarMode === 'frozen') {
        this.dollarMode = 'fleeing';
      }

      // Dynamic chase distance!
      // - In Cooldown phase, Dollar slows down and drifts super close (-8.5) so you can catch him!
      // - In Turbo Lunge, Uncle Rial rapidly closes the gap!
      // - In Walk mode, Dollar stretches further ahead (-25) and occasionally drops a cheeky taunt!
      let targetZ = m.phase === 'cooldown' ? -8.5 : m.phase === 'calm' ? -12.5 : -15.5;
      if (this.paceState === 'walk') {
        targetZ = -24.5;
        if (this.dollarTauntCooldown <= 0) {
          this.dollarTauntCooldown = 6.0;
          const t = pickRandom(DOLLAR_TAUNT_LINES);
          this._showSyncedBackgroundBubble(t, 3.6, 'taunt');
        }
      } else if (this.paceState === 'jog') {
        targetZ = -18.0;
      }

      if (this.lungeTimer > 0) {
        // Turbo Lunge aggressively reels Mr. Dollar right into grabbing distance!
        this.dollarZ += 16.5 * dt;
        // Pull towards player's lane slightly during lunge if close so catching feels epic and fair!
        if (this.dollarZ > -8.0 && Math.abs(this.dollarX - this.playerX) < 3.6) {
          this._triggerDollarCaught();
          this._syncDollarRig(dt);
          return;
        }
      } else {
        this.dollarZ += (targetZ - this.dollarZ) * Math.min(1, dt * 1.9);
      }

      // Check direct physical tag during Cooldown sprint!
      if (this.dollarZ > -3.4 && Math.abs(this.dollarX - this.playerX) < 2.2) {
        this._triggerDollarCaught();
        this._syncDollarRig(dt);
        return;
      }

      // Playful lane weaving ahead of Uncle Rial (obstacle avoidance below will always override unsafe lanes!)
      this.dollarLaneSwitchTimer -= dt;
      if (this.dollarLaneSwitchTimer <= 0) {
        this.dollarLaneSwitchTimer = 1.6 + Math.random() * 1.8;
        const safeLanes = [0, 1, 2].filter(
          (ln) => this._canDollarCrossToLane(ln) && this._scoreLaneForDollar(ln, this.dollarZ, true) >= 80
        );
        if (safeLanes.length > 0) {
          this.dollarLane = pickRandom(safeLanes);
        }
      }
    }

    // Full 3D Parkour Physics & Anti-Clip Obstacle Navigation for Mr. Dollar!
    this._updateDollarObstaclePhysics(dt, m);
    this._syncDollarRig(dt);
  }

  private _isDollarHoverVehicle(v: VehicleType): boolean {
    return v === 'plane' || v === 'rocket' || v === 'ufo' || v === 'comet' || v === 'bigbang';
  }

  // Scores a lane from 0 (blocked by solid train) to 100 (wide open) for proactive AI steering!
  private _scoreLaneForDollar(lane: number, z: number, lookingForward: boolean): number {
    let score = 100;
    const minZ = lookingForward ? z - 24 : z - 4;
    const maxZ = lookingForward ? z + 4 : z + 14;

    for (const ob of this.obstacles) {
      if (ob.lane !== lane) continue;
      const halfL = ob.length * 0.5;
      const obFront = ob.z + halfL + (ob.hasRamp ? ob.rampLen : 0);
      const obBack = ob.z - halfL;
      if (obFront < minZ || obBack > maxZ) continue;

      if (ob.kind === 'train') {
        // Already on roof height? Then running across a train roof is awesome!
        if (this.dollarY >= TRAIN_ROOF_Y - 0.55) {
          score = Math.min(score, 85);
        } else {
          score = Math.min(score, 0);
        }
      } else if (ob.kind === 'train_ramp') {
        // Climbable from the ramp side when running forward; solid wall from behind when sneaking back!
        score = Math.min(score, lookingForward ? 78 : 5);
      } else if (ob.kind === 'corona' || ob.kind === 'meteor') {
        score = Math.min(score, 35);
      } else if (ob.kind === 'overhead') {
        score = Math.min(score, 55);
      } else {
        // bill / hurdle — easily jumpable!
        score = Math.min(score, 68);
      }
    }
    return score;
  }

  private _canDollarCrossToLane(targetLane: number): boolean {
    if (targetLane === this.dollarLane) return true;
    const isDucking = this.dollarRollTimer > 0;
    if (this._isLaneSideBlocked(targetLane, this.dollarZ, this.dollarY, isDucking)) {
      return false;
    }
    // If crossing 2 lanes (0 <-> 2), middle lane (1) must also be clear so Mr. Dollar never cuts through a center train!
    if (Math.abs(targetLane - this.dollarLane) === 2) {
      if (this._isLaneSideBlocked(1, this.dollarZ, this.dollarY, isDucking)) {
        return false;
      }
    }
    return true;
  }

  private _pickBestLaneForDollar(preferredLane: number, z: number, lookingForward: boolean): number {
    let bestLane = this.dollarLane;
    let bestScore = -999;
    for (const ln of [0, 1, 2]) {
      // Never pick a lane that is physically blocked sideways right next to Mr. Dollar (or across a blocked center lane)!
      if (ln !== this.dollarLane && !this._canDollarCrossToLane(ln)) {
        continue;
      }
      const s = this._scoreLaneForDollar(ln, z, lookingForward) + (ln === preferredLane ? 4 : Math.abs(ln - preferredLane) === 1 ? 1 : 0);
      if (s > bestScore) {
        bestScore = s;
        bestLane = ln;
      }
    }
    return bestLane;
  }

  private _computeDollarSupportGroundY(x: number, z: number, y: number): number {
    let supportY = 0;
    for (const ob of this.obstacles) {
      if (ob.kind !== 'train' && ob.kind !== 'train_ramp') continue;
      if (Math.abs(x - ob.x) > 1.45) continue;

      const halfLen = ob.length * 0.5;
      const frontZ = ob.z + halfLen;
      const backZ = ob.z - halfLen;

      // Supporting train roof
      if (z <= frontZ + 0.7 && z >= backZ - 0.7) {
        if (y >= TRAIN_ROOF_Y - 1.05) {
          supportY = Math.max(supportY, TRAIN_ROOF_Y);
        }
      }

      // Supporting front yellow boarding ramp!
      if (ob.hasRamp) {
        const rampStartZ = frontZ + ob.rampLen;
        if (z <= rampStartZ + 0.6 && z >= frontZ - 0.4) {
          const t = Math.max(0, Math.min(1, (rampStartZ - z) / ob.rampLen));
          const rampY = t * TRAIN_ROOF_Y;
          if (y >= rampY - 1.25) {
            supportY = Math.max(supportY, rampY);
          }
        }
      }
    }
    return supportY;
  }

  private _updateDollarObstaclePhysics(dt: number, m: Milestone): void {
    if (this.dollarRollTimer > 0) this.dollarRollTimer = Math.max(0, this.dollarRollTimer - dt);
    if (this.dollarJumpCooldown > 0) this.dollarJumpCooldown = Math.max(0, this.dollarJumpCooldown - dt);

    const isHover =
      this._isDollarHoverVehicle(m.vehicle) &&
      this.dollarMode !== 'sneaking_back' &&
      this.dollarMode !== 'poking' &&
      this.dollarMode !== 'taunting';
    const isSneakingOrTaunting =
      this.dollarMode === 'sneaking_back' ||
      this.dollarMode === 'taunting' ||
      this.dollarMode === 'poking' ||
      this.dollarMode === 'braking';
    const lookingForward = !isSneakingOrTaunting;

    // 1. Proactive Lookahead Decision (dodge trains, climb ramps, jump bills/hurdles, duck under tax gates!)
    const lookAheadDist = Math.max(12, this.forwardSpeed * 0.72);
    let needDuck = false;
    let needJumpHeight = 0;
    let hoverTargetY = 1.15;

    for (const ob of this.obstacles) {
      const halfL = ob.length * 0.5;
      const obFront = ob.z + halfL + (ob.hasRamp ? ob.rampLen : 0);
      const obBack = ob.z - halfL;
      const inCurrentLane = ob.lane === this.dollarLane || Math.abs(this.dollarX - ob.x) < 1.5;
      if (!inCurrentLane) continue;

      if (isHover) {
        // Airborne vehicles (Plane, Rocket, UFO, Comet, BigBang) gracefully soar over EVERY obstacle underneath!
        if (obFront >= this.dollarZ - 14 && obBack <= this.dollarZ + 6) {
          hoverTargetY = Math.max(hoverTargetY, ob.height + 1.05);
        }
        continue;
      }

      if (lookingForward) {
        // Obstacles approach Mr. Dollar from -Z towards +Z (so obFront approaches dollarZ from below)
        const distAhead = this.dollarZ - obFront; // positive means obstacle is ahead (-Z) of Mr. Dollar
        const overlappingZ = obFront >= this.dollarZ - 1.5 && obBack <= this.dollarZ + 1.5;

        if (ob.kind === 'train' && this.dollarY < TRAIN_ROOF_Y - 0.6) {
          if (distAhead < lookAheadDist && distAhead > -ob.length - 1.5) {
            const safeLane = this._pickBestLaneForDollar(this.dollarLane, this.dollarZ, true);
            if (safeLane !== this.dollarLane) {
              this.dollarLane = safeLane;
            } else if (distAhead < 8.5 && this.dollarGrounded) {
              // No open lane immediately available -> acrobatic leap onto train roof!
              needJumpHeight = Math.max(needJumpHeight, TRAIN_ROOF_Y + 0.5);
            }
          }
        } else if (ob.kind === 'train_ramp') {
          // Climb smoothly up the ramp onto the roof! If ramp is already behind, step onto roof.
          if (overlappingZ && this.dollarY < 0.2) {
            // Support ground calculation lifts him smoothly up the yellow slope!
          }
        } else if (ob.kind === 'overhead') {
          if ((distAhead > -1.8 && distAhead < 8.5) || overlappingZ) {
            if (this.dollarY < 1.35) {
              needDuck = true;
            } else {
              // Already high (e.g., jumping off a train roof) -> hop cleanly over top!
              needJumpHeight = Math.max(needJumpHeight, 3.1);
            }
          }
        } else if (ob.kind === 'bill' || ob.kind === 'hurdle' || ob.kind === 'corona' || ob.kind === 'meteor') {
          if ((distAhead > -1.0 && distAhead < 7.8) || overlappingZ) {
            if (ob.kind === 'corona' || ob.kind === 'meteor') {
              const altLane = this._pickBestLaneForDollar(this.dollarLane, this.dollarZ, true);
              if (altLane !== this.dollarLane && this._scoreLaneForDollar(altLane, this.dollarZ, true) >= 80) {
                this.dollarLane = altLane;
              } else {
                needJumpHeight = Math.max(needJumpHeight, ob.height + 0.6);
              }
            } else {
              needJumpHeight = Math.max(needJumpHeight, ob.height + 0.55);
            }
          }
        }
      } else {
        // Sneaking back / taunting / poking: Mr. Dollar moves along +Z toward Uncle Rial!
        // Obstacles in his path are at obBack > dollarZ (between him and player at z = 0)
        const distTowardPlayer = obBack - this.dollarZ;
        const overlappingZ = obFront >= this.dollarZ - 1.5 && obBack <= this.dollarZ + 1.5;

        if ((ob.kind === 'train' || ob.kind === 'train_ramp') && this.dollarY < TRAIN_ROOF_Y - 0.6) {
          if ((distTowardPlayer > -ob.length - 1 && distTowardPlayer < 6.5) || overlappingZ) {
            const safeLane = this._pickBestLaneForDollar(this.lane, this.dollarZ, false);
            if (safeLane !== this.dollarLane && this._scoreLaneForDollar(safeLane, this.dollarZ, false) > 30) {
              this.dollarLane = safeLane;
            } else if (this.dollarGrounded) {
              // Hop right onto the train roof to taunt from up high!
              needJumpHeight = Math.max(needJumpHeight, TRAIN_ROOF_Y + 0.5);
            }
          }
        } else if (ob.kind === 'overhead') {
          if ((distTowardPlayer > -1.5 && distTowardPlayer < 4.5) || overlappingZ) {
            needDuck = true;
          }
        } else if (ob.kind === 'bill' || ob.kind === 'hurdle' || ob.kind === 'corona' || ob.kind === 'meteor') {
          if ((distTowardPlayer > -1.2 && distTowardPlayer < 4.2) || overlappingZ) {
            needJumpHeight = Math.max(needJumpHeight, ob.height + 0.5);
          }
        }
      }
    }

    // Trigger acrobatic jump or duck!
    if (needDuck) {
      this.dollarRollTimer = Math.max(this.dollarRollTimer, 0.34);
    }
    if (needJumpHeight > 0 && !isHover && this.dollarGrounded && this.dollarJumpCooldown <= 0 && this.dollarY < needJumpHeight) {
      this.dollarVy = needJumpHeight > 2.6 ? 19.2 : 16.4;
      this.dollarGrounded = false;
      this.dollarRollTimer = 0;
      this.dollarJumpCooldown = 0.25;
      this.world.spawnBurst(this.dollarX, this.dollarY + 0.15, this.dollarZ, 5, [0x22e58b, 0xfef08a], 2.8, 2.5, 0.55);
    }

    // 2. Integrate Horizontal Lane Movement (fast, crisp athletic dodge with solid-wall guard!)
    const prevDollarX = this.dollarX;
    if (!isHover && !this._canDollarCrossToLane(this.dollarLane)) {
      // Target lane became blocked right beside Mr. Dollar — stay on his clear lane!
      const nearestLane = Math.max(0, Math.min(2, Math.round((this.dollarX + 3) / 3)));
      this.dollarLane = nearestLane;
    }
    const targetX = LANE_X[this.dollarLane];
    const dodgeSpeed = isSneakingOrTaunting ? 9.5 : 16.0;
    this.dollarX += (targetX - this.dollarX) * Math.min(1, dt * dodgeSpeed);

    // Prevent horizontal clipping into adjacent train hulls or ramp side walls!
    if (!isHover) {
      for (const ob of this.obstacles) {
        const halfL = ob.length * 0.5;
        const frontZ = ob.z + halfL;
        const backZ = ob.z - halfL;
        const minSepX = ob.width * 0.5 + 0.65;
        if (Math.abs(this.dollarX - ob.x) >= minSepX) continue;

        let blockH = -1;
        if (ob.kind === 'train' || ob.kind === 'train_ramp') {
          if (this.dollarZ <= frontZ + 0.7 && this.dollarZ >= backZ - 0.7) {
            blockH = TRAIN_ROOF_Y - 0.65;
          } else if (ob.hasRamp) {
            const rampStartZ = frontZ + ob.rampLen;
            if (this.dollarZ <= rampStartZ + 0.25 && this.dollarZ >= frontZ - 0.1) {
              const t = Math.max(0, Math.min(1, (rampStartZ - this.dollarZ) / ob.rampLen));
              const rampH = t * TRAIN_ROOF_Y;
              if (rampH > 0.35) blockH = rampH - 0.35;
            }
          }
        }
        if (blockH >= 0 && this.dollarY < blockH && Math.abs(prevDollarX - ob.x) >= minSepX - 0.2) {
          const pushDir = prevDollarX < ob.x ? -1 : 1;
          this.dollarX = ob.x + pushDir * minSepX;
          this.dollarLane = Math.max(0, Math.min(2, ob.lane + pushDir));
        }
      }
    }

    // 3. Integrate Vertical Physics (Gravity + Train Roofs / Ramps OR Smooth Hover Flight!)
    const supportY = this._computeDollarSupportGroundY(this.dollarX, this.dollarZ, this.dollarY);
    this.dollarGroundY = supportY;

    if (isHover) {
      const targetAltitude = Math.max(hoverTargetY, supportY + 1.05);
      this.dollarY += (targetAltitude - this.dollarY) * Math.min(1, dt * 7.5);
      this.dollarVy = 0;
      this.dollarGrounded = false;
    } else {
      const gravity = 41.0;
      this.dollarVy -= gravity * dt;
      this.dollarY += this.dollarVy * dt;

      if (this.dollarY <= supportY) {
        this.dollarY = supportY;
        this.dollarVy = 0;
        this.dollarGrounded = true;
      } else {
        this.dollarGrounded = false;
      }
    }

    // 4. Hard Anti-Clip Separation Solver (Guarantees ZERO mesh clipping even on sudden spawns or lane switches!)
    this._resolveDollarCollisions(isHover);
  }

  private _resolveDollarCollisions(isHover: boolean): void {
    for (const ob of this.obstacles) {
      const halfL = ob.length * 0.5 + 0.55;
      const inZ = this.dollarZ <= ob.z + halfL && this.dollarZ >= ob.z - halfL;
      if (!inZ) continue;

      const minSepX = ob.width * 0.5 + 0.65;
      const dx = this.dollarX - ob.x;
      if (Math.abs(dx) >= minSepX) continue;

      if (ob.kind === 'train' || ob.kind === 'train_ramp') {
        if (this.dollarY >= TRAIN_ROOF_Y - 0.95) {
          // Cleanly stand/run on top of the train roof!
          this.dollarY = Math.max(this.dollarY, TRAIN_ROOF_Y);
          this.dollarGroundY = Math.max(this.dollarGroundY, TRAIN_ROOF_Y);
          if (this.dollarVy < 0) this.dollarVy = 0;
          this.dollarGrounded = !isHover;
        } else if (isHover) {
          this.dollarY = Math.max(this.dollarY, TRAIN_ROOF_Y + 0.95);
        } else {
          // Push cleanly sideways into nearest clear lane, or vault onto roof if trapped!
          const altLane = this._pickBestLaneForDollar(this.dollarLane, this.dollarZ, true);
          if (altLane !== ob.lane && this._scoreLaneForDollar(altLane, this.dollarZ, true) > 20) {
            this.dollarLane = altLane;
            const sideDir = LANE_X[altLane] > ob.x ? 1 : -1;
            this.dollarX = ob.x + sideDir * minSepX;
          } else {
            // Emergency parkour vault cleanly onto the train roof!
            this.dollarY = TRAIN_ROOF_Y;
            this.dollarGroundY = TRAIN_ROOF_Y;
            this.dollarVy = 5.5;
            this.dollarGrounded = false;
          }
        }
      } else if (ob.kind === 'overhead') {
        // Overhead sign beam sits between y=1.67 and y=2.77
        if (isHover || this.dollarY >= 2.2) {
          this.dollarY = Math.max(this.dollarY, 2.95);
        } else {
          // Force crisp duck underneath!
          this.dollarRollTimer = Math.max(this.dollarRollTimer, 0.28);
          this.dollarY = Math.min(this.dollarY, 0.05);
        }
      } else {
        // bill / hurdle / corona / meteor — never walk straight through them!
        const clearY = ob.height + 0.28;
        if (this.dollarY < clearY) {
          this.dollarY = clearY;
          if (!isHover) {
            this.dollarVy = Math.max(this.dollarVy, 8.5);
            this.dollarGrounded = false;
          }
        }
      }
    }
  }

  private _syncDollarRig(dt: number): void {
    const targetX = LANE_X[this.dollarLane];
    const tilt = Math.max(-0.34, Math.min(0.34, (this.dollarX - targetX) * 0.24));

    this.dollarRig.root.position.set(this.dollarX, this.dollarY, this.dollarZ);
    this.dollarRig.update(dt, this.animTime, this.dollarMode, tilt, {
      groundY: this.dollarGroundY,
      isGrounded: this.dollarGrounded,
      vy: this.dollarVy,
      isDucking: this.dollarRollTimer > 0,
    });
  }

  private _setDollarBubble(text: string, duration: number): void {
    if (this.infiniteNoMoreStoryDialogues && this.dollarMode !== 'caught') {
      return;
    }
    this.dollarBubbleText = text;
    this.dollarBubbleTimer = duration;
  }

  private _triggerDollarCaught(): void {
    this.dollarMode = 'caught';
    this.dollarStateTimer = 1.05;
    this.caughtSlowMoTimer = 0.55;
    this.lungeTimer = 0;
    this.invulnTimer = Math.max(this.invulnTimer, 2.0);
    this._addShake(0.45);
    this._vibrate(45);

    this.dollarTagsThisRun++;
    this.saveData.totalTags++;
    this._persistSave();

    const shieldUpgradeBonus = (this.saveData.upgrades.shield || 0) * 150;
    const pts = (this.wasAmbushCatch ? 1000 : 600) + shieldUpgradeBonus;
    this.score += pts;

    // Shower of bonus coins bursting out of Mr. Dollar!
    const coinCount = this.wasAmbushCatch ? 12 : 8;
    this.runCoins += coinCount;
    this.saveData.bankCoins += coinCount;
    this._persistSave();

    this.audio.playTagSuccess();
    this.world.spawnBurst(this.dollarX, 2.0, this.dollarZ, 34, [0xfacc15, 0x22e58b, 0xffffff, 0x38bdf8], 11, 9, 1.15);

    const panicLine = pickRandom(DOLLAR_CAUGHT_LINES);
    const rialVictory = pickRandom(RIAL_TAG_LINES);
    this._setDollarBubble(panicLine, 2.8);

    // Smoothly pause any active non-catch dialogue so the Dollar-caught line plays IMMEDIATELY,
    // and then seamlessly resume the paused dialogue right afterward!
    const hadActiveDialogue = this.dialogue !== null || this.audio.isDialoguePlaying();
    if (!this.isCatchDialogueActive && this.dialogue && !this.suspendedDialogue) {
      const remVoice = this.audio.getRemainingDialogueSeconds();
      const savedBanner: DialogueBannerState = {
        ...this.dialogue,
        timer: Math.max(1.5, this.dialogue.timer, remVoice > 0 ? remVoice + 0.35 : 0),
      };
      const savedVoice = this.audio.pauseCurrentDialogueSmoothly();
      this.suspendedDialogue = { banner: savedBanner, voice: savedVoice };
    } else if (hadActiveDialogue) {
      // Catching again while a catch line or background taunt is active: fade smoothly before speaking the new catch line!
      this.audio.pauseCurrentDialogueSmoothly();
    }

    this.isCatchDialogueActive = true;
    this._showDialogue(
      'dollar',
      'آقای دلار (گیر افتاد!!)',
      '😱',
      panicLine,
      3.2,
      true,
      'panic',
      true,
      hadActiveDialogue ? 0.06 : 0,
      hadActiveDialogue ? 0.09 : 0.03
    );

    this.onPopup(
      this.wasAmbushCatch
        ? `🦊 کمینِ استادانه!! دست به دلار زدی! +${toPersianDigits(pts)}`
        : `🤝 دست به دلار زدی!! +${toPersianDigits(pts)} | +${toPersianDigits(coinCount)} سکه`,
      '#fde047'
    );

    if (this.wasAmbushCatch) {
      this._unlockAchievement('ambush_master');
      this.wasAmbushCatch = false;
    }
    this._unlockAchievement('first_tag');
    if (this.saveData.totalTags >= 5) {
      this._unlockAchievement('tag_5');
    }

    // If no prior dialogue is waiting to resume, occasionally follow with Uncle Rial's tag quip!
    if (!this.suspendedDialogue && Math.random() < 0.45) {
      this._enqueueDialogue({
        speaker: 'rial',
        speakerName: 'عمو ریال',
        avatar: '💪',
        text: rialVictory,
        duration: 2.8,
        mood: 'rial_hero',
      });
    }
  }

  // ==================== RED-LIGHT DOLL EVENT ====================
  private _beginDollEvent(introText: string | null): void {
    this._clearNearbyObstaclesForFairness();
    const redText = 'چراغ قرمز! تکون نخور و بایست!!';
    this.audio.preloadDialogue(redText);
    if (introText) {
      this.audio.preloadDialogue(introText);
    }

    const decodedDur = introText ? this.audio.getClipDurationIfDecoded(introText) : null;
    const initialWarnTimer = introText
      ? decodedDur !== null
        ? Math.max(2.2, decodedDur + 0.35)
        : Math.max(2.8, Math.min(11.0, introText.length * 0.085))
      : 2.5;

    this.dollEvent = {
      phase: 'warning',
      timer: initialWarnTimer,
      redElapsed: 0,
      punished: false,
      introText,
      introStarted: introText ? this.dialogue?.text === introText : true,
      redText,
      redStarted: false,
    };

    if (!introText) {
      this.audio.playDollChant(false);
    }
  }

  private _updateDollEvent(dt: number, rawDt: number): void {
    this.dollRig.update(dt, this.animTime, this.dollEvent.phase);
    if (this.dollEvent.phase === 'none') return;

    if (this.dollEvent.phase === 'warning') {
      const intro = this.dollEvent.introText;
      if (intro) {
        if (this.dialogue?.text === intro) {
          this.dollEvent.introStarted = true;
        }
        if (this.isCatchDialogueActive || this.suspendedDialogue?.banner.text === intro) {
          // Hold warning countdown smoothly while an immediate Dollar-catch interruption finishes and resumes the doll's warning!
          this.dollEvent.timer = Math.max(this.dollEvent.timer, 2.2);
          return;
        }
        const stillInQueue = this.dialogueQueue.some((q) => q.text === intro);
        if (!this.dollEvent.introStarted && stillInQueue) {
          // Wait for any earlier dialogue to finish before counting down warning!
          this.dollEvent.timer = Math.max(this.dollEvent.timer, 2.4);
          return;
        }

        const activeDollVoice = this.audio.isDialoguePlaying() && this.audio.getActiveDialogueSpeaker() === 'doll';
        if (activeDollVoice) {
          const rem = this.audio.getRemainingDialogueSeconds();
          this.dollEvent.timer = Math.max(0.25, rem > 0 ? rem + 0.25 : this.dollEvent.timer - rawDt);
          return;
        }
      }

      this.dollEvent.timer = Math.max(0, this.dollEvent.timer - rawDt);
      if (this.dollEvent.timer <= 0) {
        if (this.audio.isDialoguePlaying() || this.isCatchDialogueActive || this.suspendedDialogue !== null) {
          this.dollEvent.timer = 0.25;
          return;
        }
        const redText = this.dollEvent.redText;
        const redDur = this.audio.getClipDurationIfDecoded(redText);
        const redDuration = redDur !== null ? Math.max(3.6, redDur + 0.35) : 4.2;

        this.dollEvent.phase = 'red';
        this.dollEvent.redElapsed = 0;
        this.dollEvent.redStarted = false;
        this.dollEvent.timer = redDuration;

        this.audio.playDollChant(true);
        this._showDialogue('doll', 'عروسکِ ارز جهانگیری (۴۲۰۰)', '🔴', redText, redDuration, true, 'doll', true);
        this.onPopup('🔴 چراغ قرمز! دکمه «ایست» رو بزن و تکون نخور!!', '#ef4444');
      }
    } else if (this.dollEvent.phase === 'red') {
      this.dollEvent.redElapsed += rawDt;
      this.dollEvent.timer = Math.max(0, this.dollEvent.timer - rawDt);

      const dollSpeaking = this.audio.isDialoguePlaying() && this.audio.getActiveDialogueSpeaker() === 'doll';
      if (dollSpeaking) {
        this.dollEvent.redStarted = true;
        const rem = this.audio.getRemainingDialogueSeconds();
        if (rem > 0) {
          this.dollEvent.timer = Math.max(this.dollEvent.timer, rem + 0.2);
        }
      }

      // Give a tiny 0.45s human reaction grace at the start of Red Light!
      if (this.dollEvent.redElapsed >= 0.45 && !this.dollEvent.punished && this.forwardSpeed > 4.5) {
        this._punishRedLight();
      }

      // Never vanish until BOTH the Red-Light timer AND the doll's own voice dialogue have completed (with 14s safety cap)!
      if ((this.dollEvent.timer <= 0 && !dollSpeaking) || this.dollEvent.redElapsed >= 14.0) {
        if (!this.dollEvent.punished) {
          this.score += 800;
          this.audio.playCelebrate();
          this.onPopup('✅ ارزِ جهانگیری ۴,۲۰۰ تأیید شد! مجسمه شدی! +۸۰۰', '#22e58b');
          this._unlockAchievement('doll_survivor');
        }
        this.dollEvent.phase = 'none';
        // Gently resume auto-run if in Auto mode!
        if (this.runMode === 'auto' && this.paceState === 'stop') {
          this.paceState = 'run';
        }
        // Spawn any Psychological Barrier that politely waited for the Doll event to finish!
        if (this.pendingBarrier && !this.pendingCutsceneId) {
          const pb = this.pendingBarrier;
          this.pendingBarrier = null;
          this._spawnBarrier(pb.label, pb.subLabel);
        }
      }
    }
  }

  private _punishRedLight(): void {
    if (this.dollEvent.punished) return;
    this.dollEvent.punished = true;
    this.onPopup('🔴 تکون خوردی!! جریمهٔ عروسکِ ارز جهانگیری ۴,۲۰۰!', '#ef4444');
    this._damagePlayer(this.playerX, this.playerY + 1.2, 0);
  }

  // ==================== GUARANTEED-SOLVABLE 3D SPAWNER ====================
  // Looks ahead up to 2 upcoming milestones so obstacles progressively thin out and reach ZERO well before
  // any Psychological Barrier, 3D Cutscene, or Red-Light Doll arrives (obstacles spawn at z = -98..105)!
  private _getDistanceToNextSpecialEvent(m: Milestone): number {
    const isSpecial = (ms: Milestone): boolean =>
      Boolean(ms.barrier) ||
      (!this.infiniteNoMoreStoryDialogues && (Boolean(ms.cutsceneId) || ms.gag === 'doll_freeze'));

    const nextSnap = getMilestoneAtDistance(m.endDistance + 0.5);
    const nextM = nextSnap.milestone;
    if (isSpecial(nextM)) {
      return Math.max(0, m.endDistance - this.distance);
    }
    const afterNextSnap = getMilestoneAtDistance(nextM.endDistance + 0.5);
    const afterNextM = afterNextSnap.milestone;
    if (isSpecial(afterNextM)) {
      return Math.max(0, nextM.endDistance - this.distance);
    }
    return Infinity;
  }

  private _hasObstaclesOnTrack(): boolean {
    for (const ob of this.obstacles) {
      const halfL = ob.length * 0.5;
      // Visible anywhere from horizon (-105) through Uncle Rial (+8 behind player)
      if (ob.z - halfL < 8 && ob.z + halfL + ob.rampLen > -108) {
        return true;
      }
    }
    return false;
  }

  private _updateSpawner(dt: number, distStep: number, m: Milestone): void {
    if (this.dollEvent.phase !== 'none') return;
    if (this.forwardSpeed < 2.0) return;

    // Never spawn new obstacles while waiting for a Cutscene, or while a Psychological Barrier is active/pending!
    if (this.pendingCutsceneId || this.pendingBarrier || (this.barrier && !this.barrier.smashed)) {
      return;
    }

    // Progressive Wind-Down before upcoming Cutscenes, Psychological Barriers, or Doll Freeze!
    // Because trains spawn at z = -98 (back tail -105), stopping spawns at <= 105m ensures ALL existing
    // trains & obstacles naturally clear behind the player BEFORE the cutscene or barrier begins!
    const distToEvent = this._getDistanceToNextSpecialEvent(m);
    if (distToEvent <= 105) {
      return;
    }
    const isWindingDown = distToEvent <= 145;

    this.spawnDistanceAccum += distStep;
    const baseSpacing = Math.max(18.5, 28 - m.chapterId * 1.6);
    const minSpacing = isWindingDown ? baseSpacing * 1.75 : baseSpacing;

    if (this.spawnDistanceAccum >= minSpacing) {
      this.spawnDistanceAccum = 0;
      this._spawnPattern(m, isWindingDown);
    }

    this.powerupCooldown -= dt;
    if (this.powerupCooldown <= 0 && !isWindingDown) {
      this.powerupCooldown = 12.0 + Math.random() * 6.0;
      const ln = Math.floor(Math.random() * 3);
      let kind: CollectibleKind = 'shield';
      if (this.hearts < this.maxHearts && Math.random() < 0.55) kind = 'tea';
      else if (Math.random() < 0.45) kind = 'magnet';
      else if (Math.random() < 0.35) kind = 'turbo';
      this._addCollectible(kind, ln, 1.35, -92);
    }
  }

  private _spawnPattern(m: Milestone, lightOnly = false): void {
    const z = -98;
    const r = Math.random();

    // During pre-cutscene / pre-barrier wind-down, only spawn a single clean hurdle/coin line (no bulky trains!)
    if (lightOnly) {
      const ln = Math.floor(Math.random() * 3);
      this._addObstacle(Math.random() < 0.5 ? 'bill' : 'hurdle', ln, z, 0);
      this._spawnCoinLine((ln + 1) % 3, z + 3, 4, 1.15);
      return;
    }

    // Guaranteed-solvable patterns inspired directly by Subway Surfers!
    if (m.gag === 'corona' && r < 0.45) {
      // Corona virus dodge slalom + coin line in safe lane!
      const safeLane = Math.floor(Math.random() * 3);
      for (let ln = 0; ln < 3; ln++) {
        if (ln !== safeLane) {
          this._addObstacle('corona', ln, z - (ln % 2) * 3, 0);
        }
      }
      this._spawnCoinLine(safeLane, z + 4, 5, 1.15);
      return;
    }

    if (m.chapterId >= 3 && r < 0.35) {
      // Space Meteor shower leaving at least 1 wide open lane!
      const safeLane = Math.floor(Math.random() * 3);
      for (let ln = 0; ln < 3; ln++) {
        if (ln !== safeLane) {
          this._addObstacle('meteor', ln, z - Math.random() * 5, 4.5);
        }
      }
      this._spawnCoinLine(safeLane, z + 3, 5, 1.15);
      return;
    }

    if (r < 0.34) {
      // Pattern A: Classic Subway Surfers Ramp Train + Rooftop Coin Trail!
      const rampLane = Math.floor(Math.random() * 3);
      const otherLane = (rampLane + 1 + Math.floor(Math.random() * 2)) % 3;
      this._addObstacle('train_ramp', rampLane, z, 0);
      // Cleanly elevated guiding coin staircase floating well above the yellow ramp & roof AC vents!
      // Ramp runs from dz = +12.75 (y=0) up to dz = +6.75 (y=3.15); coin radius=0.46, bob=±0.14
      this._addCollectible('coin', rampLane, 1.75, z + 11.8);
      this._addCollectible('coin', rampLane, 2.85, z + 9.6);
      this._addCollectible('coin', rampLane, 3.95, z + 7.4);
      this._spawnCoinLine(rampLane, z + 4.8, 5, TRAIN_ROOF_Y + 1.38);
      // Optional low obstacle in another lane (leaving 3rd lane wide open!)
      this._addObstacle(Math.random() < 0.5 ? 'bill' : 'hurdle', otherLane, z + 2, 0);
    } else if (r < 0.62) {
      // Pattern B: Oncoming Tehran Metro Train in 1 lane + Hurdle/Overhead in another, 3rd lane clear!
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5);
      const oncomingSpd = m.chapterId >= 1 ? 8 + m.chapterId * 1.6 : 5.5;
      this._addObstacle('train', lanes[0], z - 8, oncomingSpd);
      this._addObstacle(Math.random() < 0.5 ? 'overhead' : 'hurdle', lanes[1], z + 4, 0);
      this._spawnCoinLine(lanes[2], z + 5, 5, 1.1);
    } else if (r < 0.82) {
      // Pattern C: Jump over Bill / Hurdle with guiding parabolic coin arc!
      const ln = Math.floor(Math.random() * 3);
      const kind: ObstacleKind = Math.random() < 0.55 ? 'bill' : 'hurdle';
      this._addObstacle(kind, ln, z, 0);
      // Coin jump arc right over the hurdle!
      this._addCollectible('coin', ln, 1.2, z + 4.2);
      this._addCollectible('coin', ln, 2.75, z);
      this._addCollectible('coin', ln, 1.2, z - 4.2);
      // Add a second obstacle in another lane
      const ln2 = (ln + 1) % 3;
      this._addObstacle('overhead', ln2, z - 10, 0);
    } else {
      // Pattern D: Overhead Tax Drone Gates across 2 lanes (Slide under for bonus coins!)
      const openLane = Math.floor(Math.random() * 3);
      for (let ln = 0; ln < 3; ln++) {
        if (ln !== openLane) {
          this._addObstacle('overhead', ln, z, 0);
          // Low coins rewarding a clean slide underneath!
          this._addCollectible('coin', ln, 0.72, z + 1.5);
          this._addCollectible('coin', ln, 0.72, z - 1.5);
        }
      }
    }
  }

  private _addObstacle(kind: ObstacleKind, lane: number, z: number, movingSpeed: number): void {
    const info = this.world.createObstacleMesh(kind);
    const x = LANE_X[lane];
    info.mesh.position.set(x, 0, z);
    this.scene.add(info.mesh);
    this.obstacles.push({
      kind,
      lane,
      x,
      y: 0,
      z,
      length: info.length,
      width: info.width,
      height: info.height,
      hasRamp: info.hasRamp,
      rampLen: info.rampLen,
      movingSpeed,
      honked: false,
      bobSeed: Math.random() * 10,
      mesh: info.mesh,
    });
  }

  // Computes a collision-free Y elevation so coins & powerups NEVER sink inside ramps, trains, bills, or overhead bars!
  private _computeSafeCollectibleY(lane: number, z: number, requestedY: number): number {
    let safeY = requestedY;
    const x = LANE_X[lane];

    for (const ob of this.obstacles) {
      if (ob.lane !== lane && Math.abs(x - ob.x) > ob.width * 0.5 + 0.55) continue;

      const halfL = ob.length * 0.5;
      const frontZ = ob.z + halfL;
      const backZ = ob.z - halfL;

      if (ob.kind === 'train' || ob.kind === 'train_ramp') {
        // Overlapping the train body (roof is 3.15, AC vents reach 3.39) -> place cleanly on roof!
        if (z <= frontZ + 0.65 && z >= backZ - 0.65) {
          safeY = Math.max(safeY, TRAIN_ROOF_Y + 1.38);
        }
        // Overlapping the yellow front boarding ramp -> float cleanly 1.25m above the ramp slope!
        if (ob.hasRamp) {
          const rampStartZ = frontZ + ob.rampLen;
          if (z <= rampStartZ + 0.7 && z >= frontZ - 0.2) {
            const t = Math.max(0, Math.min(1, (rampStartZ - z) / ob.rampLen));
            const rampSurfaceY = t * TRAIN_ROOF_Y + 0.14;
            safeY = Math.max(safeY, rampSurfaceY + 1.28);
          }
        }
      } else if (ob.kind === 'overhead') {
        // Overhead sign beam occupies y = 1.67..2.77
        if (z <= frontZ + 0.9 && z >= backZ - 0.9) {
          if (safeY >= 1.15 && safeY <= 3.15) {
            safeY = requestedY < 1.5 ? 0.78 : 3.35;
          }
        }
      } else {
        // bill / hurdle / corona / meteor -> float cleanly above so players jump to collect!
        if (z <= frontZ + 1.0 && z >= backZ - 1.0) {
          safeY = Math.max(safeY, ob.height + 1.1);
        }
      }
    }

    return safeY;
  }

  private _addCollectible(kind: CollectibleKind, lane: number, y: number, z: number): void {
    const safeY = this._computeSafeCollectibleY(lane, z, y);
    const mesh = this.world.createCollectibleMesh(kind);
    const x = LANE_X[lane];
    mesh.position.set(x, safeY, z);
    this.scene.add(mesh);
    this.collectibles.push({ kind, lane, x, y: safeY, z, baseY: safeY, seed: Math.random() * 10, mesh });
  }

  private _spawnCoinLine(lane: number, startZ: number, count: number, y: number): void {
    for (let i = 0; i < count; i++) {
      this._addCollectible('coin', lane, y, startZ - i * 2.55);
    }
  }

  private _spawnBarrier(label: string, subLabel: string): void {
    if (this.barrier) {
      this.scene.remove(this.barrier.mesh);
      this.barrier = null;
    }
    const barrierZ = -76;
    // Clear any obstacles near or behind the Psychological Barrier so the red milestone wall stands 100% readable & unobstructed!
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].z < -34) {
        this.scene.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
    this.spawnDistanceAccum = -22;

    const mesh = this.world.createBarrierWall(label, subLabel);
    mesh.position.set(0, 0, barrierZ);
    this.scene.add(mesh);
    this.barrier = { label, z: barrierZ, smashed: false, mesh };
  }

  private _updateBarrier(dt: number): void {
    if (!this.barrier) return;
    this.barrier.z += this.forwardSpeed * dt;
    this.barrier.mesh.position.z = this.barrier.z;

    // Mr. Dollar vaults/cracks the psychological barrier first with a shower of sparks!
    if (!this.barrier.crackedByDollar && this.barrier.z >= this.dollarZ - 1.0) {
      this.barrier.crackedByDollar = true;
      if (this.dollarGrounded) {
        this.dollarVy = 15.5;
        this.dollarGrounded = false;
      }
      this.world.spawnBurst(this.dollarX, Math.max(2.2, this.dollarY + 1.5), this.barrier.z, 20, [0xfacc15, 0xffffff, 0xef4444], 9, 8, 1.0);
      this.audio.playBarrierSmash();
    }

    if (!this.barrier.smashed && this.barrier.z >= -1.2) {
      this.barrier.smashed = true;
      this.scene.remove(this.barrier.mesh);
      this.barrier = null;
      this.score += 400;
      this.invulnTimer = Math.max(this.invulnTimer, 0.8);
      this._addShake(0.55);
      this.audio.playBarrierSmash();
      this.world.spawnBurst(0, 2.5, -1, 42, [0xfacc15, 0xef4444, 0xffffff, 0xf97316], 12, 10, 1.35);
      this.onPopup('💥 سدِ روانی شکست!! +۴۰۰', '#fde047');
    }
  }

  private _updateCollectibles(dt: number): void {
    const pCenterY = this.rollTimer > 0 ? this.playerY + 0.65 : this.playerY + 1.25;

    for (let i = this.collectibles.length - 1; i >= 0; i--) {
      const c = this.collectibles[i];
      c.z += this.forwardSpeed * dt;

      // Subsidy Magnet attraction!
      if (this.magnetTimer > 0 && c.kind === 'coin' && c.z > -24 && c.z < 4) {
        const dx = this.playerX - c.x;
        const dy = pCenterY - c.y;
        const dz = 0 - c.z;
        const dist = Math.hypot(dx, dy, dz);
        if (dist > 0.1) {
          const pull = 36 * dt;
          c.x += (dx / dist) * pull;
          c.y += (dy / dist) * pull;
          c.z += (dz / dist) * pull;
        }
      } else {
        // Keep collectibles cleanly above any moving oncoming train that passes underneath!
        const minClearY = this._computeSafeCollectibleY(c.lane, c.z, c.baseY);
        const bobY = minClearY + Math.sin(this.animTime * 4.5 + c.seed) * 0.14;
        c.y += (bobY - c.y) * Math.min(1, dt * 16);
      }

      c.mesh.position.set(c.x, c.y, c.z);
      c.mesh.rotation.y = this.animTime * 3.6 + c.seed;

      // Generous pickup radius
      if (
        Math.abs(c.x - this.playerX) < 1.35 &&
        Math.abs(c.y - pCenterY) < 1.45 &&
        Math.abs(c.z) < 1.55
      ) {
        this._collectItem(c);
        this.scene.remove(c.mesh);
        this.collectibles.splice(i, 1);
        continue;
      }

      if (c.z > 12) {
        this.scene.remove(c.mesh);
        this.collectibles.splice(i, 1);
      }
    }
  }

  private _collectItem(c: ActiveCollectible): void {
    if (c.kind === 'coin') {
      this.runCoins++;
      this.saveData.bankCoins++;
      this.combo++;
      this.comboTimer = 2.4;
      const pts = 50 + Math.min(this.combo, 12) * 10;
      this.score += pts;
      this.turbo = Math.min(100, this.turbo + 0.65 + (this.saveData.upgrades.sneakers || 0) * 0.1);
      this.audio.playCoin(this.combo);
      this.world.spawnBurst(c.x, c.y, c.z, 6, [0xfacc15, 0xffffff], 3.5, 4, 0.55);
    } else if (c.kind === 'tea') {
      this.hearts = Math.min(this.maxHearts, this.hearts + 1);
      this.score += 250;
      this.audio.playRialSipTea();
      this.world.spawnBurst(c.x, c.y, c.z, 16, [0x22e58b, 0xfef08a], 5, 5, 0.8);
      this.onPopup('☕ چایِ داغِ تازه‌دم! ❤️+۱', '#22e58b');
    } else if (c.kind === 'shield') {
      this.hasShield = true;
      this.score += 200;
      this.audio.playPowerup();
      this.world.spawnBurst(c.x, c.y, c.z, 16, [0x38bdf8, 0xffffff], 5, 5, 0.8);
      this.onPopup('🛡️ سپر سکه طلا فعال شد!', '#38bdf8');
    } else if (c.kind === 'magnet') {
      this.magnetTimer = 7.5 + (this.saveData.upgrades.magnet || 0) * 1.6;
      this.score += 200;
      this.audio.playPowerup();
      this.world.spawnBurst(c.x, c.y, c.z, 16, [0xf43f5e, 0xfacc15], 5, 5, 0.8);
      this.onPopup('🧲 آهنربای یارانه فعال شد!', '#f43f5e');
    } else if (c.kind === 'turbo') {
      this.turbo = Math.min(100, this.turbo + 20);
      this.score += 200;
      this.audio.playPowerup();
      this.world.spawnBurst(c.x, c.y, c.z, 18, [0xfacc15, 0x38bdf8], 6, 5, 0.9);
      this.onPopup(
        this.turbo >= 100 ? '⚡ توربو ۱۰۰٪ پر شد! بزن بگیرش!' : '⚡ شارژ توربو +۲۰٪!',
        '#facc15'
      );
    }
  }

  private _updateObstacles(dt: number): void {
    const playerStopped = this.paceState === 'stop' && this.forwardSpeed < 1.2;

    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      const ob = this.obstacles[i];

      // Smart Comedy Traffic Pause: if Uncle Rial stops completely to watch Mr. Dollar taunt,
      // oncoming trains screech to a polite stop in front of him instead of unfairly cheap-shotting him!
      let extraMove = ob.movingSpeed;
      if (playerStopped && ob.z < -2 && ob.z > -38) {
        extraMove = 0;
        if (!ob.honked && ob.movingSpeed > 0 && ob.z > -20) {
          ob.honked = true;
          this.audio.playTrainHorn();
          this.onPopup('🚇 بوق!! عمو برو کنار وسط ریل وایسادی!!', '#fbbf24');
        }
      } else if (!ob.honked && ob.movingSpeed > 0 && ob.z > -36 && ob.z < -16 && ob.lane === this.lane) {
        ob.honked = true;
        this.audio.playTrainHorn();
      }

      ob.z += (this.forwardSpeed + extraMove) * dt;
      ob.mesh.position.z = ob.z;

      if (ob.kind === 'corona') {
        ob.mesh.rotation.y = this.animTime * 2.2 + ob.bobSeed;
        ob.mesh.position.y = Math.sin(this.animTime * 3.8 + ob.bobSeed) * 0.35;
      } else if (ob.kind === 'meteor') {
        ob.mesh.rotation.x = this.animTime * 2.8 + ob.bobSeed;
        ob.mesh.rotation.z = this.animTime * 1.9;
      } else if (ob.kind === 'bill') {
        ob.mesh.rotation.z = Math.sin(this.animTime * 6 + ob.bobSeed) * 0.08;
      }

      // Collision detection (only when obstacle overlaps Z ≈ 0)
      const halfL = ob.length * 0.5;
      const inZ = ob.z + halfL > -0.6 && ob.z - halfL < 0.6;
      const inX = Math.abs(this.playerX - ob.x) < ob.width * 0.44;

      if (inZ && inX) {
        const hit = this._checkObstacleCollision(ob);
        if (hit === 'smash') {
          this.score += 180;
          this._addShake(0.32);
          this.audio.playBarrierSmash();
          this.world.spawnBurst(ob.x, 1.6, ob.z, 22, [0x38bdf8, 0xfacc15, 0xef4444], 9, 8, 1.0);
          this.onPopup('💥 لهش کردی!! +۱۸۰', '#38bdf8');
          this.scene.remove(ob.mesh);
          this.obstacles.splice(i, 1);
          continue;
        } else if (hit === 'side_bump') {
          // Classic Subway Surfers forgiving side-bump bounce back to previous lane!
          this.lane = this.prevLane;
          this.stumbleTimer = 0.55;
          this._addShake(0.22);
          this.audio.playRialHurt();
          this.onPopup('💢 لایی کشیدی به بغلِ مترو!', '#fb923c');
        } else if (hit === 'damage') {
          this._damagePlayer(ob.x, Math.max(1.2, this.playerY + 1), ob.z);
          if (ob.kind !== 'train' && ob.kind !== 'train_ramp') {
            this.scene.remove(ob.mesh);
            this.obstacles.splice(i, 1);
            continue;
          }
        }
      }

      if (ob.z - halfL > 18) {
        this.scene.remove(ob.mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }

  private _checkObstacleCollision(ob: ActiveObstacle): 'none' | 'smash' | 'side_bump' | 'damage' {
    // Never deal unfair obstacle damage while player is braking/stopped to watch Mr. Dollar or during Red Light!
    if (this.paceState === 'stop' && this.forwardSpeed < 5.0) return 'none';

    // 1. Train & Train Ramp
    if (ob.kind === 'train' || ob.kind === 'train_ramp') {
      // Safe if standing/running on top of train roof!
      if (this.playerY >= TRAIN_ROOF_Y - 0.75) return 'none';
      // Safe if currently climbing the front boarding ramp onto the roof!
      if (ob.hasRamp && ob.z + ob.length * 0.5 < 2.4 && this.playerY > 0.25) return 'none';

      if (this.lungeTimer > 0) return 'none'; // Invincible dash phases cleanly!
      if (this.invulnTimer > 0) return 'none';

      // If player was gliding sideways into the train wall (past the front bumper) -> forgiving side bump!
      const isSideScrape = ob.z + ob.length * 0.5 > 2.2 && Math.abs(this.playerX - LANE_X[this.lane]) > 0.35;
      if (isSideScrape && this.stumbleTimer <= 0) {
        return 'side_bump';
      }
      return 'damage';
    }

    // 2. Overhead Tax Drone Gate — Safe if Rolling/Sliding OR Jumping high over it!
    if (ob.kind === 'overhead') {
      if (this.rollTimer > 0 || this.playerY > 2.55) return 'none';
      if (this.lungeTimer > 0) return 'smash';
      if (this.invulnTimer > 0) return 'none';
      return 'damage';
    }

    // 3. Low Hurdle / Bill / Corona / Meteor — Safe if Jumping over!
    const clearHeight = ob.kind === 'corona' || ob.kind === 'meteor' ? 1.55 : 1.15;
    if (this.playerY >= clearHeight) return 'none';
    if (this.lungeTimer > 0) return 'smash';
    if (this.invulnTimer > 0) return 'none';
    return 'damage';
  }

  private _damagePlayer(x: number, y: number, z: number): void {
    if (this.hasShield) {
      this.hasShield = false;
      this.invulnTimer = 1.4 + (this.saveData.upgrades.shield || 0) * 0.25;
      this._addShake(0.32);
      this.audio.playShieldBlock();
      this.world.spawnBurst(x, y, z, 22, [0x38bdf8, 0xffffff], 8, 6, 0.9);
      this.onPopup('🛡️ سپر سکه نجاتت داد!', '#38bdf8');
      this._vibrate(25);
      return;
    }

    this.hearts--;
    this.combo = 0;
    this.invulnTimer = 1.65 + (this.saveData.upgrades.shield || 0) * 0.2;
    this._addShake(0.5);
    this.audio.playRialHurt();
    this.world.spawnBurst(x, y, z, 24, [0xef4444, 0xfacc15, 0xffffff], 9, 7, 1.0);
    this._vibrate(50);

    const hurtLine = pickRandom(RIAL_HURT_LINES);
    if (!this.infiniteNoMoreStoryDialogues && !this.dialogue && !this.suspendedDialogue && !this.audio.isDialoguePlaying() && this.dialogueQueue.length === 0 && this.dollEvent.phase === 'none') {
      this._showDialogue('rial', 'عمو ریال', '😵', hurtLine, 2.5, true, 'rial_shock', false);
    }
    this.onPopup('💥 آخ! -۱ جان', '#ef4444');

    if (this.hearts <= 0) {
      this._triggerGameOver();
    }
  }

  private _triggerGameOver(): void {
    this.gameState = 'gameover';
    this.audio.setPlaying(false);
    this.audio.stopDialogueVoice();
    this.isCatchDialogueActive = false;
    this.suspendedDialogue = null;
    this.dialogueQueue = [];
    this.dollEvent.phase = 'none';
    this.audio.playSadTrombone();
    this.gameOverEpitaph = pickRandom(GAME_OVER_EPITAPHS);

    const finalScore = Math.floor(this.score);
    if (finalScore > this.saveData.highScore) {
      this.saveData.highScore = finalScore;
    }
    this._persistSave();
    this._emitHud(true);
  }

  // ==================== CAMERA ====================
  private _addShake(amount: number): void {
    if (this.saveData.settings.cameraShake) {
      this.shakeIntensity = Math.min(0.8, this.shakeIntensity + amount);
    }
  }

  private _updateGameplayCamera(rawDt: number, m: Milestone): void {
    const isPortrait = this.camera.aspect < 0.85;
    const baseZ = isPortrait ? 10.6 : 8.8;
    const baseY = isPortrait ? 6.2 : 5.4;

    // Slight dramatic pull-in when Mr. Dollar tiptoes close to poke Uncle Rial!
    const peekBoostZ = this.dollarMode === 'poking' || this.dollarMode === 'sneaking_back' ? -1.4 : 0;
    const targetX = this.playerX * 0.62;
    const targetY = baseY + this.playerY * 0.62;
    const targetZ = baseZ + (this.lungeTimer > 0 ? -1.1 : 0) + peekBoostZ;

    this.camPos.x += (targetX - this.camPos.x) * Math.min(1, rawDt * 8.5);
    this.camPos.y += (targetY - this.camPos.y) * Math.min(1, rawDt * 7.5);
    this.camPos.z += (targetZ - this.camPos.z) * Math.min(1, rawDt * 6.0);

    // Dynamic FOV surge during Turbo Dash & Hyperdrive!
    const baseFov = isPortrait ? 74 : this.camera.aspect < 1.15 ? 67 : 58;
    const targetFov = baseFov + (this.lungeTimer > 0 ? 11 : m.phase === 'hyper_drive' || m.phase === 'infinite' ? 5 : 0);
    if (Math.abs(this.camera.fov - targetFov) > 0.1) {
      this.camera.fov += (targetFov - this.camera.fov) * Math.min(1, rawDt * 6);
      this.camera.updateProjectionMatrix();
    }

    this.shakeIntensity = Math.max(0, this.shakeIntensity - rawDt * 1.9);
    const sx = (Math.random() - 0.5) * this.shakeIntensity;
    const sy = (Math.random() - 0.5) * this.shakeIntensity;

    this.camera.position.set(this.camPos.x + sx, this.camPos.y + sy, this.camPos.z);

    const lookZ = this.dollarMode === 'poking' ? -4.5 : -12;
    const lookY = 1.95 + this.playerY * 0.5;
    this.camLook.set(this.playerX * 0.45, lookY, lookZ);
    this.camera.lookAt(this.camLook);
  }

  private _clearNearbyObstaclesForFairness(): void {
    for (let i = this.obstacles.length - 1; i >= 0; i--) {
      if (this.obstacles[i].z > -55) {
        this.scene.remove(this.obstacles[i].mesh);
        this.obstacles.splice(i, 1);
      }
    }
  }

  private _clearAllObstaclesForStage(): void {
    for (const ob of this.obstacles) {
      this.scene.remove(ob.mesh);
    }
    this.obstacles = [];
  }

  private _clearEntities(): void {
    for (const ob of this.obstacles) this.scene.remove(ob.mesh);
    this.obstacles = [];
    for (const c of this.collectibles) this.scene.remove(c.mesh);
    this.collectibles = [];
    if (this.barrier) {
      this.scene.remove(this.barrier.mesh);
      this.barrier = null;
    }
  }

  // Project Mr. Dollar's 3D head into 2D screen percentage for floating cartoon speech bubble!
  private _projectDollarBubble(): { text: string; screenX: number; screenY: number; visible: boolean } {
    if (this.gameState !== 'playing' || !this.dollarBubbleText || this.dollarBubbleTimer <= 0) {
      return { text: '', screenX: 50, screenY: 30, visible: false };
    }
    this.projVec.set(this.dollarX, this.dollarY + 3.85, this.dollarZ);
    this.projVec.project(this.camera);
    if (this.projVec.z > 1) {
      return { text: '', screenX: 50, screenY: 30, visible: false };
    }
    const screenX = Math.max(14, Math.min(86, (this.projVec.x * 0.5 + 0.5) * 100));
    const screenY = Math.max(16, Math.min(62, (-this.projVec.y * 0.5 + 0.5) * 100));
    return { text: this.dollarBubbleText, screenX, screenY, visible: true };
  }

  private _emitHud(force: boolean): void {
    if (!force && !this.onHudUpdate) return;
    const snap = getMilestoneAtDistance(this.distance);
    const mult = 1 + Math.min(5, Math.floor(this.combo / 5)) + this.dollarTagsThisRun;
    const canAmbushDollar =
      this.gameState === 'playing' &&
      (this.dollarMode === 'poking' || (this.dollarMode === 'sneaking_back' && this.dollarZ > -8.5));

    this.onHudUpdate({
      gameState: this.gameState,
      score: Math.floor(this.score),
      runCoins: this.runCoins,
      bankCoins: this.saveData.bankCoins,
      combo: this.combo,
      multiplier: mult,
      hearts: this.hearts,
      maxHearts: this.maxHearts,
      turbo: Math.round(this.turbo),
      turboReady: this.turbo >= 100 && this.turboCooldown <= 0,
      turboCooldown: this.turboCooldown,
      hasShield: this.hasShield,
      magnetTimer: this.magnetTimer,
      distance: Math.floor(this.distance),
      displayPrice: snap.displayPrice,
      milestone: snap.milestone,
      isInfinite: snap.isInfinite,
      progressTo300k: snap.progressTo300k,
      dollarTagsThisRun: this.dollarTagsThisRun,
      dollarDistanceMeters: Math.max(1, Math.round(Math.abs(this.dollarZ))),
      dollarMode: this.dollarMode,
      canAmbushDollar,
      dollarBubble: this._projectDollarBubble(),
      runMode: this.runMode,
      paceState: this.paceState,
      manualHeld: this.manualHeld,
      dollPhase: this.dollEvent.phase,
      dollTimer: this.dollEvent.timer,
      dialogue: this.dialogue,
      chapterBanner: this.chapterBanner,
      achievementToast: this.achievementToast,
      turningPointBanner: this.turningPointBanner,
      cutscene: this.activeCutscene
        ? {
            def: this.activeCutscene.def,
            beatIndex: this.activeCutscene.beatIndex,
            beat: this.activeCutscene.def.beats[this.activeCutscene.beatIndex],
          }
        : null,
      fps: this.currentFps,
      gameOverEpitaph: this.gameOverEpitaph,
      saveData: this.saveData,
    });
  }

  public dispose(): void {
    cancelAnimationFrame(this.rafId);
    this.resizeObserver?.disconnect();
    this.renderer.dispose();
  }
}
