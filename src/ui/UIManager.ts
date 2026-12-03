import {
  ACHIEVEMENTS,
  CHAPTERS,
  HISTORICAL_MILESTONES,
  SKINS,
  UPGRADES,
  formatToman,
  getSurvivalRank,
  toPersianDigits,
} from '../data/milestones';
import type { GameEngine, HudSnapshot } from '../game/GameEngine';

type SubModal = 'none' | 'chapters' | 'shop' | 'almanac' | 'help' | 'about' | 'settings';

export class UIManager {
  private readonly uiRoot: HTMLElement;
  private readonly canvasHost: HTMLElement;
  private engine!: GameEngine;

  private activeSubModal: SubModal = 'none';
  private almanacTab: 'timeline' | 'achievements' = 'timeline';
  private shopTab: 'upgrades' | 'skins' = 'upgrades';
  private lastSnap: HudSnapshot | null = null;
  private lastGameState = '';
  private lastDialogueText = '';
  private lastCutsceneKey = '';

  // Cached HUD elements for zero-allocation 20Hz updates
  private hudLayer!: HTMLElement;
  private odoCard!: HTMLElement;
  private odoDate!: HTMLElement;
  private odoVehicle!: HTMLElement;
  private odoPrice!: HTMLElement;
  private odoEvent!: HTMLElement;
  private odoProgress!: HTMLElement;
  private scoreVal!: HTMLElement;
  private multVal!: HTMLElement;
  private coinVal!: HTMLElement;
  private tagVal!: HTMLElement;
  private heartsBar!: HTMLElement;
  private buffsBar!: HTMLElement;
  private fpsBadge!: HTMLElement;
  private btnMuteHud!: HTMLButtonElement;

  private dollarBubbleEl!: HTMLElement;
  private dollAlertEl!: HTMLElement;
  private ambushBtn!: HTMLButtonElement;
  private chapterBannerEl!: HTMLElement;
  private turningBannerEl!: HTMLElement;
  private achToastEl!: HTMLElement;
  private dialogueBarEl!: HTMLElement;
  private dialogueAvatarEl!: HTMLElement;
  private dialogueSpeakerEl!: HTMLElement;
  private dialogueTextEl!: HTMLElement;
  private popupLayer!: HTMLElement;

  private btnToggleRunMode!: HTMLButtonElement;
  private autoPaceSeg!: HTMLElement;
  private manualPedalWrap!: HTMLElement;
  private btnPaceStop!: HTMLButtonElement;
  private btnPaceWalk!: HTMLButtonElement;
  private btnPaceJog!: HTMLButtonElement;
  private btnPaceRun!: HTMLButtonElement;
  private btnManualPedal!: HTMLButtonElement;
  private btnTurbo!: HTMLButtonElement;
  private turboPctEl!: HTMLElement;
  private mobileDpad!: HTMLElement;

  // Overlays
  private cutsceneOverlay!: HTMLElement;
  private cinemaBadge!: HTMLElement;
  private cinemaTitle!: HTMLElement;
  private cinemaAvatar!: HTMLElement;
  private cinemaSpeaker!: HTMLElement;
  private cinemaLine!: HTMLElement;
  private cinemaHint!: HTMLElement;
  private cinemaStep!: HTMLElement;
  private btnNextCutscene!: HTMLButtonElement;

  private menuModal!: HTMLElement;
  private menuHighScore!: HTMLElement;
  private menuBestPrice!: HTMLElement;
  private menuBankCoins!: HTMLElement;
  private menuTotalTags!: HTMLElement;

  private pauseModal!: HTMLElement;
  private infiniteWelcomeModal!: HTMLElement;
  private gameOverModal!: HTMLElement;
  private goRankBadge!: HTMLElement;
  private goReason!: HTMLElement;
  private goEpitaph!: HTMLElement;
  private goScore!: HTMLElement;
  private goCoins!: HTMLElement;
  private goTags!: HTMLElement;
  private goHigh!: HTMLElement;

  private subModalBackdrop!: HTMLElement;
  private subModalCard!: HTMLElement;

  // Touch Swipe tracking
  private swipeStartX = 0;
  private swipeStartY = 0;
  private swipeHandled = false;
  private lastTapTime = 0;

  constructor(uiRoot: HTMLElement, canvasHost: HTMLElement) {
    this.uiRoot = uiRoot;
    this.canvasHost = canvasHost;
    this._mountDOM();
  }

  public attachEngine(engine: GameEngine): void {
    this.engine = engine;
    this._bindEvents();
  }

