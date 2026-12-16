/**
 * [packController.js]
 * 3D 부스터 팩 회전, 동적 포일 반사(앞·뒷면 통일), 앞/뒷면 플립,
 * 및 버튼 없는 투명 절취선 드래그(PC 마우스 & 모바일 터치) 껍질 벗김·분리 비행 제어
 */
import { soundEngine } from '../audio/soundEngine.js';

const LABEL_SHOW_BACK = '🔄 뒷면 보기';
const LABEL_SHOW_FRONT = '🔄 앞면 보기';

export class PackController {
  constructor({ onOpenPack }) {
    this.onOpenPack = onOpenPack;
    this.packEl = document.getElementById('boosterPack3d');
    this.flapEl = document.getElementById('packTopFlap');
    this.handleEl = document.getElementById('tearHandle');
    this.slitEl = document.getElementById('packInnerSlit');
    this.tearLineEl = document.getElementById('tearLine');
    this.leakEl = document.getElementById('tearLightLeak');
    this.btnFlip = document.getElementById('btnFlipPack');

    this.isFlipped = false;
    this.isDragging = false;
    this.isOpening = false;
    this.startX = 0;
    this.lastX = 0;
    this.progress = 0;
    this.ripAnimFrame = null;

    this.setFlipped(false);
    this.bindEvents();
  }

  /** 앞/뒷면 상태, 팩 클래스, 버튼 글자 동기화 */
  setFlipped(flipped) {
    this.isFlipped = flipped;
    this.packEl.style.transform = '';
    this.packEl.classList.toggle('is-flipped', flipped);
    if (this.btnFlip) {
      this.btnFlip.textContent = flipped ? LABEL_SHOW_FRONT : LABEL_SHOW_BACK;
    }
  }

  /** 절취선 시작 지점 드래그 시작 공통 처리 */
  beginTearDrag(clientX, pointerId, captureEl) {
    if (this.isOpening || this.isDragging) return;
    if (this.isFlipped) this.setFlipped(false);
    this.isDragging = true;
    this.startX = clientX;
    this.lastX = clientX;
    this.packEl.classList.add('is-tearing');
    if (captureEl && pointerId !== undefined) {
      try {
        captureEl.setPointerCapture(pointerId);
      } catch (_) {}
    }
  }

