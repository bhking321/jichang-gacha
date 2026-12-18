/**
 * [revealEffects.js] (화려함 강화판 + 모바일 검은 화면/잔류 버그 완전 해결)
 * SSR / UR / MUR 카드 등장 시 차등 시각효과 엔진
 *  - UR: 크림슨 3연속 링 + 교차 렌즈 플레어 + 빛기둥 + 32레이저 + 38별빛 + 컨페티 대폭발
 *  - MUR: UR 상위 호환 초월 연출 (4연속 링 + 대형 빛기둥 + X자 크로스 플레어 + 2차 앵콜 폭발 + 프리즘 스트릭 + 골드 레인)
 *  - 유휴 시간 사전 스프라이트/선버스트 텍스처 베이킹으로 첫 뒤집기 스파이크 제거
 *  - desynchronized: true 제거 및 유휴 시 display: none 처리로 모바일 검은 화면 방지
 *  - try / catch 안전장치로 예외 발생 시에도 잔상 없이 즉시 정리
 */

const MAX_PARTICLES = 360;
const MAX_DPR = 1.25;
const SPRITE_K = 64 / 18;

const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = (p) => 1 - Math.pow(1 - p, 3);
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0, Math.min(1, a))})`;
const cssRgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;

const PRISM_COLORS = Array.from({ length: 12 }, (_, i) => `hsl(${i * 30}, 100%, 72%)`);
const prismColor = () => pick(PRISM_COLORS);

/* ------------------------------------------------------------------------
 * 스프라이트 & 선버스트 텍스처 캐시
 * ---------------------------------------------------------------------- */
const spriteCache = new Map();
let rayDataUrlCache = null;

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function tint(c, color) {
  const g = c.getContext('2d');
  g.globalCompositeOperation = 'source-in';
  g.fillStyle = color;
  g.fillRect(0, 0, c.width, c.height);
  g.globalCompositeOperation = 'source-over';
}

function buildSprite(kind, color) {
  if (kind === 'glow') {
    const c = makeCanvas(128, 128);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(0.32, 'rgba(255,255,255,0.5)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 128);
    tint(c, color);
    return c;
  }

  if (kind === 'pillar') {
    const c = makeCanvas(128, 32);
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 128, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    gr.addColorStop(0.5, 'rgba(255,255,255,0.95)');
    gr.addColorStop(0.65, 'rgba(255,255,255,0.55)');
    gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 128, 32);
    tint(c, color);
    return c;
  }


  if (kind === 'screen') {
    const c = makeCanvas(256, 256);
    const g = c.getContext('2d');
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, 'rgba(255,255,255,1)');
    gr.addColorStop(1, 'rgba(255,255,255,0.35)');
    g.fillStyle = gr;
    g.fillRect(0, 0, 256, 256);
    tint(c, color);
    return c;
  }

  if (kind === 'streak') {
    const c = makeCanvas(64, 8);
    const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 64, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)');
    gr.addColorStop(1, color);
    g.fillStyle = gr;
    g.fillRect(0, 2, 64, 4);
    return c;
  }

  if (kind === 'star') {
    const c = makeCanvas(64, 64);
    const g = c.getContext('2d');
    g.translate(32, 32);
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 12;
    for (let pass = 0; pass < 2; pass++) {
      g.beginPath();
      for (let s = 0; s < 8; s++) {
        const r = s % 2 === 0 ? 18 : 18 * 0.24;
        const a = (Math.PI * s) / 4;
        if (s === 0) g.moveTo(Math.cos(a) * r, Math.sin(a) * r);
        else g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      g.closePath();
      g.fill();
    }
    return c;
  }

  if (kind === 'diamond') {
    const c = makeCanvas(64, 64);
    const g = c.getContext('2d');
    g.translate(32, 32);
    g.fillStyle = color;
    g.shadowColor = '#f59e0b';
    g.shadowBlur = 8;
    g.beginPath();
    g.moveTo(0, -18);
    g.lineTo(18 * 0.72, 0);
    g.lineTo(0, 18);
    g.lineTo(-18 * 0.72, 0);
    g.closePath();
    g.fill();
    return c;
  }

  if (kind === 'orb') {
    const c = makeCanvas(32, 32);
    const g = c.getContext('2d');
    g.fillStyle = color;
    g.shadowColor = color;
    g.shadowBlur = 10;
    g.beginPath();
    g.arc(16, 16, 5, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  if (kind === 'spark') {
    const c = makeCanvas(32, 32);
    const g = c.getContext('2d');
    g.strokeStyle = color;
    g.fillStyle = color;
    g.lineWidth = 1.8;
    g.lineCap = 'round';
    g.beginPath();
    g.moveTo(1, 16);
    g.lineTo(31, 16);
    g.moveTo(16, 1);
    g.lineTo(16, 31);
    g.stroke();
    g.beginPath();
    g.arc(16, 16, 3.6, 0, Math.PI * 2);
    g.fill();
    return c;
  }

  return makeCanvas(4, 4);
}

function getSprite(kind, color) {
  const key = `${kind}|${color}`;
  let s = spriteCache.get(key);
  if (!s) {
    s = buildSprite(kind, color);
    spriteCache.set(key, s);
  }
  return s;
}

/**
 * mask-image 없이 부드러운 외곽 페이드가 내장된 선버스트 텍스처 1회 생성
 */
function buildSunburstDataUrl(rayCount, wedgeRatio, primaryColor, secondaryColor) {
  const size = 512;
  const half = size / 2;
  const c = makeCanvas(size, size);
  const g = c.getContext('2d');

  g.save();
  g.translate(half, half);
  const step = (Math.PI * 2) / rayCount;
  const wedgeHalf = step * wedgeRatio * 0.5;

  for (let i = 0; i < rayCount; i++) {
    const a = i * step;
    g.save();
    g.rotate(a);
    g.fillStyle = secondaryColor && i % 2 === 1 ? secondaryColor : primaryColor;
    g.beginPath();
    g.moveTo(0, 0);
    g.lineTo(half, -Math.tan(wedgeHalf) * half);
    g.lineTo(half, Math.tan(wedgeHalf) * half);
    g.closePath();
    g.fill();
    g.restore();
  }
  g.restore();

  // 외곽 자연스러운 방사형 알파 감쇠 (베이킹 시 1회만 연산)
  g.globalCompositeOperation = 'destination-in';
  const mask = g.createRadialGradient(half, half, half * 0.14, half, half, half);
  mask.addColorStop(0, 'rgba(0,0,0,0.98)');
  mask.addColorStop(0.36, 'rgba(0,0,0,0.72)');
  mask.addColorStop(0.62, 'rgba(0,0,0,0.32)');
  mask.addColorStop(0.84, 'rgba(0,0,0,0.08)');
  mask.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = mask;
  g.fillRect(0, 0, size, size);
  g.globalCompositeOperation = 'source-over';

  return c.toDataURL('image/png');
}

function getRayDataUrls() {
  if (!rayDataUrlCache) {
    rayDataUrlCache = {
      ssr: buildSunburstDataUrl(8, 0.4, 'rgba(253, 224, 71, 0.44)', null),
      ur: buildSunburstDataUrl(10, 0.44, 'rgba(255, 42, 85, 0.68)', 'rgba(255, 117, 143, 0.42)'),
      mur: buildSunburstDataUrl(14, 0.48, 'rgba(254, 240, 138, 0.78)', 'rgba(245, 158, 11, 0.48)')
    };
  }
  return rayDataUrlCache;
}

function buildExtraCss() {
  const rays = getRayDataUrls();
  return `
