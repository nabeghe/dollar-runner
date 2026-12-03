<a id="top"></a>
<div align="center">

# 💵 Dollar Runner 3D · عمو ریال در تعقیب دلار

**🌐 Language / زبان:** &nbsp; **[🇬🇧 English](#en)** &nbsp;|&nbsp; **[🇮🇷 فارسی](#fa)**

![Dollar Runner 3D — عمو ریال در تعقیب دلار](assets/banner.jpg)

</div>

---

<a id="en"></a>

## 🇬🇧 English

A satirical 3D **Subway Surfers**-style comedy runner chasing the USD/Toman exchange rate in Iran — from **792 Toman (2001 / 1380)** through the **300,000 Toman** turning point into **Infinite Mode (`∞`)**.

### ✨ Highlights
- **Reverse Tag Chase ("Stop & Lure"):** **Mr. Dollar** runs *ahead* across 3 lanes (including metro train roofs). Charge **Turbo** gradually or hit **Stop** mid-track so he sneaks back to taunt you, then ambush him.
- **Stop-Safe Physics & Red-Light Doll (`4200`):** Switch anytime between **Auto** and **Manual** running (`stop | walk | jog | run`). Trains halt when you stop, and during Red-Light Doll alerts pressing **Stop** freezes both Uncle Rial and Mr. Dollar.
- **44 Historical Milestones + Infinite `∞`:** 6 eras, 12 procedural 3D vehicles, shattering psychological barriers, 7 live 3D cutscenes, and an endless record-chasing loop once all story dialogues conclude.
- **Offline Audio, Voices & Progression:** Adaptive era soundtrack, inline Persian voice acting + procedural cartoon formant synths, 4 upgrades, 4 skins, 10 achievements, and mobile portrait touch controls.
- **Standalone Bundle:** Powered by TypeScript, Three.js, and Vite — builds into a single offline `dist/index.html` (`http://` & `file://`).

### 🚀 Quick Start

```bash
npm install && npm run dev   # Start dev server (http://localhost:5173)
npm run build                # Build standalone dist/index.html
npm run preview              # Preview production build
```

<details>
<summary>🎮 Controls & Project Layout</summary>

| Input | Action |
| :--- | :--- |
| `←` / `→` or `A` / `D` | Switch lane |
| `Space` / `↑` (`W` in Auto) | Jump / Double jump |
| `↓` / `S` | Slide / Fast drop |
| `Shift` / `E` | Turbo lunge |
| `1` / `X` · `2` · `3` · `4` | Stop / Walk / Jog / Run |
| `C` / `M` · `W`/`F` (Manual) | Cycle pace / Toggle Auto-Manual / Hold to run |
| `P` / `Esc` · Mobile | Pause · 4-way swipes & double-tap / Turbo button |

```text
src/
├── main.ts                  # Bootstrap & bundled Vazirmatn font
├── data/milestones.ts       # 44 milestones, infinite events, cutscenes, shop
├── audio/
│   ├── AudioEngine.ts       # Adaptive music, SFX, formant synths, voice fade/resume
│   └── persianVoiceBank.ts  # Offline embedded Persian voice bank
├── graphics/
│   ├── ProceduralTextures.ts
│   ├── CharacterBuilder.ts  # Uncle Rial, Mr. Dollar (+12 vehicles), Doll 4200
│   └── WorldBuilder.ts      # Recycled track, biomes, obstacles, pooled particles
├── game/GameEngine.ts       # 3D loop, physics, Dollar AI, Doll event, spawner
├── ui/UIManager.ts          # HUD, cutscenes, shop, almanac & settings modals
└── styles/main.css
```

</details>

---

<a id="fa"></a>

## 🇮🇷 فارسی

بازی سه‌بعدی کمدی به سبک **Subway Surfers** با شوخی نوسانات تاریخی نرخ دلار در ایران؛ از **۷۹۲ تومان (۱۳۸۰)** تا نقطهٔ عطف **۳۰۰,۰۰۰ تومان (آذر ۱۴۰۵)** و ادامه در **حالت بی‌نهایت (`∞`)**.

### ✨ ویژگی‌ها
- **تعقیب «گرگم به هوا» و کمین:** **آقای دلار** جلوی شما بین ۳ ریل (و سقف قطارهای مترو) فرار می‌کند؛ با **توربو** بگیریدش یا وسط ریل **ایست** بزنید تا برگردد متلک بیندازد و غافلگیرش کنید.
- **ایستِ امن و عروسک چراغ‌قرمز (`۴۲۰۰`):** دویدن خودکار یا دستی با ۴ سطح سرعت (`ایست` / `پیاده` / `هروله` / `بدو`). قطارها هنگام ایست متوقف می‌شوند و هنگام چراغ قرمز عروسک جهانگیری با زدن **ایست**، آقای دلار هم متوقف می‌شود.
- **۴۴ ایستگاه تاریخی + حالت بی‌نهایت (`∞`):** ۶ دورهٔ زمانی با ۱۲ وسیلهٔ نقلیه، دیوارهای روانی، ۷ کات‌سین سه‌بعدی و باز شدن حالت رکوردزنی بی‌نهایت پس از پایان کامل دیالوگ‌های داستانی.
- **صدای آفلاین و کارگاه کامل:** موسیقی پویا متناسب با هر دوره، صداپیشگی فارسی آفلاین به‌همراه صدای کارتونی و تنظیمات کامل صدا، ۴ ارتقا، ۴ اسکین، ۱۰ جایزه و تاریخچهٔ قیمت‌ها.
- **خروجی تک‌فایل مستقل:** ساخته‌شده با TypeScript و Three.js و بیلد در یک فایل آفلاین `dist/index.html` (قابل اجرا در مرورگر و به‌صورت `file://`).

### 🚀 اجرا و ساخت

```bash
npm install && npm run dev   # اجرای سرور توسعه (http://localhost:5173)
npm run build                # ساخت نسخهٔ تک‌فایل مستقل dist/index.html
npm run preview              # پیش‌نمایش نسخهٔ نهایی
```

<details>
<summary>🎮 کنترل‌ها (کیبورد و موبایل)</summary>

| کلید / ژست لمسی | عملکرد |
| :--- | :--- |
| `←` / `→` یا `A` / `D` | تغییر لاین |
| `Space` / `↑` (و `W` در حالت خودکار) | پرش و دابل‌جامپ |
| `↓` / `S` | لیز یا سقوط سریع |
| `Shift` / `E` | شیرجهٔ توربو |
| `1` / `X` · `2` · `3` · `4` | ایست / پیاده / هروله / بدو |
| `C` / `M` · `W` یا `F` (در حالت دستی) | تغییر سرعت / تعویض خودکار و دستی / نگه داشتن برای دویدن |
| `P` / `Esc` · موبایل | توقف بازی · سوایپ چهارجهته و دابل‌تپ / دکمهٔ `⚡ بگیرش!` |

</details>

---

<div align="center">

📜 **Dual License / لایسنس دوگانه:** `MIT` (Code) · `CC BY-NC 4.0` (Story, Voices & Art) — see [`LICENSE`](LICENSE)  
Created by **Hadi Akbarzadeh** · [herminal.ir](https://herminal.ir) · [elatel.ir](https://elatel.ir)

[⬆ Back to Top / بازگشت به بالا](#top)

</div>
