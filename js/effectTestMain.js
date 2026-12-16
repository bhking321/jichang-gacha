/**
 * [effectTestMain.js]
 * 카드 이펙트 테스트 페이지(effect-test.html) 전용 컨트롤러
 * - 본 사이트와 동일한 createCardElement / triggerCardCelebration 경로를 사용
 */
import { getChronologicalCards } from './data/cardsData.js';
import { createCardElement, triggerCardCelebration } from './components/cardRenderer.js';
import { revealEffects } from './effects/revealEffects.js';
import { soundEngine } from './audio/soundEngine.js';
import { showToast } from './utils/helpers.js';

document.addEventListener('DOMContentLoaded', () => {
  const allCards = getChronologicalCards();

  const gridEl = document.getElementById('testCardsGrid');
  const btnFlipAll = document.getElementById('btnFlipAllTest');
  const btnReset = document.getElementById('btnResetFaceDown');
  const btnReplay = document.getElementById('btnReplayFx');
  const btnSoundOnly = document.getElementById('btnSoundOnly');
  const btnFlash = document.getElementById('btnToggleFlash');
  const btnClearFx = document.getElementById('btnClearFx');
  const themeCheckbox = document.getElementById('themeToggleCheckbox');
  const btnMute = document.getElementById('btnMuteToggle');

  const FIVE_PACK = ['N', 'SSR', 'MUR', 'UR', 'R'];

  let mode = 'single';
  let currentGrade = 'MUR';
  let flashOn = false;

  const findCard = (grade) => allCards.find((c) => c.grade === grade) || allCards[0];

  const flipCard = (wrap, cardEl, grade) => {
    if (!cardEl.classList.contains('face-down')) return;
    cardEl.classList.remove('face-down');
    triggerCardCelebration(grade, wrap);
  };

  function renderStage(faceDown = true, autoPlay = false) {
    revealEffects.clear();
    gridEl.innerHTML = '';

    const grades = mode === 'five' ? FIVE_PACK : [currentGrade];
    gridEl.classList.toggle('is-single', mode === 'single');
    btnFlipAll.classList.toggle('hidden', mode !== 'five');

    grades.forEach((grade, idx) => {
      const card = findCard(grade);
      const { wrap, cardEl } = createCardElement(card, {
        isNew: false,
        faceDown,
        interactive: true
      });

      wrap.addEventListener('click', () => flipCard(wrap, cardEl, grade));
      gridEl.appendChild(wrap);

      if (!faceDown && autoPlay) {
        setTimeout(() => triggerCardCelebration(grade, wrap), idx * 140);
      }
    });
  }

  // 등급 / 모드 선택
  document.querySelectorAll('.grade-select-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.grade-select-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      mode = btn.dataset.mode;
      currentGrade = btn.dataset.grade;
      renderStage(true, false);
    });
  });

  // 모두 뒤집기 (5연팩 테스트)
  btnFlipAll.addEventListener('click', () => {
    let delay = 0;
    [...gridEl.querySelectorAll('.tcg-card-wrap')].forEach((wrap) => {
      const cardEl = wrap.querySelector('.tcg-card');
      if (!cardEl || !cardEl.classList.contains('face-down')) return;
      const grade = cardEl.dataset.grade;
      setTimeout(() => flipCard(wrap, cardEl, grade), delay);
      delay += 160;
    });
  });

  btnReset.addEventListener('click', () => renderStage(true, false));

  // 앞면 상태에서 연출 + 사운드 즉시 재생
  btnReplay.addEventListener('click', () => renderStage(false, true));

  // 사운드만 듣기
  btnSoundOnly.addEventListener('click', () => {
    const grade = mode === 'five' ? 'MUR' : currentGrade;
    soundEngine.playGradeFanfare(grade);
    showToast(`${grade} 사운드 재생`);
  });

  // MUR 전체 화면 번쩍임 ON/OFF (기본 OFF)
  btnFlash.addEventListener('click', () => {
    flashOn = !flashOn;
    revealEffects.setOption('screenFlash', flashOn);
    btnFlash.textContent = flashOn ? '⚡ 화면 번쩍임: ON' : '⚡ 화면 번쩍임: OFF';
    showToast(flashOn ? 'MUR 전체 화면 번쩍임 켜짐' : 'MUR 전체 화면 번쩍임 꺼짐');
  });

  btnClearFx.addEventListener('click', () => {
    revealEffects.clear();
    gridEl.querySelectorAll('.tcg-card-wrap').forEach((wrap) => {
      wrap.classList.remove('reveal-ssr', 'reveal-ur', 'reveal-mur', 'is-popping');
    });
  });

  // 테마 / 음소거
  themeCheckbox.addEventListener('change', (e) => {
    const nextTheme = e.target.checked ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', nextTheme);
  });

  btnMute.addEventListener('click', () => {
    const muted = soundEngine.toggleMute();
    btnMute.textContent = muted ? '🔇 OFF' : '🎵 ON';
  });

  // 초기 렌더링 (MUR 뒷면 상태부터)
  renderStage(true, false);
});