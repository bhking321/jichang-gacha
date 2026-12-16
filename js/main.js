/**
 * [main.js]
 * 애플리케이션 메인 진입점
 */
import { store } from './state/store.js';
import { soundEngine } from './audio/soundEngine.js';
import { bgmPlayer } from './audio/bgmPlayer.js';
import { drawWeightedCard } from './utils/helpers.js';
import { PackController } from './components/packController.js';
import { renderRevealCards } from './components/cardRenderer.js';
import { CollectionView } from './components/collectionView.js';
import { GRADE_WEIGHTS } from './data/cardsData.js';
import { revealEffects } from './effects/revealEffects.js';


  // 팩 뒷면 등급 안내 확률을 GRADE_WEIGHTS와 자동 동기화
  document.querySelectorAll('.back-odds-box li').forEach((li) => {
    const grade = li.querySelector('span')?.textContent.trim();
    if (!grade || !(grade in GRADE_WEIGHTS) || !li.lastChild) return;
    li.lastChild.textContent = li.lastChild.textContent.replace(
      /\([^)]*\)/,
      `(${GRADE_WEIGHTS[grade]}%)`
    );
  });

document.addEventListener('DOMContentLoaded', () => {
  const packStage = document.getElementById('packStage');
  const revealStage = document.getElementById('revealStage');
  const themeCheckbox = document.getElementById('themeToggleCheckbox');

  // 1. 밝은모드 / 어두운모드 테마 적용 (팝업 없이 즉시 전환)
  const applyTheme = (theme) => {
    document.documentElement.setAttribute('data-theme', theme);
    themeCheckbox.checked = theme === 'light';
  };

  applyTheme(store.state.theme);

  themeCheckbox.addEventListener('change', (e) => {
    const nextTheme = e.target.checked ? 'light' : 'dark';
    store.setTheme(nextTheme);
    applyTheme(nextTheme);
  });

  // 2. 상단 헤더 통계(개봉 팩 수, 도감 수집률) 갱신
  const updateHeaderStats = () => {
    const allCards = store.getAllCards();
    const ownedCount = allCards.filter((c) => (store.state.ownedCounts[c.id] || 0) > 0).length;
    const rate = allCards.length ? Math.round((ownedCount / allCards.length) * 100) : 0;

    document.getElementById('statPacksOpened').textContent = store.state.packsOpened;
    document.getElementById('statCollectionRate').textContent = `${rate}%`;
  };

  // 3. 도감 뷰 초기화
  const collectionView = new CollectionView();

  // 4. 카드팩 개봉 완료 시 결과 화면 전환 및 도감 기록
  const handlePackOpened = (count) => {
    const pool = store.getAllCards();
    const drawn = Array.from({ length: count }, () => drawWeightedCard(pool));
    const pullResults = store.recordPull(drawn);

    packStage.classList.add('hidden');
    revealStage.classList.remove('hidden');

    renderRevealCards(pullResults);
    updateHeaderStats();
    collectionView.render();
  };

  // 5. 3D 부스터 팩 컨트롤러 생성
  const packController = new PackController({
    onOpenPack: (count) => handlePackOpened(count)
  });

  document.getElementById('btnPullOne').addEventListener('click', () => {
    packController.triggerOpen(1);
  });

  document.getElementById('btnPullFive').addEventListener('click', () => {
    packController.triggerOpen(5);
  });

  document.getElementById('btnBackToPack').addEventListener('click', () => {
    revealEffects.clear();
    revealStage.classList.add('hidden');
    packStage.classList.remove('hidden');
  });

  // 6. 효과음(SFX) 음소거 토글 (유튜브 BGM과 독립 동작)
  const sfxSlider = document.getElementById('sfxVolumeSlider');
  if (sfxSlider) {
    const paint = () => sfxSlider.style.setProperty('--vol-percent', `${sfxSlider.value}%`);
    sfxSlider.value = Math.round(soundEngine.sfxVolume * 100);
    paint();
    sfxSlider.addEventListener('input', (e) => {
      soundEngine.setVolume(Number(e.target.value));
      paint();
    });
    // 슬라이더를 놓을 때 현재 음량을 들어볼 수 있는 확인음
    sfxSlider.addEventListener('change', () => soundEngine.playCardFlip());
  }

  // 7. 상단 헤더 유튜브 BGM 플레이어 초기화
  bgmPlayer.init();

  // 8. 상단 메인 탭 전환
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));

      btn.classList.add('active');
      const targetId = `tab-${btn.dataset.tab}`;
      document.getElementById(targetId).classList.add('active');

      if (btn.dataset.tab === 'collection') {
        collectionView.render();
      }
    });
  });

  updateHeaderStats();
  collectionView.render();
});