@keyframes fxAuraPulse {
  0% { opacity: 0; }
  16% { opacity: 1; }
  55% { opacity: 0.52; }
  100% { opacity: 0; }
}

@keyframes fxRaySpinBurst {
  0% {
    opacity: 0;
    transform: scale(0.74) rotate(0deg);
  }
  12% {
    opacity: 1;
    transform: scale(1.02) rotate(16deg);
  }
  72% {
    opacity: 0.78;
    transform: scale(1.05) rotate(72deg);
  }
  100% {
    opacity: 0;
    transform: scale(1.08) rotate(102deg);
  }
}

.fx-aura {
  position: absolute;
  inset: 0;
  border-radius: 18px;
  pointer-events: none;
  opacity: 0;
  will-change: opacity;
  animation: fxAuraPulse 2s ease-out forwards;
}
.fx-aura-mur {
  box-shadow: 0 0 46px 12px rgba(254, 240, 138, 0.92), 0 0 90px 24px rgba(245, 158, 11, 0.48);
}
.fx-aura-ur {
  box-shadow: 0 0 38px 9px rgba(255, 77, 109, 0.88), 0 0 70px 18px rgba(225, 29, 72, 0.4);
}
.fx-aura-ssr {
  box-shadow: 0 0 26px 5px rgba(253, 224, 71, 0.72);
}

/* 데스크톱(601px 이상)에서만 선버스트 PNG 회전 적용 → 모바일 단순 원형 후광 보호 */
@media (min-width: 601px) {
  .tcg-card-wrap.reveal-ssr .card-reveal-rays,
  .tcg-card-wrap.reveal-ur .card-reveal-rays,
  .tcg-card-wrap.reveal-mur .card-reveal-rays {
    -webkit-mask-image: none;
    mask-image: none;
    mix-blend-mode: normal;
    background-repeat: no-repeat;
    background-position: center;
    background-size: contain;
    will-change: transform, opacity;
    animation: fxRaySpinBurst 2.8s cubic-bezier(0.16, 1, 0.3, 1) forwards;
  }
  .tcg-card-wrap.reveal-ssr .card-reveal-rays {
    background-image: url("${rays.ssr}");
  }
  .tcg-card-wrap.reveal-ur .card-reveal-rays {
    background-image: url("${rays.ur}");
  }
  .tcg-card-wrap.reveal-mur .card-reveal-rays {
    background-image: url("${rays.mur}");
  }
}