  private _mountDOM(): void {
    this.uiRoot.innerHTML = `
      <!-- ==================== ACTIVE GAMEPLAY HUD ==================== -->
      <div class="hud-layer hidden" id="hudLayer">
        <div class="hud-top">
          <!-- Live Dollar Odometer -->
          <div class="odometer-card" id="odoCard">
            <div class="odo-header">
              <span id="odoDate">۱۳۸۰/۰۱</span>
              <span id="odoVehicle">🚶‍♂️</span>
            </div>
            <div class="odo-price">
              <span id="odoPrice">۷۹۲</span>
              <span class="odo-unit">تومان</span>
            </div>
            <div class="odo-event" id="odoEvent">آغاز دهه ۸۰</div>
            <div class="odo-progress-wrap" title="مسیر تا نقطه عطف ۳۰۰,۰۰۰ تومان">
              <div class="odo-progress-fill" id="odoProgress"></div>
            </div>
          </div>

          <!-- Score, Multiplier, Coins & Hearts -->
          <div class="score-cluster">
            <div class="score-pills">
              <div class="hud-pill score-pill">
                <span>🏆</span>
                <span id="scoreVal">۰</span>
                <span class="mult-tag" id="multVal">×۱</span>
              </div>
              <div class="hud-pill coin-pill">
                <span>🪙</span>
                <span id="coinVal">۰</span>
              </div>
              <div class="hud-pill tag-pill" title="تعداد دفعات لمس آقای دلار">
                <span>🤝</span>
                <span id="tagVal">۰</span>
              </div>
            </div>
            <div class="hearts-bar" id="heartsBar"></div>
          </div>

          <!-- Utility Buttons & Buffs -->
          <div class="hud-actions">
            <div class="icon-btn-row">
              <button class="icon-btn" id="btnMuteHud" title="صدا">🔊</button>
              <button class="icon-btn" id="btnSettingsHud" title="تنظیمات">⚙️</button>
              <button class="icon-btn" id="btnPauseHud" title="توقف (P)">⏸</button>
            </div>
            <div class="active-buffs" id="buffsBar"></div>
            <div class="fps-badge hidden" id="fpsBadge">60 FPS</div>
          </div>
        </div>

        <!-- Bottom Ergonomic Controls -->
        <div class="hud-bottom">
          <div class="pace-cluster">
            <div class="mode-switch-row">
              <button class="mode-pill-btn" id="btnToggleRunMode" title="تغییر حالت دویدن (M)">🏃 دویدن: خودکار</button>
            </div>
            <!-- Auto mode 4-way pace selector (Stop / Walk / Jog-هروله / Full Run!) -->
            <div class="pace-seg" id="autoPaceSeg">
              <button class="pace-btn" id="btnPaceStop" title="ایست کامل (کلید 1 یا X)">🛑 ایست <span class="kbd-chip">1</span></button>
              <button class="pace-btn" id="btnPaceWalk" title="پیاده‌روی آرام (کلید 2)">🚶 پیاده <span class="kbd-chip">2</span></button>
              <button class="pace-btn" id="btnPaceJog" title="هروله / پیاده‌روی سریع (کلید 3)">🏃 هروله <span class="kbd-chip">3</span></button>
              <button class="pace-btn active-run" id="btnPaceRun" title="دویدن کامل (کلید 4)">🔥 بدو <span class="kbd-chip">4</span></button>
            </div>
            <!-- Manual mode hold-to-run pedal -->
            <div class="mode-switch-row hidden" id="manualPedalWrap">
              <button class="manual-pedal-btn" id="btnManualPedal">🏃 نگه دار و بدو! (W)</button>
              <button class="pace-btn" id="btnManualWalk" title="پیاده‌روی (2)" style="background:rgba(15,23,42,0.8);border:1px solid rgba(255,255,255,0.2)">🚶</button>
              <button class="pace-btn" id="btnManualJog" title="هروله (3)" style="background:rgba(15,23,42,0.8);border:1px solid rgba(255,255,255,0.2)">🏃</button>
            </div>
          </div>

          <div class="controls-hint-bar">
            ⬅➡ لاین • Space پرش • ⬇ لیز • Shift توربو • ۱–۴ سرعت • X ایست • M دستی
          </div>

          <div class="action-cluster">
            <div class="mobile-dpad hidden" id="mobileDpad">
              <button class="dpad-btn dpad-up" id="dpUp">⬆</button>
              <button class="dpad-btn dpad-left" id="dpLeft">⬅</button>
              <button class="dpad-btn dpad-down" id="dpDown">⬇</button>
              <button class="dpad-btn dpad-right" id="dpRight">➡</button>
            </div>
            <button class="turbo-btn" id="btnTurbo" title="شیرجه توربو و گرفتن دلار (Shift / E)">
              <span class="t-icon">⚡</span>
              <span class="t-label">بگیرش!</span>
              <span class="t-pct" id="turboPct">۰٪</span>
            </button>
          </div>
        </div>
      </div>

      <!-- 3D-Projected Floating Speech Bubble over Mr. Dollar -->
      <div class="dollar-bubble hidden" id="dollarBubble"></div>

      <!-- Center Alerts (Achievement Toast, Red Light Doll, Ambush Button, Chapter Banner, 300k Banner) -->
      <div class="center-alerts">
        <div class="achievement-toast hidden" id="achToast"></div>
        <div class="doll-alert hidden" id="dollAlert"></div>
        <button class="ambush-banner hidden" id="ambushBtn">⚡ آقای دلار دمِ دستته! بزن بگیرش!! 🦊</button>
        <div class="chapter-banner hidden" id="chapterBanner"></div>
        <div class="turning-point-banner hidden" id="turningBanner">
          🏆 قلهٔ ۳۰۰,۰۰۰ تومان فتح شد! وارد حالت بی‌نهایت ۱۴۰۶ به بعد شدی!! 🌌∞
        </div>
      </div>

      <!-- Readable Comic Dialogue Bar -->
      <div class="dialogue-bar hidden" id="dialogueBar">
        <div class="dialogue-avatar" id="dialogueAvatar">💵</div>
        <div class="dialogue-content">
          <div class="dialogue-speaker" id="dialogueSpeaker">آقای دلار</div>
          <div class="dialogue-text" id="dialogueText"></div>
        </div>
      </div>

      <!-- Floating Score Popups -->
      <div class="popup-layer" id="popupLayer"></div>

      <!-- ==================== LIVE 3D CUTSCENE CINEMA ==================== -->
      <div class="cutscene-overlay hidden" id="cutsceneOverlay">
        <div class="cinema-bar-top">
          <div class="cinema-title-wrap">
            <span class="cinema-badge" id="cinemaBadge">۷۹۲ تومان</span>
            <span class="cinema-title" id="cinemaTitle">شروع ماجرا</span>
          </div>
          <button class="btn-secondary" id="btnSkipCutscene">⏭ رد کردن</button>
        </div>
        <div class="cinema-bar-bottom">
          <div class="cinema-dialogue-box">
            <div class="cinema-avatar" id="cinemaAvatar">🧔</div>
            <div class="cinema-text-col">
              <div class="cinema-speaker" id="cinemaSpeaker">عمو ریال</div>
              <div class="cinema-line" id="cinemaLine"></div>
            </div>
          </div>
          <div class="cinema-hint hidden" id="cinemaHint"></div>
          <div class="cinema-footer">
            <span style="font-size:0.78rem;color:#cbd5e1" id="cinemaStep">۱ از ۳ • برای ادامه کلیک کن یا Space بزن</span>
            <button class="btn-primary" style="padding:10px 22px;font-size:0.92rem" id="btnNextCutscene">دیالوگ بعدی ▶</button>
          </div>
        </div>
      </div>

      <!-- ==================== MAIN MENU ==================== -->
      <div class="modal-backdrop menu-backdrop" id="menuModal">
        <div class="modal-card menu-card">
          <h1 class="game-title">عمو ریال در تعقیب دلار</h1>
          <p class="menu-tagline">از ۷۹۲ تومان تا ۳۰۰,۰۰۰ و بی‌نهایت ∞</p>

          <div class="menu-stats-strip">
            <div class="mini-stat" title="رکورد امتیاز">🏆 <strong id="menuHighScore">۰</strong></div>
            <div class="mini-stat" title="سقف قیمت دلار">💵 <strong id="menuBestPrice">۷۹۲</strong></div>
            <div class="mini-stat" title="سکه بانک">🪙 <strong id="menuBankCoins">۰</strong></div>
            <div class="mini-stat" title="دفعات لمس دلار">🤝 <strong id="menuTotalTags">۰</strong></div>
          </div>

          <button class="btn-primary" id="btnStartStory">▶ شروع بازی</button>

          <div class="menu-nav-grid">
            <button class="nav-tile" id="btnOpenChapters"><span class="nt-icon">🗺️</span>فصل‌ها</button>
            <button class="nav-tile" id="btnOpenShop"><span class="nt-icon">👟</span>کارگاه و اسکین</button>
            <button class="nav-tile" id="btnOpenAlmanac"><span class="nt-icon">📊</span>تاریخچه و جوایز</button>
            <button class="nav-tile" id="btnOpenHelp"><span class="nt-icon">❓</span>راهنما</button>
            <button class="nav-tile" id="btnOpenSettings"><span class="nt-icon">⚙️</span>تنظیمات</button>
            <button class="nav-tile" id="btnOpenAbout"><span class="nt-icon">ℹ️</span>درباره</button>
          </div>

          <div class="creator-footer">
            <span><strong>هادی اکبرزاده</strong></span>
            <span>•</span>
            <a href="https://herminal.ir" target="_blank" rel="noopener noreferrer">herminal.ir</a>
            <span>•</span>
            <a href="https://elatel.ir" target="_blank" rel="noopener noreferrer">elatel.ir</a>
          </div>
        </div>
      </div>

      <!-- ==================== WELCOME TO INFINITE MODE MODAL ==================== -->
      <div class="modal-backdrop hidden" id="infiniteWelcomeModal">
        <div class="modal-card infinite-welcome-card">
          <div class="game-logo-badge" style="border-color:rgba(250,204,21,0.7);color:#fde047;background:rgba(250,204,21,0.16)">🌌 رکوردزنی بی‌نهایت ∞</div>
          <h2 style="font-size:clamp(1.45rem,3vw,2.05rem);font-weight:900;color:#fde047">به حالت بی‌نهایت خوش اومدی!</h2>
          <p class="game-sub">
            همهٔ دیالوگ‌های داستانی با موفقیت تموم شدن! از این لحظه به بعد دیگه هیچ دیالوگی تکرار نمیشه — به‌جز دیالوگ‌های گرفتنِ آقای دلار!
          </p>
          <button class="btn-primary" id="btnContinueInfinite">🚀 بزن بریم رکورد بزنیم!</button>
        </div>
      </div>

      <!-- ==================== PAUSE MODAL ==================== -->
      <div class="modal-backdrop hidden" id="pauseModal">
        <div class="modal-card" style="max-width:440px;text-align:center">
          <h2 style="font-size:1.7rem;color:#fde047">⏸ نفس‌تازه‌کردن</h2>
          <p class="game-sub">عمو ریال داره یه استکان چای می‌خوره تا دوباره بیفته دنبال دلار!</p>
          <div class="btn-row">
            <button class="btn-primary" id="btnResume">▶ ادامه تعقیب</button>
            <button class="btn-secondary" id="btnPauseHelp">❓ راهنما و کلیدها</button>
            <button class="btn-secondary" id="btnPauseSettings">⚙️ تنظیمات</button>
            <button class="btn-secondary" id="btnPauseRestart">↺ شروع مجدد فصل</button>
            <button class="btn-secondary" id="btnPauseMenu">🏠 منوی اصلی</button>
          </div>
        </div>
      </div>

      <!-- ==================== GAME OVER MODAL ==================== -->
      <div class="modal-backdrop hidden" id="gameOverModal">
        <div class="modal-card" style="max-width:560px;text-align:center;border-color:rgba(244,63,94,0.65)">
          <h2 style="font-size:1.85rem;color:#fb7185">💥 قدرتِ خریدت تموم شد!</h2>
          <div class="go-rank-badge" id="goRankBadge"></div>
          <p class="game-sub" id="goReason" style="color:#fde047;font-weight:800"></p>
          <p class="game-sub" id="goEpitaph" style="font-size:0.86rem"></p>
          <div class="menu-stats-strip">
            <div class="mini-stat">🏆 امتیاز: <strong id="goScore">۰</strong></div>
            <div class="mini-stat">🪙 سکه این دور: <strong id="goCoins">۰</strong></div>
            <div class="mini-stat">🤝 لمس دلار: <strong id="goTags">۰</strong></div>
            <div class="mini-stat">⭐ بهترین رکورد: <strong id="goHigh">۰</strong></div>
          </div>
          <div class="btn-row">
            <button class="btn-primary" id="btnGoContinue">↺ ادامه از همین فصل</button>
            <button class="btn-secondary" id="btnGoRestart1380">شروع از ۱۳۸۰</button>
            <button class="btn-secondary" id="btnGoShop">👟 ارتقا و اسکین</button>
            <button class="btn-secondary" id="btnGoMenu">🏠 منوی اصلی</button>
          </div>
        </div>
      </div>

      <!-- ==================== DYNAMIC SUB-MODAL (Chapters / Shop / Almanac / Settings) ==================== -->
      <div class="modal-backdrop hidden" id="subModalBackdrop" style="z-index:30">
        <div class="modal-card" id="subModalCard"></div>
      </div>
    `;

    // Cache DOM refs
    const $ = <T extends HTMLElement>(id: string) => this.uiRoot.querySelector(`#${id}`) as T;
    this.hudLayer = $('hudLayer');
    this.odoCard = $('odoCard');
    this.odoDate = $('odoDate');
    this.odoVehicle = $('odoVehicle');
    this.odoPrice = $('odoPrice');
    this.odoEvent = $('odoEvent');
    this.odoProgress = $('odoProgress');
    this.scoreVal = $('scoreVal');
    this.multVal = $('multVal');
    this.coinVal = $('coinVal');
    this.tagVal = $('tagVal');
    this.heartsBar = $('heartsBar');
    this.buffsBar = $('buffsBar');
    this.fpsBadge = $('fpsBadge');
    this.btnMuteHud = $('btnMuteHud');

    this.dollarBubbleEl = $('dollarBubble');
    this.dollAlertEl = $('dollAlert');
    this.ambushBtn = $('ambushBtn');
    this.chapterBannerEl = $('chapterBanner');
    this.turningBannerEl = $('turningBanner');
    this.achToastEl = $('achToast');
    this.dialogueBarEl = $('dialogueBar');
    this.dialogueAvatarEl = $('dialogueAvatar');
    this.dialogueSpeakerEl = $('dialogueSpeaker');
    this.dialogueTextEl = $('dialogueText');
    this.popupLayer = $('popupLayer');

    this.btnToggleRunMode = $('btnToggleRunMode');
    this.autoPaceSeg = $('autoPaceSeg');
    this.manualPedalWrap = $('manualPedalWrap');
    this.btnPaceStop = $('btnPaceStop');
    this.btnPaceWalk = $('btnPaceWalk');
    this.btnPaceJog = $('btnPaceJog');
    this.btnPaceRun = $('btnPaceRun');
    this.btnManualPedal = $('btnManualPedal');
    this.btnTurbo = $('btnTurbo');
    this.turboPctEl = $('turboPct');
    this.mobileDpad = $('mobileDpad');

    this.cutsceneOverlay = $('cutsceneOverlay');
    this.cinemaBadge = $('cinemaBadge');
    this.cinemaTitle = $('cinemaTitle');
    this.cinemaAvatar = $('cinemaAvatar');
    this.cinemaSpeaker = $('cinemaSpeaker');
    this.cinemaLine = $('cinemaLine');
    this.cinemaHint = $('cinemaHint');
    this.cinemaStep = $('cinemaStep');
    this.btnNextCutscene = $('btnNextCutscene');

    this.menuModal = $('menuModal');
    this.menuHighScore = $('menuHighScore');
    this.menuBestPrice = $('menuBestPrice');
    this.menuBankCoins = $('menuBankCoins');
    this.menuTotalTags = $('menuTotalTags');

    this.pauseModal = $('pauseModal');
    this.infiniteWelcomeModal = $('infiniteWelcomeModal');
    this.gameOverModal = $('gameOverModal');
    this.goRankBadge = $('goRankBadge');
    this.goReason = $('goReason');
    this.goEpitaph = $('goEpitaph');
    this.goScore = $('goScore');
    this.goCoins = $('goCoins');
    this.goTags = $('goTags');
    this.goHigh = $('goHigh');

    this.subModalBackdrop = $('subModalBackdrop');
    this.subModalCard = $('subModalCard');
  }