  bindEvents() {
    // 1. 팩 앞면 / 뒷면 180도 전환
    if (this.btnFlip) {
      this.btnFlip.addEventListener('click', () => {
        if (this.isOpening) return;
        this.setFlipped(!this.isFlipped);
      });
    }

    // 2. 마우스 이동에 따른 3D 입체 틸트 및 포일 반사광 (앞·뒷면 완전 통일)
    this.packEl.addEventListener('mousemove', (e) => {
      if (this.isDragging || this.isOpening) return;
      const rect = this.packEl.getBoundingClientRect();
      const nx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
      const ny = Math.max(0, Math.min(1, (e.clientY - rect.top) / rect.height));
      const x = nx - 0.5;
      const y = ny - 0.5;

      if (this.isFlipped) {
        this.packEl.style.transform = `rotateY(${180 + x * 26}deg) rotateX(${y * 18}deg) rotateZ(0deg)`;
      } else {
        this.packEl.style.transform = `rotateY(${x * 26}deg) rotateX(${-y * 18}deg) rotateZ(-2.5deg)`;
      }

      const fx = this.isFlipped ? (1 - nx) : nx;
      this.packEl.style.setProperty('--px', `${(fx * 100).toFixed(1)}%`);
      this.packEl.style.setProperty('--py', `${(ny * 100).toFixed(1)}%`);
    });

    this.packEl.addEventListener('mouseleave', () => {
      if (!this.isOpening && !this.isDragging) {
        this.packEl.style.transform = '';
        this.packEl.style.setProperty('--px', '50%');
        this.packEl.style.setProperty('--py', '42%');
      }
    });

    // 3-A. 투명 절취선 핸들 영역 드래그 시작
    if (this.handleEl) {
      this.handleEl.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        this.beginTearDrag(e.clientX, e.pointerId, this.handleEl);
      });
    }

    // 3-B. 버튼 없이도 절취선 왼쪽 시작 부근(상단 경계 좌측 55%)을 잡으면 바로 드래그 시작
    this.packEl.addEventListener('pointerdown', (e) => {
      if (this.isOpening || this.isFlipped) return;
      const rect = this.packEl.getBoundingClientRect();
      const nx = (e.clientX - rect.left) / rect.width;
      const offsetY = e.clientY - rect.top;
      const bandH = parseFloat(getComputedStyle(this.packEl).getPropertyValue('--band-h')) || 46;

      if (nx <= 0.55 && Math.abs(offsetY - bandH) <= 34) {
        e.stopPropagation();
        this.beginTearDrag(e.clientX, e.pointerId, this.packEl);
      }
    });

    // 4. 드래그 진행 중: 왼쪽부터 말려 올라가는 3D 필름 박리 + 포일 입구 개방 + 마찰음
    window.addEventListener('pointermove', (e) => {
      if (!this.isDragging || this.isOpening) return;
      const packWidth = this.packEl.getBoundingClientRect().width || 274;
      const maxDrag = packWidth * 0.78;
      const deltaX = Math.max(0, e.clientX - this.startX);
      const speed = Math.abs(e.clientX - this.lastX) / 18;
      this.lastX = e.clientX;

      this.progress = Math.min(1, deltaX / maxDrag);
      this.updateTearVisual(this.progress);

      if (speed > 0.05) {
        soundEngine.playFoilCrinkle(speed);
      }

      if (this.progress >= 0.85) {
        this.isDragging = false;
        this.packEl.classList.remove('is-tearing');
        this.triggerOpen(1);
      }
    });

    // 5. 드래그 도중 놓거나 터치 취소 시 탄성 복원
    const endDrag = () => {
      if (!this.isDragging) return;
      this.isDragging = false;
      this.packEl.classList.remove('is-tearing');
      if (this.progress < 0.85 && !this.isOpening) {
        this.resetTearVisual();
      }
    };

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
  }

  /**
   * 진행률(p: 0~1)에 맞춘 실사형 절취선 3D 껍질 벗김 및 빛샘 갱신
   */
  updateTearVisual(p) {
    this.packEl.style.setProperty('--tear-p', p.toFixed(3));

    const rotZ = p * 34;
    const rotX = p * 42;
    const rotY = -p * 16;
    const tx = p * 22;
    const ty = -p * 18;

    this.flapEl.style.transform =
      `translateZ(14px) translate(${tx}px, ${ty}px) rotateZ(${rotZ}deg) rotateX(${rotX}deg) rotateY(${rotY}deg)`;

    if (!this.isOpening && !this.isFlipped) {
      this.packEl.style.transform = `rotateY(${p * 7}deg) rotateX(${p * 4}deg) rotateZ(${-2.5 - p * 2.2}deg)`;
    }

    if (this.slitEl) {
      this.slitEl.style.width = `${Math.round(p * 97)}%`;
      this.slitEl.style.opacity = p > 0.02 ? Math.min(1, p * 1.4) : 0;
    }
    if (this.tearLineEl) {
      this.tearLineEl.style.left = `${Math.round(p * 96)}%`;
    }
    if (this.leakEl) {
      this.leakEl.style.width = `${Math.round(p * 96)}%`;
      this.leakEl.style.opacity = p > 0.04 ? Math.min(1, p * 1.25) : 0;
    }
  }

  /**
   * 절취 시각 상태 원위치 초기화
   */
  resetTearVisual() {
    if (this.ripAnimFrame) {
      cancelAnimationFrame(this.ripAnimFrame);
      this.ripAnimFrame = null;
    }
    this.progress = 0;
    this.packEl.classList.remove('is-tearing');
    this.packEl.style.setProperty('--tear-p', '0');
    this.packEl.style.transform = '';

    this.flapEl.classList.remove('is-torn-off');
    this.flapEl.style.transform = 'translateZ(8.05px)';

    if (this.slitEl) {
      this.slitEl.style.width = '0%';
      this.slitEl.style.opacity = '0';
    }
    if (this.tearLineEl) {
      this.tearLineEl.style.left = '4px';
    }
    if (this.leakEl) {
      this.leakEl.style.width = '0%';
      this.leakEl.style.opacity = '0';
    }
  }

  /**
   * 상단 띠가 완전히 분리되어 날아간 뒤 카드팩이 터지며 결과 화면으로 전환
   */
  completeRipAndBurst(count) {
    soundEngine.playPackRip();
    this.flapEl.classList.add('is-torn-off');
    this.packEl.classList.add('pack-bursting');

    setTimeout(() => {
      this.packEl.classList.remove('pack-bursting');
      this.resetTearVisual();
      this.isOpening = false;
      this.onOpenPack(count);
    }, 460);
  }

  /**
   * 카드팩 개봉 시퀀스
   */
  triggerOpen(count = 1) {
    if (this.isOpening) return;
    this.isOpening = true;
    if (this.isFlipped) this.setFlipped(false);

    const startP = this.progress;
    if (startP >= 0.85) {
      this.updateTearVisual(1);
      this.completeRipAndBurst(count);
      return;
    }

    this.packEl.classList.add('is-tearing');
    const ripDuration = 210;
    const startTime = performance.now();

    const stepRip = (now) => {
      const t = Math.min(1, (now - startTime) / ripDuration);
      const eased = 1 - Math.pow(1 - t, 2);
      const currentP = startP + (1 - startP) * eased;

      this.progress = currentP;
      this.updateTearVisual(currentP);
      soundEngine.playFoilCrinkle(0.75);

      if (t < 1) {
        this.ripAnimFrame = requestAnimationFrame(stepRip);
      } else {
        this.ripAnimFrame = null;
        this.packEl.classList.remove('is-tearing');
        this.completeRipAndBurst(count);
      }
    };

    this.ripAnimFrame = requestAnimationFrame(stepRip);
  }
}