@media (prefers-reduced-motion: reduce) {
  .fx-aura { animation: none; opacity: 0.35; }
  .tcg-card-wrap .card-reveal-rays { animation: none !important; }
}
`;
}

class RevealEffectsManager {
  constructor() {
    this.canvas = null;
    this.ctx = null;
    this.overlayEl = null;
    this.solidParticles = [];
    this.additiveParticles = [];
    this.fx = [];
    this.rafId = null;
    this._cutinRaf = null;
    this._needsResize = false;
    this._applyResize = null;
    this.lastTime = 0;
    this.bannerTimer = null;
    this.isInitialized = false;
    this.isPrewarmed = false;
    this.options = { screenFlash: false };

    this.quality = 1;
    this.frameAvg = 1 / 60;
    this.frameCount = 0;
    this.lastDowngrade = 0;
    this.dpr = 1;
  }

  setOption(key, value) {
    this.options[key] = value;
  }

  setQuality(q) {
    this.quality = Math.max(0.35, Math.min(1, q));
  }

  get reduceMotion() {
    return Boolean(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  count(n) {
    return Math.max(4, Math.round(n * (this.reduceMotion ? 0.35 : 1) * this.quality));
  }

  /**
   * 모든 등급의 스프라이트와 선버스트 텍스처를 사전 생성하여 첫 뒤집기 끊김 방지
   */
  prewarmSprites() {
    if (this.isPrewarmed || typeof document === 'undefined') return;
    this.isPrewarmed = true;

    getRayDataUrls();

    const ssrColors = ['#fef08a', '#fde047', '#fbbf24', '#f59e0b', '#ffffff'];
    const urColors = ['#ff3b5c', '#fda4af', '#fde047', '#38bdf8', '#00e6b8', '#c084fc', '#ffffff'];
    const murColors = ['#ffffff', '#fef9c3', '#fde047', '#facc15', '#f59e0b', '#fbbf24'];

    [
      cssRgb([253, 224, 71]),
      cssRgb([255, 255, 255]),
      cssRgb([255, 70, 105]),
      cssRgb([255, 205, 215]),
      cssRgb([255, 236, 150]),
      cssRgb([255, 226, 120]),
      cssRgb([255, 190, 60])
    ].forEach((c) => {
      getSprite('glow', c);
    });
    [cssRgb([255, 70, 105]), cssRgb([255, 226, 120])].forEach((c) => getSprite('pillar', c));
    getSprite('screen', cssRgb([255, 244, 200]));

    ssrColors.forEach((c) => {
      getSprite('diamond', c);
      getSprite('spark', c);
    });
    getSprite('orb', '#fde047');

    urColors.forEach((c) => {
      getSprite('streak', c);
      getSprite('star', c);
      getSprite('spark', c);
    });

    murColors.forEach((c) => {
      getSprite('streak', c);
      getSprite('star', c);
      getSprite('spark', c);
      getSprite('orb', c);
    });

    PRISM_COLORS.forEach((c) => getSprite('streak', c));
  }

  ensureElements() {
    if (this.isInitialized) return;
    this.isInitialized = true;
    this.prewarmSprites();

    const style = document.createElement('style');
    style.id = 'revealEffectsExtraStyle';
    style.textContent = buildExtraCss();
    document.head.appendChild(style);

    const overlay = document.createElement('div');
    overlay.id = 'dopamineOverlayLayer';
    overlay.className = 'dopamine-overlay-layer';
    overlay.innerHTML = `
      <div class="ur-cutin-banner" id="urCutinBanner" data-grade="UR">
        <div class="ur-cutin-slash" id="urCutinSlash"></div>
        <div class="ur-cutin-content">
          <span class="ur-cutin-sub" id="urCutinSub">✦ LEGENDARY JICHANG MOMENT ✦</span>
          <strong class="ur-cutin-main" id="urCutinMain">ULTRA RARE</strong>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    this.overlayEl = overlay;
    this.cutinEl = overlay.querySelector('#urCutinBanner');
    this.cutinSubEl = overlay.querySelector('#urCutinSub');
    this.cutinMainEl = overlay.querySelector('#urCutinMain');

    const canvas = document.createElement('canvas');
    canvas.id = 'dopamineFxCanvas';
    canvas.className = 'dopamine-fx-canvas';
    canvas.style.pointerEvents = 'none';
    canvas.style.display = 'none'; // 평소에는 숨겨 검은 화면 잔류 차단
    document.body.appendChild(canvas);
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d', { alpha: true }); // desynchronized: true 제거

    this._needsResize = false;
    const applyResize = () => {
      this._needsResize = false;
      this.dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      this.canvas.width = Math.floor(window.innerWidth * this.dpr);
      this.canvas.height = Math.floor(window.innerHeight * this.dpr);
      this.canvas.style.width = `${window.innerWidth}px`;
      this.canvas.style.height = `${window.innerHeight}px`;
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    };
    this._applyResize = applyResize;

    applyResize();
    window.addEventListener('resize', () => {
      if (this.rafId) {
        this._needsResize = true;
        return;
      }
      applyResize();
    }, { passive: true });
  }

  playCardReveal(grade, cardWrapEl) {
    if (grade !== 'SSR' && grade !== 'UR' && grade !== 'MUR') return;
    this.ensureElements();

    this.quality = 1;

    const center = this.getElementCenter(cardWrapEl);

    if (cardWrapEl) {
      if (cardWrapEl._revealRaf) {
        cancelAnimationFrame(cardWrapEl._revealRaf);
        cardWrapEl._revealRaf = null;
      }
      if (cardWrapEl._onPopEnd) {
        cardWrapEl.removeEventListener('animationend', cardWrapEl._onPopEnd);
        cardWrapEl._onPopEnd = null;
      }

      cardWrapEl.classList.remove('reveal-ssr', 'reveal-ur', 'reveal-mur', 'is-popping');
      const revealClass =
        grade === 'MUR' ? 'reveal-mur' : grade === 'UR' ? 'reveal-ur' : 'reveal-ssr';

      cardWrapEl._revealRaf = requestAnimationFrame(() => {
        cardWrapEl._revealRaf = requestAnimationFrame(() => {
          cardWrapEl._revealRaf = null;
          cardWrapEl.classList.add(revealClass, 'is-popping');
          this.addAura(cardWrapEl, grade);

          const onPopEnd = (e) => {
            if (e.target !== cardWrapEl) return;
            cardWrapEl.classList.remove('is-popping');
            cardWrapEl.removeEventListener('animationend', onPopEnd);
            cardWrapEl._onPopEnd = null;
          };
          cardWrapEl._onPopEnd = onPopEnd;
          cardWrapEl.addEventListener('animationend', onPopEnd);
        });
      });
    }

    if (grade === 'SSR') {
      this.spawnSsr(center.x, center.y);
    } else if (grade === 'UR') {
      this.triggerCutinBanner('UR');
      this.spawnUr(center.x, center.y);
    } else {
      this.triggerCutinBanner('MUR');
      this.spawnMur(center.x, center.y);
    }

    this.startLoop();
  }

  addAura(wrap, grade) {
    wrap.querySelectorAll(':scope > .fx-aura').forEach((n) => n.remove());
    const aura = document.createElement('div');
    aura.className = `fx-aura fx-aura-${grade.toLowerCase()}`;
    aura.addEventListener('animationend', () => aura.remove(), { once: true });
    wrap.appendChild(aura);
  }

  getElementCenter(el) {
    if (!el) {
      return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
    }
    const rect = el.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      return { x: window.innerWidth * 0.5, y: window.innerHeight * 0.5 };
    }
    return {
      x: rect.left + rect.width * 0.5,
      y: rect.top + rect.height * 0.5
    };
  }

  triggerCutinBanner(grade) {
    clearTimeout(this.bannerTimer);
    cancelAnimationFrame(this._cutinRaf);

    const isMur = grade === 'MUR';
    const mainEl = document.querySelector('.app-main');

    if (mainEl && !this.reduceMotion) {
      mainEl.classList.remove('ur-shake-effect');
    }
    this.cutinEl.classList.remove('is-active', 'is-mur');
    this.cutinEl.dataset.grade = isMur ? 'MUR' : 'UR';

    if (isMur) {
      this.cutinEl.classList.add('is-mur');
      this.cutinSubEl.textContent = '✦ LEGENDARY JICHANG MOMENT ✦';
      this.cutinMainEl.textContent = 'MEGA ULTRA RARE';
    } else {
      this.cutinSubEl.textContent = '✦ LEGENDARY JICHANG MOMENT ✦';
      this.cutinMainEl.textContent = 'ULTRA RARE';
    }

    this._cutinRaf = requestAnimationFrame(() => {
      this._cutinRaf = requestAnimationFrame(() => {
        this._cutinRaf = null;
        if (mainEl && !this.reduceMotion) {
          mainEl.classList.add('ur-shake-effect');
        }
        this.cutinEl.classList.add('is-active');
      });
    });

    this.bannerTimer = setTimeout(() => {
      this.cutinEl.classList.remove('is-active', 'is-mur');
      delete this.cutinEl.dataset.grade;
    }, 1800);
  }

  /* ----------------------------------------------------------------------
   * 효과/입자 등록 (합성 모드별로 배열 분리하여 GPU 상태 전환 최소화)
   * -------------------------------------------------------------------- */
  addFx(fx) {
    fx.t = -(fx.delay || 0);
    if (fx.color) fx.css = cssRgb(fx.color);
    this.fx.push(fx);
  }

  addParticle(p) {
    const total = this.solidParticles.length + this.additiveParticles.length;
    if (total >= MAX_PARTICLES) return;
    p.life = -(p.delay || 0);
    p.alpha = 1;
    if (p.type === 'confetti' || p.type === 'diamond') {
      this.solidParticles.push(p);
    } else {
      this.additiveParticles.push(p);
    }
  }

  addConfetti(cx, cy, n, palette, delay, speedMin, speedMax) {
    for (let i = 0; i < n; i++) {
      const spreadX = (Math.random() - 0.5) * 320;
      const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.05;
      const speed = rand(speedMin, speedMax);
      this.addParticle({
        type: 'confetti',
        x: cx + spreadX * 0.35,
        y: cy - 30 + (Math.random() - 0.5) * 60,
        vx: Math.cos(angle) * speed + spreadX * 0.9,
        vy: Math.sin(angle) * speed - 95,
        gravity: 370,
        drag: 0.955,
        w: rand(8.5, 15),
        h: rand(5, 9),
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 14,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: rand(10, 20),
        color: pick(palette),
        maxLife: rand(1.35, 2.05),
        delay: delay + Math.random() * 0.12
      });
    }
  }

  addSparkles(cx, cy, n, palette, area, delayMax) {
    for (let i = 0; i < n; i++) {
      this.addParticle({
        type: 'sparkle',
        x: cx + rand(-area, area),
        y: cy + rand(-area * 1.15, area * 1.15),
        vx: rand(-48, 48),
        vy: rand(-58, 22),
        gravity: -8,
        drag: 0.98,
        size: rand(2.4, 5.6),
        twSpeed: rand(8, 18),
        phase: Math.random() * Math.PI * 2,
        color: pick(palette),
        maxLife: rand(1.1, 2.3),
        delay: Math.random() * delayMax
      });
    }
  }

  /** [SSR] 금빛 번짐 + 링 + 금박 다이아몬드 + 불티 + 반짝이 */
  spawnSsr(cx, cy) {
    const big = Math.min(Math.max(window.innerWidth, window.innerHeight), 1400);
    const gold = [253, 224, 71];
    const palette = ['#fef08a', '#fde047', '#fbbf24', '#f59e0b', '#ffffff'];

    this.addFx({ type: 'flare', x: cx, y: cy, r0: 20, r1: big * 0.28, dur: 0.75, color: gold, intensity: 0.75 });
    this.addFx({ type: 'flare', x: cx, y: cy, r0: 10, r1: 170, dur: 0.38, color: [255, 255, 255], intensity: 0.9 });
    this.addFx({ type: 'ring', x: cx, y: cy, r0: 20, r1: big * 0.28, width: 9, dur: 0.75, color: gold });

    const nDia = this.count(26);
    for (let i = 0; i < nDia; i++) {
      const angle = (Math.PI * 2 * i) / nDia + (Math.random() - 0.5) * 0.25;
      const speed = rand(190, 510);
      this.addParticle({
        type: 'diamond',
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 50,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        gravity: 340,
        drag: 0.96,
        size: rand(5, 10.5),
        rotation: Math.random() * Math.PI * 2,
        rotSpeed: (Math.random() - 0.5) * 9,
        flipPhase: Math.random() * Math.PI * 2,
        flipSpeed: rand(7, 15),
        color: pick(palette),
        maxLife: rand(0.85, 1.25)
      });
    }

    const nOrb = this.count(16);
    for (let i = 0; i < nOrb; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(70, 250);
      this.addParticle({
        type: 'orb',
        x: cx + (Math.random() - 0.5) * 90,
        y: cy + (Math.random() - 0.5) * 110,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        gravity: -45,
        drag: 0.97,
        size: rand(2.2, 5),
        color: '#fde047',
        maxLife: rand(0.9, 1.35)
      });
    }

    this.addSparkles(cx, cy, this.count(18), palette, 190, 0.45);
  }

  /** [UR] 강화판: 크림슨 3연속 링 + 교차 렌즈 플레어 + 빛기둥 + 32레이저 + 38별빛 + 컨페티 대폭발 */
  spawnUr(cx, cy) {
    const big = Math.min(Math.max(window.innerWidth, window.innerHeight), 1400);
    const red = [255, 70, 105];
    const pale = [255, 205, 215];
    const white = [255, 255, 255];
    const palette = ['#ff3b5c', '#fda4af', '#fde047', '#38bdf8', '#00e6b8', '#c084fc', '#ffffff'];

    this.addFx({ type: 'flare', x: cx, y: cy, r0: 28, r1: big * 0.42, dur: 0.95, color: red, intensity: 0.95 });
    this.addFx({ type: 'flare', x: cx, y: cy, r0: 12, r1: 260, dur: 0.46, color: white, intensity: 1 });
    this.addFx({ type: 'ring', x: cx, y: cy, r0: 20, r1: big * 0.36, width: 13, dur: 0.78, color: white });
    this.addFx({ type: 'ring', x: cx, y: cy, r0: 20, r1: big * 0.46, width: 11, dur: 0.88, color: red, delay: 0.1 });
    this.addFx({ type: 'ring', x: cx, y: cy, r0: 20, r1: big * 0.56, width: 8, dur: 1.0, color: pale, delay: 0.22 });
    if (!this.reduceMotion) {
      this.addFx({ type: 'pillar', x: cx, w: 220, dur: 1.05, color: red, minQ: 0.65 });
      this.addFx({ type: 'lens', x: cx, y: cy, wide: big * 0.48, dur: 0.85, color: pale, minQ: 0.65 });
      this.addFx({ type: 'lensV', x: cx, y: cy, tall: big * 0.38, dur: 0.82, color: red, minQ: 0.65 });
    }

    const nStreak = this.count(32);
    for (let i = 0; i < nStreak; i++) {
      const angle = (Math.PI * 2 * i) / nStreak + (Math.random() - 0.5) * 0.12;
      const speed = rand(490, 980);
      this.addParticle({
        type: 'streak',
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 110,
        drag: 0.93,
        length: rand(26, 56),
        width: rand(2.2, 4.4),
        color: palette[i % palette.length],
        maxLife: rand(0.55, 0.82)
      });
    }

    const nStar = this.count(38);
    for (let i = 0; i < nStar; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(180, 640);
      this.addParticle({
        type: 'star4',
        x: cx + (Math.random() - 0.5) * 40,
        y: cy + (Math.random() - 0.5) * 50,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 90,
        gravity: 230,
        drag: 0.955,
        size: rand(7, 16),
        rotation: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 9,
        color: pick(palette),
        maxLife: rand(0.95, 1.55)
      });
    }

    this.addConfetti(cx, cy, this.count(56), palette, 0.14, 240, 650);
    this.addSparkles(cx, cy, this.count(32), palette, 260, 0.85);
  }

  /** [MUR] 초월 강화판 (UR 상위 호환): 4연속 링 + 대형 빛기둥 + X자 크로스 플레어 + 2차 앵콜 폭발 + 프리즘 스트릭 + 골드 레인 */
  spawnMur(cx, cy) {
    const W = window.innerWidth;
    const big = Math.min(Math.max(W, window.innerHeight), 1400);
    const gold = [255, 226, 120];
    const white = [255, 255, 255];
    const amber = [255, 190, 60];
    const palette = ['#ffffff', '#fef9c3', '#fde047', '#facc15', '#f59e0b', '#fbbf24'];

    // 1차 & 2차(앵콜) 황금 코어 섬광
    this.addFx({ type: 'flare', x: cx, y: cy, r0: 36, r1: big * 0.58, dur: 1.25, color: [255, 236, 150], intensity: 1 });
    this.addFx({ type: 'flare', x: cx, y: cy, r0: 14, r1: 340, dur: 0.52, color: white, intensity: 1 });
    this.addFx({ type: 'flare', x: cx, y: cy, r0: 26, r1: 420, dur: 0.9, color: gold, intensity: 0.85, delay: 0.48, minQ: 0.5 });

    if (this.options.screenFlash) {
      this.addFx({ type: 'screen', dur: 0.52, color: [255, 244, 200], intensity: 0.65 });
    }
    if (!this.reduceMotion) {
      this.addFx({ type: 'pillar', x: cx, w: 320, dur: 1.45, color: gold, minQ: 0.65 });
      this.addFx({ type: 'lens', x: cx, y: cy, wide: big * 0.58, dur: 1.15, color: [255, 240, 180], minQ: 0.65 });
      this.addFx({ type: 'lensV', x: cx, y: cy, tall: big * 0.5, dur: 1.1, color: white, minQ: 0.65 });
    }

    // 4연속 충격파 링 (시간차 확산)
    const ringColors = [white, gold, amber, gold];
    [0, 0.12, 0.28, 0.48].forEach((d, i) => {
      this.addFx({
        type: 'ring', x: cx, y: cy, r0: 22, r1: big * (0.36 + i * 0.1),
        width: 16 - i * 2.2, dur: 0.9 + i * 0.12, color: ringColors[i], delay: d
      });
    });

    // 순금 초고속 레이저 (50발)
    const nStreak = this.count(50);
    for (let i = 0; i < nStreak; i++) {
      const angle = (Math.PI * 2 * i) / nStreak + (Math.random() - 0.5) * 0.08;
      const speed = rand(560, 1280);
      this.addParticle({
        type: 'streak',
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 90,
        drag: 0.93,
        length: rand(34, 72),
        width: rand(2.6, 5.2),
        color: palette[i % palette.length],
        maxLife: rand(0.6, 0.95)
      });
    }

    // 프리즘 무지개 레이저 (18발)
    const nPrism = this.count(18);
    for (let i = 0; i < nPrism; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(460, 1020);
      this.addParticle({
        type: 'streak',
        x: cx,
        y: cy,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        gravity: 75,
        drag: 0.93,
        length: rand(28, 58),
        width: rand(2.2, 4.2),
        color: prismColor(),
        maxLife: rand(0.62, 0.98),
        delay: 0.04
      });
    }

    // 초대형 순금 4각 별빛 (50발)
    const nStar = this.count(50);
    for (let i = 0; i < nStar; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = rand(180, 700);
      this.addParticle({
        type: 'star4',
        x: cx + (Math.random() - 0.5) * 44,
        y: cy + (Math.random() - 0.5) * 54,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 95,
        gravity: 210,
        drag: 0.955,
        size: rand(8, 19),
        rotation: Math.random() * Math.PI,
        rotSpeed: (Math.random() - 0.5) * 9,
        color: pick(palette),
        maxLife: rand(1.05, 1.75)
      });
    }

    // 1차 & 2차(앵콜) 24K 금박 컨페티 폭죽
    this.addConfetti(cx, cy, this.count(60), palette, 0.12, 240, 680);
    this.addConfetti(cx, cy, this.count(42), palette, 0.48, 220, 620);
    this.addSparkles(cx, cy, this.count(52), palette, 320, 0.95);

    // 하늘에서 쏟아지는 황금비 (Gold Rain)
    const nRain = this.count(68);
    for (let i = 0; i < nRain; i++) {
      this.addParticle({
        type: 'rain',
        x: rand(0, W),
        y: rand(-100, -10),
        vx: rand(-36, 36),
        vy: rand(360, 780),
        gravity: 160,
        drag: 1,
        length: rand(18, 42),
        width: rand(1.6, 3),
        color: pick(palette),
        maxLife: rand(1.6, 2.25),
        delay: rand(0.5, 1.65)
      });
    }

    // 상승하는 금빛 불티 (Embers)
    const nEmber = this.count(32);
    for (let i = 0; i < nEmber; i++) {
      this.addParticle({
        type: 'orb',
        x: cx + rand(-160, 160),
        y: cy + rand(-60, 180),
        vx: rand(-48, 48),
        vy: rand(-170, -45),
        gravity: -65,
        drag: 0.98,
        size: rand(2.2, 5),
        color: pick(palette),
        maxLife: rand(1.25, 2.15),
        delay: rand(0, 0.45)
      });
    }
  }

  startLoop() {
    if (this.rafId) return;
    if (this._needsResize && this._applyResize) this._applyResize();
    this.canvas.style.display = 'block';
    this.lastTime = performance.now();
    this.frameAvg = 1 / 60;
    this.frameCount = 0;

    const tick = (now) => {
      try {
        const rawDt = (now - this.lastTime) / 1000;
        const dt = Math.min(0.05, rawDt);
        this.lastTime = now;

        this.frameAvg = this.frameAvg * 0.85 + Math.min(rawDt, 0.1) * 0.15;
        this.frameCount++;
        this.adaptQuality(now);

        this.updateAndDraw(dt);

        if (
          this.solidParticles.length > 0 ||
          this.additiveParticles.length > 0 ||
          this.fx.length > 0
        ) {
          this.rafId = requestAnimationFrame(tick);
        } else {
          this.rafId = null;
          this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
          this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
          this.canvas.style.display = 'none';
          if (this._needsResize && this._applyResize) this._applyResize();
        }
      } catch (err) {
        console.error('[revealEffects] 연출 루프 오류:', err);
        this.clear();
      }
    };

    this.rafId = requestAnimationFrame(tick);
  }

  /** 프레임이 약 31fps(32ms) 미만으로 내려가면 입자를 감축하여 안정성 확보 */
  adaptQuality(now) {
    if (this.frameCount < 5) return;
    if (this.frameAvg > 0.032 && this.quality > 0.4 && now - this.lastDowngrade > 300) {
      this.quality = Math.max(0.4, this.quality - 0.25);
      this.lastDowngrade = now;
      this.solidParticles = this.solidParticles.filter((_, i) => i % 2 === 0);
      this.additiveParticles = this.additiveParticles.filter((_, i) => i % 2 === 0);
    }
  }

  drawFx(ctx, f, p, W, H) {
    ctx.globalAlpha = 1;

    if (f.type === 'flare') {
      const r = lerp(f.r0, f.r1, easeOut(p));
      ctx.globalAlpha = Math.min(1, f.intensity * Math.pow(1 - p, 1.55));
      ctx.drawImage(getSprite('glow', f.css), f.x - r, f.y - r, r * 2, r * 2);
    } else if (f.type === 'ring') {
      const r = lerp(f.r0, f.r1, easeOut(p));
      const a = Math.pow(1 - p, 1.35);
      ctx.lineCap = 'round';
      ctx.strokeStyle = rgba(f.color, a * 0.38);
      ctx.lineWidth = lerp(f.width * 2.5, 2, p);
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = rgba(f.color, a * 0.96);
      ctx.lineWidth = lerp(f.width, 1, p);
      ctx.beginPath();
      ctx.arc(f.x, f.y, r, 0, Math.PI * 2);
      ctx.stroke();
    } else if (f.type === 'pillar') {
      const fadeIn = p < 0.08 ? p / 0.08 : 1;
      const w = f.w * (1 + p * 0.65);
      ctx.globalAlpha = Math.pow(1 - p, 1.15) * fadeIn;
      ctx.drawImage(getSprite('pillar', f.css), f.x - w * 0.5, 0, w, H);
    } else if (f.type === 'lens') {
      ctx.globalAlpha = Math.pow(1 - p, 1.25);
      ctx.drawImage(
        getSprite('glow', f.css),
        f.x - f.wide,
        f.y - f.wide * 0.055,
        f.wide * 2,
        f.wide * 0.11
      );
    } else if (f.type === 'lensV') {
      ctx.globalAlpha = Math.pow(1 - p, 1.3);
      ctx.drawImage(
        getSprite('glow', f.css),
        f.x - f.tall * 0.05,
        f.y - f.tall,
        f.tall * 0.1,
        f.tall * 2
      );
    } else if (f.type === 'screen') {
      ctx.globalAlpha = f.intensity * Math.pow(1 - p, 1.5);
      ctx.drawImage(getSprite('screen', f.css), 0, 0, W, H);
    }

    ctx.globalAlpha = 1;
  }

  updateParticleList(ctx, list, dt) {
    const dpr = this.dpr;
    for (let i = list.length - 1; i >= 0; i--) {
      const p = list[i];

      if (p.life < 0) {
        p.life += dt;
        continue;
      }

      p.life += dt;
      if (p.life >= p.maxLife) {
        const last = list.pop();
        if (i < list.length) list[i] = last;
        continue;
      }

      const progress = p.life / p.maxLife;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy = p.vy * damp + p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.alpha = progress < 0.7 ? 1 : 1 - (progress - 0.7) / 0.3;

      ctx.globalAlpha = Math.max(0, p.alpha);

      if (p.type === 'diamond') {
        p.rotation += p.rotSpeed * dt;
        p.flipPhase += p.flipSpeed * dt;
        const scaleX = Math.max(0.18, Math.abs(Math.cos(p.flipPhase)));
        const d = p.size * SPRITE_K;
        const cos = Math.cos(p.rotation);
        const sin = Math.sin(p.rotation);
        ctx.setTransform(
          cos * scaleX * dpr,
          sin * scaleX * dpr,
          -sin * dpr,
          cos * dpr,
          p.x * dpr,
          p.y * dpr
        );
        ctx.drawImage(getSprite('diamond', p.color), -d * 0.5, -d * 0.5, d, d);
      } else if (p.type === 'confetti') {
        p.rotation += p.rotSpeed * dt;
        p.flipPhase += p.flipSpeed * dt;
        const scaleY = Math.cos(p.flipPhase);
        const cos = Math.cos(p.rotation);
        const sin = Math.sin(p.rotation);
        ctx.setTransform(
          cos * dpr,
          sin * dpr,
          -sin * scaleY * dpr,
          cos * scaleY * dpr,
          p.x * dpr,
          p.y * dpr
        );
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w * 0.5, -p.h * 0.5, p.w, p.h);
      } else if (p.type === 'orb') {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const d = p.size * 6.4;
        ctx.drawImage(getSprite('orb', p.color), p.x - d * 0.5, p.y - d * 0.5, d, d);
      } else if (p.type === 'streak') {
        const angle = Math.atan2(p.vy, p.vx);
        const cos = Math.cos(angle);
        const sin = Math.sin(angle);
        ctx.setTransform(cos * dpr, sin * dpr, -sin * dpr, cos * dpr, p.x * dpr, p.y * dpr);
        ctx.drawImage(getSprite('streak', p.color), -p.length, -p.width, p.length, p.width * 2);
      } else if (p.type === 'star4') {
        p.rotation += p.rotSpeed * dt;
        const d = p.size * SPRITE_K;
        const cos = Math.cos(p.rotation);
        const sin = Math.sin(p.rotation);
        ctx.setTransform(cos * dpr, sin * dpr, -sin * dpr, cos * dpr, p.x * dpr, p.y * dpr);
        ctx.drawImage(getSprite('star', p.color), -d * 0.5, -d * 0.5, d, d);
      } else if (p.type === 'sparkle') {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        const tw = Math.abs(Math.sin(p.life * p.twSpeed + p.phase));
        ctx.globalAlpha = Math.max(0, p.alpha) * tw;
        const d = p.size * (0.6 + tw) * 5;
        ctx.drawImage(getSprite('spark', p.color), p.x - d * 0.5, p.y - d * 0.5, d, d);
      } else if (p.type === 'rain') {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.strokeStyle = p.color;
        ctx.lineWidth = p.width;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
        ctx.lineTo(p.x - p.vx * 0.04, p.y - p.vy * 0.04 - p.length * 0.3);
        ctx.stroke();
      }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  updateAndDraw(dt) {
    const ctx = this.ctx;
    const W = window.innerWidth;
    const H = window.innerHeight;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.clearRect(0, 0, W, H);

    // 1패스: 일반 합성 입자 (confetti, diamond)
    if (this.solidParticles.length > 0) {
      ctx.globalCompositeOperation = 'source-over';
      this.updateParticleList(ctx, this.solidParticles, dt);
    }

    // 2패스: 가산 합성 빛 효과 & 발광 입자 (상태 전환 1회만 수행)
    if (this.fx.length > 0 || this.additiveParticles.length > 0) {
      ctx.globalCompositeOperation = 'lighter';
      for (let i = this.fx.length - 1; i >= 0; i--) {
        const f = this.fx[i];
        f.t += dt;
        if (f.t < 0) continue;
        if (f.t >= f.dur) {
          this.fx.splice(i, 1);
          continue;
        }
        if (f.minQ && this.quality < f.minQ) continue;
        this.drawFx(ctx, f, f.t / f.dur, W, H);
      }

      if (this.additiveParticles.length > 0) {
        this.updateParticleList(ctx, this.additiveParticles, dt);
      }
    }

    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
  }

  clear() {
    clearTimeout(this.bannerTimer);
    cancelAnimationFrame(this._cutinRaf);
    this._cutinRaf = null;
    this.solidParticles = [];
    this.additiveParticles = [];
    this.fx = [];
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    if (this.ctx) {
      this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      this.ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
    }
    if (this.canvas) {
      this.canvas.style.display = 'none';
    }
    if (this.cutinEl) {
      this.cutinEl.classList.remove('is-active', 'is-mur');
      delete this.cutinEl.dataset.grade;
    }
    document.querySelectorAll('.fx-aura').forEach((n) => n.remove());
    const mainEl = document.querySelector('.app-main');
    if (mainEl) {
      mainEl.classList.remove('ur-shake-effect', 'shake-effect');
    }
    document.body.classList.remove('shake-effect', 'ur-shake-effect');
  }
}

export const revealEffects = new RevealEffectsManager();

// 브라우저 유휴 시간에 스프라이트 사전 베이킹
if (typeof window !== 'undefined') {
  const schedulePrewarm = () => revealEffects.prewarmSprites();
  if ('requestIdleCallback' in window) {
    window.requestIdleCallback(schedulePrewarm, { timeout: 1000 });
  } else {
    setTimeout(schedulePrewarm, 250);
  }
}
