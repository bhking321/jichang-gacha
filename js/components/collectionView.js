/**
 * [collectionView.js]
 * 지창 도감 페이지 렌더링, 등급별 출현 확률 배너, 등급/보유 여부 필터,
 * 및 카드 단독 중앙 포커스 모달 관리
 */
import { store } from '../state/store.js';
import { GRADE_WEIGHTS, GRADE_LABELS } from '../data/cardsData.js';
import { escapeHtml } from '../utils/helpers.js';
import { createCardElement } from './cardRenderer.js';

export class CollectionView {
  constructor({ onDataChanged } = {}) {
    this.onDataChanged = onDataChanged;
    this.selectedGrade = 'ALL';
    this.ownedFilter = 'ALL';

    this.oddsBannerEl = document.getElementById('collectionOddsBanner');
    this.summaryBarEl = document.getElementById('collectionSummaryBar');
    this.gridEl = document.getElementById('collectionGrid');
    this.gradeFilterGroupEl = document.getElementById('gradeFilterGroup');
    this.ownedFilterSelectEl = document.getElementById('ownedFilterSelect');

    this.modalEl = document.getElementById('cardDetailModal');
    this.modalCardSlotEl = document.getElementById('modalCardContainer');
    this.btnCloseModal = document.getElementById('btnCloseModal');

    this.bindEvents();
  }

  bindEvents() {
    if (this.gradeFilterGroupEl) {
      this.gradeFilterGroupEl.addEventListener('click', (e) => {
        const chip = e.target.closest('.filter-chip');
        if (!chip) return;

        this.gradeFilterGroupEl
          .querySelectorAll('.filter-chip')
          .forEach((el) => el.classList.remove('active'));
        chip.classList.add('active');

        this.selectedGrade = chip.dataset.grade || 'ALL';
        this.render();
      });
    }

    if (this.ownedFilterSelectEl) {
      this.ownedFilterSelectEl.addEventListener('change', (e) => {
        this.ownedFilter = e.target.value;
        this.render();
      });
    }

    if (this.btnCloseModal) {
      this.btnCloseModal.addEventListener('click', () => this.closeModal());
    }

    if (this.modalEl) {
      this.modalEl.addEventListener('click', (e) => {
        if (e.target === this.modalEl) {
          this.closeModal();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key !== 'Escape') return;
      if (!this.modalEl || this.modalEl.classList.contains('hidden')) return;

      // 영상 재생 모달이 위에 열려 있으면 영상 모달이 먼저 닫히도록 유지
      const videoModal = document.getElementById('videoPlayerModal');
      if (videoModal && !videoModal.classList.contains('hidden')) return;

      this.closeModal();
    });
  }

  renderOddsBanner() {
    if (!this.oddsBannerEl) return;

    const grades = ['MUR', 'UR', 'SSR', 'SR', 'R', 'N'];
    const pillsHtml = grades
      .map(
        (g) => `
        <span class="odds-pill-item" title="${escapeHtml(GRADE_LABELS[g])}">
          <span class="grade-tag ${g}">${g}</span>
          <span>${GRADE_WEIGHTS[g]}%</span>
          <small>${escapeHtml(GRADE_LABELS[g])}</small>
        </span>
      `
      )
      .join('');

    this.oddsBannerEl.innerHTML = `
      <div class="odds-banner-title">📊 등급별 출현 확률</div>
      <div class="odds-pill-list">${pillsHtml}</div>
    `;
  }

  renderSummaryBar(allCards) {
    if (!this.summaryBarEl) return;

    const ownedCounts = store.state.ownedCounts || {};
    const totalCount = allCards.length;
    const ownedUniqueCount = allCards.filter((c) => (ownedCounts[c.id] || 0) > 0).length;
    const rate = totalCount ? Math.round((ownedUniqueCount / totalCount) * 100) : 0;

    const grades = ['MUR', 'UR', 'SSR', 'SR', 'R', 'N'];
    const gradeStatsHtml = grades
      .map((g) => {
        const list = allCards.filter((c) => c.grade === g);
        const owned = list.filter((c) => (ownedCounts[c.id] || 0) > 0).length;
        return `<span class="summary-grade-chip"><span class="grade-tag ${g}">${g}</span> ${owned}/${list.length}</span>`;
      })
      .join('');

    this.summaryBarEl.innerHTML = `
      <div class="summary-main">
        <strong>수집 진행률: ${ownedUniqueCount} / ${totalCount}종 (${rate}%)</strong>
      </div>
      <div class="progress-track"><div class="progress-fill" style="width:${rate}%"></div></div>
      <div class="summary-grades">${gradeStatsHtml}</div>
    `;
  }

  render() {
    const allCards = store.getAllCards();
    const ownedCounts = store.state.ownedCounts || {};

    this.renderOddsBanner();
    this.renderSummaryBar(allCards);

    if (!this.gridEl) return;
    this.gridEl.innerHTML = '';

    const filtered = allCards.filter((card) => {
      const count = ownedCounts[card.id] || 0;
      const matchGrade = this.selectedGrade === 'ALL' || card.grade === this.selectedGrade;
      const matchOwned =
        this.ownedFilter === 'ALL' ||
        (this.ownedFilter === 'OWNED' && count > 0) ||
        (this.ownedFilter === 'UNOWNED' && count === 0);

      return matchGrade && matchOwned;
    });

    if (!filtered.length) {
      this.gridEl.innerHTML = `<p class="empty-collection-msg">조건에 해당하는 지창 카드가 없습니다.</p>`;
      return;
    }

    filtered.forEach((card) => {
      const count = ownedCounts[card.id] || 0;
      const slot = document.createElement('div');
      slot.className = 'collection-card-slot';

      if (count > 0) {
        const { wrap } = createCardElement(card, {
          isNew: false,
          faceDown: false,
          interactive: false
        });

        const countBadge = document.createElement('span');
        countBadge.className = 'owned-count-badge';
        countBadge.textContent = `×${count}`;

        slot.appendChild(wrap);
        slot.appendChild(countBadge);
        slot.addEventListener('click', () => this.openCardModal(card));
      } else {
        slot.innerHTML = `
          <div class="locked-card-placeholder" data-grade="${escapeHtml(card.grade)}">
            <div class="locked-top">
              <span class="grade-tag ${escapeHtml(card.grade)}">${escapeHtml(card.grade)}</span>
              <span class="locked-number">${card.cardIndex} / ${card.totalCards}</span>
            </div>
            <div class="locked-question">?</div>
            <div class="locked-label">미획득 지창모먼트</div>
          </div>
        `;
      }

      this.gridEl.appendChild(slot);
    });
  }

  /**
   * 카드 정보 설명 없이 확대된 카드만 화면 중앙에 포커스
   */
  openCardModal(card) {
    if (!this.modalEl || !this.modalCardSlotEl) return;

    this.modalCardSlotEl.innerHTML = '';
    const { wrap } = createCardElement(card, {
      isNew: false,
      faceDown: false,
      interactive: true
    });
    this.modalCardSlotEl.appendChild(wrap);

    this.modalEl.classList.remove('hidden');
  }

  closeModal() {
    if (!this.modalEl) return;
    this.modalEl.classList.add('hidden');
    if (this.modalCardSlotEl) {
      this.modalCardSlotEl.innerHTML = '';
    }
  }
}