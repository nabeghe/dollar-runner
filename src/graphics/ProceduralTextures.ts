import * as THREE from 'three';

const FONT = "'Vazirmatn', 'Segoe UI', Tahoma, sans-serif";

function makeCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  return [c, ctx];
}

function finalizeTexture(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

export interface ProceduralTexturePack {
  track: THREE.CanvasTexture;
  dollarFront: THREE.CanvasTexture;
  dollarBack: THREE.CanvasTexture;
  trainSide: THREE.CanvasTexture;
  trainFront: THREE.CanvasTexture;
  billObstacle: THREE.CanvasTexture;
  hurdleStripe: THREE.CanvasTexture;
  overheadSign: THREE.CanvasTexture;
  buildingFacades: THREE.CanvasTexture[];
  billboards: THREE.CanvasTexture[];
  coinFace: THREE.CanvasTexture;
  glowSprite: THREE.CanvasTexture;
  makeJerseyBadge: (text: string, bgHex: string, fgHex: string) => THREE.CanvasTexture;
  makeDollPlaque: (topText: string, bottomText: string) => THREE.CanvasTexture;
  makeBarrierBanner: (title: string, sub: string) => THREE.CanvasTexture;
}

export function createProceduralTextures(): ProceduralTexturePack {
  // 1. Subway Surfers 3-Lane Railway & Asphalt Track Texture
  const track = (() => {
    const [c, ctx] = makeCanvas(512, 512);
    // Warm sunlit gravel/asphalt base
    ctx.fillStyle = '#3b4254';
    ctx.fillRect(0, 0, 512, 512);

    // Subtle aggregate grit
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.05)' : 'rgba(0,0,0,0.08)';
      ctx.fillRect((i * 73) % 512, (i * 197) % 512, 3, 3);
    }

    // Side concrete curbs
    ctx.fillStyle = '#cbd5e1';
    ctx.fillRect(0, 0, 26, 512);
    ctx.fillRect(486, 0, 26, 512);
    // Yellow/black curb stripes
    for (let y = 0; y < 512; y += 64) {
      ctx.fillStyle = (y / 64) % 2 === 0 ? '#facc15' : '#1e293b';
      ctx.fillRect(22, y, 10, 64);
      ctx.fillRect(480, y, 10, 64);
    }

    // 3 Rail Tracks (centered around lanes: 112, 256, 400)
    const laneCenters = [112, 256, 400];
    for (const cx of laneCenters) {
      // Gravel bed
      ctx.fillStyle = '#2d3343';
      ctx.fillRect(cx - 56, 0, 112, 512);

      // Wooden sleepers
      for (let y = 8; y < 512; y += 42) {
        ctx.fillStyle = '#6b4f3a';
        ctx.fillRect(cx - 48, y, 96, 14);
        ctx.fillStyle = '#4a3525';
        ctx.fillRect(cx - 48, y + 10, 96, 4);
      }

      // Glossy steel rails
      ctx.fillStyle = '#cbd5e1';
      ctx.fillRect(cx - 34, 0, 7, 512);
      ctx.fillRect(cx + 27, 0, 7, 512);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(cx - 32, 0, 2, 512);
      ctx.fillRect(cx + 29, 0, 2, 512);
    }

    // Bright dashed lane dividers between tracks
    ctx.fillStyle = '#fde047';
    for (let y = 12; y < 512; y += 64) {
      ctx.fillRect(181, y, 6, 36);
      ctx.fillRect(325, y, 6, 36);
    }

    return finalizeTexture(c, 1, 4);
  })();

  // 2. Crisp Stylized US Dollar Banknote Face (Front & Back for Mr. Dollar!)
  const makeDollarFace = (isFront: boolean): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 512);
    // Crisp banknote mint-green paper gradient
    const grad = ctx.createLinearGradient(0, 0, 512, 512);
    grad.addColorStop(0, '#c7f9cc');
    grad.addColorStop(0.5, '#80ed99');
    grad.addColorStop(1, '#57cc99');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 512);

    // Ornate banknote double border
    ctx.strokeStyle = '#14532d';
    ctx.lineWidth = 22;
    ctx.strokeRect(24, 24, 464, 464);

    ctx.strokeStyle = '#dcfce7';
    ctx.lineWidth = 6;
    ctx.strokeRect(36, 36, 440, 440);

    ctx.strokeStyle = '#166534';
    ctx.lineWidth = 5;
    ctx.setLineDash([12, 8]);
    ctx.strokeRect(52, 52, 408, 408);
    ctx.setLineDash([]);

    // Corner "$1" medallions
    const corners: [number, number][] = [
      [84, 84],
      [428, 84],
      [84, 428],
      [428, 428],
    ];
    for (const [x, y] of corners) {
      ctx.fillStyle = '#14532d';
      ctx.beginPath();
      ctx.arc(x, y, 36, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.fillStyle = '#fef9c3';
      ctx.font = `900 34px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('$', x, y + 2);
    }

    // Subtle guilloche center oval
    ctx.fillStyle = 'rgba(20, 83, 45, 0.14)';
    ctx.beginPath();
    ctx.ellipse(256, 256, 145, 165, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#15803d';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Big iconic "$" emblem or Persian back text
    ctx.fillStyle = '#14532d';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    if (isFront) {
      ctx.font = `900 180px Georgia, serif`;
      ctx.fillText('$', 256, 290);
      ctx.fillStyle = '#166534';
      ctx.font = `900 28px ${FONT}`;
      ctx.fillText('آقای دلارِ فراری', 256, 86);
    } else {
      ctx.font = `900 110px Georgia, serif`;
      ctx.fillText('$$$', 256, 240);
      ctx.fillStyle = '#14532d';
      ctx.font = `900 36px ${FONT}`;
      ctx.fillText('بگیرم اگه می‌تونی!', 256, 345);
      ctx.font = `800 26px ${FONT}`;
      ctx.fillText('نرخ آزاد • تا بی‌نهایت', 256, 115);
    }

    return finalizeTexture(c);
  };

  const dollarFront = makeDollarFace(true);
  const dollarBack = makeDollarFace(false);

  // 3. Vibrant Tehran Metro Train Textures (Subway Surfers Vibe!)
  const trainSide = (() => {
    const [c, ctx] = makeCanvas(512, 256);
    // Bright crisp white-silver body
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 512, 256);
    // Signature Tehran Metro blue & vibrant yellow stripes
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 512, 42);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 152, 512, 26);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 178, 512, 78);

    // Tinted passenger windows & doors
    for (let x = 22; x < 480; x += 82) {
      ctx.fillStyle = '#0f172a';
      ctx.beginPath();
      ctx.roundRect(x, 58, 62, 74, 10);
      ctx.fill();
      // Glossy sky reflection diagonal
      ctx.fillStyle = 'rgba(125, 211, 252, 0.25)';
      ctx.beginPath();
      ctx.moveTo(x + 8, 126);
      ctx.lineTo(x + 36, 62);
      ctx.lineTo(x + 52, 62);
      ctx.lineTo(x + 24, 126);
      ctx.closePath();
      ctx.fill();
    }

    // Playful graffiti/banner on side
    ctx.fillStyle = '#fef08a';
    ctx.font = `900 28px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('مترو تهران • خط تورم!', 256, 224);

    return finalizeTexture(c);
  })();

  const trainFront = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#e2e8f0';
    ctx.fillRect(0, 0, 256, 256);
    ctx.fillStyle = '#0284c7';
    ctx.fillRect(0, 0, 256, 54);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 168, 256, 28);
    ctx.fillStyle = '#0369a1';
    ctx.fillRect(0, 196, 256, 60);

    // Destination LED sign
    ctx.fillStyle = '#090d16';
    ctx.fillRect(28, 12, 200, 32);
    ctx.fillStyle = '#f97316';
    ctx.font = `900 20px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('تجریش ⇄ ۳۰۰ هزار', 128, 29);

    // Big front windshield
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.roundRect(24, 66, 208, 90, 14);
    ctx.fill();
    ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.fillRect(36, 74, 80, 74);

    // Headlights
    ctx.fillStyle = '#fef08a';
    ctx.beginPath();
    ctx.arc(46, 224, 18, 0, Math.PI * 2);
    ctx.arc(210, 224, 18, 0, Math.PI * 2);
    ctx.fill();

    return finalizeTexture(c);
  })();

  // 4. Obstacles: Utility Bill, Inflation Hurdle, Tax Drone Overhead Bar
  const billObstacle = (() => {
    const [c, ctx] = makeCanvas(256, 256);
    ctx.fillStyle = '#fff1f2';
    ctx.fillRect(0, 0, 256, 256);
    ctx.strokeStyle = '#e11d48';
    ctx.lineWidth = 16;
    ctx.strokeRect(10, 10, 236, 236);
    ctx.fillStyle = '#e11d48';
    ctx.fillRect(18, 18, 220, 58);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText('قبضِ آب و برق!', 128, 58);
    ctx.fillStyle = '#9f1239';
    ctx.font = `900 54px ${FONT}`;
    ctx.fillText('⚡💧', 128, 142);
    ctx.font = `900 30px ${FONT}`;
    ctx.fillText('بپر روش!!', 128, 212);
    return finalizeTexture(c);
  })();

  const hurdleStripe = (() => {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 256, 128);
    ctx.fillStyle = '#18181b';
    for (let x = -128; x < 384; x += 56) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + 28, 0);
      ctx.lineTo(x - 16, 128);
      ctx.lineTo(x - 44, 128);
      ctx.closePath();
      ctx.fill();
    }
    ctx.fillStyle = '#dc2626';
    ctx.fillRect(36, 36, 184, 56);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 32px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⚠ تورم! بپر', 128, 66);
    return finalizeTexture(c);
  })();

  const overheadSign = (() => {
    const [c, ctx] = makeCanvas(512, 160);
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, 512, 160);
    ctx.strokeStyle = '#f43f5e';
    ctx.lineWidth = 12;
    ctx.strokeRect(8, 8, 496, 144);
    ctx.fillStyle = '#fde047';
    ctx.font = `900 38px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('⬇ خم شو! پهپادِ مالیات و عوارض ⬇', 256, 82);
    return finalizeTexture(c);
  })();

  // 5. Vibrant Tehran Stylized Building Facades (Subway Surfers bright palette!)
  const facadeConfigs = [
    { wall: '#f59e0b', trim: '#fef3c7', win: '#1e293b', glow: '#38bdf8', sign: 'صرافی چهارراه استانبول 💵', signBg: '#065f46' },
    { wall: '#fb7185', trim: '#ffe4e6', win: '#0f172a', glow: '#fde047', sign: 'چایخانه عمو ریال ☕', signBg: '#9f1239' },
    { wall: '#38bdf8', trim: '#e0f2fe', win: '#0c4a6e', glow: '#a7f3d0', sign: 'سبزه میدان و بورس 📈', signBg: '#1e3a8a' },
    { wall: '#a78bfa', trim: '#ede9fe', win: '#1e1b4b', glow: '#f472b6', sign: 'پیکان جوانان ۷۹۲ 🚗', signBg: '#581c87' },
  ];

  const buildingFacades = facadeConfigs.map((cfg) => {
    const [c, ctx] = makeCanvas(256, 512);
    ctx.fillStyle = cfg.wall;
    ctx.fillRect(0, 0, 256, 512);

    // Architectural roof trim & balconies
    ctx.fillStyle = cfg.trim;
    ctx.fillRect(0, 0, 256, 22);
    ctx.fillRect(0, 396, 256, 14);

    // Grid of glowing windows
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 3; col++) {
        const wx = 22 + col * 76;
        const wy = 42 + row * 68;
        ctx.fillStyle = cfg.win;
        ctx.beginPath();
        ctx.roundRect(wx, wy, 56, 48, 6);
        ctx.fill();
        if ((row + col) % 2 === 0) {
          ctx.fillStyle = cfg.glow;
          ctx.globalAlpha = 0.55;
          ctx.fillRect(wx + 6, wy + 6, 44, 36);
          ctx.globalAlpha = 1;
        }
      }
    }

    // Ground-floor Persian shop neon sign!
    ctx.fillStyle = cfg.signBg;
    ctx.fillRect(10, 418, 236, 78);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 422, 228, 70);
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 22px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(cfg.sign, 128, 458);

    return finalizeTexture(c);
  });

  // 6. Hilarious Persian Roadside Billboards (Iranian economic satire!)
  const billboardTexts = [
    { top: 'ارز جهانگیری ۴,۲۰۰!', bot: 'تحویل فقط روی کاغذ 😂', bg: '#be123c', fg: '#fde047' },
    { top: 'کانال فردایی هرات:', bot: 'سقفِ جدید دوباره شکست! 📈', bg: '#0f766e', fg: '#fef08a' },
    { top: 'حذف ۴ صفر از پول؟', bot: 'دوباره میشم ۷۹۲ تومن! 🤔', bg: '#4338ca', fg: '#fde047' },
    { top: 'تخفیف ۹۹٪!!', bot: 'فقط با دلارِ آزاد 😂', bg: '#7c3aed', fg: '#fde047' },
    { top: 'بایستی تیکه میندازه!', bot: 'آقای دلارو غافلگیر کن 🦊', bg: '#b45309', fg: '#fef08a' },
    { top: 'چای داغ = یارانهٔ جون', bot: 'اسپانسر رسمی دهه ۸۰ ☕', bg: '#0369a1', fg: '#ffffff' },
  ];
  const billboards = billboardTexts.map((b) => {
    const [c, ctx] = makeCanvas(512, 256);
    ctx.fillStyle = b.bg;
    ctx.fillRect(0, 0, 512, 256);
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 14;
    ctx.strokeRect(10, 10, 492, 236);
    ctx.fillStyle = b.fg;
    ctx.font = `900 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(b.top, 256, 105);
    ctx.fillStyle = '#ffffff';
    ctx.font = `800 30px ${FONT}`;
    ctx.fillText(b.bot, 256, 178);
    return finalizeTexture(c);
  });

  // 7. Gold Toman Coin Face
  const coinFace = (() => {
    const [c, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(50, 45, 8, 64, 64, 62);
    g.addColorStop(0, '#fef9c3');
    g.addColorStop(0.55, '#facc15');
    g.addColorStop(1, '#ca8a04');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(64, 64, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.fillStyle = '#713f12';
    ctx.font = `900 42px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('تومن', 64, 66);
    return finalizeTexture(c);
  })();

  // 8. Soft Radial Glow Sprite
  const glowSprite = (() => {
    const [c, ctx] = makeCanvas(128, 128);
    const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,245,180,0.65)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
    return finalizeTexture(c);
  })();

  const makeJerseyBadge = (text: string, bgHex: string, fgHex: string): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(128, 64);
    ctx.fillStyle = bgHex;
    ctx.beginPath();
    ctx.roundRect(4, 4, 120, 56, 12);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 4;
    ctx.stroke();
    ctx.fillStyle = fgHex;
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 64, 35);
    return finalizeTexture(c);
  };

  const makeDollPlaque = (topText: string, bottomText: string): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(256, 128);
    ctx.fillStyle = '#dc2626';
    ctx.beginPath();
    ctx.roundRect(6, 6, 244, 116, 18);
    ctx.fill();
    ctx.strokeStyle = '#fef08a';
    ctx.lineWidth = 7;
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 34px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(topText, 128, 42);
    ctx.fillStyle = '#fef08a';
    ctx.font = `900 48px ${FONT}`;
    ctx.fillText(bottomText, 128, 92);
    return finalizeTexture(c);
  };

  const makeBarrierBanner = (title: string, sub: string): THREE.CanvasTexture => {
    const [c, ctx] = makeCanvas(512, 220);
    const grad = ctx.createLinearGradient(0, 0, 512, 220);
    grad.addColorStop(0, 'rgba(220, 38, 38, 0.88)');
    grad.addColorStop(0.5, 'rgba(234, 88, 12, 0.88)');
    grad.addColorStop(1, 'rgba(185, 28, 28, 0.88)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 220);

    // Glass cracks decoration
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(40, 20); ctx.lineTo(120, 85); ctx.lineTo(80, 170);
    ctx.moveTo(470, 30); ctx.lineTo(395, 110); ctx.lineTo(445, 195);
    ctx.stroke();

    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 10;
    ctx.strokeRect(8, 8, 496, 204);

    ctx.fillStyle = '#fef08a';
    ctx.font = `900 44px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.fillText(title, 256, 95);

    ctx.fillStyle = '#ffffff';
    ctx.font = `800 28px ${FONT}`;
    ctx.fillText(sub, 256, 162);
    return finalizeTexture(c);
  };

  return {
    track,
    dollarFront,
    dollarBack,
    trainSide,
    trainFront,
    billObstacle,
    hurdleStripe,
    overheadSign,
    buildingFacades,
    billboards,
    coinFace,
    glowSprite,
    makeJerseyBadge,
    makeDollPlaque,
    makeBarrierBanner,
  };
}
