export type GamePhase =
  | 'calm'
  | 'wake_up'
  | 'accelerating'
  | 'surge'
  | 'cooldown'
  | 'explosion'
  | 'hyper_drive'
  | 'infinite';

export type VehicleType =
  | 'walk'
  | 'run'
  | 'bike'
  | 'moto'
  | 'scooter'
  | 'car'
  | 'f1'
  | 'plane'
  | 'rocket'
  | 'ufo'
  | 'comet'
  | 'bigbang';

export type BiomeType =
  | 'tehran_day'
  | 'highway_sunset'
  | 'sky_rail'
  | 'neon_orbit'
  | 'hyper_cosmos'
  | 'infinite_quantum';

export interface Milestone {
  index: number;
  date: string;
  gregorian: string;
  price: number;
  event: string;
  phase: GamePhase;
  vehicle: VehicleType;
  vehicleEmoji: string;
  biome: BiomeType;
  chapterId: number;
  speaker: 'rial' | 'dollar' | 'doll' | 'narrator';
  dialogue: string;
  barrier?: string;
  gag?: 'doll_freeze' | 'celebrate' | 'corona' | 'six_digits' | 'turning_point_300k' | 'million_club';
  cutsceneId?: string;
  distanceSpan: number; // In-world meters needed to pass this milestone
  startDistance: number;
  endDistance: number;
}

export interface ChapterDef {
  id: number;
  name: string;
  shortName: string;
  years: string;
  priceRange: string;
  subtitle: string;
  startMilestoneIdx: number;
  color: string;
  biome: BiomeType;
  isInfinite?: boolean;
}

export interface CutsceneBeat {
  speaker: 'rial' | 'dollar' | 'doll' | 'narrator';
  speakerName: string;
  avatar: string;
  text: string;
  hint?: string;
  voiceMood: 'taunt' | 'laugh' | 'panic' | 'rial_hero' | 'rial_shock' | 'doll' | 'epic';
  cameraMode: 'hero_closeup' | 'dollar_closeup' | 'wide_standoff' | 'overhead_dramatic' | 'doll_tower' | 'cosmos_orbit';
  duration: number;
}

export interface CutsceneDef {
  id: string;
  title: string;
  badge: string;
  accentColor: string;
  beats: CutsceneBeat[];
}

export interface UpgradeDef {
  id: 'sneakers' | 'tea_flask' | 'magnet' | 'shield';
  name: string;
  icon: string;
  desc: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
}

export interface SkinDef {
  id: 'classic_792' | 'office_hero' | 'astro_cardboard' | 'turbo_courier';
  name: string;
  icon: string;
  desc: string;
  cost: number;
  badgeText: string;
  suitColor: number;
  trimColor: number;
  shoeColor: number;
  hatType: 'hair' | 'tie' | 'helmet' | 'cap';
}

export interface AchievementDef {
  id: string;
  title: string;
  desc: string;
  icon: string;
  rewardCoins: number;
}

export const CHAPTERS: ChapterDef[] = [
  {
    id: 0,
    name: 'فصل ۱: کوچهٔ آرامش',
    shortName: 'دهه ۸۰',
    years: '۱۳۸۰ تا ۱۳۸۹',
    priceRange: '۷۹۲ تا ۱,۰۶۰ تومان',
    subtitle: 'بلوار آفتابی تهران، پیاده‌روی و شکستن سد ۱,۰۰۰ تومان',
    startMilestoneIdx: 0,
    color: '#22e58b',
    biome: 'tehran_day',
  },
  {
    id: 1,
    name: 'فصل ۲: بزرگراهِ التهاب',
    shortName: '۱۳۹۰–۹۶',
    years: '۱۳۹۰ تا ۱۳۹۶',
    priceRange: '۱,۲۴۰ تا ۴,۴۵۰ تومان',
    subtitle: 'دوچرخه، موتور سنگین، اسکوتر ژنو، پیکان و فرمول ۱',
    startMilestoneIdx: 10,
    color: '#f59e0b',
    biome: 'highway_sunset',
  },
  {
    id: 2,
    name: 'فصل ۳: ارز جهانگیری ۴۲۰۰ و پرواز',
    shortName: '۱۳۹۷–۹۹',
    years: '۱۳۹۷ تا ۱۳۹۹',
    priceRange: '۵,۸۰۰ تا ۳۱,۸۰۰ تومان',
    subtitle: 'عروسک ارز جهانگیری ۴,۲۰۰، پرواز ۱۰ هزار، بورس و کرونا!',
    startMilestoneIdx: 20,
    color: '#f43f5e',
    biome: 'sky_rail',
  },
  {
    id: 3,
    name: 'فصل ۴: شلیک به مدار',
    shortName: '۱۴۰۰–۰۳',
    years: '۱۴۰۰ تا ۱۴۰۳',
    priceRange: '۲۷,۴۰۰ تا ۹۸,۵۰۰ تومان',
    subtitle: 'اتوبان نئونی، موشک ۶۰ هزار و ذوب‌شدن کنتور ۵ رقمی!',
    startMilestoneIdx: 30,
    color: '#38bdf8',
    biome: 'neon_orbit',
  },
  {
    id: 4,
    name: 'فصل ۵: ۶ رقمی تا قلهٔ ۳۰۰,۰۰۰!',
    shortName: '۱۴۰۴–۰۵',
    years: '۱۴۰۴ تا آذر ۱۴۰۵',
    priceRange: '۱۱۸,۰۰۰ تا ۳۰۰,۰۰۰ تومان',
    subtitle: 'بشقاب‌پرنده، شهاب‌سنگ و نقطهٔ عطف تاریخی ۳۰۰ هزار!',
    startMilestoneIdx: 39,
    color: '#c084fc',
    biome: 'hyper_cosmos',
  },
  {
    id: 5,
    name: 'فصل ۶: بی‌نهایتِ کهکشانِ تورم ∞',
    shortName: 'بی‌نهایت ∞',
    years: '۱۴۰۶ تا ابد!',
    priceRange: '۳۰۰,۰۰۰ تا ∞ تومان',
    subtitle: 'صرافی مریخ، سیاه‌چالهٔ بورس و باشگاه ۱ میلیونی‌ها!',
    startMilestoneIdx: 44,
    color: '#facc15',
    biome: 'infinite_quantum',
    isInfinite: true,
  },
];

interface RawMilestone {
  date: string;
  gregorian: string;
  price: number;
  event: string;
  phase: GamePhase;
  vehicle: VehicleType;
  vehicleEmoji: string;
  biome: BiomeType;
  chapterId: number;
  speaker: 'rial' | 'dollar' | 'doll' | 'narrator';
  dialogue: string;
  barrier?: string;
  gag?: Milestone['gag'];
  cutsceneId?: string;
  distanceSpan: number;
}

