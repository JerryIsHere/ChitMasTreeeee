(() => {
// Pure-code higher-detail pixel-art sprites (seamless edge-to-edge rendering,
// 3-tone shading, soft outlines): 3 gift boxes, "MERRY CHRISTMAS" pixel banner,
// 3 adorable bunnies, waving Santa Claus with gift sack, floating pixel hearts,
// and conditional speech bubble (hidden when recipient is empty).

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeOutCubic(x) {
  const c = clamp(x, 0, 1);
  return 1 - Math.pow(1 - c, 3);
}

// ---------------------------------------------------------------------------
// 5x7 Pixel Font for "MERRY CHRISTMAS"
// ---------------------------------------------------------------------------
const PIXEL_FONT = {
  A: ['01110', '10001', '10001', '11111', '10001', '10001', '10001'],
  C: ['01111', '10000', '10000', '10000', '10000', '10000', '01111'],
  E: ['11111', '10000', '10000', '11110', '10000', '10000', '11111'],
  H: ['10001', '10001', '10001', '11111', '10001', '10001', '10001'],
  I: ['11111', '00100', '00100', '00100', '00100', '00100', '11111'],
  M: ['10001', '11011', '10101', '10101', '10001', '10001', '10001'],
  R: ['11110', '10001', '10001', '11110', '10100', '10010', '10001'],
  S: ['01111', '10000', '10000', '01110', '00001', '00001', '11110'],
  T: ['11111', '00100', '00100', '00100', '00100', '00100', '00100'],
  Y: ['10001', '10001', '01010', '00100', '00100', '00100', '00100'],
  ' ': ['000', '000', '000', '000', '000', '000', '000'],
};

const BANNER_GRADIENT = [
  '#fff9c9',
  '#ffe580',
  '#ffba3b',
  '#ff8024',
  '#f24b1d',
  '#da2525',
  '#b5161c',
];

// ---------------------------------------------------------------------------
// High-detail pixel-art gift boxes (3-tone shading + crisp bows + soft outline)
// ---------------------------------------------------------------------------

// Small Gold & Red Gift (16 x 16)
const PRESENT_SMALL = {
  palette: {
    O: '#1e1318',
    H: '#ff6b6b',
    R: '#e63946',
    r: '#b01e2b',
    L: '#fff1a8',
    Y: '#ffd166',
    y: '#e09f3e',
    d: '#b87424',
  },
  grid: [
    '....OO....OO....',
    '...ORRO..ORRO...',
    '...ORHROORHRO...',
    '....ORRRRRRO....',
    '..OOOOOOOOOOOO..',
    '.ORHHRRRRRRRRrO.',
    '.ORRRRRRRYYRRrO.',
    '.OOOOOOOOOOOOOO.',
    '..OLLYRRYYRRyO..',
    '..OYYRRRRYYRRO..',
    '..OYYRRRRYYRRO..',
    '..OyyRRRRyyRRO..',
    '..OyyrrrrYYrrO..',
    '..OddrrrrddrrO..',
    '..OOOOOOOOOOOO..',
    '................',
  ],
};

// Medium Center Crimson & Gold Gift (20 x 22)
const PRESENT_MED = {
  palette: {
    O: '#1b1016',
    H: '#ff6b78',
    R: '#e62e3d',
    r: '#b51927',
    s: '#820f1a',
    L: '#fff5b8',
    Y: '#ffd866',
    y: '#e6a825',
    d: '#a66e14',
  },
  grid: [
    '.....OOO....OOO.....',
    '....OYYYO..OYYYO....',
    '...OYLYYYOOYYLYYO...',
    '...OYYyYYYYYYyYYO...',
    '....OOYYYYYYYYOO....',
    '.OOOOOOOOOOOOOOOOOO.',
    'ORHHHRRRYYYYRRRRRRrO',
    'ORRRRRRRYYYYRRRRRRrO',
    'OrrrrrrrYYYYrrrrrrsO',
    '.OOOOOOOOOOOOOOOOOO.',
    '..OrrsssyyyysssssO..',
    '..ORHHRRYYYYRRRRrO..',
    '..ORHRRRYYYYRRRRrO..',
    '..ORRRRRYYYYRRRRrO..',
    '..ORRRRRYYYYRRRRrO..',
    '..ORRRRRYYYYRRRRrO..',
    '..OrrrrrYYYYrrrrrO..',
    '..OrrrrrYYYYrrrrrO..',
    '..OrrrrryyyyrrrrsO..',
    '..OsssssddddsssssO..',
    '..OOOOOOOOOOOOOOOO..',
    '....................',
  ],
};

// Right Teal & White Gift (18 x 18)
const PRESENT_TEAL = {
  palette: {
    O: '#101d21',
    H: '#7ce8df',
    T: '#45b8b0',
    t: '#2a8c86',
    s: '#1b5f5c',
    W: '#ffffff',
    w: '#d7eeec',
    g: '#9ec4c2',
  },
  grid: [
    '....OOO....OOO....',
    '...OWWWO..OWWWO...',
    '...OWwWWOOOWwWO...',
    '....OOWWWWWWO.....',
    '.OOOOOOOOOOOOOOOO.',
    'OTHHTTTWWWWTTTTTtO',
    'OTTTTTTWWWWTTTTTtO',
    'OttttttWWWWtttttsO',
    '.OOOOOOOOOOOOOOOO.',
    '..OttssggggssttsO.',
    '..OTHTTTWWTTTTttO.',
    '..OTTTTTWWTTTTttO.',
    '..OTTTTTWWTTTTttO.',
    '..OtttttWWtttttsO.',
    '..OtttttwwtttttsO.',
    '..OsssssggssssssO.',
    '..OOOOOOOOOOOOOO..',
    '..................',
  ],
};

// ---------------------------------------------------------------------------
// High-detail pixel-art characters (24x28 bunnies, 28x28 Santa)
// ---------------------------------------------------------------------------

// Bunny 1 (Left): Adorable white bunny in a red Santa hat & red scarf (24 x 28)
const BUNNY_SANTA = {
  palette: {
    O: '#1b1d28', // soft dark outline
    W: '#ffffff', // bright white highlight
    w: '#e8eff7', // mid white
    s: '#c3d2e3', // cool bunny shadow
    P: '#ffb3c6', // inner ear / pink nose
    B: '#ff8fab', // rosy blush cheek
    K: '#1a1624', // dark eye
    H: '#ff6675', // red highlight
    R: '#e62e3d', // Santa hat / scarf red
    r: '#b01826', // deep red shadow
  },
  grid: [
    '....OOO..........OOO....',
    '...OWwWO..OOOO..OWwWO...',
    '...OWPWOORHHRRO.OWPWO...',
    '..OOWPWORRRRRRROOWPWO...',
    '.OWwOWWORRRRRrRROWwWO...',
    '.OwwOOWWWWWWWWWWWOWWO...',
    '..OOOWWWWWWWWWWWWWO.....',
    '...OWwwwwwwwwwwwwwO.....',
    '...OOOOOOOOOOOOOOOO.....',
    '...OWWWwwwwwwwwWWWO.....',
    '..OWWwwwwwwwwwwwwWWO....',
    '..OWwwwwwwwwwwwwwwwO....',
    '.OWwwwKWwwwwwwwKWwwwO...',
    '.OWwwwKKwwwwwwwKKwwwO...',
    '.OWwBBwwwwPPPwwwwBBwO...',
    '..OWwwwwwwwKwwwwwwwO....',
    '..OwsswwwwwwwwwwwssO....',
    '...OOORRRRRRRRRRROOO....',
    '..OORHRRRRRRRRRRRrrO....',
    '..ORRRRRRRRRRRRRRrrO....',
    '..OrrOOWwwwwwwwOOrRO....',
    '...OOOWwwwwwwwwwOrrO....',
    '...OWwwwwwwwwwwwwOO.....',
    '...OWwwswwwwwwwswO......',
    '...OWwssOwwwwwOssO......',
    '....OsssO.....OsssO.....',
    '....OOOO.......OOOO.....',
    '........................',
  ],
};

// Bunny 2 (Mid-Left): Cream bunny with tall ears, teal earmuffs & scarf (24 x 28)
const BUNNY_EARMUFF = {
  palette: {
    O: '#221c1d', // warm dark outline
    W: '#fff8ea', // bright cream highlight
    w: '#f3e5c8', // base cream
    s: '#d8c29d', // warm shadow
    P: '#ffb5c5', // inner ear / button nose
    B: '#ff96b0', // rosy cheeks
    K: '#1d1822', // eyes
    L: '#80f0e6', // teal highlight
    T: '#3ec4ba', // teal mid
    t: '#248f88', // teal shadow
  },
  grid: [
    '.....OOO......OOO.......',
    '....OWwWO....OWwWO......',
    '....OWPWO....OWPWO......',
    '....OWPWO....OWPWO......',
    '....OWPWO....OWPWO......',
    '....OWPWO....OWPWO......',
    '....OWwWOOOOOOWwWO......',
    '....OWwOTTTTTTOwWO......',
    '...OOTTTWWWWWWTTTOO.....',
    '..OTLTTWWWWWWWWTTLTO....',
    '.OTLTTWwwwwwwwwWTTLTO...',
    '.OTTTWwwwwwwwwwwWTTTO...',
    '.OTtTWwwKWwwKWwwWTtTO...',
    '.OTtTWwwKKwwKKwwWTtTO...',
    '.OTtTWwBBwPPwBBwWTtTO...',
    '..OttOWwwwwwwwwwOttO....',
    '...OOOwsswwwwsswOOO.....',
    '....OOOTTTTTTTTOOO......',
    '...OOLTTTTTTTTTTTtO.....',
    '...OTTTTTTTTTTTTttO.....',
    '...OttOOWwwwwwwOOTtO....',
    '....OOOWwwwwwwwwOttO....',
    '...OWwwwwwwwwwwwwOO.....',
    '...OWwwswwwwwwswwO......',
    '...OWwsswwwwwwsswO......',
    '....OsssOwwwwOsssO......',
    '....OOOO......OOOO......',
    '........................',
  ],
};

// Bunny 3 (Mid-Right): White bunny with tall ears, pink bow & red-pink scarf (24 x 28)
const BUNNY_BOW = {
  palette: {
    O: '#1e1824',
    W: '#ffffff',
    w: '#ecf2f8',
    s: '#c5d3e3',
    P: '#ffb3c6', // inner ear / bow highlight
    B: '#ff8fab', // blush
    K: '#1a1522', // eyes
    H: '#ff7597', // bright pink
    R: '#f23d64', // bow / scarf crimson-pink
    r: '#b81d42', // deep pink shadow
  },
  grid: [
    '.....OOO......OOO.......',
    '....OWwWO....OWwWO......',
    '....OWPWO....OWPWO......',
    '....OWPWO...OOWPWO......',
    '....OWPWO..ORHROOO......',
    '....OWPWO.ORHPRRRO......',
    '....OWwWO.ORRPPRrO......',
    '....OWwWOOORRRRrRO......',
    '...OWWWWWWWOOOOOO.......',
    '..OWWwwwwwwwwwwwWO......',
    '.OWWwwwwwwwwwwwwwwO.....',
    '.OWwwwwwwwwwwwwwwwO.....',
    '.OWwwwKWwwwwwwKWwwwO....',
    '.OWwwwKKwwwwwwKKwwwO....',
    '.OWwBBwwwwPPwwwwBBwO....',
    '..OWwwwwwwKKwwwwwwO.....',
    '..OwsswwwwwwwwwwssO.....',
    '...OOORRRRRRRRRROOO.....',
    '..OOHRRRRRRRRRRRrrO.....',
    '..ORRRRRRRRRRRRRrrO.....',
    '..OrrOOWwwwwwwOOrRO.....',
    '...OOOWwwwwwwwwOrrO.....',
    '...OWwwwwwwwwwwwOO......',
    '...OWwwswwwwwwswO.......',
    '...OWwsswwwwwwssO.......',
    '....OsssOwwwwOsssO......',
    '....OOOO......OOOO......',
    '........................',
  ],
};

// Santa Claus (Far Right): Waving arm, layered beard, belt buckle, boots & shaded gift sack (28 x 28)
const SANTA_SPRITE = {
  palette: {
    O: '#191620', // crisp dark outline
    H: '#ff6675', // red highlight
    R: '#e62e3d', // Santa suit red
    r: '#ae1624', // red shadow
    W: '#ffffff', // fluffy white fur / beard
    w: '#e2ebf4', // beard mid shadow
    s: '#bac9da', // beard deep shadow
    F: '#ffe0c8', // warm skin highlight
    f: '#f4c4a2', // skin shadow
    B: '#ff8da8', // rosy cheeks
    K: '#1a1722', // eyes / belt / boots
    k: '#363242', // boot highlight
    L: '#fff3ad', // gold buckle highlight
    Y: '#ffd166', // gold buckle
    y: '#c98e1e', // gold shadow
    T: '#48cfc5', // waving mitten teal
    t: '#26948c', // mitten shadow
    M: '#b56e3a', // gift sack highlight
    m: '#8f4f24', // gift sack mid
    d: '#633314', // gift sack shadow
  },
  grid: [
    '...........OOOOOO...........',
    '.........OORHHHRROO.........',
    '........ORHHRRRRRRRO........',
    '.......ORRRRRRRRRRRROO......',
    '......ORRRRRRRRRRRRWWWO.....',
    '.....OOWWWWWWWWWWWOWwWWO....',
    '....OWWWWWWWWWWWWWOWwWWO....',
    '....OWwwwwwwwwwwwwOOWOO.....',
    '....OOWWFFFFFFFFWWOO........',
    '....OWWFKFFFFFFKFWO.........',
    '..OOOWWFBFFBBFFBFWO.........',
    '.OTTOWWFFFFFFFFFfWO.........',
    '.OTtOWWWWWWWWWWWWWWO..OOO...',
    '.OTtOWWWWWWWWWWWWWWOOOMMMO..',
    '..OROWwwWWWWWWWWwwWOMMMMmO..',
    '..ORROwwwWWWWWWwwwOMMMmmmdO.',
    '...ORROsssWWWWsssOOMMmmmddO.',
    '....OORRRRRRRRRRROOMMmmmddO.',
    '.....ORHHRRRRRRRrOMMmmmmddO.',
    '.....OKKKKKKKKKKKOMmmmmdddO.',
    '.....OKKKLYYYKKKKOmmddddOO..',
    '.....OKKKYyyYKKKKOdddOOO....',
    '.....ORHHRRRRRRRrOOO........',
    '.....OWWWWWWWWWWWWO.........',
    '.....OWwwwwwwwwwwwO.........',
    '.....OKKkKO..OKKkKO.........',
    '.....OKKKKO..OKKKKO.........',
    '......OOOO....OOOO..........',
  ],
};

// High-detail Pixel Heart (11 x 10)
const HEART_SPRITE = {
  palette: {
    O: '#2e0b16',
    H: '#ffc2d4',
    P: '#ff668c',
    R: '#f22e56',
    r: '#b51438',
  },
  grid: [
    '.OOO...OOO.',
    'OPPPPOOPRRO',
    'OPHHPPPRRRO',
    'OPPPPRRRRRr',
    'ORRRRRRRRRr',
    '.ORRRRRRRr.',
    '..ORRRRRr..',
    '...ORRRr...',
    '....ORr....',
    '.....O.....',
  ],
};

// ---------------------------------------------------------------------------
// Seamless edge-to-edge pixel sprite renderer (ZERO gridlines / hairline gaps)
// with bottom-up frosty scanline reveal
// ---------------------------------------------------------------------------
function drawPixelSprite(ctx, sprite, cx, bottomY, scale, reveal, t) {
  if (reveal <= 0) return;
  const rows = sprite.grid.length;
  const cols = sprite.grid[0].length;
  const w = cols * scale;
  const h = rows * scale;
  const x0 = Math.round(cx - w / 2);
  const y0 = Math.round(bottomY - h);

  // Subtle glowing ground shadow
  ctx.save();
  ctx.globalAlpha = 0.34 * Math.min(1, reveal * 1.4);
  const shadowGrad = ctx.createRadialGradient(cx, bottomY + 2, 2, cx, bottomY + 2, w * 0.52);
  shadowGrad.addColorStop(0, 'rgba(92, 200, 235, 0.42)');
  shadowGrad.addColorStop(1, 'rgba(92, 200, 235, 0)');
  ctx.fillStyle = shadowGrad;
  ctx.fillRect(x0 - 8, bottomY - 2, w + 16, 10);
  ctx.restore();

  const visibleRows = reveal * rows;
  const isRevealing = reveal < 0.995;

  // Precompute exact integer pixel edges so adjacent cells share flush boundaries
  for (let r = rows - 1; r >= 0; r--) {
    const fromBottom = rows - 1 - r;
    if (fromBottom > visibleRows) continue;

    const distToEdge = visibleRows - fromBottom;
    const isEdge = isRevealing && distToEdge < 2.2;

    const y1 = Math.floor(y0 + r * scale);
    const y2 = Math.floor(y0 + (r + 1) * scale);
    const cellH = Math.max(1, y2 - y1);

    const line = sprite.grid[r];
    for (let c = 0; c < cols; c++) {
      const key = line[c];
      if (key === '.') continue;
      const color = sprite.palette[key];
      if (!color) continue;

      const x1 = Math.floor(x0 + c * scale);
      const x2 = Math.floor(x0 + (c + 1) * scale);
      const cellW = Math.max(1, x2 - x1);

      if (isEdge) {
        ctx.fillStyle = distToEdge < 1.0 ? '#ffffff' : '#b8f4ff';
      } else {
        ctx.fillStyle = color;
      }
      ctx.fillRect(x1, y1, cellW, cellH);
    }
  }

  // Sparkling frost particles along the active reveal line
  if (isRevealing) {
    const edgeY = bottomY - visibleRows * scale;
    ctx.save();
    ctx.fillStyle = '#e6ffff';
    for (let i = 0; i < 6; i++) {
      const sx = x0 + ((i * 19 + t * 90) % w);
      const sy = edgeY + Math.sin(t * 14 + i) * 3;
      ctx.globalAlpha = 0.5 + 0.5 * Math.sin(t * 20 + i * 2);
      ctx.fillRect(Math.round(sx), Math.round(sy), 2, 2);
    }
    ctx.restore();
  }
}

// ---------------------------------------------------------------------------
// Twinkling 4-point pixel star
// ---------------------------------------------------------------------------
function drawMiniStar(ctx, cx, cy, t, phase) {
  const pulse = 0.55 + 0.45 * Math.sin(t * 4.2 + phase);
  ctx.save();
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fff9d6';
  ctx.fillRect(cx - 1, cy - 5, 2, 10);
  ctx.fillRect(cx - 5, cy - 1, 10, 2);
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(cx - 2, cy - 2, 4, 4);
  ctx.restore();
}

// ---------------------------------------------------------------------------
// Main Foreground Controller
// ---------------------------------------------------------------------------
window.ChristmasApp = window.ChristmasApp || {};
window.ChristmasApp.ForegroundSprites = class ForegroundSprites {
  drawBanner(ctx, t, yCenter = 104) {
    if (t < 8.8) return;
    const reveal = easeOutCubic((t - 8.8) / 2.2);
    const text = 'MERRY CHRISTMAS';
    const scale = 4;
    const letterGap = 1;

    let totalCols = 0;
    for (let i = 0; i < text.length; i++) {
      const glyph = PIXEL_FONT[text[i]] || PIXEL_FONT[' '];
      totalCols += glyph[0].length + (i < text.length - 1 ? letterGap : 0);
    }

    const totalW = totalCols * scale;
    const totalH = 7 * scale;
    const startX = Math.round((576 - totalW) / 2);
    const startY = Math.round(yCenter - totalH / 2);
    const maxVisibleX = startX + totalW * reveal;

    ctx.save();
    ctx.shadowColor = 'rgba(255, 130, 40, 0.55)';
    ctx.shadowBlur = 10;

    let cursorCol = 0;
    for (let i = 0; i < text.length; i++) {
      const glyph = PIXEL_FONT[text[i]] || PIXEL_FONT[' '];
      const cols = glyph[0].length;
      for (let r = 0; r < 7; r++) {
        ctx.fillStyle = BANNER_GRADIENT[r];
        for (let c = 0; c < cols; c++) {
          if (glyph[r][c] !== '1') continue;
          const px = startX + (cursorCol + c) * scale;
          if (px > maxVisibleX) continue;
          const fade = clamp((maxVisibleX - px) / 14, 0, 1);
          ctx.globalAlpha = fade;
          ctx.fillRect(px, startY + r * scale, scale - 0.35, scale - 0.35);
        }
      }
      cursorCol += cols + letterGap;
    }
    ctx.restore();

    if (reveal > 0.15) {
      drawMiniStar(ctx, startX - 24, yCenter, t, 0);
    }
    if (reveal > 0.92) {
      drawMiniStar(ctx, startX + totalW + 24, yCenter, t, 2.2);
    }
  }

  drawPresents(ctx, t, baselineY = 656) {
    const rCenter = easeOutCubic((t - 0.8) / 1.3);
    const rLeft = easeOutCubic((t - 1.5) / 1.2);
    const rRight = easeOutCubic((t - 2.1) / 1.3);

    drawPixelSprite(ctx, PRESENT_SMALL, 214, baselineY, 1.75, rLeft, t);
    drawPixelSprite(ctx, PRESENT_MED, 251, baselineY, 1.85, rCenter, t);
    drawPixelSprite(ctx, PRESENT_TEAL, 294, baselineY, 1.85, rRight, t);
  }

  drawCharacters(ctx, t, recipient = '', baselineY = 656) {
    if (t < 12.8) return;

    const r1 = easeOutCubic((t - 12.8) / 1.4);
    const r2 = easeOutCubic((t - 13.5) / 1.4);
    const r3 = easeOutCubic((t - 14.2) / 1.4);
    const r4 = easeOutCubic((t - 14.9) / 1.5);

    const b1 = r1 >= 0.99 ? Math.sin(t * 3.0) * 1.5 : 0;
    const b2 = r2 >= 0.99 ? Math.sin(t * 3.0 + 1.2) * 1.3 : 0;
    const b3 = r3 >= 0.99 ? Math.sin(t * 3.0 + 2.4) * 1.3 : 0;
    const b4 = r4 >= 0.99 ? Math.sin(t * 2.6 + 0.7) * 1.1 : 0;

    drawPixelSprite(ctx, BUNNY_SANTA, 74, baselineY + b1, 1.95, r1, t);
    drawPixelSprite(ctx, BUNNY_EARMUFF, 144, baselineY + b2, 1.92, r2, t);
    drawPixelSprite(ctx, BUNNY_BOW, 368, baselineY + b3, 1.92, r3, t);
    drawPixelSprite(ctx, SANTA_SPRITE, 452, baselineY + b4, 2.0, r4, t);

    // Floating hearts & conditional speech bubble at t >= 17.0s
    if (t >= 17.0) {
      const pop = easeOutCubic((t - 17.0) / 0.75);
      const heartPositions = [
        { x: 74, y: baselineY - 64, phase: 0 },
        { x: 144, y: baselineY - 62, phase: 1.5 },
        { x: 368, y: baselineY - 62, phase: 3.0 },
      ];
      for (const h of heartPositions) {
        const floatY = Math.sin(t * 3.6 + h.phase) * 3.2;
        ctx.save();
        ctx.globalAlpha = pop;
        drawPixelSprite(ctx, HEART_SPRITE, h.x, h.y + floatY, 1.4, 1, t);
        ctx.restore();
      }

      // Only show the speech bubble when a non-empty recipient is present
      const cleanRecipient = typeof recipient === 'string' ? recipient.trim() : '';
      if (cleanRecipient.length > 0) {
        this.drawSpeechBubble(ctx, 452, baselineY - 82, `To ${cleanRecipient}`, pop);
      }
    }
  }

  drawSpeechBubble(ctx, cx, cy, text, alpha) {
    if (alpha <= 0) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = 'bold 13px ui-monospace, "Cascadia Mono", Consolas, Menlo, monospace';
    const textW = ctx.measureText(text).width;
    const padX = 14;
    const w = Math.max(74, Math.ceil(textW + padX * 2));
    const h = 28;
    const x = Math.round(cx - w / 2);
    const y = Math.round(cy - h / 2);
    const r = 7;

    ctx.shadowColor = 'rgba(0, 0, 0, 0.45)';
    ctx.shadowBlur = 8;

    ctx.fillStyle = '#ebe6d8';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();

    ctx.beginPath();
    ctx.moveTo(cx - 5, y + h - 1);
    ctx.lineTo(cx + 5, y + h - 1);
    ctx.lineTo(cx, y + h + 6);
    ctx.closePath();
    ctx.fill();

    ctx.shadowBlur = 0;
    ctx.fillStyle = '#22262e';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, cx, y + h / 2 + 0.5);
    ctx.restore();
  }
};
})();