  private _bindEvents(): void {
    const $ = (id: string) => this.uiRoot.querySelector(`#${id}`) as HTMLElement;

    // Main Menu Buttons
    $('btnStartStory').addEventListener('click', () => {
      this._closeSubModal();
      this.engine.startChapter(0);
    });
    $('btnOpenChapters').addEventListener('click', () => this._openSubModal('chapters'));
    $('btnOpenShop').addEventListener('click', () => this._openSubModal('shop'));
    $('btnOpenAlmanac').addEventListener('click', () => this._openSubModal('almanac'));
    $('btnOpenHelp').addEventListener('click', () => this._openSubModal('help'));
    $('btnOpenSettings').addEventListener('click', () => this._openSubModal('settings'));
    $('btnOpenAbout').addEventListener('click', () => this._openSubModal('about'));

    // Pause & Game Over
    $('btnPauseHud').addEventListener('click', () => this.engine.togglePause());
    $('btnSettingsHud').addEventListener('click', () => {
      if (this.engine.gameState === 'playing') this.engine.togglePause();
      this._openSubModal('settings');
    });
    this.btnMuteHud.addEventListener('click', () => {
      this.engine.audio.init();
      this.engine.updateSettings({
        audio: { ...this.engine.saveData.settings.audio, muted: !this.engine.saveData.settings.audio.muted },
      });
    });

    $('btnResume').addEventListener('click', () => this.engine.togglePause());
    $('btnContinueInfinite').addEventListener('click', () => this.engine.dismissInfiniteWelcome());
    $('btnPauseHelp').addEventListener('click', () => this._openSubModal('help'));
    $('btnPauseSettings').addEventListener('click', () => this._openSubModal('settings'));
    $('btnPauseRestart').addEventListener('click', () => {
      this.engine.startChapter(this.lastSnap ? this.lastSnap.milestone.chapterId : 0);
    });
    $('btnPauseMenu').addEventListener('click', () => this.engine.returnToMenu());

    $('btnGoContinue').addEventListener('click', () => {
      this.engine.startChapter(this.lastSnap ? this.lastSnap.milestone.chapterId : 0);
    });
    $('btnGoRestart1380').addEventListener('click', () => this.engine.startChapter(0));
    $('btnGoShop').addEventListener('click', () => this._openSubModal('shop'));
    $('btnGoMenu').addEventListener('click', () => this.engine.returnToMenu());

    // Cutscene Controls: player advances each dialogue manually at their own pace!
    $('btnSkipCutscene').addEventListener('click', (e) => {
      e.stopPropagation();
      this.engine.skipCutscene();
    });
    this.btnNextCutscene.addEventListener('click', (e) => {
      e.stopPropagation();
      this.engine.advanceCutscene();
    });
    this.cutsceneOverlay.addEventListener('click', () => {
      this.engine.advanceCutscene();
    });

    // Gameplay Controls (Zero-Latency pointerdown!)
    this.btnToggleRunMode.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.toggleRunMode();
    });
    this.btnPaceStop.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setPaceState('stop');
    });
    this.btnPaceWalk.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setPaceState('walk');
    });
    this.btnPaceJog.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setPaceState('jog');
    });
    this.btnPaceRun.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setPaceState('run');
    });

    // Manual Pedal (Hold to Run, Release to Stop!)
    this.btnManualPedal.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setManualRunHeld(true);
    });
    const releasePedal = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setManualRunHeld(false);
    };
    this.btnManualPedal.addEventListener('pointerup', releasePedal);
    this.btnManualPedal.addEventListener('pointercancel', releasePedal);
    this.btnManualPedal.addEventListener('pointerleave', releasePedal);

    $('btnManualWalk').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setPaceState(this.lastSnap?.paceState === 'walk' ? 'stop' : 'walk');
    });
    $('btnManualJog').addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.setPaceState(this.lastSnap?.paceState === 'jog' ? 'stop' : 'jog');
    });

    this.btnTurbo.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.triggerTurboLunge();
    });
    this.ambushBtn.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      e.stopPropagation();
      this.engine.triggerTurboLunge();
    });

    // Optional Full Mobile D-Pad
    $('dpUp').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.engine.jump(); });
    $('dpDown').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.engine.slide(); });
    $('dpLeft').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.engine.moveLeft(); });
    $('dpRight').addEventListener('pointerdown', (e) => { e.preventDefault(); e.stopPropagation(); this.engine.moveRight(); });

    // Close submodal on backdrop click
    this.subModalBackdrop.addEventListener('click', (e) => {
      if (e.target === this.subModalBackdrop) this._closeSubModal();
    });

    // ==================== KEYBOARD BINDINGS ====================
    window.addEventListener('keydown', (e) => {
      if (this.activeSubModal !== 'none') {
        if (e.code === 'Escape') this._closeSubModal();
        return;
      }

      if (e.code === 'Escape' || e.code === 'KeyP') {
        if (this.engine.gameState === 'playing' || this.engine.gameState === 'paused') {
          e.preventDefault();
          this.engine.togglePause();
        }
        return;
      }

      if (this.engine.gameState === 'infinite_welcome') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'Escape') {
          e.preventDefault();
          this.engine.dismissInfiniteWelcome();
        }
        return;
      }

      if (this.engine.gameState === 'cutscene') {
        if (e.code === 'Space' || e.code === 'Enter' || e.code === 'ArrowRight' || e.code === 'ArrowLeft') {
          e.preventDefault();
          this.engine.advanceCutscene();
        } else if (e.code === 'Escape') {
          e.preventDefault();
          this.engine.skipCutscene();
        }
        return;
      }

      if (this.engine.gameState !== 'playing') return;

      if (e.code === 'KeyW' && this.lastSnap?.runMode === 'manual') {
        e.preventDefault();
        if (!e.repeat) this.engine.setManualRunHeld(true);
        return;
      }

      if (e.repeat) return;

      if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
        e.preventDefault();
        this.engine.moveLeft();
      } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
        e.preventDefault();
        this.engine.moveRight();
      } else if (e.code === 'Space' || e.code === 'ArrowUp' || (e.code === 'KeyW' && this.lastSnap?.runMode === 'auto')) {
        e.preventDefault();
        this.engine.jump();
      } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
        e.preventDefault();
        this.engine.slide();
      } else if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyE') {
        e.preventDefault();
        this.engine.triggerTurboLunge();
      } else if (e.code === 'Digit1' || e.code === 'Numpad1') {
        e.preventDefault();
        this.engine.setPaceState('stop');
      } else if (e.code === 'Digit2' || e.code === 'Numpad2') {
        e.preventDefault();
        this.engine.setPaceState('walk');
      } else if (e.code === 'Digit3' || e.code === 'Numpad3') {
        e.preventDefault();
        this.engine.setPaceState('jog');
      } else if (e.code === 'Digit4' || e.code === 'Numpad4') {
        e.preventDefault();
        this.engine.setPaceState('run');
      } else if (e.code === 'KeyC') {
        e.preventDefault();
        this.engine.cyclePaceState();
      } else if (e.code === 'KeyX' || e.code === 'KeyF') {
        e.preventDefault();
        if (this.lastSnap?.runMode === 'manual') {
          this.engine.setManualRunHeld(true);
        } else {
          this.engine.toggleStopResume();
        }
      } else if (e.code === 'KeyM') {
        e.preventDefault();
        this.engine.toggleRunMode();
      }
    });

    window.addEventListener('keyup', (e) => {
      if ((e.code === 'KeyW' || e.code === 'KeyF') && this.lastSnap?.runMode === 'manual') {
        this.engine.setManualRunHeld(false);
      }
    });

    // ==================== SILKY SUBWAY SURFERS TOUCH SWIPES ====================
    this.canvasHost.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.engine.gameState === 'cutscene') {
        this.engine.advanceCutscene();
        return;
      }
      if (this.engine.gameState !== 'playing') return;
      this.swipeStartX = e.clientX;
      this.swipeStartY = e.clientY;
      this.swipeHandled = false;
    });

    this.canvasHost.addEventListener('pointermove', (e) => {
      if (this.engine.gameState !== 'playing' || this.swipeHandled) return;
      if (e.pointerType === 'mouse' && (e.buttons & 1) === 0) return;

      const dx = e.clientX - this.swipeStartX;
      const dy = e.clientY - this.swipeStartY;
      const threshold = 28;
      if (Math.hypot(dx, dy) < threshold) return;

      this.swipeHandled = true;
      if (Math.abs(dx) > Math.abs(dy)) {
        if (dx > 0) this.engine.moveRight();
        else this.engine.moveLeft();
      } else {
        if (dy < 0) this.engine.jump();
        else this.engine.slide();
      }
    });

    this.canvasHost.addEventListener('pointerup', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (this.engine.gameState !== 'playing' || this.swipeHandled) return;
      // Double-tap on canvas triggers Turbo Lunge (like Hoverboard in Subway Surfers!)
      const now = performance.now();
      if (now - this.lastTapTime < 280) {
        this.engine.triggerTurboLunge();
        this.lastTapTime = 0;
      } else {
        this.lastTapTime = now;
      }
    });
  }

  // ==================== FLOATING POPUPS ====================
  public showPopup(text: string, color: string): void {
    const el = document.createElement('div');
    el.className = 'float-popup';
    el.textContent = text;
    el.style.color = color;
    this.popupLayer.appendChild(el);
    window.setTimeout(() => el.remove(), 1280);
  }

  // ==================== HUD UPDATE TICK (ZERO THRASHING!) ====================
  public updateHud(s: HudSnapshot): void {
    this.lastSnap = s;

    // 1. Top-level state screens visibility
    if (s.gameState !== this.lastGameState) {
      this.lastGameState = s.gameState;
      this.menuModal.classList.toggle('hidden', s.gameState !== 'menu');
      this.pauseModal.classList.toggle('hidden', s.gameState !== 'paused');
      this.infiniteWelcomeModal.classList.toggle('hidden', s.gameState !== 'infinite_welcome');
      this.gameOverModal.classList.toggle('hidden', s.gameState !== 'gameover');
      this.cutsceneOverlay.classList.toggle('hidden', s.gameState !== 'cutscene');
      this.hudLayer.classList.toggle('hidden', s.gameState !== 'playing' && s.gameState !== 'paused');

      if (s.gameState === 'gameover') {
        const rank = getSurvivalRank(s.score, s.displayPrice, s.dollarTagsThisRun);
        this.goRankBadge.style.borderColor = rank.color;
        this.goRankBadge.innerHTML = `<span class="go-rank-grade" style="background:${rank.color}">${rank.grade}</span><span>رتبهٔ بقا: ${rank.title}</span>`;
        this.goReason.textContent = `عمو ریال در ${toPersianDigits(s.milestone.date)} با دلارِ ${formatToman(s.displayPrice)} تومانی کم آورد!`;
        this.goEpitaph.textContent = s.gameOverEpitaph;
        this.goScore.textContent = toPersianDigits(s.score.toLocaleString('en-US'));
        this.goCoins.textContent = toPersianDigits(s.runCoins);
        this.goTags.textContent = toPersianDigits(s.dollarTagsThisRun);
        this.goHigh.textContent = toPersianDigits(s.saveData.highScore.toLocaleString('en-US'));
      }
    }

    // Menu summary sync
    if (s.gameState === 'menu') {
      this.menuHighScore.textContent = toPersianDigits(s.saveData.highScore.toLocaleString('en-US'));
      this.menuBestPrice.textContent = `${formatToman(s.saveData.bestPrice)} ت`;
      this.menuBankCoins.textContent = toPersianDigits(s.saveData.bankCoins.toLocaleString('en-US'));
      this.menuTotalTags.textContent = toPersianDigits(s.saveData.totalTags);
    }

    // Cutscene UI sync
    if (s.gameState === 'cutscene' && s.cutscene) {
      const key = `${s.cutscene.def.id}_${s.cutscene.beatIndex}`;
      if (key !== this.lastCutsceneKey) {
        this.lastCutsceneKey = key;
        const total = s.cutscene.def.beats.length;
        const isLast = s.cutscene.beatIndex >= total - 1;
        this.cinemaBadge.textContent = s.cutscene.def.badge;
        this.cinemaBadge.style.background = s.cutscene.def.accentColor;
        this.cinemaTitle.textContent = s.cutscene.def.title;
        this.cinemaAvatar.textContent = s.cutscene.beat.avatar;
        this.cinemaSpeaker.textContent = s.cutscene.beat.speakerName;
        this.cinemaLine.textContent = s.cutscene.beat.text;
        if (s.cutscene.beat.hint) {
          this.cinemaHint.textContent = s.cutscene.beat.hint;
          this.cinemaHint.classList.remove('hidden');
        } else {
          this.cinemaHint.classList.add('hidden');
        }
        this.cinemaStep.textContent = `${toPersianDigits(s.cutscene.beatIndex + 1)} از ${toPersianDigits(total)} • برای ادامه کلیک کن یا Space بزن`;
        this.btnNextCutscene.textContent = isLast ? 'بزن بریم بازی! ▶' : 'دیالوگ بعدی ▶';
      }
    } else if (this.lastCutsceneKey) {
      this.lastCutsceneKey = '';
    }

    if (s.gameState !== 'playing' && s.gameState !== 'paused') {
      this.dollarBubbleEl.classList.add('hidden');
      this.dialogueBarEl.classList.add('hidden');
      this.dollAlertEl.classList.add('hidden');
      this.ambushBtn.classList.add('hidden');
      this.chapterBannerEl.classList.add('hidden');
      this.turningBannerEl.classList.add('hidden');
      return;
    }

    // 2. Odometer
    this.odoDate.textContent = s.isInfinite ? `🌌 ${toPersianDigits(s.milestone.date)} (بی‌نهایت)` : `📅 ${toPersianDigits(s.milestone.date)}`;
    this.odoVehicle.textContent = s.milestone.vehicleEmoji;
    this.odoPrice.textContent = formatToman(s.displayPrice);
    this.odoEvent.textContent = s.milestone.event;
    this.odoProgress.style.width = `${Math.round(s.progressTo300k * 100)}%`;
    this.odoCard.classList.toggle('six-digits', !s.isInfinite && s.displayPrice >= 100000);
    this.odoCard.classList.toggle('infinite-mode', s.isInfinite);

    // 3. Score, Coins, Tags, Hearts
    this.scoreVal.textContent = toPersianDigits(s.score.toLocaleString('en-US'));
    this.multVal.textContent = `×${toPersianDigits(s.multiplier)}`;
    this.coinVal.textContent = toPersianDigits(s.runCoins);
    this.tagVal.textContent = toPersianDigits(s.dollarTagsThisRun);

    let heartsHtml = '';
    for (let i = 0; i < s.maxHearts; i++) {
      heartsHtml += `<span class="heart-icon ${i < s.hearts ? '' : 'empty'}">❤️</span>`;
    }
    if (this.heartsBar.innerHTML !== heartsHtml) this.heartsBar.innerHTML = heartsHtml;

    // Buffs & Mute & FPS
    let buffsHtml = '';
    if (s.hasShield) buffsHtml += `<span class="buff-badge">🛡️ سپر</span>`;
    if (s.magnetTimer > 0) buffsHtml += `<span class="buff-badge">🧲 ${toPersianDigits(Math.ceil(s.magnetTimer))}ث</span>`;
    if (this.buffsBar.innerHTML !== buffsHtml) this.buffsBar.innerHTML = buffsHtml;

    this.btnMuteHud.textContent = s.saveData.settings.audio.muted ? '🔇' : '🔊';
    this.fpsBadge.classList.toggle('hidden', !s.saveData.settings.showFps);
    if (s.saveData.settings.showFps) {
      this.fpsBadge.textContent = `${s.fps} FPS`;
    }

    // 4. Auto/Manual & Pace UI
    const isManual = s.runMode === 'manual';
    this.btnToggleRunMode.textContent = isManual ? '🎮 دویدن: دستی' : '🏃 دویدن: خودکار';
    this.btnToggleRunMode.classList.toggle('manual-active', isManual);
    this.autoPaceSeg.classList.toggle('hidden', isManual);
    this.manualPedalWrap.classList.toggle('hidden', !isManual);

    this.btnPaceStop.className = `pace-btn ${s.paceState === 'stop' ? 'active-stop' : ''}`;
    this.btnPaceWalk.className = `pace-btn ${s.paceState === 'walk' ? 'active-walk' : ''}`;
    this.btnPaceJog.className = `pace-btn ${s.paceState === 'jog' ? 'active-jog' : ''}`;
    this.btnPaceRun.className = `pace-btn ${s.paceState === 'run' ? 'active-run' : ''}`;
    this.btnManualPedal.classList.toggle('holding', s.manualHeld);
    this.btnManualPedal.textContent = s.manualHeld ? '🏃‍♂️ در حال دویدن!!' : '🏃 نگه دار و بدو! (W)';

    // Turbo & Optional D-Pad
    this.turboPctEl.textContent = s.turboCooldown > 0 && !s.canAmbushDollar
      ? `⏳ ${toPersianDigits(Math.ceil(s.turboCooldown))}ث`
      : `${toPersianDigits(s.turbo)}٪`;
    this.btnTurbo.classList.toggle('ready', s.turboReady || s.canAmbushDollar);
    this.mobileDpad.classList.toggle('hidden', s.saveData.settings.mobileButtonsMode !== 'full_buttons');

    // 5. Floating Speech Bubble over 3D Mr. Dollar!
    if (s.dollarBubble.visible) {
      this.dollarBubbleEl.classList.remove('hidden');
      this.dollarBubbleEl.textContent = s.dollarBubble.text;
      this.dollarBubbleEl.style.left = `${s.dollarBubble.screenX}%`;
      this.dollarBubbleEl.style.top = `${s.dollarBubble.screenY}%`;
    } else {
      this.dollarBubbleEl.classList.add('hidden');
    }

    // 6. Red-Light Doll Alert
    if (s.dollPhase !== 'none') {
      this.dollAlertEl.classList.remove('hidden');
      this.dollAlertEl.className = `doll-alert ${s.dollPhase}`;
      this.dollAlertEl.textContent =
        s.dollPhase === 'warning'
          ? `🟡 عروسکِ ارز جهانگیری ۴,۲۰۰ داره برمی‌گرده!! آماده «🛑 ایست» باش! (${toPersianDigits(s.dollTimer.toFixed(1))}ث)`
          : `🔴 چراغ قرمزِ ارز جهانگیری!! تکون نخور و بایست!! (${toPersianDigits(s.dollTimer.toFixed(1))}ث)`;
    } else {
      this.dollAlertEl.classList.add('hidden');
    }

    // 7. Ambush Catch Button (when Dollar tiptoes right up to Uncle Rial!)
    this.ambushBtn.classList.toggle('hidden', !s.canAmbushDollar);

    // 8. Chapter & 300k Turning Point Banners
    if (s.chapterBanner && s.chapterBanner.timer > 0) {
      this.chapterBannerEl.classList.remove('hidden');
      this.chapterBannerEl.style.borderColor = s.chapterBanner.color;
      this.chapterBannerEl.innerHTML = `<h3 style="color:${s.chapterBanner.color}">${s.chapterBanner.title}</h3><p>${s.chapterBanner.subtitle}</p>`;
    } else {
      this.chapterBannerEl.classList.add('hidden');
    }
    this.turningBannerEl.classList.toggle('hidden', !s.turningPointBanner);

    // 9. Achievement Toast
    if (s.achievementToast && s.achievementToast.timer > 0) {
      this.achToastEl.classList.remove('hidden');
      this.achToastEl.innerHTML = `
        <span style="font-size:1.7rem">${s.achievementToast.icon}</span>
        <div>
          <strong>🏆 جایزه باز شد: ${s.achievementToast.title}</strong>
          <span>پاداش: +${toPersianDigits(s.achievementToast.reward)} سکه طلا!</span>
        </div>
      `;
    } else {
      this.achToastEl.classList.add('hidden');
    }

    // 10. Readable Comic Dialogue Banner
    if (s.dialogue && s.dialogue.timer > 0) {
      this.dialogueBarEl.classList.remove('hidden');
      if (s.dialogue.text !== this.lastDialogueText) {
        this.lastDialogueText = s.dialogue.text;
        this.dialogueBarEl.className = `dialogue-bar speaker-${s.dialogue.speaker}`;
        this.dialogueAvatarEl.textContent = s.dialogue.avatar;
        this.dialogueSpeakerEl.textContent = s.dialogue.speakerName;
        this.dialogueTextEl.textContent = s.dialogue.text;
      }
    } else {
      this.dialogueBarEl.classList.add('hidden');
      this.lastDialogueText = '';
    }
  }

  // ==================== SUB-MODALS (Chapters, Shop, Almanac, Settings) ====================
  private _openSubModal(modal: SubModal): void {
    this.engine.audio.init();
    this.engine.audio.playUiClick();
    this.activeSubModal = modal;
    this.subModalBackdrop.classList.remove('hidden');
    this._renderSubModal();
  }

  private _closeSubModal(): void {
    this.activeSubModal = 'none';
    this.subModalBackdrop.classList.add('hidden');
  }

  private _renderSubModal(): void {
    const save = this.engine.saveData;

    if (this.activeSubModal === 'chapters') {
      const cardsHtml = CHAPTERS.map((ch) => {
        const locked = ch.id > save.unlockedChapter;
        return `
          <button class="chapter-card" data-ch="${ch.id}" ${locked ? 'disabled' : ''} style="border-color:${locked ? 'rgba(255,255,255,0.12)' : ch.color}">
            <span class="ch-title" style="color:${locked ? '#94a3b8' : ch.color}">${locked ? '🔒 ' : '✅ '}${ch.name}</span>
            <span class="ch-meta">${ch.years} • ${ch.priceRange}</span>
            <span class="ch-sub">${ch.subtitle}</span>
          </button>
        `;
      }).join('');

      this.subModalCard.innerHTML = `
        <div class="modal-header">
          <h2>🗺️ انتخاب فصل و دورهٔ تاریخی</h2>
          <button class="btn-secondary" id="btnCloseSub">✕ بستن</button>
        </div>
        <p class="game-sub">با رسیدن به هر فصل، چک‌پوینت آن باز می‌شود! فصل ۶ (بی‌نهایت) پس از فتح قلهٔ ۳۰۰,۰۰۰ تومان باز می‌شود.</p>
        <div class="chapters-list">${cardsHtml}</div>
      `;

      this.subModalCard.querySelector('#btnCloseSub')?.addEventListener('click', () => this._closeSubModal());
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-ch]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = Number(btn.dataset.ch);
          this._closeSubModal();
          this.engine.startChapter(id);
        });
      });
      return;
    }

    if (this.activeSubModal === 'shop') {
      const upgradesHtml = UPGRADES.map((u) => {
        const lv = save.upgrades[u.id] || 0;
        const isMax = lv >= u.maxLevel;
        const cost = u.baseCost + lv * u.costStep;
        const pips = Array.from({ length: u.maxLevel }, (_, i) => `<span class="lv-pip ${i < lv ? 'filled' : ''}"></span>`).join('');
        return `
          <div class="shop-item">
            <div>
              <div class="shop-item-top">
                <div class="shop-icon">${u.icon}</div>
                <div>
                  <div class="shop-name">${u.name}</div>
                  <div style="font-size:0.74rem;color:#22e58b;font-weight:800">سطح ${toPersianDigits(lv)} / ${toPersianDigits(u.maxLevel)}</div>
                </div>
              </div>
              <p class="shop-desc" style="margin-top:6px">${u.desc}</p>
              <div class="lv-pips">${pips}</div>
            </div>
            <button class="btn-primary" data-buy-upg="${u.id}" style="padding:9px 12px;font-size:0.84rem" ${isMax || save.bankCoins < cost ? 'disabled' : ''}>
              ${isMax ? '✅ حداکثر سطح' : `ارتقا • 🪙 ${toPersianDigits(cost)}`}
            </button>
          </div>
        `;
      }).join('');

      const skinsHtml = SKINS.map((sk) => {
        const owned = save.ownedSkins.includes(sk.id);
        const selected = save.selectedSkin === sk.id;
        return `
          <div class="shop-item ${selected ? 'selected' : ''}">
            <div>
              <div class="shop-item-top">
                <div class="shop-icon">${sk.icon}</div>
                <div class="shop-name">${sk.name}</div>
              </div>
              <p class="shop-desc" style="margin-top:6px">${sk.desc}</p>
            </div>
            <button class="${selected ? 'btn-secondary' : 'btn-primary'}" data-skin="${sk.id}" style="padding:9px 12px;font-size:0.84rem" ${!owned && save.bankCoins < sk.cost ? 'disabled' : ''}>
              ${selected ? '✅ انتخاب‌شده' : owned ? 'پوشیدن لباس' : `خرید • 🪙 ${toPersianDigits(sk.cost)}`}
            </button>
          </div>
        `;
      }).join('');

      this.subModalCard.innerHTML = `
        <div class="modal-header">
          <h2>👟 کارگاه ارتقا و اسکین عمو ریال</h2>
          <div style="display:flex;align-items:center;gap:10px">
            <span class="mini-stat">🪙 موجودی: <strong>${toPersianDigits(save.bankCoins)}</strong></span>
            <button class="btn-secondary" id="btnCloseSub">✕ بستن</button>
          </div>
        </div>
        <div class="tabs-row">
          <button class="${this.shopTab === 'upgrades' ? 'btn-primary' : 'btn-secondary'}" id="tabUpg" style="padding:8px 16px;font-size:0.86rem">⚡ ارتقاهای دائمی</button>
          <button class="${this.shopTab === 'skins' ? 'btn-primary' : 'btn-secondary'}" id="tabSkins" style="padding:8px 16px;font-size:0.86rem">👕 اسکین‌های سه‌بعدی</button>
        </div>
        <div class="shop-grid">${this.shopTab === 'upgrades' ? upgradesHtml : skinsHtml}</div>
      `;

      this.subModalCard.querySelector('#btnCloseSub')?.addEventListener('click', () => this._closeSubModal());
      this.subModalCard.querySelector('#tabUpg')?.addEventListener('click', () => { this.shopTab = 'upgrades'; this._renderSubModal(); });
      this.subModalCard.querySelector('#tabSkins')?.addEventListener('click', () => { this.shopTab = 'skins'; this._renderSubModal(); });
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-buy-upg]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.buyUpgrade(btn.dataset.buyUpg as 'sneakers' | 'tea_flask' | 'magnet' | 'shield');
          this._renderSubModal();
        });
      });
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-skin]').forEach((btn) => {
        btn.addEventListener('click', () => {
          this.engine.selectOrBuySkin(btn.dataset.skin!);
          this._renderSubModal();
        });
      });
      return;
    }

    if (this.activeSubModal === 'almanac') {
      const timelineHtml = HISTORICAL_MILESTONES.map((m) => {
        const reached = save.bestPrice >= m.price;
        return `
          <div class="tl-row ${reached ? 'reached' : 'unreached'}">
            <div>
              <strong>${m.vehicleEmoji} ${toPersianDigits(m.date)}</strong> — ${m.event}
            </div>
            <div style="color:#fde047;font-weight:900;white-space:nowrap">${formatToman(m.price)} تومان</div>
          </div>
        `;
      }).join('');

      const achHtml = ACHIEVEMENTS.map((a) => {
        const unlocked = save.achievements.includes(a.id);
        return `
          <div class="ach-card ${unlocked ? 'unlocked' : ''}">
            <div style="font-size:1.75rem">${a.icon}</div>
            <div>
              <div style="font-weight:900;font-size:0.86rem;color:${unlocked ? '#fde047' : '#cbd5e1'}">${unlocked ? '✅ ' : '🔒 '}${a.title}</div>
              <div style="font-size:0.74rem;color:#94a3b8;margin-top:2px">${a.desc}</div>
              <div style="font-size:0.72rem;color:#22e58b;font-weight:800;margin-top:3px">پاداش: 🪙 +${toPersianDigits(a.rewardCoins)}</div>
            </div>
          </div>
        `;
      }).join('');

      this.subModalCard.innerHTML = `
        <div class="modal-header">
          <h2>📖 دفترچه تاریخچهٔ دلار و افتخارات</h2>
          <button class="btn-secondary" id="btnCloseSub">✕ بستن</button>
        </div>
        <div class="tabs-row">
          <button class="${this.almanacTab === 'timeline' ? 'btn-primary' : 'btn-secondary'}" id="tabTl" style="padding:8px 16px;font-size:0.86rem">📊 ۴۴ ایستگاه تاریخی (۷۹۲ تا ۳۰۰,۰۰۰)</button>
          <button class="${this.almanacTab === 'achievements' ? 'btn-primary' : 'btn-secondary'}" id="tabAch" style="padding:8px 16px;font-size:0.86rem">🏆 جوایز (${toPersianDigits(save.achievements.length)}/${toPersianDigits(ACHIEVEMENTS.length)})</button>
        </div>
        ${this.almanacTab === 'timeline' ? `<div class="timeline-scroll">${timelineHtml}</div>` : `<div class="ach-grid">${achHtml}</div>`}
      `;

      this.subModalCard.querySelector('#btnCloseSub')?.addEventListener('click', () => this._closeSubModal());
      this.subModalCard.querySelector('#tabTl')?.addEventListener('click', () => { this.almanacTab = 'timeline'; this._renderSubModal(); });
      this.subModalCard.querySelector('#tabAch')?.addEventListener('click', () => { this.almanacTab = 'achievements'; this._renderSubModal(); });
      return;
    }

    if (this.activeSubModal === 'settings') {
      const st = save.settings;
      const au = st.audio;
      this.subModalCard.innerHTML = `
        <div class="modal-header">
          <h2>⚙️ تنظیمات کامل بازی</h2>
          <button class="btn-secondary" id="btnCloseSub">✕ بستن</button>
        </div>

        <div class="settings-section">
          <h3>🔊 صدا، موسیقی و صدای کاراکترها</h3>
          <div class="setting-row">
            <span>صدای کل (Master): <strong>${toPersianDigits(Math.round(au.masterVolume * 100))}٪</strong></span>
            <input type="range" id="rngMaster" min="0" max="100" value="${Math.round(au.masterVolume * 100)}" />
          </div>
          <div class="setting-row">
            <span>موسیقی پس‌زمینه: <strong>${toPersianDigits(Math.round(au.musicVolume * 100))}٪</strong></span>
            <input type="range" id="rngMusic" min="0" max="100" value="${Math.round(au.musicVolume * 100)}" />
          </div>
          <div class="setting-row">
            <span>افکت‌های صوتی (SFX): <strong>${toPersianDigits(Math.round(au.sfxVolume * 100))}٪</strong></span>
            <input type="range" id="rngSfx" min="0" max="100" value="${Math.round(au.sfxVolume * 100)}" />
          </div>
          <div class="setting-row">
            <span>صدای بامزه کاراکترها (عمو ریال و آقای دلار): <strong>${toPersianDigits(Math.round(au.voiceVolume * 100))}٪</strong></span>
            <input type="range" id="rngVoice" min="0" max="100" value="${Math.round(au.voiceVolume * 100)}" />
          </div>
          <div class="setting-row">
            <span>ویس و صدای دیالوگ‌های فارسی</span>
            <div class="seg-group">
              <button class="seg-opt ${au.persianVoiceMode === 'auto' ? 'active' : ''}" data-voicemode="auto">🗣️ ویس واقعی فارسی</button>
              <button class="seg-opt ${au.persianVoiceMode === 'cartoon' ? 'active' : ''}" data-voicemode="cartoon">🎭 کارتونی</button>
              <button class="seg-opt ${au.persianVoiceMode === 'off' ? 'active' : ''}" data-voicemode="off">🔇 غیرفعال</button>
            </div>
          </div>
          <div class="setting-row">
            <span>تست صدای دیالوگ و خنده</span>
            <div class="seg-group">
              <button class="btn-secondary" id="btnTestDialogue" style="padding:6px 12px;font-size:0.8rem">🗣️ تست دیالوگ فارسی</button>
              <button class="btn-secondary" id="btnTestVoice" style="padding:6px 12px;font-size:0.8rem">🔊 خندهٔ دلار!</button>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3>🎮 گیم‌پلی و کنترل (موبایل و کامپیوتر)</h3>
          <div class="setting-row">
            <span>حالت پیش‌فرض دویدن</span>
            <div class="seg-group">
              <button class="seg-opt ${st.defaultRunMode === 'auto' ? 'active' : ''}" data-runmode="auto">🏃 خودکار</button>
              <button class="seg-opt ${st.defaultRunMode === 'manual' ? 'active' : ''}" data-runmode="manual">🎮 دستی (نگه‌داشتنی)</button>
            </div>
          </div>
          <div class="setting-row">
            <span>دکمه‌های جهت‌دار روی صفحه (موبایل)</span>
            <div class="seg-group">
              <button class="seg-opt ${st.mobileButtonsMode === 'swipe_plus_actions' ? 'active' : ''}" data-mob="swipe_plus_actions">سوایپ (پیشنهادی)</button>
              <button class="seg-opt ${st.mobileButtonsMode === 'full_buttons' ? 'active' : ''}" data-mob="full_buttons">دکمه‌های کامل</button>
            </div>
          </div>
          <div class="setting-row">
            <span>کات‌سین‌ها و دیالوگ‌های داستانی</span>
            <div class="seg-group">
              <button class="seg-opt ${st.cutscenes === 'full' ? 'active' : ''}" data-cut="full">کامل 🎬</button>
              <button class="seg-opt ${st.cutscenes === 'fast' ? 'active' : ''}" data-cut="fast">سریع ⚡</button>
              <button class="seg-opt ${st.cutscenes === 'off' ? 'active' : ''}" data-cut="off">خاموش</button>
            </div>
          </div>
          <div class="setting-row">
            <span>لرزش گوشی (Haptics)</span>
            <div class="seg-group">
              <button class="seg-opt ${st.haptics ? 'active' : ''}" data-hap="1">روشن</button>
              <button class="seg-opt ${!st.haptics ? 'active' : ''}" data-hap="0">خاموش</button>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3>✨ گرافیک و بهینه‌سازی</h3>
          <div class="setting-row">
            <span>کیفیت رندر سه‌بعدی</span>
            <div class="seg-group">
              <button class="seg-opt ${st.quality === 'auto' ? 'active' : ''}" data-qual="auto">خودکار</button>
              <button class="seg-opt ${st.quality === 'low' ? 'active' : ''}" data-qual="low">بهینه موبایل</button>
              <button class="seg-opt ${st.quality === 'high' ? 'active' : ''}" data-qual="high">عالی</button>
            </div>
          </div>
          <div class="setting-row">
            <span>لرزش دوربین (Camera Shake)</span>
            <div class="seg-group">
              <button class="seg-opt ${st.cameraShake ? 'active' : ''}" data-shake="1">روشن</button>
              <button class="seg-opt ${!st.cameraShake ? 'active' : ''}" data-shake="0">خاموش</button>
            </div>
          </div>
          <div class="setting-row">
            <span>نمایش نرخ فریم (FPS)</span>
            <div class="seg-group">
              <button class="seg-opt ${st.showFps ? 'active' : ''}" data-fps="1">نمایش</button>
              <button class="seg-opt ${!st.showFps ? 'active' : ''}" data-fps="0">مخفی</button>
            </div>
          </div>
        </div>

        <div class="settings-section">
          <h3>🛠️ مدیریت فصل‌ها و داده‌ها</h3>
          <div class="btn-row" style="justify-content:flex-start">
            <button class="btn-secondary" id="btnUnlockAll">🔓 باز کردن همه فصل‌ها (تا ۳۰۰ هزار و بی‌نهایت)</button>
            <button class="btn-danger" id="btnResetProgress">🗑️ ریست کردن پیشرفت بازی</button>
          </div>
        </div>
      `;

      this.subModalCard.querySelector('#btnCloseSub')?.addEventListener('click', () => this._closeSubModal());

      const bindSlider = (id: string, key: 'masterVolume' | 'musicVolume' | 'sfxVolume' | 'voiceVolume') => {
        const el = this.subModalCard.querySelector<HTMLInputElement>(`#${id}`);
        el?.addEventListener('input', () => {
          this.engine.audio.init();
          this.engine.updateSettings({
            audio: { ...this.engine.saveData.settings.audio, [key]: Number(el.value) / 100 },
          });
          const labelStrong = el.parentElement?.querySelector('strong');
          if (labelStrong) labelStrong.textContent = `${toPersianDigits(el.value)}٪`;
        });
      };
      bindSlider('rngMaster', 'masterVolume');
      bindSlider('rngMusic', 'musicVolume');
      bindSlider('rngSfx', 'sfxVolume');
      bindSlider('rngVoice', 'voiceVolume');

      this.subModalCard.querySelector('#btnTestDialogue')?.addEventListener('click', () => {
        this.engine.audio.init();
        if (this.engine.saveData.settings.audio.persianVoiceMode === 'off') {
          this.showPopup('🔇 ویس‌ها در تنظیمات غیرفعال هستند!', '#94a3b8');
          return;
        }
        this.engine.audio.speakDialogue('rial', 'سلام عمو! دلار ۷۹۲ تومنه، بپر دنبالش تا نرفته بی‌نهایت!', 'rial_hero', true);
      });
      this.subModalCard.querySelector('#btnTestVoice')?.addEventListener('click', () => {
        this.engine.audio.init();
        if (this.engine.saveData.settings.audio.persianVoiceMode === 'off') {
          this.showPopup('🔇 ویس‌ها در تنظیمات غیرفعال هستند!', '#94a3b8');
          return;
        }
        this.engine.audio.playDollarLaugh();
      });

      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-voicemode]').forEach((b) =>
        b.addEventListener('click', () => {
          this.engine.audio.init();
          this.engine.updateSettings({
            audio: { ...this.engine.saveData.settings.audio, persianVoiceMode: b.dataset.voicemode as 'auto' | 'cartoon' | 'off' },
          });
          this._renderSubModal();
        })
      );

      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-runmode]').forEach((b) =>
        b.addEventListener('click', () => {
          this.engine.updateSettings({ defaultRunMode: b.dataset.runmode as 'auto' | 'manual' });
          this._renderSubModal();
        })
      );
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-mob]').forEach((b) =>
        b.addEventListener('click', () => {
          this.engine.updateSettings({ mobileButtonsMode: b.dataset.mob as 'swipe_plus_actions' | 'full_buttons' });
          this._renderSubModal();
        })
      );
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-cut]').forEach((b) =>
        b.addEventListener('click', () => {
          this.engine.updateSettings({ cutscenes: b.dataset.cut as 'full' | 'fast' | 'off' });
          this._renderSubModal();
        })
      );
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-hap]').forEach((b) =>
        b.addEventListener('click', () => {
          this.engine.updateSettings({ haptics: b.dataset.hap === '1' });
          this._renderSubModal();
        })
      );
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-qual]').forEach((b) =>
        b.addEventListener('click', () => {
          const q = b.dataset.qual as 'auto' | 'low' | 'high';
          this.engine.updateSettings({ quality: q, pixelRatioCap: q === 'low' ? 1 : q === 'high' ? 2 : 1.5 });
          this._renderSubModal();
        })
      );
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-shake]').forEach((b) =>
        b.addEventListener('click', () => {
          this.engine.updateSettings({ cameraShake: b.dataset.shake === '1' });
          this._renderSubModal();
        })
      );
      this.subModalCard.querySelectorAll<HTMLButtonElement>('[data-fps]').forEach((b) =>
        b.addEventListener('click', () => {
          this.engine.updateSettings({ showFps: b.dataset.fps === '1' });
          this._renderSubModal();
        })
      );
      this.subModalCard.querySelector('#btnUnlockAll')?.addEventListener('click', () => {
        this.engine.unlockAllChapters();
        this.showPopup('🔓 همه فصل‌ها و حالت بی‌نهایت باز شدند!', '#22e58b');
      });
      this.subModalCard.querySelector('#btnResetProgress')?.addEventListener('click', () => {
        this.engine.resetAllProgress();
        this._renderSubModal();
        this.showPopup('🗑️ پیشرفت بازی ریست شد!', '#f87171');
      });
      return;
    }

    if (this.activeSubModal === 'help') {
      this.subModalCard.innerHTML = `
        <div class="modal-header">
          <h2>❓ راهنمای کامل بازی و کلیدها</h2>
          <button class="btn-secondary" id="btnCloseSub">✕ بستن</button>
        </div>

        <div class="settings-section">
          <h3>🎯 داستان و هدف بازی</h3>
          <p class="game-sub" style="font-size:0.86rem">
            در <strong>عمو ریال در تعقیب دلار (دوندهٔ دلار)</strong> شما در نقش عمو ریال از سال ۱۳۸۰ (۷۹۲ تومان)
            دنبال آقای دلارِ فراری می‌دوید تا به نقطهٔ عطف <strong>۳۰۰,۰۰۰ تومان (آذر ۱۴۰۵)</strong> و سپس <strong>حالت بی‌نهایت ∞</strong> برسید!
            هر از گاهی می‌توانید او را لمس کنید و سکه بگیرید، ولی دوباره از دستتان لیز می‌خورد و فرار می‌کند!
          </p>
        </div>

        <div class="settings-section">
          <h3>⌨️ کلیدهای کامپیوتر (سرعت، ایستادن و حرکت)</h3>
          <div class="help-grid">
            <div class="help-key-row"><span>تغییر لاین چپ / راست</span><span class="help-kbd">← / → یا A / D</span></div>
            <div class="help-key-row"><span>پرش و دابل‌جامپ</span><span class="help-kbd">Space / ↑</span></div>
            <div class="help-key-row"><span>لیز (زیر مالیات) / سقوط سریع</span><span class="help-kbd">↓ یا S</span></div>
            <div class="help-key-row"><span>شیرجهٔ توربو و گرفتن دلار ⚡</span><span class="help-kbd">Shift / E</span></div>
            <div class="help-key-row"><span>🛑 ایست کامل (تلهٔ دلار و عروسک!)</span><span class="help-kbd">1 یا X</span></div>
            <div class="help-key-row"><span>🚶 پیاده‌روی آرام</span><span class="help-kbd">2</span></div>
            <div class="help-key-row"><span>🏃 هروله (پیاده‌روی سریع)</span><span class="help-kbd">3</span></div>
            <div class="help-key-row"><span>🔥 دویدن کامل (حداکثر سرعت)</span><span class="help-kbd">4</span></div>
            <div class="help-key-row"><span>چرخش سریع بین ۴ حالت سرعت</span><span class="help-kbd">C</span></div>
            <div class="help-key-row"><span>تغییر دویدن خودکار ⇄ دستی</span><span class="help-kbd">M</span></div>
            <div class="help-key-row"><span>دویدن در حالت دستی (نگه‌دار!)</span><span class="help-kbd">W / F</span></div>
            <div class="help-key-row"><span>توقف بازی (Pause) / رد کات‌سین</span><span class="help-kbd">P / Esc</span></div>
          </div>
        </div>

        <div class="settings-section">
          <h3>📱 کنترل‌های موبایل و لمسی</h3>
          <p class="game-sub" style="font-size:0.84rem">
            • <strong>سوایپ چپ / راست / بالا / پایین</strong> در هر جای صفحه برای حرکت، پرش و لیز.<br/>
            • <strong>دابل‌تپ</strong> روی صفحه یا زدن دکمه <strong>«⚡ بگیرش!»</strong> برای شیرجهٔ توربو.<br/>
            • دکمه‌های پایین صفحه برای انتخاب <strong>ایست / پیاده / هروله / بدو</strong> یا حالت <strong>دستی</strong> (و می‌توانید دکمه‌های جهت‌دار کامل را هم از تنظیمات فعال کنید).
          </p>
        </div>

        <div class="settings-section">
          <h3>🦊 ترفندهای طلایی و سناریوها</h3>
          <p class="game-sub" style="font-size:0.84rem">
            • <strong>کمین برای آقای دلار:</strong> کلید <strong>1</strong> یا <strong>X</strong> (ایست) را بزن! آقای دلار ترمز می‌زند، برمی‌گردد تیکه می‌اندازد و نوک‌پا نزدیکت می‌آید — لحظه‌ای که حلقهٔ طلایی روشن شد بزن <strong>«⚡ بگیرش!»</strong> تا +۱,۰۰۰ امتیاز کمین و باران سکه بگیری!<br/>
            • <strong>عروسکِ ارز جهانگیری ۴,۲۰۰:</strong> هر وقت هشدار چراغ قرمز آمد فوراً بایست (کلید <strong>1</strong> یا <strong>X</strong>) و تکون نخور!<br/>
            • <strong>سقف قطارهای مترو:</strong> از روی رمپ زرد بدو بالای سقف مترو تا سکه‌های طلایی بیشتری جمع کنی!
          </p>
        </div>
      `;

      this.subModalCard.querySelector('#btnCloseSub')?.addEventListener('click', () => this._closeSubModal());
      return;
    }

    if (this.activeSubModal === 'about') {
      this.subModalCard.innerHTML = `
        <div class="modal-header">
          <h2>ℹ️ مشخصات بازی و سازنده</h2>
          <button class="btn-secondary" id="btnCloseSub">✕ بستن</button>
        </div>

        <div class="credits-hero">
          <div class="game-logo-badge">✨ دوندهٔ دلار • Dollar Runner</div>
          <h3 style="font-size:1.55rem;font-weight:900;color:#fde047">عمو ریال در تعقیب دلار</h3>
          <p class="game-sub" style="max-width:520px;font-size:0.86rem">
            یک بازی سه‌بعدی کمدی با شوخیِ تاریخ نوسانات دلار در ایران از <strong>۷۹۲ تومان (۱۳۸۰)</strong> تا نقطهٔ عطف
            <strong>۳۰۰,۰۰۰ تومان (آذر ۱۴۰۵)</strong> و <strong>بی‌نهایت ∞</strong>.
          </p>
        </div>

        <div class="settings-section" style="text-align:center">
          <h3>👨‍💻 سازنده و طراح</h3>
          <div style="font-size:1.25rem;font-weight:900;color:#22e58b">هادی اکبرزاده</div>
          <div class="credits-links">
            <a class="credit-link-btn" href="https://herminal.ir" target="_blank" rel="noopener noreferrer">
              🌐 وبسایت: herminal.ir
            </a>
            <a class="credit-link-btn" href="https://elatel.ir" target="_blank" rel="noopener noreferrer">
              👤 صفحه شخصی: elatel.ir
            </a>
          </div>
        </div>

        <div class="settings-section">
          <h3>⚙️ مشخصات فنی پروژه</h3>
          <p class="game-sub" style="font-size:0.83rem">
            • <strong>۱۰۰٪ کدبنیان (Zero External Media):</strong> تمام مدل‌های سه‌بعدی، ۱۲ وسیلهٔ نقلیه، بافت‌های شهری، موسیقی تطبیقی و صدای کارتونی فورمانت کاراکترها بدون هیچ فایل تصویر یا صوت خارجی صرفاً با کد ساخته شده‌اند.<br/>
            • <strong>فناوری‌ها:</strong> TypeScript • Three.js • Web Audio API • Vite (خروجی تک‌فایل مستقل با فونت فارسی توکار وزیرمتن).<br/>
            • <strong>پشتیبانی کامل:</strong> دسکتاپ (کیبورد) و موبایل (ژست‌های لمسی و نمای عمودی/افقی بهینه).
          </p>
        </div>
      `;

      this.subModalCard.querySelector('#btnCloseSub')?.addEventListener('click', () => this._closeSubModal());
    }
  }
}