const RAW_MILESTONES: RawMilestone[] = [
  // Chapter 1 (0..9) — Tehran Day
  { date: '1380/01', gregorian: '2001-04', price: 792, event: 'آغاز دهه ۸۰ (تثبیت بازار)', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'rial', dialogue: '۷۹۲ تومن؟ بیا اینجا بینم، الان با یه دست می‌گیرمت!', cutsceneId: 'intro_1380', distanceSpan: 105 },
  { date: '1381/01', gregorian: '2002-04', price: 799, event: 'اجرای یکسانسازی نرخ ارز', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'dollar', dialogue: 'فقط ۷ تومن اومدم جلو عمو! نترس، فعلاً قدم می‌زنم!', distanceSpan: 90 },
  { date: '1382/06', gregorian: '2003-09', price: 832, event: 'رشد تدریجی ۴ درصدی', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'rial', dialogue: 'از روی قبض‌های برق بپر! مترو هم داره میاد!', distanceSpan: 95 },
  { date: '1383/06', gregorian: '2004-09', price: 874, event: 'نزدیک شدن به ۹۰۰ تومان', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'dollar', dialogue: 'دارم بند کفشامو سفت می‌کنم عمو ریال... گرم شدی؟', distanceSpan: 95 },
  { date: '1384/06', gregorian: '2005-09', price: 904, event: 'عبور از ۹۰۰ تومان', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'rial', dialogue: 'از ۹۰۰ رد شد! سر راهت زیر پهپاد مالیات لیز بخور!', distanceSpan: 95 },
  { date: '1385/06', gregorian: '2006-09', price: 922, event: 'ثبات کامل در کانال ۹۰۰', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'rial', dialogue: 'به به چه ثباتی! برو روی سقف مترو سکه طلا جمع کن!', distanceSpan: 95 },
  { date: '1386/06', gregorian: '2007-09', price: 935, event: 'ادامه سیاست تثبیت ارزی', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'doll', dialogue: 'عروسک بانک مرکزی: چراغ قرمز = دکمه ایست رو بزن و تکون نخور!', gag: 'doll_freeze', distanceSpan: 110 },
  { date: '1387/06', gregorian: '2008-09', price: 966, event: 'اوج قیمت نفت و رکود جهانی', phase: 'calm', vehicle: 'walk', vehicleEmoji: '🚶‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'dollar', dialogue: 'دارم نزدیک تابلوی هزار تومن میشم... میای؟', distanceSpan: 95 },
  { date: '1388/09', gregorian: '2009-12', price: 1005, event: 'شکستن سد روانی ۱,۰۰۰ تومان', phase: 'wake_up', vehicle: 'run', vehicleEmoji: '🏃‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'dollar', dialogue: 'تق! سد ۱,۰۰۰ تومن شکست! حالا دیگه می‌دوئم عمو! 🏃‍♂️', barrier: 'سد روانی ۱,۰۰۰ تومان', cutsceneId: 'milestone_1000', distanceSpan: 115 },
  { date: '1389/07', gregorian: '2010-10', price: 1060, event: 'آستانه هدفمندی یارانهها', phase: 'wake_up', vehicle: 'run', vehicleEmoji: '🏃‍♂️', biome: 'tehran_day', chapterId: 0, speaker: 'rial', dialogue: 'یارانه ۴۵,۵۰۰ تومنی واریز شد! آهنربای یارانه رو بگیر بزن تو کمر دلار!', distanceSpan: 105 },

  // Chapter 2 (10..19) — Highway Sunset
  { date: '1390/06', gregorian: '2011-09', price: 1240, event: 'شروع التهابهای بازار ارز', phase: 'accelerating', vehicle: 'bike', vehicleEmoji: '🚲', biome: 'highway_sunset', chapterId: 1, speaker: 'dollar', dialogue: 'جرینگ جرینگ! چهارراه استانبول شلوغ شد، دوچرخه دنده‌ای خریدم! 🚲', distanceSpan: 115 },
  { date: '1390/11', gregorian: '2012-02', price: 1920, event: 'تحریمهای بانک مرکزی', phase: 'accelerating', vehicle: 'bike', vehicleEmoji: '🚲', biome: 'highway_sunset', chapterId: 1, speaker: 'rial', dialogue: 'تو سبزه میدان همه دنبالشن! توربو بده بهش برسیم!', distanceSpan: 115 },
  { date: '1391/07', gregorian: '2012-10', price: 3690, event: 'جهش تاریخی و عبور از ۳,۵۰۰ تومان', phase: 'surge', vehicle: 'moto', vehicleEmoji: '🏍️', biome: 'highway_sunset', chapterId: 1, speaker: 'dollar', dialogue: 'وینگ وینگ!! موتور سنگین! دلال‌های سبزه میدان سوت میزنن روی ۳,۶۹۰ تومن! 🏍️', barrier: 'مرز ۳,۵۰۰ تومان', distanceSpan: 125 },
  { date: '1391/11', gregorian: '2013-02', price: 3850, event: 'قله ارزی سال ۹۱', phase: 'surge', vehicle: 'moto', vehicleEmoji: '🏍️', biome: 'highway_sunset', chapterId: 1, speaker: 'rial', dialogue: 'اگزوزش دود کرد تو صورتم! حواست به متروهای روبرو باشه!', distanceSpan: 115 },
  { date: '1392/04', gregorian: '2013-07', price: 3250, event: 'تغییر دولت و افت هیجانات', phase: 'cooldown', vehicle: 'scooter', vehicleEmoji: '🛴', biome: 'highway_sunset', chapterId: 1, speaker: 'dollar', dialogue: 'اِه! بنزینم تموم شد، مجبورم با اسکوتر برم... الان نگیریا! 🛴', distanceSpan: 110 },
  { date: '1392/09', gregorian: '2013-12', price: 2980, event: 'توافق موقت ژنو (بازگشت زیر ۳ هزار)', phase: 'cooldown', vehicle: 'scooter', vehicleEmoji: '🛴', biome: 'highway_sunset', chapterId: 1, speaker: 'rial', dialogue: 'توافق ژنو! برگشت زیر ۳ هزار! بارون سکه‌ست، بزن بگیرش!', gag: 'celebrate', distanceSpan: 125 },
  { date: '1393/09', gregorian: '2014-12', price: 3450, event: 'نوسان در کانال ۳,۲۰۰ تا ۳,۵۰۰', phase: 'calm', vehicle: 'car', vehicleEmoji: '🚗', biome: 'highway_sunset', chapterId: 1, speaker: 'dollar', dialogue: 'پیکان جوانان خریدم با بوق ۱۰۱۱! کانال ۳,۴۰۰ جا خوش کردم! 🚗', distanceSpan: 110 },
  { date: '1394/04', gregorian: '2015-07', price: 3240, event: 'امضای برجام', phase: 'calm', vehicle: 'car', vehicleEmoji: '🚗', biome: 'highway_sunset', chapterId: 1, speaker: 'rial', dialogue: 'برجام امضا شد! دلال‌های چهارراه استانبول رفتن مرخصی، یه چایی بزن!', distanceSpan: 110 },
  { date: '1395/09', gregorian: '2016-12', price: 3920, event: 'نزدیک شدن به ۴ هزار تومان', phase: 'calm', vehicle: 'car', vehicleEmoji: '🚗', biome: 'highway_sunset', chapterId: 1, speaker: 'dollar', dialogue: 'عمو صدای غرش فرمول ۱ از گاراژ نمیاد؟! 😏', distanceSpan: 110 },
  { date: '1396/10', gregorian: '2018-01', price: 4450, event: 'عبور قطعی از ۴ هزار تومان', phase: 'accelerating', vehicle: 'f1', vehicleEmoji: '🏎️', biome: 'highway_sunset', chapterId: 1, speaker: 'dollar', dialogue: 'اسمم تو قرعه‌کشی خودرو درنیومد، خودم فرمول ۱ خریدم!! کلاه ایمنی بذار عمو! 🏎️', distanceSpan: 125 },

  // Chapter 3 (20..29) — Sky Rail & Storm of 97
  { date: '1397/01', gregorian: '2018-04', price: 5800, event: 'اعلام ارز جهانگیری (۴۲۰۰ تومانی)', phase: 'surge', vehicle: 'f1', vehicleEmoji: '🏎️', biome: 'sky_rail', chapterId: 2, speaker: 'doll', dialogue: 'عروسک ارز جهانگیری: دلار فقط ۴,۲۰۰! (ولی آقای دلار از بغل تابلوی ۴۲۰۰ در رفت!!)', gag: 'doll_freeze', barrier: 'ارز جهانگیری ۴,۲۰۰', cutsceneId: 'doll_4200', distanceSpan: 135 },
  { date: '1397/02', gregorian: '2018-05', price: 6800, event: 'خروج آمریکا از برجام', phase: 'surge', vehicle: 'f1', vehicleEmoji: '🏎️', biome: 'sky_rail', chapterId: 2, speaker: 'dollar', dialogue: 'نیترو زدم! سامانه نیما هم دیگه به گردِ پام نمی‌رسه عمو! 💨', distanceSpan: 120 },
  { date: '1397/05', gregorian: '2018-08', price: 10200, event: 'ورود به کانال ۱۰ هزار تومان', phase: 'explosion', vehicle: 'plane', vehicleEmoji: '✈️', biome: 'sky_rail', chapterId: 2, speaker: 'dollar', dialogue: '✈️ پرواز ۱۰ هزار تومنی! ریل‌ها رفت تو آسمون، بیا بالا!', barrier: 'کانال ۱۰,۰۰۰ تومان', cutsceneId: 'takeoff_10000', distanceSpan: 135 },
  { date: '1397/07', gregorian: '2018-10', price: 18500, event: 'اوج هیجان پاییز ۹۷', phase: 'explosion', vehicle: 'plane', vehicleEmoji: '✈️', biome: 'sky_rail', chapterId: 2, speaker: 'rial', dialogue: 'یا خدا ۱۸,۵۰۰!! قیمت پراید سه برابر شد، جت‌پک چای‌سوزمو روشن کردم وایسا!', distanceSpan: 130 },
  { date: '1397/11', gregorian: '2019-02', price: 12200, event: 'اصلاح قیمت و آرامش نسبی', phase: 'cooldown', vehicle: 'car', vehicleEmoji: '🚗', biome: 'sky_rail', chapterId: 2, speaker: 'dollar', dialogue: 'چرخم پنچر شد اومدم پایین ۱۲ هزار... اِه چرا میدویی؟!', distanceSpan: 115 },
  { date: '1398/08', gregorian: '2019-11', price: 11800, event: 'ثبات نسبی در کانال ۱۱-۱۲ هزار', phase: 'calm', vehicle: 'car', vehicleEmoji: '🚗', biome: 'sky_rail', chapterId: 2, speaker: 'rial', dialogue: 'کانالای تلگرامی میگن «کفِ حمایتی ۱۱ هزاره»... دیگه بیشتر از این نمیشه، مگه نه؟!', distanceSpan: 110 },
  { date: '1398/12', gregorian: '2020-03', price: 15600, event: 'شیوع کرونا و بسته شدن مرزها', phase: 'accelerating', vehicle: 'f1', vehicleEmoji: '🏎️', biome: 'sky_rail', chapterId: 2, speaker: 'dollar', dialogue: '😷 ماسک زدم! مراقب ویروس‌های کرونای پرنده روی ریل باش!', gag: 'corona', distanceSpan: 135 },
  { date: '1399/04', gregorian: '2020-07', price: 22500, event: 'عبور از ۲۰ هزار تومان', phase: 'surge', vehicle: 'plane', vehicleEmoji: '✈️', biome: 'sky_rail', chapterId: 2, speaker: 'rial', dialogue: '۲۰ هزار هم پرید! فاصله اجتماعی رو با کرونا رعایت کن!', gag: 'corona', distanceSpan: 130 },
  { date: '1399/07', gregorian: '2020-10', price: 31800, event: 'لمس سقف ۳۰ هزار تومان', phase: 'explosion', vehicle: 'plane', vehicleEmoji: '✈️', biome: 'sky_rail', chapterId: 2, speaker: 'dollar', dialogue: 'بورس صفِ فروشه ولی من همیشه صفِ خریدم عمو! دیوار صوتی ۳۰,۰۰۰ شکست! 📈', barrier: 'سقف ۳۰,۰۰۰ تومان', distanceSpan: 135 },
  { date: '1399/11', gregorian: '2021-02', price: 25100, event: 'عقبنشینی پس از انتخابات آمریکا', phase: 'cooldown', vehicle: 'car', vehicleEmoji: '🚗', biome: 'sky_rail', chapterId: 2, speaker: 'rial', dialogue: 'یه کم برگشت عقب! الان وقتشه توربو بزنی بگیریش!', gag: 'celebrate', distanceSpan: 120 },

  // Chapter 4 (30..38) — Neon Orbit
  { date: '1400/06', gregorian: '2021-09', price: 27400, event: 'نوسان محدود در کانال ۲۷ هزار', phase: 'calm', vehicle: 'car', vehicleEmoji: '🚗', biome: 'neon_orbit', chapterId: 3, speaker: 'rial', dialogue: 'رسیدیم به قرن جدید ۱۴۰۰! ریل‌ها نئونی شدن!', distanceSpan: 120 },
  { date: '1401/03', gregorian: '2022-06', price: 32500, event: 'شکستن سقف سال ۹۹', phase: 'accelerating', vehicle: 'f1', vehicleEmoji: '🏎️', biome: 'neon_orbit', chapterId: 3, speaker: 'dollar', dialogue: 'تو کانالِ فردایی هرات سقف زدم! سقفِ ۹۹ پرید عمو! 🏎️💨', distanceSpan: 125 },
  { date: '1401/09', gregorian: '2022-12', price: 39800, event: 'عبور از مرز ۴۰ هزار تومان', phase: 'surge', vehicle: 'plane', vehicleEmoji: '✈️', biome: 'neon_orbit', chapterId: 3, speaker: 'rial', dialogue: '۴۰ هزار!! داریم از جو زمین خارج میشیم، کلاه مقوایی کو؟!', distanceSpan: 130 },
  { date: '1401/12', gregorian: '2023-03', price: 59500, event: 'لمس لحظهای ۶۰ هزار تومان', phase: 'explosion', vehicle: 'rocket', vehicleEmoji: '🚀', biome: 'neon_orbit', chapterId: 3, speaker: 'dollar', dialogue: '🚀 ۳... ۲... ۱... پرتاب موشک ۶۰ هزار تومنی!! حبابِ سکه هم باهام اومد بالا!', barrier: 'مرز ۶۰,۰۰۰ تومان', distanceSpan: 145 },
  { date: '1402/04', gregorian: '2023-07', price: 49200, event: 'تثبیت موقت زیر ۵۰ هزار تومان', phase: 'cooldown', vehicle: 'plane', vehicleEmoji: '✈️', biome: 'neon_orbit', chapterId: 3, speaker: 'dollar', dialogue: 'ببخشید من دلار آزادم، با دلارِ نیمایی و ارز ترجیحی قاطی‌ام نکن! ✈️', distanceSpan: 125 },
  { date: '1402/12', gregorian: '2024-03', price: 61200, event: 'پایان سال در کانال ۶۱ هزار', phase: 'accelerating', vehicle: 'plane', vehicleEmoji: '✈️', biome: 'neon_orbit', chapterId: 3, speaker: 'rial', dialogue: 'عیدتون مبارک! با کلاه فضانوردی مقوایی اومدم دنبالت!', distanceSpan: 125 },
  { date: '1403/01', gregorian: '2024-04', price: 66500, event: 'تنشهای منطقهای بهار ۱۴۰۳', phase: 'surge', vehicle: 'rocket', vehicleEmoji: '🚀', biome: 'neon_orbit', chapterId: 3, speaker: 'rial', dialogue: 'بارون شهاب‌سنگ تورمی! بین لاین‌ها مانور بده!', distanceSpan: 135 },
  { date: '1403/09', gregorian: '2024-12', price: 77500, event: 'عبور از ۷۵ هزار تومان', phase: 'surge', vehicle: 'rocket', vehicleEmoji: '🚀', biome: 'neon_orbit', chapterId: 3, speaker: 'doll', dialogue: 'عروسک فضاییِ تثبیت هم رسید! چراغ قرمز مداری = ایست کامل!!', gag: 'doll_freeze', distanceSpan: 145 },
  { date: '1403/12', gregorian: '2025-03', price: 98500, event: 'نزدیک شدن به مرز روانی ۱۰۰ هزار', phase: 'explosion', vehicle: 'rocket', vehicleEmoji: '🚀', biome: 'neon_orbit', chapterId: 3, speaker: 'dollar', dialogue: '۹۸,۵۰۰!! تابلوی صرافی ۵ رقمی داره دود می‌کنه عمو! آماده شو!', distanceSpan: 140 },

  // Chapter 5 (39..43) — 6-Digit UFO & 300k Mid-Game Turning Point!
  { date: '1404/03', gregorian: '2025-06', price: 118000, event: 'ورود به کانال ۶ رقمی', phase: 'explosion', vehicle: 'ufo', vehicleEmoji: '🛸', biome: 'hyper_cosmos', chapterId: 4, speaker: 'dollar', dialogue: '🛸 ۶ رقمی شدیم! نگران نباش ۴ تا صفرشو حذف کنیم دوباره میشم ۱۱ تومن!! 😂', barrier: 'کانال ۶ رقمی (۱۰۰,۰۰۰+)', gag: 'six_digits', cutsceneId: 'six_digits_100000', distanceSpan: 155 },
  { date: '1404/09', gregorian: '2025-12', price: 145000, event: 'شتاب تورمی نیمه دوم ۱۴۰۴', phase: 'explosion', vehicle: 'ufo', vehicleEmoji: '🛸', biome: 'hyper_cosmos', chapterId: 4, speaker: 'rial', dialogue: 'صاحب‌خونه زنگ زد گفت اجارهٔ امسالو با نرخِ فردایی هرات حساب کنیم!! 🏠😱', distanceSpan: 145 },
  { date: '1404/12', gregorian: '2026-03', price: 168000, event: 'پایان سال ۱۴۰۴ در مرز ۱۷۰ هزار', phase: 'explosion', vehicle: 'ufo', vehicleEmoji: '🛸', biome: 'hyper_cosmos', chapterId: 4, speaker: 'dollar', dialogue: 'از مریخ هم رد شدیم! فضایی‌ها هم نرخ لحظه‌ای دلار رو می‌پرسن! 👽', distanceSpan: 145 },
  { date: '1405/05', gregorian: '2026-08', price: 225000, event: 'عبور از ۲۰۰ هزار تومان', phase: 'hyper_drive', vehicle: 'comet', vehicleEmoji: '☄️', biome: 'hyper_cosmos', chapterId: 4, speaker: 'dollar', dialogue: '☄️ هایپردرایو ۲۲۵ هزار!! تبدیل شدم به دنباله‌دارِ تورمی!', barrier: 'مرز ۲۰۰,۰۰۰ تومان', distanceSpan: 160 },
  { date: '1405/09', gregorian: '2026-11', price: 300000, event: 'لمس قله تاریخی ۳۰۰,۰۰۰ تومان', phase: 'hyper_drive', vehicle: 'bigbang', vehicleEmoji: '💥', biome: 'hyper_cosmos', chapterId: 4, speaker: 'dollar', dialogue: '💥 ۳۰۰,۰۰۰ تومان!! از ۷۹۲ و ارز جهانگیری تا اینجا... بازی تازه شروع شده!', barrier: 'نقطه عطف ۳۰۰,۰۰۰ تومان', gag: 'turning_point_300k', cutsceneId: 'turning_point_300k', distanceSpan: 175 },
];

export const HISTORICAL_MILESTONES: Milestone[] = (() => {
  let dist = 0;
  return RAW_MILESTONES.map((raw, idx) => {
    const startDistance = dist;
    const endDistance = dist + raw.distanceSpan;
    dist = endDistance;
    return {
      ...raw,
      index: idx,
      startDistance,
      endDistance,
    };
  });
})();

export const TURNING_POINT_300K_DISTANCE =
  HISTORICAL_MILESTONES[HISTORICAL_MILESTONES.length - 1].endDistance;

const INFINITE_EVENTS = [
  { mult: 1.25, title: 'افتتاح شعبهٔ صرافی سبزه میدان در مریخ!', speaker: 'dollar' as const, dialogue: 'تازه وارد ۱۴۰۶ شدیم! مریخی‌ها هم دلار می‌خرن! 👽', vehicle: 'ufo' as VehicleType, emoji: '🛸' },
  { mult: 1.6, title: 'عبور از ۴۵۰,۰۰۰ تومان — اتوبان سایبر-تهران!', speaker: 'rial' as const, dialogue: 'ماشینم پرنده شد ولی هنوز به گردِ پای دلار نمی‌رسم!!', vehicle: 'comet' as VehicleType, emoji: '☄️' },
  { mult: 2.0, title: 'نیم‌میلیون تومن! (۵۰۰,۰۰۰ تومان)', speaker: 'dollar' as const, dialogue: 'نیم‌میلیون شدیم عمو! بیا یه عکس یادگاری بگیریم! 📸', vehicle: 'comet' as VehicleType, emoji: '☄️', barrier: 'مرز ۵۰۰,۰۰۰ تومان' },
  { mult: 2.6, title: 'جهش کوانتومی در بازار کهکشانی!', speaker: 'rial' as const, dialogue: 'انشتین هم از دیدن این سرعت کرک‌وپَرش ریخت!', vehicle: 'bigbang' as VehicleType, emoji: '💥' },
  { mult: 3.34, title: 'باشگاه ۷ رقمی‌ها — یک میلیون تومان!!', speaker: 'dollar' as const, dialogue: '💥 یک میلیوووون تومن!! کنتور ۷ رقمی ترکید!!', vehicle: 'bigbang' as VehicleType, emoji: '👑', barrier: 'باشگاه ۱,۰۰۰,۰۰۰ تومان', gag: 'million_club' as const, cutsceneId: 'million_1m' },
  { mult: 4.5, title: 'اصلاح موقت در سیاه‌چالهٔ بورس!', speaker: 'rial' as const, dialogue: 'اِه یکم آروم شد! الان فرصت طلاییه بگیرمش!', vehicle: 'scooter' as VehicleType, emoji: '🛴', gag: 'celebrate' as const },
  { mult: 6.2, title: 'عروسک بانک مرکزیِ کهکشانی برگشت!', speaker: 'doll' as const, dialogue: 'عروسک کیهانی: چراغ قرمز کهکشانی = ایست!!', vehicle: 'ufo' as VehicleType, emoji: '🛸', gag: 'doll_freeze' as const },
  { mult: 8.5, title: 'تورمِ مالتی‌ورس — دلار در بُعد چهارم!', speaker: 'dollar' as const, dialogue: 'تو بُعد چهارم هم داری دنبالم میای عمو؟! دمت گرم! 😂', vehicle: 'bigbang' as VehicleType, emoji: '🌌' },
];

export const INFINITE_EVENTS_COUNT = INFINITE_EVENTS.length;
export const INFINITE_SEG_SPAN = 185;
export const INFINITE_WAVE_1_END_DISTANCE =
  TURNING_POINT_300K_DISTANCE + INFINITE_EVENTS_COUNT * INFINITE_SEG_SPAN;

export function getMilestoneAtDistance(distance: number): {
  milestone: Milestone;
  displayPrice: number;
  isInfinite: boolean;
  progressTo300k: number;
} {
  const progressTo300k = Math.max(0, Math.min(1, distance / TURNING_POINT_300K_DISTANCE));

  if (distance < TURNING_POINT_300K_DISTANCE) {
    for (let i = 0; i < HISTORICAL_MILESTONES.length; i++) {
      const m = HISTORICAL_MILESTONES[i];
      if (distance >= m.startDistance && distance < m.endDistance) {
        const prevPrice = i === 0 ? m.price : HISTORICAL_MILESTONES[i - 1].price;
        const t = Math.max(0, Math.min(1, (distance - m.startDistance) / Math.max(1, m.distanceSpan)));
        // Smooth ease-out price crawl across the milestone segment
        const eased = 1 - Math.pow(1 - t, 2.2);
        const displayPrice = prevPrice + (m.price - prevPrice) * eased;
        return { milestone: m, displayPrice, isInfinite: false, progressTo300k };
      }
    }
  }

  // Infinite Mode (1406 -> Infinity!)
  const extraDist = Math.max(0, distance - TURNING_POINT_300K_DISTANCE);
  const segSpan = INFINITE_SEG_SPAN;
  const segIndex = Math.floor(extraDist / segSpan);
  const segT = (extraDist % segSpan) / segSpan;

  const yearOffset = Math.floor((segIndex * 4) / 12);
  const monthNum = ((segIndex * 4 + 10 - 1) % 12) + 1;
  const jalaliYear = 1405 + Math.floor((9 + segIndex * 4) / 12);
  const gregYear = 2027 + yearOffset;
  const dateStr = `${jalaliYear}/${String(monthNum).padStart(2, '0')}`;

  const tpl = INFINITE_EVENTS[segIndex % INFINITE_EVENTS.length];
  const loopCycle = Math.floor(segIndex / INFINITE_EVENTS.length);
  const cycleMult = Math.pow(3.2, loopCycle);

  const prevPrice =
    segIndex === 0
      ? 300000
      : Math.round(
          300000 *
            Math.pow(3.2, Math.floor((segIndex - 1) / INFINITE_EVENTS.length)) *
            INFINITE_EVENTS[(segIndex - 1) % INFINITE_EVENTS.length].mult
        );
  const targetPrice = Math.round(300000 * cycleMult * tpl.mult);
  const displayPrice = prevPrice + (targetPrice - prevPrice) * segT;

  const isCooldownSeg = tpl.gag === 'celebrate';
  const milestone: Milestone = {
    index: HISTORICAL_MILESTONES.length + segIndex,
    date: dateStr,
    gregorian: `${gregYear}`,
    price: targetPrice,
    event: loopCycle > 0 ? `${tpl.title} (موج ${toPersianDigits(loopCycle + 1)})` : tpl.title,
    phase: isCooldownSeg ? 'cooldown' : 'infinite',
    vehicle: tpl.vehicle,
    vehicleEmoji: tpl.emoji,
    biome: 'infinite_quantum',
    chapterId: 5,
    speaker: tpl.speaker,
    dialogue: tpl.dialogue,
    barrier:
      loopCycle === 0
        ? tpl.barrier
        : segIndex % 3 === 0
          ? `مرز ${formatToman(targetPrice)} تومان!`
          : undefined,
    gag: tpl.gag,
    cutsceneId: loopCycle === 0 ? tpl.cutsceneId : undefined,
    distanceSpan: segSpan,
    startDistance: TURNING_POINT_300K_DISTANCE + segIndex * segSpan,
    endDistance: TURNING_POINT_300K_DISTANCE + (segIndex + 1) * segSpan,
  };

  return { milestone, displayPrice, isInfinite: true, progressTo300k: 1 };
}

// ==================== COMEDY DIALOGUE BANKS ====================

export const DOLLAR_TAUNT_LINES: string[] = [
  'چرا وایسادی؟ نکنه منتظر ارز جهانگیری ۴,۲۰۰ تومنی هستی؟! 🤣',
  'عمو نکنه رفتی تو صفِ دلارِ نیمایی؟! من آزادم عمو، آزاد!! 😎💸',
  'فیش حقوقی وزارت کار رو نشون بده یه کم بخندیم عمو! 😂',
  'شنیدم تو کانالِ فردایی هرات رکورد زدم! تو هنوز اینجا وایسادی؟! 📱',
  'عمو نگران نباش، ۴ تا صفر حذف کنن دوباره به هم می‌رسیم!! 😜',
  'یارانه ۴۵,۵۰۰ تومنی‌ت واریز شد؟! پاشو بدو الان میره بالا! 🥚',
  'عمو کجایی؟! خسته شدی بشین یه چایی دبش بریزم! ☕😂',
  'آقا یارو وایساد! بیا یه سلفی بگیریم بفرستیم چهارراه استانبول! 📸',
  'صبر کن بند کفشتو ببندی، من تا سرِ ۳۰۰ تومن میرم برمی‌گردم!',
  'کانال تلگرامی نوشته «کفِ حمایتی»، ولی من فقط سقف می‌شکنم! 📈',
  'اینجا ریلِ متروئه عمو، صفِ نونوایی نیست که وایسادی! 🚇',
];

export const DOLLAR_SNEAK_BACK_LINES: string[] = [
  'هی عمو... خوابیدی؟! 👀',
  'پِخ!! نکنه برق رفت وایسادی؟! 🔦',
  'آروم آروم دارم میام نزدیک... ولی گول نخوری! 🤭',
  'عمو زنده‌ای؟ یه تکونی بخور دلم برات تنگ شد! 😜',
  'اومدم از نزدیک ببینم هنوز ۷۹۲ تومنی؟! 😂',
  'ببین چقد ناناس و آروم اومدم پیشت... نگیریما! 😈',
];

export const DOLLAR_POKE_LINES: string[] = [
  'بوق!! دَمِ دستتَم ولی جرات داری بگیرم! 😜',
  'هی عمو! بیدار شو! الان از جلوت دَر میرم ها!',
  'پخ پخ! من اینجام، چرا نمی‌زنی توربو؟! 👀',
];

export const DOLLAR_CAUGHT_LINES: string[] = [
  'آآآی!! ولم کن عمو! تا می‌شم!! 😱',
  'یا ابوالفضل!! دستت به من خورد! پاره میشم! 💸',
  'آخ!! ارزِ ترجیحی و جهانگیری نیستم ولم کن عمو!! 😱',
  'ای کلک! تله گذاشتی؟! دوتا سکه میدم ولم کن! 😭',
  'آخ پاپیونم!! عمو الان دلار نیمایی می‌شم ولم کن!!',
  'چطور منو گرفتی؟! کَفشات توربوئه یا کفِ حمایتی زدی؟! 🤯',
  'یه لحظه وایسادم شوخی کنم جدی گرفتی؟! 😱',
];

export const DOLLAR_ESCAPE_LINES: string[] = [
  'لیز خوردم در رفتم!! بای‌بای عمو!! 💨😂',
  'هه هه! فقط یه ثانیه بود! رفتم کانال فردایی هرات!! 🚀',
  'ممنون از ماساژ، ولی من قراره برم بی‌نهایت! 😎',
  'دیدی نتونستی نگهم داری؟! گرگم به هوا ادامه داره! 😜',
];

export const DOLLAR_BOOP_ESCAPE_LINES: string[] = [
  'بوق! زدم رو دماغت در رفتم! خوابالو! 😂💨',
  'دیر جنبیدی عمو! میبینمت تو کانال بعدی! 👋',
];

export const RIAL_TAG_LINES: string[] = [
  'گرفتمت کلک!! بیا ببینم با نرخ آزاد کجا فرار می‌کنی!! 💪',
  'آها!! دست به دلار زدم!! ثبتش کنید تو چهارراه استانبول!! 🏆',
  'ایول!! کمینم گرفت! سکه‌هاشو بریز بیرون! 🪙',
];

export const RIAL_HURT_LINES: string[] = [
  'آآآخ! قبضِ برق و اجاره‌خونه با هم زدن!! ⚡',
  'اُخ! این تورم و پهپاد مالیات از پشت زدن!! 😵',
  'وای! یه چایی داغ و یارانه ۴۵,۵۰۰ بدین فشارم افتاد! ☕',
];

export const GAME_OVER_EPITAPHS: string[] = [
  'عمو ریال برای لحظه‌ای نفس کم آورد... ولی هنوز امید به چای داغ و یارانه هست!',
  'قدرت خریدت سقوط کرد، اما آقای دلار تو کانال فردایی منتظره دوباره بیای دنبالش!',
  'این همه راه از ۷۹۲ تومنِ ۱۳۸۰ دویدی، حیف نیست دوباره نپری تو ریل؟!',
  'حتی اگه ۴ تا صفر هم حذف شه، عمو ریال بازم تا بی‌نهایت ول‌کنِ دلار نیست!',
];

// ==================== CUTSCENES ====================

export const CUTSCENES: Record<string, CutsceneDef> = {
  intro_1380: {
    id: 'intro_1380',
    title: 'شروعِ ماجرای بزرگ — فروردین ۱۳۸۰',
    badge: '۷۹۲ تومان',
    accentColor: '#22e58b',
    beats: [
      {
        speaker: 'rial',
        speakerName: 'عمو ریال (بازیکن ۷۹۲)',
        avatar: '🧔',
        text: 'به به! چه صبح آفتابی‌ای تو تهران ۱۳۸۰! دلار فقط ۷۹۲ تومنه، بذار یه چایی بخورم...',
        voiceMood: 'rial_hero',
        cameraMode: 'hero_closeup',
        duration: 4.5,
      },
      {
        speaker: 'dollar',
        speakerName: 'آقای دلار',
        avatar: '💵',
        text: 'سلام عمو! ببخشید مزاحم چای‌ات شدم... ولی من قراره برم تا ۳۰۰,۰۰۰ تومن و بی‌نهایت! گرگم به هوا شروع شد! 😎💨',
        voiceMood: 'taunt',
        cameraMode: 'dollar_closeup',
        duration: 5.0,
      },
      {
        speaker: 'rial',
        speakerName: 'عمو ریال',
        avatar: '🧔',
        text: 'چی؟! ۳۰۰ هزار؟! شوخی نکن کلک، وایسا الان می‌گیرمت!!',
        hint: '💡 نکتهٔ بازی: اگه وسط ریل «ایست» بزنی، آقای دلار برمی‌گرده تیکه بندازه و می‌تونی غافلگیرش کنی!',
        voiceMood: 'rial_hero',
        cameraMode: 'wide_standoff',
        duration: 5.2,
      },
    ],
  },
  milestone_1000: {
    id: 'milestone_1000',
    title: 'شکستن سد روانی ۱,۰۰۰ تومان!',
    badge: 'آذر ۱۳۸۸ • ۱,۰۰۵ تومان',
    accentColor: '#f59e0b',
    beats: [
      {
        speaker: 'dollar',
        speakerName: 'آقای دلار',
        avatar: '💵',
        text: 'دیگه پیاده‌روی بسه! سد ۱,۰۰۰ تومن رو زدم شکستم... حالا ببین چطوری می‌دوئم! 🏃‍♂️💨',
        voiceMood: 'laugh',
        cameraMode: 'dollar_closeup',
        duration: 4.4,
      },
    ],
  },
  doll_4200: {
    id: 'doll_4200',
    title: 'ارزِ جهانگیری ۴,۲۰۰ تومانی — عروسک تثبیت!',
    badge: 'فروردین ۱۳۹۷ • ۵,۸۰۰ تومان',
    accentColor: '#f43f5e',
    beats: [
      {
        speaker: 'doll',
        speakerName: 'عروسکِ ارز جهانگیری (۴۲۰۰)',
        avatar: '🤖',
        text: 'توجه!! دلار از همین ثانیه فقط و فقط ارزِ جهانگیری ۴,۲۰۰ تومنیه! هر نرخ دیگه‌ای غیرقانونیه!! چراغ قرمز شد فوراً «ایست» رو بزن و تکون نخور!',
        voiceMood: 'doll',
        cameraMode: 'doll_tower',
        duration: 5.0,
      },
      {
        speaker: 'dollar',
        speakerName: 'آقای دلار',
        avatar: '💵',
        text: 'هاهاها! ارز جهانگیریِ ۴,۲۰۰؟ من که تو چهارراه استانبول با فرمول ۱ رسیدم ۵,۸۰۰!! عمو تو وایسا جریمه نشی! 🏎️💨',
        voiceMood: 'taunt',
        cameraMode: 'dollar_closeup',
        duration: 4.4,
      },
    ],
  },
  takeoff_10000: {
    id: 'takeoff_10000',
    title: 'ورود به کانال ۱۰,۰۰۰ تومان — پرواز!',
    badge: 'مرداد ۱۳۹۷ • ۱۰,۲۰۰ تومان',
    accentColor: '#38bdf8',
    beats: [
      {
        speaker: 'dollar',
        speakerName: 'آقای دلار',
        avatar: '✈️',
        text: 'جاده دیگه جواب نمیده عمو! جتِ ۱۰ هزار تومنی روشن شد، میریم بالای ابرها!!',
        voiceMood: 'laugh',
        cameraMode: 'overhead_dramatic',
        duration: 4.5,
      },
      {
        speaker: 'rial',
        speakerName: 'عمو ریال',
        avatar: '🧔',
        text: 'فکر کردی رو زمین جام می‌ذاری؟! جت‌پکِ سماوری رو بستم، رو ریلِ آسمون میام دنبالت!!',
        voiceMood: 'rial_hero',
        cameraMode: 'hero_closeup',
        duration: 4.4,
      },
    ],
  },
  six_digits_100000: {
    id: 'six_digits_100000',
    title: 'خطای کنتور! ورود به کانال ۶ رقمی!!',
    badge: 'خرداد ۱۴۰۴ • ۱۱۸,۰۰۰ تومان',
    accentColor: '#c084fc',
    beats: [
      {
        speaker: 'narrator',
        speakerName: 'گزارشگر صرافی کیهانی',
        avatar: '📡',
        text: 'هشدار! کنتور ۵ رقمی ترکید و رقم ششم باز شد!! آقای دلار سوار بشقاب‌پرنده شد!',
        voiceMood: 'epic',
        cameraMode: 'cosmos_orbit',
        duration: 4.6,
      },
      {
        speaker: 'dollar',
        speakerName: 'آقای دلار',
        avatar: '🛸',
        text: 'عمو ۶ رقمی شدم! نگران نباش، ۴ تا صفرشو حذف کنیم دوباره میشم ۱۱ تومن!! ولی الان با بشقاب‌پرنده به من نمی‌رسی! 🛸😂',
        voiceMood: 'taunt',
        cameraMode: 'dollar_closeup',
        duration: 4.4,
      },
    ],
  },
  turning_point_300k: {
    id: 'turning_point_300k',
    title: 'نقطهٔ عطف تاریخ: ۳۰۰,۰۰۰ تومان!!',
    badge: 'آذر ۱۴۰۵ • ۳۷۸.۷۹ برابر رشد!',
    accentColor: '#facc15',
    beats: [
      {
        speaker: 'narrator',
        speakerName: 'ثبت در تاریخ اقتصاد!',
        avatar: '🏆',
        text: 'باورنکردنیه!! عمو ریال از ۷۹۲ تومانِ سال ۱۳۸۰ تا قلهٔ ۳۰۰,۰۰۰ تومانِ آذر ۱۴۰۵ (۳۷۸.۷۹ برابر!) زنده موند و کم نیاورد!!',
        voiceMood: 'epic',
        cameraMode: 'cosmos_orbit',
        duration: 5.5,
      },
      {
        speaker: 'dollar',
        speakerName: 'آقای دلارِ کیهانی',
        avatar: '💥',
        text: 'دمت گرم عمو ریال! فکر نمی‌کردم تا ۳۰۰ هزار باهام بیای! ولی این تازه وسطِ داستانه... آماده‌ای بریم تو بی‌نهایتِ ۱۴۰۶ به بعد؟! 🌌',
        voiceMood: 'laugh',
        cameraMode: 'wide_standoff',
        duration: 5.5,
      },
      {
        speaker: 'rial',
        speakerName: 'عمو ریالِ افسانه‌ای',
        avatar: '👑',
        text: 'تا آخر کهکشان هم بری دنبالت میام کلک!! بزن بریم حالت بی‌نهایت!! 🚀🔥',
        voiceMood: 'rial_hero',
        cameraMode: 'hero_closeup',
        duration: 4.5,
      },
    ],
  },
  million_1m: {
    id: 'million_1m',
    title: 'باشگاه افسانه‌ای ۱,۰۰۰,۰۰۰ تومان!!',
    badge: 'بی‌نهایت • ۷ رقمی شدیم!',
    accentColor: '#fde047',
    beats: [
      {
        speaker: 'dollar',
        speakerName: 'آقای دلار کوانتومی',
        avatar: '👑',
        text: 'یک میلیون تومن!! تو دیگه واقعاً قهرمانِ کهکشانِ تورمی عمو ریال!! رکوردت جاودانه شد! 🤯🏆',
        voiceMood: 'panic',
        cameraMode: 'cosmos_orbit',
        duration: 5.2,
      },
    ],
  },
};

// ==================== UPGRADES, SKINS & ACHIEVEMENTS ====================

export const UPGRADES: UpgradeDef[] = [
  {
    id: 'sneakers',
    name: 'کتانی توربوی عمو',
    icon: '👟',
    desc: 'سرعت شارژ توربو و قدرت شیرجه برای گرفتن آقای دلار بیشتر می‌شود.',
    maxLevel: 5,
    baseCost: 40,
    costStep: 35,
  },
  {
    id: 'tea_flask',
    name: 'فلاسک چای داغ',
    icon: '☕',
    desc: 'جان اولیه را افزایش می‌دهد (تا سقف ۸ قلب!) برای بقا در تورم شدید.',
    maxLevel: 4,
    baseCost: 50,
    costStep: 45,
  },
  {
    id: 'magnet',
    name: 'آهنربای یارانه',
    icon: '🧲',
    desc: 'مدت زمان جذب خودکار سکه‌های طلا را طولانی‌تر می‌کند.',
    maxLevel: 5,
    baseCost: 35,
    costStep: 30,
  },
  {
    id: 'shield',
    name: 'سپر سکه بهار آزادی',
    icon: '🛡️',
    desc: 'مدت ایمنی پس از برخورد و پاداش گرفتنِ دلار را افزایش می‌دهد.',
    maxLevel: 5,
    baseCost: 45,
    costStep: 40,
  },
];

export const SKINS: SkinDef[] = [
  {
    id: 'classic_792',
    name: 'عمو ریال کلاسیک (۷۹۲)',
    icon: '🧔',
    desc: 'گرمکن فیروزه‌ای خاطره‌انگیز دهه ۸۰ با شماره ۷۹۲!',
    cost: 0,
    badgeText: '۷۹۲',
    suitColor: 0x0f766e,
    trimColor: 0xffffff,
    shoeColor: 0xf8fafc,
    hatType: 'hair',
  },
  {
    id: 'office_hero',
    name: 'کارمندِ صبور (کت‌وشلوار)',
    icon: '👔',
    desc: 'با کراوات قرمز و کیف اداری دنبال دلار می‌دوه!',
    cost: 80,
    badgeText: 'فیش',
    suitColor: 0x1e3a8a,
    trimColor: 0xef4444,
    shoeColor: 0x1e293b,
    hatType: 'tie',
  },
  {
    id: 'turbo_courier',
    name: 'پیکِ توربو (کلاه کاسکت)',
    icon: '🧢',
    desc: 'آماده لایی کشیدن بین متروهای تهران با سرعت نور!',
    cost: 140,
    badgeText: 'توربو',
    suitColor: 0xd97706,
    trimColor: 0xfef08a,
    shoeColor: 0xef4444,
    hatType: 'cap',
  },
  {
    id: 'astro_cardboard',
    name: 'فضانوردِ ۳۰۰ هزاری',
    icon: '👨‍🚀',
    desc: 'لباس فضایی طلایی برای شکار دلار در کهکشان!',
    cost: 240,
    badgeText: '۳۰۰K',
    suitColor: 0x6d28d9,
    trimColor: 0xfacc15,
    shoeColor: 0x38bdf8,
    hatType: 'helmet',
  },
];

export const ACHIEVEMENTS: AchievementDef[] = [
  { id: 'first_tag', title: 'دست به دلار!', desc: 'برای اولین بار در گرگم به هوا آقای دلار را لمس کن!', icon: '🤝', rewardCoins: 30 },
  { id: 'ambush_master', title: 'کمینِ استادانه!', desc: 'بایست تا دلار برگردد تیکه بیندازد، بعد غافلگیرش کن و بگیرش!', icon: '🦊', rewardCoins: 60 },
  { id: 'tag_5', title: 'شکارچیِ ارز!', desc: 'در کل بازی ۵ بار آقای دلار را لمس کن.', icon: '🎯', rewardCoins: 80 },
  { id: 'doll_survivor', title: 'مجسمهٔ ارز جهانگیری!', desc: 'در چالش چراغ قرمز عروسک ارز جهانگیری ۴,۲۰۰ بدون خطا بایست.', icon: '🛑', rewardCoins: 45 },
  { id: 'roof_runner', title: 'متروسوارِ حرفه‌ای!', desc: 'روی سقف قطارهای مترو بدو و امتیاز جمع کن.', icon: '🚇', rewardCoins: 35 },
  { id: 'reach_10k', title: 'ورود به آسمان ۱۰ هزار', desc: 'به کانال ۱۰,۰۰۰ تومان (۱۳۹۷) برس.', icon: '✈️', rewardCoins: 50 },
  { id: 'reach_100k', title: '۶ رقمی شدیم!', desc: 'به کانال ۱۰۰,۰۰۰ تومان (۱۴۰۴) برس.', icon: '🛸', rewardCoins: 100 },
  { id: 'reach_300k', title: 'قهرمانِ قلهٔ ۳۰۰,۰۰۰!', desc: 'به نقطهٔ عطف تاریخی ۳۰۰,۰۰۰ تومان آذر ۱۴۰۵ برس!', icon: '🏆', rewardCoins: 200 },
  { id: 'reach_1m', title: 'افسانهٔ بی‌نهایت (۱ میلیون!)', desc: 'در حالت بی‌نهایت از مرز ۱,۰۰۰,۰۰۰ تومان عبور کن!', icon: '👑', rewardCoins: 500 },
  { id: 'manual_runner', title: 'پدالِ دستی!', desc: 'حالت دویدن دستی را امتحان کن و بیش از ۱۰۰ متر بدو.', icon: '🎮', rewardCoins: 25 },
];

export interface SurvivalRank {
  grade: string;
  title: string;
  color: string;
}

export function getSurvivalRank(score: number, price: number, tags: number): SurvivalRank {
  if (price >= 300000 || score >= 45000) {
    return { grade: 'S', title: 'اسطورهٔ بقا! (اقتصاددانِ فضایی) 🚀', color: '#facc15' };
  }
  if (price >= 50000 || score >= 20000 || tags >= 5) {
    return { grade: 'A', title: 'قهرمانِ ضدتورم و گرگِ چهارراه استانبول! 🏆', color: '#22e58b' };
  }
  if (price >= 10000 || score >= 9000 || tags >= 2) {
    return { grade: 'B', title: 'بازماندهٔ سرسختِ ارز جهانگیری! 💪', color: '#38bdf8' };
  }
  if (price >= 3000 || score >= 3500) {
    return { grade: 'C', title: 'تحلیلگرِ کانال فردایی هرات! 📈', color: '#c084fc' };
  }
  return { grade: 'D', title: 'با چنگ و دندون و چای داغ رسیدی! ☕', color: '#fb923c' };
}

export function toPersianDigits(numOrStr: number | string): string {
  const map = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];
  return String(numOrStr).replace(/\d/g, (d) => map[Number(d)]);
}

export function formatToman(n: number): string {
  return toPersianDigits(Math.round(n).toLocaleString('en-US'));
}
